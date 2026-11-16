// Dossier surveillé : chaque vidéo déposée dans un dossier choisi est convertie
// avec les réglages enregistrés, puis éventuellement envoyée à Luma. Les fichiers
// de l'utilisateur ne sont jamais déplacés ni supprimés : KGO retient seulement
// ceux qu'il a déjà traités (chemin, taille, date).
const fs = require("fs/promises");
const path = require("path");
const { readJsonPreservingCorrupt, writeJsonAtomic } = require("./json-file");

const VIDEO_PATTERN = /\.(mp4|m4v|mov|webm|mkv|avi|gif)$/i;
const POLL_MS = 4000;
// Un fichier encore en cours de copie change de taille : il attend deux relevés stables.
const STABLE_POLLS = 2;
const MAX_EVENTS = 30;

function fileKey(filePath, stat) {
  return `${path.resolve(filePath).toLowerCase()}|${stat.size}|${Math.round(stat.mtimeMs)}`;
}

class FolderWatcher {
  constructor({ statePath, convert, now = () => new Date(), pollMs = POLL_MS }) {
    this.statePath = statePath;
    this.convert = convert;
    this.now = now;
    this.pollMs = pollMs;
    this.state = { enabled: false, folder: "", fields: {}, processed: {}, events: [] };
    this.pending = new Map();
    this.timer = null;
    this.busy = false;
    this.current = null;
    this.loaded = false;
  }

  async load() {
    try {
      // Un watch.json abîmé est mis de côté (watch.json.corrupt-<date>).
      const raw = await readJsonPreservingCorrupt(this.statePath);
      if (!raw || typeof raw !== "object") throw new Error("Aucun etat");
      this.state = {
        enabled: raw.enabled === true,
        folder: typeof raw.folder === "string" ? raw.folder : "",
        baselined: raw.baselined === true,
        fields: raw.fields && typeof raw.fields === "object" ? raw.fields : {},
        processed: raw.processed && typeof raw.processed === "object" ? raw.processed : {},
        events: Array.isArray(raw.events) ? raw.events.slice(-MAX_EVENTS) : []
      };
    } catch {
      // Premier lancement : rien à reprendre.
    }
    this.loaded = true;
    this.schedule();
    return this.state;
  }

  async save() {
    await writeJsonAtomic(this.statePath, this.state);
  }

  publicState() {
    return {
      enabled: this.state.enabled,
      folder: this.state.folder,
      fields: this.state.fields,
      processing: this.current,
      waiting: [...this.pending.keys()].length,
      events: this.state.events.slice(-10).reverse()
    };
  }

  async configure({ enabled, folder, fields }) {
    const nextFolder = typeof folder === "string" ? folder.trim() : this.state.folder;
    if (enabled) {
      if (!nextFolder || !path.isAbsolute(nextFolder)) {
        throw Object.assign(new Error("Indique le chemin complet d'un dossier."), { statusCode: 400 });
      }
      const stat = await fs.stat(nextFolder).catch(() => null);
      if (!stat?.isDirectory()) {
        throw Object.assign(new Error("Ce dossier n'existe pas."), { statusCode: 400 });
      }
    }
    const folderChanged = path.resolve(nextFolder || ".") !== path.resolve(this.state.folder || ".");
    this.state.enabled = Boolean(enabled);
    this.state.folder = nextFolder;
    if (fields && typeof fields === "object") this.state.fields = fields;
    if (enabled && (folderChanged || !this.state.baselined)) {
      // Ce qui est déjà dans le dossier n'est pas converti : seules les nouvelles vidéos le sont.
      await this.baseline();
    }
    this.pending.clear();
    await this.save();
    this.schedule();
    return this.publicState();
  }

  async baseline() {
    this.state.processed = {};
    for (const [filePath, stat] of await this.listVideos()) {
      this.state.processed[fileKey(filePath, stat)] = this.now().toISOString();
    }
    this.state.baselined = true;
  }

  async listVideos() {
    let entries = [];
    try {
      entries = await fs.readdir(this.state.folder, { withFileTypes: true });
    } catch {
      return [];
    }
    const result = [];
    for (const entry of entries) {
      if (!entry.isFile() || !VIDEO_PATTERN.test(entry.name)) continue;
      const filePath = path.join(this.state.folder, entry.name);
      const stat = await fs.stat(filePath).catch(() => null);
      if (stat?.isFile()) result.push([filePath, stat]);
    }
    return result;
  }

  schedule() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (!this.state.enabled || !this.loaded) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      this.poll().finally(() => this.schedule());
    }, this.pollMs);
    if (typeof this.timer.unref === "function") this.timer.unref();
  }

  stop() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.state.enabled = false;
  }

  // Un relevé : repère les nouvelles vidéos stables et convertit la première prête.
  async poll() {
    if (!this.state.enabled || this.busy) return;
    const seen = new Set();
    for (const [filePath, stat] of await this.listVideos()) {
      const key = fileKey(filePath, stat);
      if (this.state.processed[key]) continue;
      seen.add(filePath);
      const previous = this.pending.get(filePath);
      const sameSize = previous && previous.size === stat.size && previous.key === key;
      this.pending.set(filePath, { size: stat.size, key, polls: sameSize ? previous.polls + 1 : 1 });
    }
    for (const filePath of [...this.pending.keys()]) {
      if (!seen.has(filePath)) this.pending.delete(filePath);
    }
    const ready = [...this.pending.entries()].find(([, info]) => info.polls >= STABLE_POLLS);
    if (!ready) return;
    const [filePath, info] = ready;
    this.pending.delete(filePath);
    this.busy = true;
    this.current = path.basename(filePath);
    this.state.processed[info.key] = this.now().toISOString();
    await this.save().catch(() => {});
    try {
      const job = await this.convert(filePath, this.state.fields);
      this.record({ file: path.basename(filePath), status: "ok", jobId: job?.id || null, message: job?.message || "Converti" });
    } catch (error) {
      this.record({ file: path.basename(filePath), status: "error", message: error.message || "Erreur" });
    } finally {
      this.busy = false;
      this.current = null;
      await this.save().catch(() => {});
    }
  }

  record(event) {
    this.state.events = [...this.state.events, { ...event, at: this.now().toISOString() }].slice(-MAX_EVENTS);
  }
}

module.exports = { FolderWatcher, VIDEO_PATTERN, fileKey };
