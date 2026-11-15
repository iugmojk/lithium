const crypto = require("crypto");
const { spawn } = require("child_process");
const fs = require("fs/promises");
const fsSync = require("fs");
const http = require("http");
const path = require("path");
const { getPublicConfig, getToolStatus, normalizeOutputFormat, optimizeGif, savePublicConfig, runTool } = require("./encoder");
const jobContext = require("./job-context");
const lumaBridge = require("./luma-bridge");
const { FolderWatcher } = require("./watch-folder");
const ytdlp = require("./ytdlp");

const ROOT_DIR = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const DATA_DIR = process.env.KGO_DATA_DIR ? path.resolve(process.env.KGO_DATA_DIR) : ROOT_DIR;
const JOBS_DIR = path.join(DATA_DIR, "jobs");
const SOURCES_DIR = path.join(DATA_DIR, "sources");
const INBOX_FILE = process.env.KGO_INBOX_FILE
  ? path.resolve(process.env.KGO_INBOX_FILE)
  : path.join(DATA_DIR, "inbox.json");
const PORT = Number(process.env.PORT || 4130);
const MAX_UPLOAD_BYTES = 750 * 1024 * 1024;
const MAX_TIKTOK_BYTES = 4 * 1024 * 1024 * 1024;
const JOB_RETENTION_MS = 6 * 60 * 60 * 1000;
const JOB_MANIFEST = "job.json";
const APP_VERSION = "2026-11-12-kgo-1.2.0";
const CHROME_FALLBACK_TIMEOUT_MS = 45 * 1000;
// yt-dlp affiche sa progression en continu : trois minutes sans rien, il est bloqué.
const YTDLP_IDLE_TIMEOUT_MS = 3 * 60 * 1000;
const TIKTOK_SEARCH_TIMEOUT_MS = 55 * 1000;
const CHROME_FALLBACK_MAX_HTML_BYTES = 24 * 1024 * 1024;
const WATCH_FILE = path.join(DATA_DIR, "watch.json");
// Fichiers qu'une autre application locale (Luma) peut déposer dans la boîte d'entrée.
const INBOX_FILE_PATTERN = /\.(mp4|m4v|mov|webm|mkv|avi|gif|webp)$/i;
// Formats que l'aperçu <video> de Chrome ne lit pas : convertis en MP4 sans perte visible.
const TRANSCODE_PATTERN = /\.(avi|gif|webp|mkv)$/i;
const ENCODE_FIELDS = [
  "targetMiB", "outputFormat", "maxFps", "priority", "fitMode", "allowScaleDown", "engine",
  "enhancement", "aiModel", "timing", "startTime", "endTime", "cropZoom", "cropX", "cropY",
  "exportLabel", "videoCodec", "videoFrame", "videoSize", "videoQuality", "videoTargetMiB",
  "videoAudio", "speed", "brightness", "contrast", "saturation", "sharpen", "flipH", "flipV",
  "rotate", "barsCrop", "loopMode", "crossfade", "watermark", "interpolation"
];
const UNLIMITED_TARGET = "unlimited";
const jobs = new Map();
let inboxWriteQueue = Promise.resolve();
const tiktokSearchRequests = new Map();
const tiktokSearchCache = new Map();

// "unlimited" : aucune limite de taille, le meilleur profil est garde tel quel.
function normalizeTargetMiB(value) {
  if (value === UNLIMITED_TARGET) return UNLIMITED_TARGET;
  const targetMiB = Number(value);
  return [32, 60, 100, 200, 250, 300].includes(targetMiB) ? targetMiB : 60;
}

function normalizeBatchId(value) {
  const batchId = String(value || "").trim();
  return /^[\w-]{1,80}$/.test(batchId) ? batchId : null;
}

function normalizeBatchLabel(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

function normalizePositiveInteger(value, maximum = 1000000) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 && number <= maximum ? number : null;
}

function normalizeBatchStartedAt(value) {
  const parsed = Date.parse(String(value || ""));
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : new Date().toISOString();
}

function getBatchMetadata(fields = {}) {
  const batchStartedAt = normalizeBatchStartedAt(fields.batchStartedAt);
  const batchName = normalizeBatchLabel(fields.batchName);
  return {
    batchId: normalizeBatchId(fields.batchId) || crypto.randomUUID(),
    batchName: batchName || `File du ${batchStartedAt}`,
    batchStartedAt,
    queueNumber: normalizePositiveInteger(fields.queueNumber),
    queuePosition: normalizePositiveInteger(fields.queuePosition),
    batchSize: normalizePositiveInteger(fields.batchSize),
    queueName: normalizeBatchLabel(fields.queueName) || null,
    lumaName: normalizeBatchLabel(fields.lumaName) || null
  };
}

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska"
};

function sendJson(res, statusCode, body) {
  const payload = JSON.stringify(body, null, 2);
  res.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload)
  });
  res.end(payload);
}

function sendText(res, statusCode, message) {
  res.writeHead(statusCode, { "content-type": "text/plain; charset=utf-8" });
  res.end(message);
}

function toPublicJob(job) {
  return {
    id: job.id,
    status: job.status,
    ok: job.ok,
    progress: job.progress,
    stage: job.stage,
    message: job.message,
    inputName: job.inputName,
    inputUrl: job.inputName ? `/api/jobs/${job.id}/input` : null,
    sourceType: job.sourceType,
    targetMiB: job.targetMiB,
    outputFormat: job.outputFormat || normalizeOutputFormat(job.fields?.outputFormat),
    accountName: job.accountName,
    accountSlug: job.accountSlug,
    engine: job.engine,
    enhancement: job.enhancement || "off",
    aiModel: job.aiModel || job.fields?.aiModel || "realesrgan",
    interpolation: job.interpolation || (job.fields?.interpolation === "rife" ? "rife" : "off"),
    compareLabel: job.compareLabel || job.fields?.watermark || null,
    currentAttempt: job.currentAttempt,
    totalAttempts: job.totalAttempts,
    durationSeconds: job.durationSeconds,
    attempts: job.attempts,
    selected: job.selected,
    downloadUrl: job.downloadUrl,
    outputName: job.outputName,
    error: job.error,
    tools: job.tools,
    startedAt: job.startedAt,
    updatedAt: job.updatedAt,
    completedAt: job.completedAt,
    batchId: job.batchId || null,
    batchName: job.batchName || null,
    batchStartedAt: job.batchStartedAt || null,
    queueNumber: job.queueNumber || null,
    queuePosition: job.queuePosition || null,
    batchSize: job.batchSize || null,
    queueName: job.queueName || null,
    lumaName: job.lumaName || null,
    origin: job.origin || null,
    luma: job.luma || null
  };
}

function toHistoryEntry(job) {
  const publicJob = toPublicJob(job);
  return {
    id: publicJob.id,
    status: publicJob.status,
    ok: publicJob.ok,
    inputName: publicJob.inputName,
    inputUrl: publicJob.inputUrl,
    sourceType: publicJob.sourceType,
    accountName: publicJob.accountName,
    accountSlug: publicJob.accountSlug,
    targetMiB: publicJob.targetMiB,
    outputFormat: publicJob.outputFormat,
    engine: publicJob.engine,
    enhancement: publicJob.enhancement,
    aiModel: publicJob.aiModel,
    interpolation: publicJob.interpolation,
    compareLabel: publicJob.compareLabel,
    durationSeconds: publicJob.durationSeconds,
    selected: publicJob.selected,
    downloadUrl: publicJob.downloadUrl,
    outputName: publicJob.outputName,
    error: publicJob.error,
    startedAt: publicJob.startedAt,
    updatedAt: publicJob.updatedAt,
    completedAt: publicJob.completedAt,
    batchId: publicJob.batchId,
    batchName: publicJob.batchName,
    batchStartedAt: publicJob.batchStartedAt,
    queueNumber: publicJob.queueNumber,
    queuePosition: publicJob.queuePosition,
    batchSize: publicJob.batchSize,
    queueName: publicJob.queueName,
    lumaName: publicJob.lumaName,
    origin: publicJob.origin,
    luma: publicJob.luma,
    // Réglages de la conversion, pour les reprendre depuis l'historique.
    fields: toSavedFields(job.fields)
  };
}

// Seuls les réglages d'encodage et l'envoi à Luma sont gardés : pas l'extrait ni
// les bandes noires détectées, propres à l'ancienne vidéo, ni le filigrane de la
// comparaison des IA.
const SAVED_FIELD_EXCLUDES = new Set(["startTime", "endTime", "barsCrop", "watermark", "exportLabel"]);

function toSavedFields(fields) {
  if (!fields || typeof fields !== "object") return null;
  const saved = {};
  for (const key of [...ENCODE_FIELDS, "afterConvert"]) {
    if (SAVED_FIELD_EXCLUDES.has(key)) continue;
    const value = fields[key];
    if (value === undefined || value === null || typeof value === "object") continue;
    saved[key] = String(value).slice(0, 200);
  }
  return Object.keys(saved).length ? saved : null;
}

// Une conversion « en cours » dans son job.json mais absente de la mémoire du
// serveur a été interrompue par l'arrêt de KGO : elle ne finira jamais.
const INTERRUPTED_MESSAGE = "Conversion interrompue : KGO a ete ferme pendant la conversion.";

function reviveInterruptedManifest(manifest) {
  if (manifest.status !== "running" && manifest.status !== "queued") return manifest;
  return {
    ...manifest,
    status: "error",
    ok: false,
    error: INTERRUPTED_MESSAGE,
    interrupted: true,
    completedAt: manifest.completedAt || manifest.updatedAt || manifest.startedAt || null
  };
}

function updateJob(job, patch) {
  Object.assign(job, patch, { updatedAt: new Date().toISOString() });
}

function applyProgress(job, event) {
  updateJob(job, {
    progress: typeof event.progress === "number" ? Math.max(0, Math.min(100, event.progress)) : job.progress,
    stage: event.stage || job.stage,
    message: event.message || job.message,
    currentAttempt: event.currentAttempt || job.currentAttempt,
    totalAttempts: event.totalAttempts || job.totalAttempts,
    durationSeconds: event.durationSeconds || job.durationSeconds,
    attempts: event.attempts || job.attempts,
    selected: event.selected || job.selected,
    tools: event.tools || job.tools
  });
}

function pruneOldJobs() {
  const now = Date.now();
  for (const [jobId, job] of jobs) {
    // Une conversion qui attend son tour ou qui tourne reste suivie, même longue.
    if (job.status === "queued" || job.status === "running") continue;
    const updatedAt = Date.parse(job.updatedAt || job.startedAt || "");
    if (Number.isFinite(updatedAt) && now - updatedAt > JOB_RETENTION_MS) {
      jobs.delete(jobId);
    }
  }
}

function sanitizeFileName(name) {
  const fallback = "input.mp4";
  const cleaned = String(name || fallback)
    .replace(/[^\w.\-]+/g, "_")
    .replace(/^_+/, "")
    .slice(0, 100);
  return cleaned || fallback;
}

function sanitizeNamePart(value, fallback = "tiktok") {
  const cleaned = String(value || fallback)
    .trim()
    .replace(/^@+/, "")
    .replace(/[^\w.\-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
  return cleaned || fallback;
}

function displayAccountName(value) {
  const cleaned = sanitizeNamePart(value, "");
  return cleaned ? `@${cleaned}` : "TikTok";
}

function extractTikTokAccountFromUrl(value) {
  try {
    const parsed = new URL(String(value || ""));
    const match = parsed.pathname.match(/\/@([^/]+)/);
    return match ? decodeURIComponent(match[1]) : "";
  } catch {
    return "";
  }
}

function isSafeJobId(jobId) {
  return /^[\w-]+$/.test(String(jobId || ""));
}

function resolveJobDir(jobId) {
  if (!isSafeJobId(jobId)) return null;
  const jobsRoot = path.resolve(JOBS_DIR);
  const jobDir = path.resolve(JOBS_DIR, jobId);
  if (jobDir !== jobsRoot && jobDir.startsWith(`${jobsRoot}${path.sep}`)) return jobDir;
  return null;
}

function resolveSourceDir(sourceId) {
  if (!isSafeJobId(sourceId)) return null;
  const sourcesRoot = path.resolve(SOURCES_DIR);
  const sourceDir = path.resolve(SOURCES_DIR, sourceId);
  if (sourceDir !== sourcesRoot && sourceDir.startsWith(`${sourcesRoot}${path.sep}`)) return sourceDir;
  return null;
}

// Écriture atomique (fichier temporaire puis renommage) : un arrêt de KGO en
// pleine écriture ne laisse jamais un job.json vide ou tronqué.
async function writeJsonAtomic(filePath, value) {
  const temporary = `${filePath}.${process.pid}.${crypto.randomUUID()}.tmp`;
  try {
    await fs.writeFile(temporary, JSON.stringify(value, null, 2), "utf8");
    await fs.rename(temporary, filePath);
  } catch (error) {
    await fs.rm(temporary, { force: true }).catch(() => {});
    throw error;
  }
}

async function writeJobManifest(job) {
  try {
    await fs.mkdir(job.jobDir, { recursive: true });
    await writeJsonAtomic(path.join(job.jobDir, JOB_MANIFEST), toHistoryEntry(job));
  } catch {
    // History should never stop a conversion.
  }
}

async function readJsonFile(filePath) {
  try {
    return JSON.parse(await fs.readFile(filePath, "utf8"));
  } catch {
    return null;
  }
}

async function getDirectorySize(dirPath) {
  let total = 0;
  let entries = [];
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true });
  } catch {
    return 0;
  }

  for (const entry of entries) {
    const entryPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      total += await getDirectorySize(entryPath);
    } else if (entry.isFile()) {
      try {
        total += (await fs.stat(entryPath)).size;
      } catch {
        // Ignore files that disappear during cleanup.
      }
    }
  }
  return total;
}

async function getLegacyHistoryEntry(jobId, jobDir) {
  try {
    const files = await fs.readdir(jobDir, { withFileTypes: true });
    const input = files.find((entry) => entry.isFile() && /\.mp4$/i.test(entry.name));
    if (files.some((entry) => entry.name === JOB_MANIFEST)) {
      // job.json présent mais illisible : conversion coupée net, jamais terminée.
      // Ses essais intermédiaires (attempt-01.gif...) ne sont pas un résultat.
      const stat = await fs.stat(jobDir);
      return {
        id: jobId,
        status: "error",
        ok: false,
        inputName: input ? input.name : null,
        inputUrl: input ? `/api/jobs/${jobId}/input` : null,
        error: INTERRUPTED_MESSAGE,
        interrupted: true,
        startedAt: stat.birthtime?.toISOString?.() || null,
        updatedAt: stat.mtime?.toISOString?.() || null,
        completedAt: stat.mtime?.toISOString?.() || null
      };
    }
    const outputDir = path.join(jobDir, "output");
    const outputFiles = await fs.readdir(outputDir, { withFileTypes: true });
    const gif = outputFiles.find((entry) => entry.isFile() && /\.gif$/i.test(entry.name) && !/^attempt-\d+\.gif$/i.test(entry.name));
    if (!gif) return null;

    const gifPath = path.join(outputDir, gif.name);
    const stat = await fs.stat(gifPath);
    return {
      id: jobId,
      status: "complete",
      ok: true,
      inputName: input ? input.name : "video.mp4",
      inputUrl: input ? `/api/jobs/${jobId}/input` : null,
      targetMiB: null,
      engine: "ffmpeg",
      durationSeconds: null,
      selected: {
        mib: Number((stat.size / 1024 / 1024).toFixed(2)),
        bytes: stat.size
      },
      downloadUrl: `/downloads/${jobId}/${encodeURIComponent(gif.name)}`,
      outputName: gif.name,
      error: null,
      startedAt: stat.birthtime?.toISOString?.() || null,
      updatedAt: stat.mtime?.toISOString?.() || null,
      completedAt: stat.mtime?.toISOString?.() || null,
      legacy: true
    };
  } catch {
    return null;
  }
}

async function listJobHistory() {
  const byId = new Map();

  for (const job of jobs.values()) {
    byId.set(job.id, toHistoryEntry(job));
  }

  let entries = [];
  try {
    entries = await fs.readdir(JOBS_DIR, { withFileTypes: true });
  } catch {
    entries = [];
  }

  for (const entry of entries) {
    if (!entry.isDirectory() || !isSafeJobId(entry.name)) continue;
    if (byId.has(entry.name)) continue;

    const jobDir = path.join(JOBS_DIR, entry.name);
    const manifest = await readJsonFile(path.join(jobDir, JOB_MANIFEST));
    if (manifest?.id) {
      byId.set(entry.name, {
        ...reviveInterruptedManifest(manifest),
        inputUrl: manifest.inputUrl || (manifest.inputName ? `/api/jobs/${entry.name}/input` : null)
      });
      continue;
    }

    const legacy = await getLegacyHistoryEntry(entry.name, jobDir);
    if (legacy) byId.set(entry.name, legacy);
  }

  return [...byId.values()]
    .sort((a, b) => {
      const aTime = Date.parse(a.completedAt || a.updatedAt || a.startedAt || "") || 0;
      const bTime = Date.parse(b.completedAt || b.updatedAt || b.startedAt || "") || 0;
      return bTime - aTime;
    });
}

async function handleListJobs(req, res) {
  const history = await listJobHistory();
  sendJson(res, 200, { ok: true, jobs: history });
}

async function findHistoryJob(jobId) {
  if (!isSafeJobId(jobId)) return null;
  const history = await listJobHistory();
  return history.find((entry) => entry.id === jobId) || null;
}

function resolveCompletedOutput(job) {
  if (!job || job.status !== "complete" || !job.outputName) return null;
  if (!/^[\w.\-]+$/.test(job.outputName)) return null;
  const jobDir = resolveJobDir(job.id);
  if (!jobDir) return null;
  const outputDir = path.resolve(jobDir, "output");
  const filePath = path.resolve(outputDir, job.outputName);
  return filePath.startsWith(`${outputDir}${path.sep}`) ? filePath : null;
}

// Le nom choisi pour Luma (case sous « Après la conversion » ou du résultat)
// nomme le média et la scène ; à défaut, le nom de l'entrée de la file.
function lumaContext(job) {
  const outputStem = job.outputName ? path.parse(job.outputName).name : "";
  const name = job.lumaName || job.queueName || outputStem || "KGO";
  const origin = { app: "kgo", job_id: String(job.id || "") };
  // Le compte n'a de sens que pour TikTok ; sinon le nom de l'entrée suffit.
  const label = (job.sourceType === "tiktok" ? job.accountName : null) || job.queueName || "";
  if (label) origin.label = String(label);
  if (/^https?:\/\//i.test(job.sourceUrl || "")) origin.url = job.sourceUrl;
  return { name, origin };
}

async function recordLumaOutcome(jobId, luma, lumaName = null) {
  const live = jobs.get(jobId);
  if (live) {
    live.luma = luma;
    if (lumaName) live.lumaName = lumaName;
    await writeJobManifest(live);
    return;
  }
  const jobDir = resolveJobDir(jobId);
  if (!jobDir) return;
  const manifestPath = path.join(jobDir, JOB_MANIFEST);
  const manifest = await readJsonFile(manifestPath);
  if (!manifest) return;
  manifest.luma = luma;
  if (lumaName) manifest.lumaName = lumaName;
  await writeJsonAtomic(manifestPath, manifest).catch(() => {});
}

function lumaSuccess(outcome) {
  return {
    status: "ok",
    mode: outcome.mode,
    mediaId: outcome.mediaId,
    profileId: outcome.scene?.profile_id || null,
    applied: Boolean(outcome.scene?.applied),
    message: lumaBridge.describeOutcome(outcome),
    at: new Date().toISOString()
  };
}

// Un envoi automatique fait pendant que Luma était fermé reste « en attente » dans
// le job.json, et part dès que Luma répond (vérifié toutes les 15 s, et au
// lancement de KGO pour les envois laissés en attente avant un redémarrage).
const LUMA_RETRY_INTERVAL_MS = 15 * 1000;
let lumaRetryRunning = false;

function lumaPending(mode) {
  return {
    status: "pending",
    mode,
    message: "Luma est fermé : l'envoi partira dès son ouverture.",
    at: new Date().toISOString()
  };
}

async function retryPendingLumaSends() {
  if (lumaRetryRunning) return 0;
  lumaRetryRunning = true;
  try {
    const pending = (await listJobHistory()).filter((job) => job.luma?.status === "pending");
    if (!pending.length || !(await lumaBridge.getLumaStatus()).available) return 0;
    let sent = 0;
    for (const job of pending) {
      const filePath = resolveCompletedOutput(job);
      let luma;
      try {
        if (!filePath) throw new Error("Le fichier resultat n'existe plus.");
        luma = lumaSuccess(await lumaBridge.sendToLuma(filePath, job.luma.mode, lumaContext(job)));
        sent += 1;
      } catch (error) {
        // Luma refermé entre-temps : on réessaiera au prochain passage.
        if (error.lumaUnavailable) break;
        luma = { status: "error", mode: job.luma.mode, message: error.message || "Luma indisponible.", at: new Date().toISOString() };
      }
      await recordLumaOutcome(job.id, luma);
    }
    return sent;
  } finally {
    lumaRetryRunning = false;
  }
}

async function handleAddJobToLuma(req, res, jobId) {
  const body = await readJsonBody(req).catch(() => ({}));
  const requested = lumaBridge.normalizeAfterConvert(body.mode);
  const mode = requested === "none" ? "add" : requested;
  const lumaName = normalizeBatchLabel(body.name) || null;
  const job = await findHistoryJob(jobId);
  const filePath = resolveCompletedOutput(job);
  if (!filePath) {
    sendJson(res, 404, { ok: false, error: "Resultat termine introuvable." });
    return;
  }
  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) throw new Error("not a file");
  } catch {
    sendJson(res, 404, { ok: false, error: "Le fichier resultat n'existe plus." });
    return;
  }

  if (lumaName) job.lumaName = lumaName;
  const outcome = await lumaBridge.sendToLuma(filePath, mode, lumaContext(job));
  const luma = lumaSuccess(outcome);
  await recordLumaOutcome(jobId, luma, lumaName);
  sendJson(res, 200, {
    ok: true,
    message: luma.message,
    media: { media_id: outcome.mediaId, name: outcome.mediaName },
    luma
  });
}

// Ouvre l'Explorateur Windows avec le résultat sélectionné. Le chemin vient
// toujours du dossier de la conversion, jamais de la requête.
function defaultRevealLauncher(filePath) {
  const child = spawn("explorer.exe", [`/select,"${filePath}"`], {
    detached: true,
    stdio: "ignore",
    windowsVerbatimArguments: true
  });
  child.on("error", () => {});
  child.unref();
}

let revealLauncher = defaultRevealLauncher;

// Tests : remplace l'ouverture de l'Explorateur.
function setRevealLauncher(launcher) {
  revealLauncher = typeof launcher === "function" ? launcher : defaultRevealLauncher;
}

async function handleRevealJob(_req, res, jobId) {
  if (process.platform !== "win32" && revealLauncher === defaultRevealLauncher) {
    sendJson(res, 501, { ok: false, error: "Disponible seulement sous Windows." });
    return;
  }
  const job = jobs.get(jobId) || await findHistoryJob(jobId);
  const filePath = resolveCompletedOutput(job);
  const stat = filePath ? await fs.stat(filePath).catch(() => null) : null;
  if (!stat?.isFile()) {
    sendJson(res, 404, { ok: false, error: "Le fichier resultat n'existe plus." });
    return;
  }
  revealLauncher(filePath);
  sendJson(res, 200, { ok: true, outputName: job.outputName });
}

async function handleLumaStatus(_req, res) {
  sendJson(res, 200, { ok: true, luma: await lumaBridge.getLumaStatus() });
}

function resolveJobInput(job) {
  if (!job?.id || !job.inputName) return null;
  const jobDir = resolveJobDir(job.id);
  if (!jobDir || !/^[\w.\-]+$/.test(job.inputName)) return null;
  const filePath = path.resolve(jobDir, job.inputName);
  return filePath.startsWith(`${jobDir}${path.sep}`) ? filePath : null;
}

async function handleJobInput(req, res, jobId) {
  const job = jobs.get(jobId) || await findHistoryJob(jobId);
  const filePath = resolveJobInput(job);
  if (!filePath) {
    sendText(res, 404, "Not found");
    return;
  }

  await serveVideoFile(req, res, filePath);
}

async function cleanupFinishedJobs() {
  const history = await listJobHistory();
  let deleted = 0;
  let freedBytes = 0;

  for (const entry of history) {
    if (entry.status === "running" || entry.status === "queued") continue;
    const jobDir = resolveJobDir(entry.id);
    if (!jobDir) continue;
    freedBytes += await getDirectorySize(jobDir);
    await fs.rm(jobDir, { recursive: true, force: true });
    jobs.delete(entry.id);
    deleted += 1;
  }

  return { deleted, freedBytes };
}

async function handleCleanup(req, res) {
  const result = await cleanupFinishedJobs();
  sendJson(res, 200, {
    ok: true,
    deleted: result.deleted,
    freedBytes: result.freedBytes,
    freedMiB: Number((result.freedBytes / 1024 / 1024).toFixed(2))
  });
}

// Segment d'URL décodé, ou null s'il est mal encodé (« %E0 » seul, par exemple) :
// une adresse invalide donne 403/404, jamais une erreur 500.
function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

function getPublicPath(urlPath) {
  const requestPath = urlPath === "/" ? "/index.html" : urlPath;
  const decoded = safeDecode(requestPath);
  if (decoded === null || decoded.includes("\0")) return null;
  const resolved = path.resolve(PUBLIC_DIR, `.${decoded}`);
  // Séparateur exigé : « public-autre » n'est pas dans « public ».
  if (!resolved.startsWith(`${PUBLIC_DIR}${path.sep}`)) return null;
  return resolved;
}

async function serveStatic(req, res, url) {
  const filePath = getPublicPath(url.pathname);
  if (!filePath) {
    sendText(res, 403, "Forbidden");
    return;
  }

  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) {
      sendText(res, 404, "Not found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "content-type": MIME_TYPES[ext] || "application/octet-stream",
      "content-length": stat.size,
      "cache-control": "no-store"
    });
    fsSync.createReadStream(filePath).pipe(res);
  } catch {
    sendText(res, 404, "Not found");
  }
}

function parseContentDisposition(headerValue) {
  const result = {};
  for (const segment of String(headerValue || "").split(";")) {
    const [rawKey, ...rawValue] = segment.trim().split("=");
    if (!rawKey || rawValue.length === 0) continue;
    result[rawKey.toLowerCase()] = rawValue
      .join("=")
      .replace(/^"|"$/g, "")
      .replace(/\\"/g, "\"");
  }
  return result;
}

function parseMultipart(buffer, boundary) {
  const boundaryBuffer = Buffer.from(`--${boundary}`);
  const parts = [];
  let cursor = buffer.indexOf(boundaryBuffer);

  while (cursor !== -1) {
    cursor += boundaryBuffer.length;
    if (buffer[cursor] === 45 && buffer[cursor + 1] === 45) break;
    if (buffer[cursor] === 13 && buffer[cursor + 1] === 10) cursor += 2;

    let nextBoundary = buffer.indexOf(boundaryBuffer, cursor);
    if (nextBoundary === -1) break;

    let end = nextBoundary;
    if (buffer[end - 2] === 13 && buffer[end - 1] === 10) end -= 2;

    const rawPart = buffer.subarray(cursor, end);
    const headerEnd = rawPart.indexOf(Buffer.from("\r\n\r\n"));
    if (headerEnd !== -1) {
      const headerText = rawPart.subarray(0, headerEnd).toString("utf8");
      const content = rawPart.subarray(headerEnd + 4);
      const headers = {};

      for (const line of headerText.split("\r\n")) {
        const separator = line.indexOf(":");
        if (separator === -1) continue;
        headers[line.slice(0, separator).toLowerCase()] = line.slice(separator + 1).trim();
      }

      const disposition = parseContentDisposition(headers["content-disposition"]);
      if (disposition.name) {
        parts.push({
          name: disposition.name,
          filename: disposition.filename,
          contentType: headers["content-type"],
          content
        });
      }
    }

    cursor = nextBoundary;
  }

  return parts;
}

function readRequestBody(req, maxBytes = MAX_UPLOAD_BYTES) {
  return new Promise((resolve, reject) => {
    let chunks = [];
    let total = 0;
    let tooLarge = false;

    req.on("data", (chunk) => {
      if (tooLarge) return;
      total += chunk.length;
      if (total > maxBytes) {
        // La suite est lue sans être gardée : le navigateur reçoit bien le 413
        // au lieu d'une connexion coupée.
        tooLarge = true;
        chunks = [];
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      if (!tooLarge) {
        resolve(Buffer.concat(chunks));
        return;
      }
      const error = new Error(`Fichier trop lourd : ${Math.round(maxBytes / 1024 / 1024)} MiB au plus par envoi.`);
      error.statusCode = 413;
      reject(error);
    });
    req.on("error", reject);
  });
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;

    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        const error = new Error("Requete trop longue.");
        error.statusCode = 413;
        reject(error);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8").trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        const error = new Error("JSON invalide.");
        error.statusCode = 400;
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

async function handleGetConfig(req, res) {
  sendJson(res, 200, {
    ok: true,
    appVersion: APP_VERSION,
    config: await getPublicConfig(),
    tools: await getToolStatus()
  });
}

async function handleSaveConfig(req, res) {
  const body = await readJsonBody(req);
  const config = await savePublicConfig({
    gifskiPath: body.gifskiPath,
    ytdlpPath: body.ytdlpPath,
    realesrganPath: body.realesrganPath
  });

  sendJson(res, 200, {
    ok: true,
    appVersion: APP_VERSION,
    config,
    tools: await getToolStatus()
  });
}

async function handleGetYtdlp(_req, res) {
  const { ytdlpPath } = await getToolStatus();
  const info = ytdlpPath ? await ytdlp.getYtdlpVersion(ytdlpPath) : null;
  sendJson(res, 200, { ok: true, ytdlp: ytdlpPath ? { path: ytdlpPath, ...info } : null });
}

async function handleUpdateYtdlp(_req, res) {
  const { ytdlpPath } = await getToolStatus();
  if (!ytdlpPath) {
    sendJson(res, 404, { ok: false, error: "yt-dlp est introuvable. Configure d'abord son chemin." });
    return;
  }
  const result = await ytdlp.updateYtdlp(ytdlpPath);
  sendJson(res, result.ok ? 200 : 502, result);
}

function normalizeTikTokUrl(value) {
  let parsed = null;
  try {
    parsed = new URL(String(value || "").trim());
  } catch {
    const error = new Error("Lien TikTok invalide.");
    error.statusCode = 400;
    throw error;
  }

  const host = parsed.hostname.toLowerCase();
  const isTikTokHost = host === "tiktok.com" || host.endsWith(".tiktok.com");
  if (!["http:", "https:"].includes(parsed.protocol) || !isTikTokHost) {
    const error = new Error("Seuls les liens TikTok sont acceptes ici.");
    error.statusCode = 400;
    throw error;
  }

  parsed.hash = "";
  return parsed.toString();
}

function normalizeInboxText(value, maxLength) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

function normalizeInboxEntry(body) {
  const url = normalizeTikTokUrl(body?.url);
  const contextTitle = normalizeInboxText(body?.contextTitle, 300);
  if (!contextTitle) {
    const error = new Error("Le titre Kuro est obligatoire.");
    error.statusCode = 400;
    throw error;
  }
  return {
    id: crypto.randomUUID(),
    sourceType: "tiktok",
    url,
    contextTitle,
    candidateTitle: normalizeInboxText(body?.candidateTitle, 300),
    candidateId: normalizeInboxText(body?.candidateId, 80),
    origin: "kuro",
    receivedAt: new Date().toISOString()
  };
}

async function readInbox() {
  const data = await readJsonFile(INBOX_FILE);
  return Array.isArray(data?.items)
    ? data.items.filter((item) => item?.id && (item?.url || item?.path)).slice(-100)
    : [];
}

async function writeInbox(items) {
  await fs.mkdir(path.dirname(INBOX_FILE), { recursive: true });
  const temporary = `${INBOX_FILE}.${process.pid}.tmp`;
  await fs.writeFile(temporary, JSON.stringify({ schemaVersion: 1, items }, null, 2), "utf8");
  await fs.rename(temporary, INBOX_FILE);
}

function mutateInbox(mutation) {
  const operation = inboxWriteQueue.catch(() => {}).then(async () => {
    const items = await readInbox();
    const result = await mutation(items);
    await writeInbox(result.items);
    return result.value;
  });
  inboxWriteQueue = operation.then(() => undefined, () => undefined);
  return operation;
}

async function handleAddTikTokToInbox(req, res) {
  const body = await readJsonBody(req);
  const entry = normalizeInboxEntry(body);
  const result = await mutateInbox(async (items) => {
    const existing = items.find((item) => item.url === entry.url);
    if (existing) return { items, value: { entry: existing, duplicate: true } };
    return { items: [...items, entry].slice(-100), value: { entry, duplicate: false } };
  });
  sendJson(res, result.duplicate ? 200 : 201, { ok: true, ...result });
}

async function handleListInbox(_req, res) {
  await inboxWriteQueue;
  sendJson(res, 200, { ok: true, items: await readInbox() });
}

async function handleDeleteInboxItem(_req, res, inboxId) {
  if (!isSafeJobId(inboxId)) {
    sendJson(res, 400, { ok: false, error: "Identifiant de boîte d’entrée invalide." });
    return;
  }
  const removed = await mutateInbox(async (items) => {
    const next = items.filter((item) => item.id !== inboxId);
    return { items: next, value: next.length !== items.length };
  });
  sendJson(res, removed ? 200 : 404, {
    ok: removed,
    error: removed ? undefined : "Lien Kuro introuvable."
  });
}

function compactToolError(text) {
  return String(text || "")
    .trim()
    .split(/\r?\n/)
    .slice(-4)
    .join(" ")
    .slice(0, 420);
}

function parseYtdlpProgress(text) {
  const matches = [...String(text || "").matchAll(/\[download\]\s+(\d+(?:\.\d+)?)%/g)];
  if (!matches.length) return null;
  const value = Number(matches[matches.length - 1][1]);
  return Number.isFinite(value) ? value : null;
}

async function findChromeExecutable() {
  const candidates = [
    process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, "Google", "Chrome", "Application", "chrome.exe"),
    process.env["PROGRAMFILES(X86)"] && path.join(process.env["PROGRAMFILES(X86)"], "Google", "Chrome", "Application", "chrome.exe"),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe")
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      await fs.access(candidate, fsSync.constants.X_OK);
      return candidate;
    } catch {
      // Try the next standard Chrome location.
    }
  }
  return null;
}

function isTikTokBrowserFallbackError(error) {
  return /unexpected response|unable to extract|challenge|captcha|blocked|forbidden|http error 403/i.test(
    String(error && error.message || "")
  );
}

function parseTikTokPageData(html, sourceUrl) {
  const marker = 'id="__UNIVERSAL_DATA_FOR_REHYDRATION__"';
  const markerIndex = html.indexOf(marker);
  const bodyStart = markerIndex >= 0 ? html.indexOf(">", markerIndex) + 1 : -1;
  const bodyEnd = bodyStart > 0 ? html.indexOf("</script>", bodyStart) : -1;
  if (markerIndex < 0 || bodyStart <= 0 || bodyEnd <= bodyStart) {
    throw new Error("Chrome a ouvert TikTok, mais les donnees de la video sont absentes.");
  }

  let itemInfo = null;
  try {
    const pageData = JSON.parse(html.slice(bodyStart, bodyEnd));
    itemInfo = pageData.__DEFAULT_SCOPE__?.["webapp.video-detail"]?.itemInfo || null;
  } catch {
    throw new Error("Chrome a ouvert TikTok, mais les donnees de la video sont illisibles.");
  }

  const item = itemInfo?.itemStruct;
  const hasErrorStatus = itemInfo?.statusCode !== undefined &&
    itemInfo?.statusCode !== null &&
    Number(itemInfo.statusCode) !== 0;
  if (!item || hasErrorStatus || !item.video) {
    throw new Error(itemInfo?.statusMsg || "TikTok n'a pas fourni de video publique a Chrome.");
  }

  const expectedSizes = new Set();
  const addSize = (value) => {
    const size = Number(value);
    if (Number.isFinite(size) && size > 128 * 1024) expectedSizes.add(size);
  };
  addSize(item.video.size);
  for (const entry of item.video.bitrateInfo || []) {
    addSize(entry?.PlayAddr?.DataSize);
  }

  return {
    expectedSizes,
    expectedDuration: Number(item.video.duration) || null,
    metadata: buildTikTokMetadata(sourceUrl, {
      uploader_id: item.author?.uniqueId || item.author?.nickname,
      id: item.id,
      webpage_url: sourceUrl
    })
  };
}

async function listFilesRecursive(rootDir) {
  const files = [];
  const pending = [rootDir];
  while (pending.length) {
    const currentDir = pending.pop();
    let entries = [];
    try {
      entries = await fs.readdir(currentDir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      const entryPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) pending.push(entryPath);
      else if (entry.isFile()) files.push(entryPath);
    }
  }
  return files;
}

async function hasMp4Signature(filePath) {
  let handle = null;
  try {
    handle = await fs.open(filePath, "r");
    const header = Buffer.alloc(12);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    return bytesRead >= 8 && header.toString("ascii", 4, 8) === "ftyp";
  } catch {
    return false;
  } finally {
    await handle?.close().catch(() => {});
  }
}

async function findCachedTikTokVideos(cacheDir, expectedSizes) {
  const candidates = [];
  for (const filePath of await listFilesRecursive(cacheDir)) {
    try {
      const stat = await fs.stat(filePath);
      if (stat.size < 128 * 1024 || !expectedSizes.has(stat.size)) continue;
      candidates.push({ filePath, size: stat.size });
    } catch {
      // Chrome may remove cache entries while it closes.
    }
  }

  candidates.sort((left, right) => right.size - left.size);
  const validCandidates = [];
  for (const candidate of candidates) {
    if (await hasMp4Signature(candidate.filePath)) validCandidates.push(candidate);
  }
  return validCandidates;
}

function runChromeHeadless(chromePath, args, timeoutMs = CHROME_FALLBACK_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const child = spawn(chromePath, args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });
    const chunks = [];
    let totalBytes = 0;
    let errorOutput = "";
    let timedOut = false;
    // Chrome lance ses propres processus : l'arrêt doit les emporter aussi.
    const stopWatchingAbort = jobContext.killOnAbort([child]);

    const timer = setTimeout(() => {
      timedOut = true;
      jobContext.killProcessTree(child);
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > CHROME_FALLBACK_MAX_HTML_BYTES) {
        jobContext.killProcessTree(child);
        return;
      }
      chunks.push(chunk);
    });
    child.stderr.on("data", (chunk) => {
      errorOutput = `${errorOutput}${chunk.toString()}`.slice(-8000);
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      stopWatchingAbort();
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      stopWatchingAbort();
      if (jobContext.isCancelled()) {
        reject(jobContext.cancelledError());
        return;
      }
      if (timedOut) {
        reject(new Error("Le secours Chrome a depasse 45 secondes."));
        return;
      }
      if (totalBytes > CHROME_FALLBACK_MAX_HTML_BYTES) {
        reject(new Error("La page TikTok recue par Chrome est anormalement volumineuse."));
        return;
      }
      if (code !== 0) {
        reject(new Error(compactToolError(errorOutput) || `Chrome a quitte avec le code ${code}.`));
        return;
      }
      resolve(Buffer.concat(chunks).toString("utf8"));
    });
  });
}

function decodeHtmlText(value) {
  return String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([a-f0-9]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function parseTikTokSearchResults(html, limit = 6) {
  const candidates = [];
  const seen = new Set();
  const anchorPattern = /<a\b[^>]*href="([^"]*\/@[^"<>]+\/video\/\d+[^"<>]*)"[^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of String(html || "").matchAll(anchorPattern)) {
    let url = "";
    try {
      url = normalizeTikTokUrl(new URL(decodeHtmlText(match[1]), "https://www.tiktok.com").toString());
    } catch {
      continue;
    }
    const parsed = new URL(url);
    const pathMatch = parsed.pathname.match(/^\/@([^/]+)\/video\/(\d+)\/?$/i);
    if (!pathMatch || seen.has(url)) continue;
    seen.add(url);
    const creator = `@${decodeURIComponent(pathMatch[1])}`;
    const text = decodeHtmlText(match[2]).slice(0, 300);
    candidates.push({
      id: crypto.createHash("sha256").update(url).digest("hex").slice(0, 20),
      url,
      title: text || `TikTok de ${creator}`,
      creator,
      videoId: pathMatch[2]
    });
    if (candidates.length >= limit) break;
  }
  return candidates;
}

async function searchTikTokWithChrome(query, limit) {
  const chromePath = await findChromeExecutable();
  if (!chromePath) {
    const error = new Error("Chrome est introuvable pour la recherche TikTok isolee.");
    error.statusCode = 503;
    throw error;
  }
  const profileDir = path.join(SOURCES_DIR, `.search-${crypto.randomUUID()}`);
  await fs.mkdir(profileDir, { recursive: true });
  try {
    const html = await runChromeHeadless(chromePath, [
      "--headless=new",
      "--disable-gpu",
      "--disable-extensions",
      "--disable-component-update",
      "--no-first-run",
      "--no-default-browser-check",
      "--mute-audio",
      "--virtual-time-budget=8000",
      `--user-data-dir=${profileDir}`,
      "--dump-dom",
      `https://www.tiktok.com/search?q=${encodeURIComponent(query)}`
    ], TIKTOK_SEARCH_TIMEOUT_MS);
    return parseTikTokSearchResults(html, limit);
  } finally {
    await fs.rm(profileDir, { recursive: true, force: true });
  }
}

async function handleTikTokSearch(req, res) {
  const body = await readJsonBody(req);
  const query = normalizeInboxText(body?.query, 400);
  const limit = Math.max(1, Math.min(8, Number(body?.limit) || 6));
  if (!query) {
    sendJson(res, 400, { ok: false, error: "La requete TikTok est obligatoire." });
    return;
  }
  const cacheKey = `${query.toLocaleLowerCase()}|${limit}`;
  const cached = tiktokSearchCache.get(cacheKey);
  if (cached && Date.now() - cached.createdAt < 15 * 60 * 1000) {
    sendJson(res, 200, { ok: true, query, candidates: cached.candidates, cached: true });
    return;
  }
  if (!tiktokSearchRequests.has(cacheKey)) {
    const request = searchTikTokWithChrome(query, limit).finally(() => {
      tiktokSearchRequests.delete(cacheKey);
    });
    tiktokSearchRequests.set(cacheKey, request);
  }
  const candidates = await tiktokSearchRequests.get(cacheKey);
  tiktokSearchCache.set(cacheKey, { createdAt: Date.now(), candidates });
  if (tiktokSearchCache.size > 20) {
    tiktokSearchCache.delete(tiktokSearchCache.keys().next().value);
  }
  sendJson(res, 200, { ok: true, query, candidates, cached: false });
}

async function downloadTikTokWithChrome(url, jobDir, onProgress) {
  const chromePath = await findChromeExecutable();
  if (!chromePath) {
    throw new Error("Chrome est introuvable pour le secours TikTok.");
  }

  const fallbackDir = path.join(jobDir, ".chrome-fallback");
  const profileDir = path.join(fallbackDir, "profile");
  const cacheDir = path.join(fallbackDir, "cache");
  await fs.rm(fallbackDir, { recursive: true, force: true });
  await fs.mkdir(cacheDir, { recursive: true });

  onProgress({
    stage: "download",
    progress: 7,
    message: "TikTok bloque yt-dlp - secours Chrome"
  });

  try {
    const html = await runChromeHeadless(chromePath, [
      "--headless=new",
      "--disable-gpu",
      "--disable-extensions",
      "--disable-component-update",
      "--no-first-run",
      "--no-default-browser-check",
      "--mute-audio",
      "--autoplay-policy=no-user-gesture-required",
      `--user-data-dir=${profileDir}`,
      `--disk-cache-dir=${cacheDir}`,
      `--disk-cache-size=${MAX_TIKTOK_BYTES}`,
      "--dump-dom",
      url
    ]);

    onProgress({
      stage: "download",
      progress: 13,
      message: "Chrome a charge la video TikTok"
    });

    const page = parseTikTokPageData(html, url);
    const cachedVideos = await findCachedTikTokVideos(cacheDir, page.expectedSizes);
    if (!cachedVideos.length) {
      throw new Error(
        "Chrome a lu la page, mais le MP4 n'a pas ete retrouve dans son cache " +
        "(video servie par morceaux, probablement trop volumineuse pour tenir en un seul fichier de cache)."
      );
    }

    const videoPath = path.join(jobDir, "tiktok-source.mp4");
    const tools = await getToolStatus();
    let lastError = null;
    for (const cachedVideo of cachedVideos) {
      if (cachedVideo.size > MAX_TIKTOK_BYTES) {
        lastError = new Error("La video TikTok depasse la limite de 4 GiB.");
        continue;
      }
      await fs.copyFile(cachedVideo.filePath, videoPath);
      const media = await require("./encoder").probeVideo(tools.ffprobePath, videoPath).catch(() => null);
      if (media && matchesTikTokDuration(page.expectedDuration, media.duration)) {
        return { videoPath, metadata: { ...page.metadata, acquisition: "chrome-cache", qualityVerified: false } };
      }
      await fs.rm(videoPath, { force: true }).catch(() => {});
      lastError = new Error("Le fichier du cache ne correspond pas a la duree de la video TikTok.");
    }
    throw lastError;
  } finally {
    await fs.rm(fallbackDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function findDownloadedVideo(jobDir) {
  const entries = await fs.readdir(jobDir, { withFileTypes: true });
  const videos = entries
    .filter((entry) => entry.isFile() && /\.(mp4|m4v|mov|webm|mkv)$/i.test(entry.name))
    .map((entry) => path.join(jobDir, entry.name));

  const mp4 = videos.find((filePath) => /\.mp4$/i.test(filePath));
  return mp4 || videos[0] || null;
}

async function findInfoJson(jobDir) {
  let entries = [];
  try {
    entries = await fs.readdir(jobDir, { withFileTypes: true });
  } catch {
    return null;
  }

  const infoFile = entries.find((entry) => entry.isFile() && /\.info\.json$/i.test(entry.name));
  return infoFile ? path.join(jobDir, infoFile.name) : null;
}

async function readTikTokInfo(jobDir) {
  const infoPath = await findInfoJson(jobDir);
  if (!infoPath) return {};
  try {
    return JSON.parse(await fs.readFile(infoPath, "utf8"));
  } catch {
    return {};
  }
}

function buildTikTokMetadata(sourceUrl, info = {}) {
  const accountRaw = info.uploader_id ||
    info.uploader ||
    info.channel_id ||
    info.channel ||
    info.creator ||
    extractTikTokAccountFromUrl(sourceUrl) ||
    "tiktok";
  const accountSlug = sanitizeNamePart(accountRaw, "tiktok");
  const videoId = sanitizeNamePart(info.id || "", "");

  return {
    accountName: displayAccountName(accountSlug),
    accountSlug,
    videoId,
    webpageUrl: info.webpage_url || sourceUrl
  };
}

async function renameTikTokVideo(videoPath, metadata) {
  const ext = path.extname(videoPath).toLowerCase() || ".mp4";
  const targetName = sanitizeFileName(`${metadata.accountSlug || "tiktok"}${ext}`);
  const targetPath = path.join(path.dirname(videoPath), targetName);
  if (path.resolve(videoPath) === path.resolve(targetPath)) return videoPath;

  try {
    await fs.rm(targetPath, { force: true });
    await fs.rename(videoPath, targetPath);
    return targetPath;
  } catch {
    return videoPath;
  }
}

async function writeSourceManifest(sourceDir, source) {
  try {
    await fs.writeFile(path.join(sourceDir, "source.json"), JSON.stringify(source, null, 2), "utf8");
  } catch {
    // Source metadata is helpful, not critical.
  }
}

async function readSourceManifest(sourceId) {
  const sourceDir = resolveSourceDir(sourceId);
  if (!sourceDir) return {};
  return (await readJsonFile(path.join(sourceDir, "source.json"))) || {};
}

function matchesTikTokDuration(expected, actual) {
  // TikTok's itemStruct.video.duration is an integer number of seconds (often
  // truncated), so the real duration can legitimately sit ~1s above it.
  return !expected || (Number.isFinite(actual) && Math.abs(expected - actual) <= Math.max(1.5, expected * 0.03));
}

function buildTikTokDownloadArgs(outputTemplate, url) {
  return ["--ignore-config", "--no-playlist", "--max-filesize", "4G",
    "--write-info-json", "--windows-filenames", "--restrict-filenames",
    "--no-mtime", "--newline", "--merge-output-format", "mp4",
    "--remux-video", "mp4", "-f", "bv*+ba/b",
    "-S", "res,fps,codec,br", "-o", outputTemplate, url];
}

// Un yt-dlp ancien est la premiere cause d'echec TikTok : le message le dit.
async function withYtdlpHint(error, executable) {
  const info = await ytdlp.getYtdlpVersion(executable).catch(() => null);
  error.message += ytdlp.staleHint(info);
  return error;
}

async function downloadTikTokVideo(url, jobDir, onProgress) {
  const tools = await getToolStatus();
  if (!tools.ytdlp) {
    throw new Error("yt-dlp est introuvable. Configure le chemin yt-dlp.exe pour utiliser les liens TikTok.");
  }

  const outputTemplate = path.join(jobDir, "tiktok-source.%(ext)s");
  const args = buildTikTokDownloadArgs(outputTemplate, url);

  onProgress({
    stage: "download",
    progress: 3,
    tools,
    message: "Connexion a TikTok"
  });

  let chromeDownload = null;
  try {
    let combinedOutput = "";

    function collect(text) {
      combinedOutput += text;
      if (combinedOutput.length > 40000) combinedOutput = combinedOutput.slice(-40000);

      const percent = parseYtdlpProgress(text);
      if (percent !== null) {
        onProgress({
          stage: "download",
          progress: 3 + percent * 0.15,
          message: `Telechargement TikTok - ${Math.round(percent)}%`
        });
      } else if (/Extracting URL|Downloading webpage|Downloading video/i.test(text)) {
        onProgress({
          stage: "download",
          progress: 6,
          message: "Preparation du MP4 TikTok"
        });
      }
    }

    try {
      await runTool(tools.ytdlpPath, args, {
        idleTimeoutMs: YTDLP_IDLE_TIMEOUT_MS,
        onStdout: collect,
        onStderr: collect
      });
    } catch (error) {
      if (jobContext.isCancelled()) throw jobContext.cancelledError();
      if (error.cancelled || error.timedOut || error.exitCode === undefined) throw error;
      throw new Error(compactToolError(combinedOutput) || `yt-dlp a quitte avec le code ${error.exitCode}.`);
    }
  } catch (error) {
    if (error.cancelled) throw error;
    if (!isTikTokBrowserFallbackError(error)) throw await withYtdlpHint(error, tools.ytdlpPath);
    try {
      chromeDownload = await downloadTikTokWithChrome(url, jobDir, onProgress);
    } catch (chromeError) {
      throw await withYtdlpHint(
        new Error(`TikTok bloque yt-dlp et le secours Chrome a echoue : ${chromeError.message}`),
        tools.ytdlpPath
      );
    }
  }

  let videoPath = chromeDownload?.videoPath || await findDownloadedVideo(jobDir);
  if (!videoPath) {
    throw new Error("La preparation TikTok n'a pas produit de MP4 exploitable.");
  }

  const info = chromeDownload ? null : await readTikTokInfo(jobDir);
  const metadata = chromeDownload?.metadata || { ...buildTikTokMetadata(url, info),
    acquisition: "yt-dlp", selectedFormat: info.format_id || null };
  metadata.media = await require("./encoder").probeVideo(tools.ffprobePath, videoPath);
  videoPath = await renameTikTokVideo(videoPath, metadata);

  onProgress({
    stage: "download",
    progress: 19,
    message: `${metadata.accountName} pret`
  });

  return { videoPath, metadata };
}

async function getSourceVideoPath(sourceId) {
  const sourceDir = resolveSourceDir(sourceId);
  if (!sourceDir) return null;
  return findDownloadedVideo(sourceDir);
}

function toPublicSource(sourceId, sourceUrl, videoPath, stat, metadata = {}) {
  const fileName = path.basename(videoPath);
  return {
    id: sourceId,
    sourceType: "tiktok",
    sourceUrl,
    inputName: fileName,
    accountName: metadata.accountName || "TikTok",
    accountSlug: metadata.accountSlug || "tiktok",
    videoId: metadata.videoId || "",
    media: metadata.media || null,
    acquisition: metadata.acquisition || null,
    selectedFormat: metadata.selectedFormat || null,
    sizeBytes: stat.size,
    sizeMiB: Number((stat.size / 1024 / 1024).toFixed(2)),
    videoUrl: `/sources/${sourceId}/${encodeURIComponent(fileName)}`
  };
}

async function handleCreateTikTokSource(req, res) {
  // A source can still belong to a persisted browser queue after six hours.
  // Never delete downloaded media as a side effect of importing another URL.
  const body = await readJsonBody(req);
  const sourceUrl = normalizeTikTokUrl(body.url);
  const sourceId = crypto.randomUUID();
  const sourceDir = path.join(SOURCES_DIR, sourceId);
  await fs.mkdir(sourceDir, { recursive: true });

  try {
    const downloaded = await downloadTikTokVideo(sourceUrl, sourceDir, () => {});
    const stat = await fs.stat(downloaded.videoPath);
    const publicSource = toPublicSource(sourceId, sourceUrl, downloaded.videoPath, stat, downloaded.metadata);
    await writeSourceManifest(sourceDir, publicSource);
    sendJson(res, 200, {
      ok: true,
      source: publicSource
    });
  } catch (error) {
    await fs.rm(sourceDir, { recursive: true, force: true });
    throw error;
  }
}

async function readMultipartUpload(req) {
  const contentType = req.headers["content-type"] || "";
  const match = contentType.match(/boundary=(?:"([^"]+)"|([^;]+))/i);
  if (!match) {
    const error = new Error("Requete invalide.");
    error.statusCode = 400;
    throw error;
  }

  const body = await readRequestBody(req);
  const parts = parseMultipart(body, match[1] || match[2]);
  const fields = {};
  let upload = null;

  for (const part of parts) {
    if (part.filename) {
      upload = part;
    } else {
      fields[part.name] = part.content.toString("utf8");
    }
  }

  return { fields, upload };
}

function buildEncodeOptions(fields = {}) {
  const options = {};
  for (const key of ENCODE_FIELDS) {
    if (fields[key] !== undefined) options[key] = fields[key];
  }
  return options;
}

function resultMessage(result) {
  if (result.selected?.codecLabel) {
    return result.ok
      ? `Video ${result.selected.codecLabel} prete.`
      : `Video ${result.selected.codecLabel} prete, au-dessus de la taille visee.`;
  }
  if (result.format === "mp4") return "MP4 pour Luma pret.";
  if (result.targetMiB === UNLIMITED_TARGET) return "GIF genere sans limite de taille.";
  return result.ok
    ? "GIF genere sous la limite."
    : "Aucun profil teste ne passe sous la limite. Le meilleur essai est fourni.";
}

function getFieldsFromJsonBody(body) {
  const rawFields = body && typeof body.fields === "object" && body.fields !== null ? body.fields : body;
  const studioFields = {};
  for (const key of ENCODE_FIELDS) {
    if (rawFields[key] !== undefined && typeof rawFields[key] !== "object") studioFields[key] = rawFields[key];
  }
  return {
    ...studioFields,
    afterConvert: lumaBridge.normalizeAfterConvert(rawFields.afterConvert),
    targetMiB: normalizeTargetMiB(rawFields.targetMiB),
    outputFormat: normalizeOutputFormat(rawFields.outputFormat),
    maxFps: rawFields.maxFps,
    priority: rawFields.priority,
    fitMode: rawFields.fitMode,
    allowScaleDown: rawFields.allowScaleDown,
    engine: rawFields.engine,
    enhancement: rawFields.enhancement,
    aiModel: rawFields.aiModel,
    timing: rawFields.timing,
    startTime: rawFields.startTime,
    endTime: rawFields.endTime,
    cropZoom: rawFields.cropZoom,
    cropX: rawFields.cropX,
    cropY: rawFields.cropY,
    exportLabel: rawFields.exportLabel,
    batchId: rawFields.batchId,
    batchName: rawFields.batchName,
    batchStartedAt: rawFields.batchStartedAt,
    queueNumber: rawFields.queueNumber,
    queuePosition: rawFields.queuePosition,
    batchSize: rawFields.batchSize,
    queueName: rawFields.queueName,
    lumaName: rawFields.lumaName
  };
}

function buildOutputBaseName(inputName, fields = {}, job = {}) {
  const sourceBase = fields.queueName || job.accountSlug || path.parse(inputName || "kraken").name;
  const comment = sanitizeNamePart(fields.exportLabel, "");
  return [sanitizeNamePart(sourceBase, "kraken"), comment].filter(Boolean).join("-");
}

async function handleCreateJob(req, res) {
  pruneOldJobs();
  const { fields, upload } = await readMultipartUpload(req);

  if (!upload || upload.content.length === 0) {
    sendJson(res, 400, { ok: false, error: "Aucun MP4 recu." });
    return;
  }

  const jobId = crypto.randomUUID();
  const jobDir = path.join(JOBS_DIR, jobId);
  await fs.mkdir(jobDir, { recursive: true });

  const inputName = sanitizeFileName(upload.filename);
  const inputPath = path.join(jobDir, inputName);
  await fs.writeFile(inputPath, upload.content);

  const job = createJobRecord({
    jobId,
    jobDir,
    fields,
    message: "Fichier recu",
    inputName,
    inputPath,
    sourceType: "file"
  });
  await registerJob(job);
  sendJson(res, 202, { ok: true, job: toPublicJob(job) });
  enqueueJob(job).catch(() => {});
}

async function handleCreateUrlJob(req, res) {
  pruneOldJobs();
  const body = await readJsonBody(req);
  const sourceUrl = normalizeTikTokUrl(body.url);
  const fields = getFieldsFromJsonBody(body);
  const accountSlug = sanitizeNamePart(extractTikTokAccountFromUrl(sourceUrl), "");
  const jobId = crypto.randomUUID();
  const jobDir = path.join(JOBS_DIR, jobId);
  await fs.mkdir(jobDir, { recursive: true });

  const job = createJobRecord({
    jobId,
    jobDir,
    fields,
    message: "Lien TikTok recu",
    inputName: "TikTok",
    sourceType: "tiktok",
    sourceUrl,
    accountName: accountSlug ? displayAccountName(accountSlug) : null,
    accountSlug: accountSlug || null
  });
  await registerJob(job);
  sendJson(res, 202, { ok: true, job: toPublicJob(job) });
  enqueueJob(job).catch(() => {});
}

async function handleCreateSourceJob(req, res) {
  pruneOldJobs();
  const body = await readJsonBody(req);
  const fields = getFieldsFromJsonBody(body);
  const sourceId = String(body.sourceId || "");
  const sourcePath = await getSourceVideoPath(sourceId);
  const sourceManifest = await readSourceManifest(sourceId);
  if (!sourcePath) {
    sendJson(res, 404, { ok: false, error: "Source TikTok introuvable. Ajoute a nouveau le lien." });
    return;
  }

  const jobId = crypto.randomUUID();
  const jobDir = path.join(JOBS_DIR, jobId);
  await fs.mkdir(jobDir, { recursive: true });

  const inputName = sanitizeFileName(path.basename(sourcePath));
  const inputPath = path.join(jobDir, inputName);
  await fs.copyFile(sourcePath, inputPath);

  const job = createJobRecord({
    jobId,
    jobDir,
    fields,
    message: sourceManifest.sourceType === "luma" ? "Source Luma prete" : "Source TikTok prete",
    inputName,
    inputPath,
    sourceType: sourceManifest.sourceType === "luma" ? "luma" : "tiktok",
    origin: sourceManifest.origin || null,
    sourceUrl: body.sourceUrl || sourceManifest.sourceUrl || null,
    sourceId,
    accountName: body.accountName || sourceManifest.accountName || null,
    accountSlug: body.accountSlug || sourceManifest.accountSlug || null
  });
  await registerJob(job);
  sendJson(res, 202, { ok: true, job: toPublicJob(job) });
  enqueueJob(job).catch(() => {});
}

// Champs communs d'une conversion ; chaque route ne précise que sa source.
function createJobRecord({ jobId, jobDir, fields, message, batch = getBatchMetadata(fields), ...source }) {
  const now = new Date().toISOString();
  return {
    id: jobId,
    status: "queued",
    ok: false,
    progress: 1,
    stage: "queued",
    message,
    inputName: null,
    inputPath: null,
    sourceType: "file",
    sourceUrl: null,
    ...source,
    ...batch,
    jobDir,
    targetMiB: normalizeTargetMiB(fields.targetMiB),
    outputFormat: normalizeOutputFormat(fields.outputFormat),
    engine: fields.engine || "auto",
    enhancement: fields.enhancement || "off",
    currentAttempt: 0,
    totalAttempts: 0,
    durationSeconds: null,
    attempts: [],
    selected: null,
    downloadUrl: null,
    outputName: null,
    error: null,
    tools: null,
    fields,
    startedAt: now,
    updatedAt: now,
    completedAt: null
  };
}

async function registerJob(job) {
  jobs.set(job.id, job);
  await writeJobManifest(job);
}

// Une seule conversion à la fois : l'IA et l'encodage occupent déjà toute la
// carte graphique et le processeur. Les suivantes, dossier surveillé compris,
// attendent leur tour dans l'ordre d'arrivée.
const jobRunner = { active: null, waiting: [] };

function refreshWaitingMessages() {
  jobRunner.waiting.forEach((entry, index) => {
    const ahead = index + (jobRunner.active ? 1 : 0);
    updateJob(entry.job, {
      message: ahead
        ? `En attente : ${ahead} conversion${ahead > 1 ? "s" : ""} avant celle-ci`
        : "Demarrage imminent"
    });
  });
}

function enqueueJob(job) {
  job.abortController = new AbortController();
  const done = new Promise((resolve, reject) => {
    jobRunner.waiting.push({ job, resolve, reject });
  });
  refreshWaitingMessages();
  pumpJobRunner();
  return done;
}

function pumpJobRunner() {
  // KGO s'arrête : rien de neuf ne démarre, les fiches en attente seront lues
  // « Interrompue » au prochain lancement.
  if (shuttingDown || jobRunner.active || !jobRunner.waiting.length) return;
  const entry = jobRunner.waiting.shift();
  jobRunner.active = entry.job;
  refreshWaitingMessages();
  jobRunner.activeDone = executeJob(entry.job)
    .then(entry.resolve, entry.reject)
    .finally(() => {
      jobRunner.active = null;
      jobRunner.activeDone = null;
      pumpJobRunner();
    });
}

function markJobStopped(job, error) {
  const completedAt = new Date().toISOString();
  if (!error || error.cancelled) {
    updateJob(job, {
      status: "cancelled",
      progress: 100,
      stage: "cancelled",
      message: "Conversion annulee",
      error: null,
      completedAt
    });
    return;
  }
  updateJob(job, {
    status: "error",
    progress: 100,
    stage: "error",
    message: "Conversion arretee",
    error: error.message || "Erreur inconnue.",
    completedAt
  });
}

async function executeJob(job) {
  const signal = job.abortController?.signal || null;
  try {
    await jobContext.runWithSignal(signal, () => runJob(job));
  } catch (error) {
    // Arrêt de KGO : la fiche reste « en cours » sur le disque et sera lue
    // « Interrompue » au prochain démarrage, comme après une coupure.
    if (shuttingDown) throw error;
    const stopped = signal?.aborted ? jobContext.cancelledError() : error;
    markJobStopped(job, stopped);
    if (stopped.cancelled) await removeJobIntermediates(job);
    await writeJobManifest(job);
    throw stopped;
  }
  return job;
}

// Une conversion annulée ne garde que sa source et sa fiche : essais GIF,
// images de l'IA et de RIFE partent tout de suite.
async function removeJobIntermediates(job) {
  const jobDir = resolveJobDir(job.id);
  if (!jobDir) return;
  for (const name of ["output", "enhancement", "interpolation", "studio"]) {
    await fs.rm(path.join(jobDir, name), { recursive: true, force: true }).catch(() => {});
  }
}

// Annule une conversion : retirée de l'attente, ou ses outils arrêtés.
async function cancelJob(jobId) {
  const job = jobs.get(jobId);
  if (!job) return { status: 404, error: "Conversion introuvable." };
  if (job.status !== "queued" && job.status !== "running") {
    return { status: 409, error: "Cette conversion n'est plus en cours.", job };
  }
  const waitingIndex = jobRunner.waiting.findIndex((entry) => entry.job === job);
  if (waitingIndex !== -1) {
    const [entry] = jobRunner.waiting.splice(waitingIndex, 1);
    const error = jobContext.cancelledError();
    markJobStopped(job, error);
    await writeJobManifest(job);
    entry.reject(error);
    refreshWaitingMessages();
    return { status: 200, job };
  }
  job.abortController?.abort();
  updateJob(job, { message: "Annulation en cours" });
  return { status: 202, job };
}

async function handleCancelJob(_req, res, jobId) {
  const result = await cancelJob(jobId);
  sendJson(res, result.status, result.error
    ? { ok: false, error: result.error, job: result.job ? toPublicJob(result.job) : null }
    : { ok: true, job: toPublicJob(result.job) });
}

async function runJob(job) {
  updateJob(job, {
    status: "running",
    stage: "preparation",
    progress: 2,
    message: "Preparation de la conversion"
  });

  const fields = job.fields;
  if (job.sourceType === "tiktok" && !job.inputPath) {
    const downloaded = await downloadTikTokVideo(job.sourceUrl, job.jobDir, (event) => applyProgress(job, event));
    updateJob(job, {
      inputPath: downloaded.videoPath,
      inputName: path.basename(downloaded.videoPath),
      accountName: downloaded.metadata.accountName,
      accountSlug: downloaded.metadata.accountSlug,
      stage: "preparation",
      progress: 20,
      message: "Preparation de la conversion"
    });
    await writeJobManifest(job);
  }

  const result = await optimizeGif(job.inputPath, job.jobDir, {
    ...buildEncodeOptions(fields),
    outputBaseName: buildOutputBaseName(job.inputName, fields, job),
    onProgress: (event) => {
      if (job.sourceType === "tiktok") {
        applyProgress(job, {
          ...event,
          progress: 20 + (Number(event.progress || 0) * 0.8)
        });
        return;
      }
      applyProgress(job, event);
    }
  });
  jobContext.throwIfCancelled();

  const afterConvert = lumaBridge.normalizeAfterConvert(fields.afterConvert);
  if (afterConvert !== "none") {
    // Avant « termine » : l'interface affiche le résultat de Luma avec la conversion.
    updateJob(job, {
      stage: "luma",
      progress: 99,
      message: afterConvert === "add" ? "Envoi a Luma" : "Envoi a Luma et creation de la scene",
      outputName: result.outputName
    });
    try {
      const outcome = await lumaBridge.sendToLuma(result.outputPath, afterConvert, lumaContext(job));
      job.luma = lumaSuccess(outcome);
    } catch (error) {
      job.luma = error.lumaUnavailable
        ? lumaPending(afterConvert)
        : { status: "error", mode: afterConvert, message: error.message || "Luma indisponible.", at: new Date().toISOString() };
    }
  }

  updateJob(job, {
    status: "complete",
    ok: result.ok,
    progress: 100,
    stage: result.ok ? "complete" : "warning",
    message: resultMessage(result),
    downloadUrl: `/downloads/${job.id}/${encodeURIComponent(result.outputName)}`,
    outputName: result.outputName,
    selected: result.selected,
    durationSeconds: result.durationSeconds,
    attempts: result.attempts,
    tools: result.tools,
    completedAt: new Date().toISOString()
  });
  await writeJobManifest(job);
}

async function handleDownload(req, res, url) {
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length !== 3 || parts[0] !== "downloads") {
    sendText(res, 404, "Not found");
    return;
  }

  const jobId = parts[1];
  const fileName = safeDecode(parts[2]);
  const jobDir = resolveJobDir(jobId);
  if (!jobDir || fileName === null || !/^[\w.\-]+$/.test(fileName)) {
    sendText(res, 403, "Forbidden");
    return;
  }

  const outputDir = path.join(jobDir, "output");
  const filePath = path.resolve(outputDir, fileName);
  if (!filePath.startsWith(`${outputDir}${path.sep}`)) {
    sendText(res, 403, "Forbidden");
    return;
  }

  if ([".mp4", ".webm", ".mkv", ".mov"].includes(path.extname(filePath).toLowerCase())) {
    // Apercu <video> : lecture en boucle et deplacement exigent les requetes Range.
    await serveVideoFile(req, res, filePath);
    return;
  }

  try {
    const stat = await fs.stat(filePath);
    res.writeHead(200, {
      "content-type": MIME_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "content-length": stat.size,
      "content-disposition": `attachment; filename="${fileName}"`
    });
    fsSync.createReadStream(filePath).pipe(res);
  } catch {
    sendText(res, 404, "Not found");
  }
}

// Première plage d'un en-tête Range, bornée au fichier. « bytes=-500 » désigne
// les 500 derniers octets (plage suffixe), pas les 501 premiers.
function parseRangeHeader(header, size) {
  const match = String(header || "").match(/^bytes=(\d*)-(\d*)/);
  if (!match || (!match[1] && !match[2]) || size <= 0) return null;
  let start;
  let end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return null;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : size - 1;
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size) return null;
  return { start, end: Math.min(end, size - 1) };
}

async function serveVideoFile(req, res, filePath) {
  try {
    const stat = await fs.stat(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const range = req.headers.range;

    if (range) {
      const parsed = parseRangeHeader(range, stat.size);
      if (!parsed) {
        res.writeHead(416, { "content-range": `bytes */${stat.size}` });
        res.end();
        return;
      }

      const { start, end: safeEnd } = parsed;
      res.writeHead(206, {
        "content-type": contentType,
        "accept-ranges": "bytes",
        "content-range": `bytes ${start}-${safeEnd}/${stat.size}`,
        "content-length": safeEnd - start + 1
      });
      fsSync.createReadStream(filePath, { start, end: safeEnd }).pipe(res);
      return;
    }

    res.writeHead(200, {
      "content-type": contentType,
      "accept-ranges": "bytes",
      "content-length": stat.size
    });
    fsSync.createReadStream(filePath).pipe(res);
  } catch {
    sendText(res, 404, "Not found");
  }
}

async function handleSourceVideo(req, res, url) {
  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length !== 3 || parts[0] !== "sources") {
    sendText(res, 404, "Not found");
    return;
  }

  const sourceId = parts[1];
  const fileName = safeDecode(parts[2]);
  const sourceDir = resolveSourceDir(sourceId);
  if (!sourceDir || fileName === null || !/^[\w.\-]+$/.test(fileName)) {
    sendText(res, 403, "Forbidden");
    return;
  }

  const filePath = path.resolve(sourceDir, fileName);
  if (!filePath.startsWith(`${sourceDir}${path.sep}`)) {
    sendText(res, 403, "Forbidden");
    return;
  }

  await serveVideoFile(req, res, filePath);
}


// ---------------------------------------------------------------- KGO 1.0

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);
// Kuro appelle KGO depuis son service worker (identifiant non fixé, extension décompressée).
const EXTENSION_ORIGIN_PATTERN = /^chrome-extension:\/\/[a-p]{32}$/;
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function isOwnOrigin(origin, port = PORT) {
  return origin === `http://localhost:${port}` || origin === `http://127.0.0.1:${port}`;
}

function isLocalHost(host, port) {
  try {
    const parsed = new URL(`http://${host}`);
    return LOCAL_HOSTNAMES.has(parsed.hostname) && parsed.port === String(port);
  } catch {
    return false;
  }
}

// Toute l'API : un en-tête Host étranger (rebinding DNS) est refusé, et une page
// web d'une autre origine ne peut rien modifier, même par une requête « simple »
// (formulaire, text/plain) qui échappe au contrôle CORS.
function rejectUntrustedRequest(req, res) {
  const port = req.socket.localPort;
  const host = req.headers.host;
  if (host && !isLocalHost(host, port)) {
    sendJson(res, 403, { ok: false, error: "Hote non local refuse." });
    return true;
  }
  const origin = req.headers.origin;
  if (!SAFE_METHODS.has(req.method) && origin && !isOwnOrigin(origin, port) && !EXTENSION_ORIGIN_PATTERN.test(origin)) {
    sendJson(res, 403, { ok: false, error: "Requete d'une autre origine refusee." });
    return true;
  }
  return false;
}

// Une page web ouverte dans le navigateur ne peut pas déposer de chemin local :
// en-tête Origin étranger refusé, JSON exigé (une requête « simple » ne passe pas).
function rejectForeignRequest(req, res) {
  const origin = req.headers.origin;
  if (origin && !isOwnOrigin(origin, req.socket.localPort)) {
    sendJson(res, 403, { ok: false, error: "Requete d'une autre origine refusee." });
    return true;
  }
  if (!String(req.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
    sendJson(res, 415, { ok: false, error: "Content-Type doit etre application/json." });
    return true;
  }
  return false;
}

async function normalizeInboxFile(body) {
  const rawPath = String(body?.path || "").trim();
  if (!rawPath || !path.isAbsolute(rawPath) || !INBOX_FILE_PATTERN.test(rawPath)) {
    const error = new Error("Indique le chemin absolu d'une video ou d'un GIF.");
    error.statusCode = 400;
    throw error;
  }
  const resolved = path.resolve(rawPath);
  const stat = await fs.stat(resolved).catch(() => null);
  if (!stat?.isFile()) {
    const error = new Error("Fichier introuvable.");
    error.statusCode = 404;
    throw error;
  }
  if (stat.size > MAX_TIKTOK_BYTES) {
    const error = new Error("Fichier trop lourd pour KGO.");
    error.statusCode = 413;
    throw error;
  }
  const origin = body?.origin && typeof body.origin === "object" ? body.origin : {};
  return {
    id: crypto.randomUUID(),
    sourceType: "file",
    path: resolved,
    name: normalizeInboxText(body?.name || path.parse(resolved).name, 120) || "Video",
    origin: normalizeInboxText(origin.app, 40) || "local",
    originMediaId: normalizeInboxText(origin.media_id, 64),
    sizeBytes: stat.size,
    receivedAt: new Date().toISOString()
  };
}

async function handleAddFileToInbox(req, res) {
  if (rejectForeignRequest(req, res)) return;
  const entry = await normalizeInboxFile(await readJsonBody(req));
  const result = await mutateInbox(async (items) => {
    const existing = items.find((item) => item.path && item.path.toLowerCase() === entry.path.toLowerCase());
    if (existing) return { items, value: { item: existing, duplicate: true } };
    return { items: [...items, entry].slice(-100), value: { item: entry, duplicate: false } };
  });
  sendJson(res, result.duplicate ? 200 : 201, { ok: true, ...result });
}

// Copie la vidéo reçue dans les sources de KGO (convertie en MP4 si l'aperçu du
// navigateur ne sait pas la lire) : le fichier d'origine n'est jamais modifié.
async function handleCreateInboxSource(_req, res, inboxId) {
  const entry = (await readInbox()).find((item) => item.id === inboxId && item.path);
  if (!entry) {
    sendJson(res, 404, { ok: false, error: "Entree de boite d'entree introuvable." });
    return;
  }
  const stat = await fs.stat(entry.path).catch(() => null);
  if (!stat?.isFile()) {
    sendJson(res, 404, { ok: false, error: "Le fichier envoye n'existe plus." });
    return;
  }
  const sourceId = crypto.randomUUID();
  const sourceDir = path.join(SOURCES_DIR, sourceId);
  await fs.mkdir(sourceDir, { recursive: true });
  try {
    const baseName = sanitizeNamePart(entry.name, "video");
    let videoPath;
    if (TRANSCODE_PATTERN.test(entry.path)) {
      const tools = await getToolStatus();
      if (!tools.ffmpeg) throw new Error("FFmpeg est introuvable : impossible de preparer cette source.");
      videoPath = path.join(sourceDir, `${baseName}.mp4`);
      await runTool(tools.ffmpegPath, [
        // -progress : sortie régulière, que le délai d'inactivité de runTool surveille.
        "-hide_banner", "-loglevel", "error", "-nostats", "-progress", "pipe:1", "-y", "-i", entry.path,
        "-vf", "scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-preset", "medium", "-crf", "10",
        "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", videoPath
      ]);
    } else {
      videoPath = path.join(sourceDir, `${baseName}${path.extname(entry.path).toLowerCase()}`);
      await fs.copyFile(entry.path, videoPath);
    }
    const videoStat = await fs.stat(videoPath);
    const source = {
      ...toPublicSource(sourceId, null, videoPath, videoStat, {
        accountName: entry.origin === "luma" ? "Luma" : "Fichier",
        accountSlug: baseName
      }),
      sourceType: entry.origin === "luma" ? "luma" : "file-inbox",
      name: entry.name,
      origin: { app: entry.origin, media_id: entry.originMediaId || null }
    };
    await writeSourceManifest(sourceDir, source);
    sendJson(res, 200, { ok: true, source });
  } catch (error) {
    await fs.rm(sourceDir, { recursive: true, force: true });
    throw error;
  }
}

// Refait une source a partir d'une conversion de l'historique (comparaison des IA).
async function handleCreateJobSource(_req, res, jobId) {
  const job = jobs.get(jobId) || await findHistoryJob(jobId);
  const inputPath = resolveJobInput(job);
  const stat = inputPath ? await fs.stat(inputPath).catch(() => null) : null;
  if (!stat?.isFile()) {
    sendJson(res, 404, { ok: false, error: "La video source de cette conversion n'existe plus." });
    return;
  }
  const sourceId = crypto.randomUUID();
  const sourceDir = path.join(SOURCES_DIR, sourceId);
  await fs.mkdir(sourceDir, { recursive: true });
  try {
    const videoPath = path.join(sourceDir, path.basename(inputPath));
    await fs.copyFile(inputPath, videoPath);
    const source = {
      ...toPublicSource(sourceId, job.sourceUrl || null, videoPath, stat, {
        accountName: job.accountName || "Historique",
        accountSlug: job.accountSlug || "historique"
      }),
      sourceType: job.sourceType === "tiktok" ? "tiktok" : "history",
      name: job.queueName || job.accountName || job.inputName
    };
    await writeSourceManifest(sourceDir, source);
    sendJson(res, 200, { ok: true, source });
  } catch (error) {
    await fs.rm(sourceDir, { recursive: true, force: true });
    throw error;
  }
}

async function listDirectoryEntries(root) {
  try {
    return (await fs.readdir(root, { withFileTypes: true })).filter((entry) => entry.isDirectory() && isSafeJobId(entry.name));
  } catch {
    return [];
  }
}

async function handleStorage(_req, res) {
  const jobEntries = await listDirectoryEntries(JOBS_DIR);
  const sourceEntries = await listDirectoryEntries(SOURCES_DIR);
  let jobsBytes = 0;
  for (const entry of jobEntries) jobsBytes += await getDirectorySize(path.join(JOBS_DIR, entry.name));
  let sourcesBytes = 0;
  for (const entry of sourceEntries) sourcesBytes += await getDirectorySize(path.join(SOURCES_DIR, entry.name));
  sendJson(res, 200, {
    ok: true,
    jobs: { count: jobEntries.length, bytes: jobsBytes },
    sources: { count: sourceEntries.length, bytes: sourcesBytes }
  });
}

async function handleDeleteJob(_req, res, jobId) {
  const job = jobs.get(jobId);
  if (job && (job.status === "running" || job.status === "queued")) {
    sendJson(res, 409, { ok: false, error: "Cette conversion est en cours." });
    return;
  }
  const jobDir = resolveJobDir(jobId);
  if (!jobDir) {
    sendJson(res, 400, { ok: false, error: "Identifiant invalide." });
    return;
  }
  const freedBytes = await getDirectorySize(jobDir);
  await fs.rm(jobDir, { recursive: true, force: true });
  jobs.delete(jobId);
  sendJson(res, 200, { ok: true, freedBytes, freedMiB: Number((freedBytes / 1024 / 1024).toFixed(2)) });
}

// Sources téléchargées ou reçues : supprimées après N jours, sauf celles que la
// file du navigateur utilise encore (liste « keep » envoyée par l'interface).
async function cleanupSources({ olderThanDays = 7, keep = [] } = {}) {
  const limit = Date.now() - Math.max(0, Number(olderThanDays) || 0) * 24 * 60 * 60 * 1000;
  const kept = new Set((Array.isArray(keep) ? keep : []).map(String));
  let deleted = 0;
  let freedBytes = 0;
  for (const entry of await listDirectoryEntries(SOURCES_DIR)) {
    if (kept.has(entry.name)) continue;
    const sourceDir = path.join(SOURCES_DIR, entry.name);
    const stat = await fs.stat(sourceDir).catch(() => null);
    if (!stat || stat.mtimeMs > limit) continue;
    freedBytes += await getDirectorySize(sourceDir);
    await fs.rm(sourceDir, { recursive: true, force: true });
    deleted += 1;
  }
  return { deleted, freedBytes };
}

async function handleCleanupSources(req, res) {
  const body = await readJsonBody(req);
  const result = await cleanupSources(body);
  sendJson(res, 200, { ok: true, ...result, freedMiB: Number((result.freedBytes / 1024 / 1024).toFixed(2)) });
}

// Conversion lancée par le serveur lui-même (dossier surveillé) : même chemin
// qu'une entrée de la file, visible dans l'historique.
async function createLocalFileJob(filePath, rawFields = {}, meta = {}) {
  const fields = getFieldsFromJsonBody({ fields: rawFields });
  const jobId = crypto.randomUUID();
  const jobDir = path.join(JOBS_DIR, jobId);
  await fs.mkdir(jobDir, { recursive: true });
  const inputName = sanitizeFileName(path.basename(filePath));
  const inputPath = path.join(jobDir, inputName);
  await fs.copyFile(filePath, inputPath);
  const startedAt = new Date().toISOString();
  const queueName = fields.queueName || path.parse(filePath).name;
  const job = createJobRecord({
    jobId,
    jobDir,
    fields: { ...fields, queueName },
    message: meta.message || "Fichier recu",
    inputName,
    inputPath,
    sourceType: "file",
    origin: meta.origin || null,
    batch: getBatchMetadata({
      ...fields,
      queueName,
      batchName: meta.batchName || null,
      batchStartedAt: startedAt
    })
  });
  await registerJob(job);
  // Attend son tour derrière les conversions de l'interface, puis la sienne.
  return enqueueJob(job);
}

const folderWatcher = new FolderWatcher({
  statePath: WATCH_FILE,
  convert: async (filePath, fields) => {
    const job = await createLocalFileJob(filePath, fields, {
      batchName: "Dossier surveille",
      message: "Depose dans le dossier surveille",
      origin: { app: "watch-folder" }
    });
    return { id: job.id, message: job.luma?.message || job.message };
  }
});

async function handleGetWatch(_req, res) {
  sendJson(res, 200, { ok: true, watch: folderWatcher.publicState() });
}

async function handleSaveWatch(req, res) {
  const body = await readJsonBody(req);
  const watch = await folderWatcher.configure({
    enabled: body.enabled === true,
    folder: body.folder,
    fields: body.fields && typeof body.fields === "object" ? body.fields : undefined
  });
  sendJson(res, 200, { ok: true, watch });
}

async function requestHandler(req, res) {
  try {
    if (rejectUntrustedRequest(req, res)) return;
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

    if (req.method === "GET" && url.pathname === "/api/status") {
      sendJson(res, 200, { ok: true, appVersion: APP_VERSION, tools: await getToolStatus() });
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/config") {
      await handleGetConfig(req, res);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/config") {
      await handleSaveConfig(req, res);
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/tools/ytdlp") {
      await handleGetYtdlp(req, res);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/tools/ytdlp/update") {
      await handleUpdateYtdlp(req, res);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/jobs") {
      await handleCreateJob(req, res);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/jobs/url") {
      await handleCreateUrlJob(req, res);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/jobs/source") {
      await handleCreateSourceJob(req, res);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/sources/tiktok") {
      await handleCreateTikTokSource(req, res);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/inbox/tiktok") {
      await handleAddTikTokToInbox(req, res);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/search/tiktok") {
      await handleTikTokSearch(req, res);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/inbox/file") {
      await handleAddFileToInbox(req, res);
      return;
    }

    const jobSourceMatch = url.pathname.match(/^\/api\/sources\/job\/([\w-]+)$/);
    if (req.method === "POST" && jobSourceMatch) {
      await handleCreateJobSource(req, res, jobSourceMatch[1]);
      return;
    }

    const inboxSourceMatch = url.pathname.match(/^\/api\/sources\/inbox\/([\w-]+)$/);
    if (req.method === "POST" && inboxSourceMatch) {
      await handleCreateInboxSource(req, res, inboxSourceMatch[1]);
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/luma/status") {
      await handleLumaStatus(req, res);
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/storage") {
      await handleStorage(req, res);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/sources/cleanup") {
      await handleCleanupSources(req, res);
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/watch") {
      await handleGetWatch(req, res);
      return;
    }

    if (req.method === "POST" && url.pathname === "/api/watch") {
      await handleSaveWatch(req, res);
      return;
    }

    const cancelJobMatch = url.pathname.match(/^\/api\/jobs\/([\w-]+)\/cancel$/);
    if (req.method === "POST" && cancelJobMatch) {
      await handleCancelJob(req, res, cancelJobMatch[1]);
      return;
    }

    const revealJobMatch = url.pathname.match(/^\/api\/jobs\/([\w-]+)\/reveal$/);
    if (req.method === "POST" && revealJobMatch) {
      await handleRevealJob(req, res, revealJobMatch[1]);
      return;
    }

    const deleteJobMatch = url.pathname.match(/^\/api\/jobs\/([\w-]+)$/);
    if (req.method === "DELETE" && deleteJobMatch) {
      await handleDeleteJob(req, res, deleteJobMatch[1]);
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/inbox") {
      await handleListInbox(req, res);
      return;
    }

    const inboxMatch = url.pathname.match(/^\/api\/inbox\/([\w-]+)$/);
    if (req.method === "DELETE" && inboxMatch) {
      await handleDeleteInboxItem(req, res, inboxMatch[1]);
      return;
    }

    if (req.method === "GET" && url.pathname === "/api/jobs") {
      await handleListJobs(req, res);
      return;
    }

    if (req.method === "DELETE" && url.pathname === "/api/jobs") {
      await handleCleanup(req, res);
      return;
    }

    const lumaImportMatch = url.pathname.match(/^\/api\/jobs\/([\w-]+)\/luma$/);
    if (req.method === "POST" && lumaImportMatch) {
      await handleAddJobToLuma(req, res, lumaImportMatch[1]);
      return;
    }

    const inputMatch = url.pathname.match(/^\/api\/jobs\/([\w-]+)\/input$/);
    if (req.method === "GET" && inputMatch) {
      await handleJobInput(req, res, inputMatch[1]);
      return;
    }

    if (req.method === "GET" && url.pathname.startsWith("/api/jobs/")) {
      const jobId = url.pathname.split("/").pop();
      const job = jobs.get(jobId);
      if (!job) {
        sendJson(res, 404, { ok: false, error: "Conversion introuvable." });
        return;
      }
      sendJson(res, 200, { ok: true, job: toPublicJob(job) });
      return;
    }


    if (req.method === "GET" && url.pathname.startsWith("/downloads/")) {
      await handleDownload(req, res, url);
      return;
    }

    if (req.method === "GET" && url.pathname.startsWith("/sources/")) {
      await handleSourceVideo(req, res, url);
      return;
    }

    if (req.method === "GET" || req.method === "HEAD") {
      await serveStatic(req, res, url);
      return;
    }

    sendText(res, 405, "Method not allowed");
  } catch (error) {
    sendJson(res, error.statusCode || 500, {
      ok: false,
      error: error.message || "Erreur inconnue."
    });
  }
}

// Fichiers temporaires d'écriture atomique (job.json, inbox.json, watch.json)
// laissés par un KGO coupé en pleine écriture : <nom>.json.<pid>[.<uuid>].tmp.
const STALE_TEMP_PATTERN = /\.json\.(\d+)(?:\.[0-9a-f-]{36})?\.tmp$/i;

function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

async function removeStaleTempFiles() {
  const dirs = new Set([DATA_DIR, path.dirname(INBOX_FILE), path.dirname(WATCH_FILE)]);
  try {
    for (const entry of await fs.readdir(JOBS_DIR, { withFileTypes: true })) {
      if (entry.isDirectory()) dirs.add(path.join(JOBS_DIR, entry.name));
    }
  } catch {
    // Pas encore de conversions.
  }
  let removed = 0;
  for (const dir of dirs) {
    let names;
    try {
      names = await fs.readdir(dir);
    } catch {
      continue;
    }
    for (const name of names) {
      const match = STALE_TEMP_PATTERN.exec(name);
      if (!match) continue;
      const pid = Number(match[1]);
      // Un autre KGO encore ouvert peut être en train d'écrire ce fichier.
      if (pid === process.pid || isProcessAlive(pid)) continue;
      await fs.rm(path.join(dir, name), { force: true }).catch(() => {});
      removed += 1;
    }
  }
  return removed;
}

// Arrêt de KGO (Ctrl+C, fenêtre fermée, erreur fatale) : les outils de la
// conversion en cours sont arrêtés avec tout ce qu'ils ont lancé, au lieu de
// continuer sans personne pour les attendre.
let shuttingDown = false;
const SHUTDOWN_GRACE_MS = 4000;

async function stopForShutdown() {
  shuttingDown = true;
  const active = jobRunner.active;
  if (!active) return;
  active.abortController?.abort();
  await Promise.race([
    (jobRunner.activeDone || Promise.resolve()).catch(() => {}),
    new Promise((resolve) => setTimeout(resolve, SHUTDOWN_GRACE_MS).unref())
  ]);
}

function installShutdownHandlers() {
  let exiting = false;
  const exit = (code) => {
    if (exiting) return;
    exiting = true;
    stopForShutdown().finally(() => process.exit(code));
  };
  for (const signal of ["SIGINT", "SIGTERM", "SIGBREAK", "SIGHUP"]) {
    process.on(signal, () => exit(0));
  }
  process.on("uncaughtException", (error) => {
    console.error("Erreur fatale :", error);
    exit(1);
  });
  // Une promesse rejetée oubliée ne doit pas couper le serveur : elle est notée.
  process.on("unhandledRejection", (reason) => {
    console.error("Promesse rejetée non gérée :", reason);
  });
}

async function main() {
  await fs.mkdir(JOBS_DIR, { recursive: true });
  await fs.mkdir(SOURCES_DIR, { recursive: true });
  installShutdownHandlers();
  const removedTemps = await removeStaleTempFiles();
  if (removedTemps) console.log(`Fichiers temporaires orphelins supprimés : ${removedTemps}`);
  await folderWatcher.load();
  setInterval(() => retryPendingLumaSends().catch(() => {}), LUMA_RETRY_INTERVAL_MS).unref();
  retryPendingLumaSends().catch(() => {});
  const server = http.createServer(requestHandler);
  server.listen(PORT, "127.0.0.1", () => {
    console.log(`Kraken GIF Optimizer: http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = {
  buildEncodeOptions,
  cancelJob,
  cleanupSources,
  createLocalFileJob,
  enqueueJob,
  jobs,
  parseRangeHeader,
  readRequestBody,
  removeStaleTempFiles,
  reviveInterruptedManifest,
  stopForShutdown,
  setRevealLauncher,
  toSavedFields,
  folderWatcher,
  getFieldsFromJsonBody,
  lumaContext,
  normalizeInboxFile,
  resultMessage,
  matchesTikTokDuration,
  findCachedTikTokVideos,
  buildTikTokDownloadArgs,
  handleAddTikTokToInbox,
  handleDeleteInboxItem,
  handleListInbox,
  getBatchMetadata,
  normalizeBatchId,
  normalizeBatchStartedAt,
  normalizeInboxEntry,
  normalizeTargetMiB,
  normalizeTikTokUrl,
  parseTikTokSearchResults,
  readInbox,
  retryPendingLumaSends,
  findChromeExecutable,
  runChromeHeadless,
  requestHandler
};

