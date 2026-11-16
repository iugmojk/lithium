// Boîte d'entrée : liens TikTok envoyés par Kuro et fichiers déposés par une
// application locale (Luma), gardés dans inbox.json.
const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");
const { readJsonPreservingCorrupt, writeJsonAtomic } = require("./json-file");
const { INBOX_FILE, MAX_TIKTOK_BYTES } = require("./constants");
const { readJsonBody, rejectForeignRequest, sendJson } = require("./http-utils");
const { isSafeJobId, normalizeInboxText } = require("./names");
const { normalizeTikTokUrl } = require("./tiktok");

// Fichiers qu'une autre application locale (Luma) peut déposer dans la boîte d'entrée.
const INBOX_FILE_PATTERN = /\.(mp4|m4v|mov|webm|mkv|avi|gif|webp)$/i;

let inboxWriteQueue = Promise.resolve();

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

// Un inbox.json abîmé est mis de côté (inbox.json.corrupt-<date>) au lieu
// d'être écrasé par la liste vide de l'écriture suivante.
async function readInbox() {
  const data = await readJsonPreservingCorrupt(INBOX_FILE);
  return Array.isArray(data?.items)
    ? data.items.filter((item) => item?.id && (item?.url || item?.path)).slice(-100)
    : [];
}

async function writeInbox(items) {
  await writeJsonAtomic(INBOX_FILE, { schemaVersion: 1, items });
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

// Signature des formats acceptés par la boîte d'entrée : un fichier renommé en
// .mp4 (document, exécutable) n'est pas copié dans les sources.
function isKnownVideoHeader(header) {
  if (header.length < 12) return false;
  const box = header.toString("ascii", 4, 8);
  if (["ftyp", "moov", "mdat", "wide", "free", "skip"].includes(box)) return true; // MP4, M4V, MOV
  if (header.readUInt32BE(0) === 0x1a45dfa3) return true; // WebM, MKV (EBML)
  const start = header.toString("ascii", 0, 6);
  if (start === "GIF87a" || start === "GIF89a") return true;
  if (header.toString("ascii", 0, 4) === "RIFF") {
    const kind = header.toString("ascii", 8, 12);
    return kind === "WEBP" || kind === "AVI ";
  }
  return false;
}

async function hasVideoSignature(filePath) {
  let handle = null;
  try {
    handle = await fs.open(filePath, "r");
    const header = Buffer.alloc(12);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    return isKnownVideoHeader(header.subarray(0, bytesRead));
  } catch {
    return false;
  } finally {
    await handle?.close().catch(() => {});
  }
}

async function normalizeInboxFile(body) {
  const rawPath = String(body?.path || "").trim();
  if (!rawPath || !path.isAbsolute(rawPath) || !INBOX_FILE_PATTERN.test(rawPath)) {
    const error = new Error("Indique le chemin absolu d'une vidéo ou d'un GIF.");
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
  if (!await hasVideoSignature(resolved)) {
    const error = new Error("Ce fichier n'est pas une vidéo ou un GIF reconnu.");
    error.statusCode = 415;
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

module.exports = {
  INBOX_FILE_PATTERN,
  handleAddFileToInbox,
  handleAddTikTokToInbox,
  handleDeleteInboxItem,
  handleListInbox,
  hasVideoSignature,
  isKnownVideoHeader,
  normalizeInboxEntry,
  normalizeInboxFile,
  readInbox
};
