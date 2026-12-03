const { createHash } = require("crypto");
const { createReadStream } = require("fs");
const fs = require("fs/promises");
const path = require("path");
const { SOURCES_DIR } = require("./constants");
const { readJsonFile } = require("./fs-utils");
const { isSafeJobId } = require("./names");
const { normalizeTikTokUrl } = require("./tiktok");

const fingerprints = new Map();

function findOriginalTikTokUrl(job) {
  for (const value of [job.sourceUrl, job.origin?.url]) {
    if (!value) continue;
    try { return normalizeTikTokUrl(value); } catch { /* Autre provenance. */ }
  }
  return null;
}

async function hashFile(filePath) {
  try {
    const hash = createHash("sha256");
    for await (const chunk of createReadStream(filePath)) hash.update(chunk);
    return hash.digest("hex");
  } catch {
    return null;
  }
}

async function fingerprint(filePath, stat) {
  stat ??= await fs.stat(filePath).catch(() => null);
  if (!stat?.isFile()) return null;
  const version = `${stat.size}:${stat.mtimeMs}:${stat.ctimeMs}`;
  const cached = fingerprints.get(filePath);
  if (cached?.version === version) return cached.hash;
  const hash = hashFile(filePath);
  fingerprints.set(filePath, { version, hash });
  if (fingerprints.size > 512) fingerprints.delete(fingerprints.keys().next().value);
  const digest = await hash;
  if (!digest && fingerprints.get(filePath)?.hash === hash) fingerprints.delete(filePath);
  return digest;
}

// Les anciennes fiches ne contiennent pas l'URL. La vidéo téléchargée a
// été copiée dans le dossier du job, ce qui permet une correspondance exacte.
async function restoreHistoryTikTokUrls(history, resolveJobInput) {
  const missing = [];
  for (const job of history) {
    const url = findOriginalTikTokUrl(job);
    if (url) job.sourceUrl = url;
    else if (job.sourceType === "tiktok" && job.inputName) missing.push(job);
  }
  if (!missing.length) return;

  const entries = await fs.readdir(SOURCES_DIR, { withFileTypes: true }).catch(() => []);
  const sourcesBySize = new Map();
  for (const entry of entries) {
    if (!entry.isDirectory() || !isSafeJobId(entry.name)) continue;
    const dir = path.join(SOURCES_DIR, entry.name);
    const source = await readJsonFile(path.join(dir, "source.json"));
    if (!source || !/^[\w-][\w.-]*$/.test(source.inputName)) continue;
    const url = findOriginalTikTokUrl(source);
    if (!url || !Number.isSafeInteger(source.sizeBytes) || source.sizeBytes <= 0) continue;
    if (!sourcesBySize.has(source.sizeBytes)) sourcesBySize.set(source.sizeBytes, []);
    sourcesBySize.get(source.sizeBytes).push({ filePath: path.join(dir, source.inputName), url });
  }

  for (const job of missing) {
    const input = resolveJobInput(job);
    const stat = input && await fs.stat(input).catch(() => null);
    const candidates = stat?.isFile() && sourcesBySize.get(stat.size);
    if (!candidates?.length) continue;
    const hash = await fingerprint(input, stat);
    if (!hash) continue;

    const matches = new Set();
    for (const candidate of candidates) {
      if (await fingerprint(candidate.filePath) === hash) matches.add(candidate.url);
    }
    if (matches.size === 1) job.sourceUrl = matches.values().next().value;
  }
}

module.exports = { findOriginalTikTokUrl, restoreHistoryTikTokUrls };
