// Sources : vidéos téléchargées ou reçues, gardées dans sources/ pour être
// converties ensuite (TikTok, boîte d'entrée, historique), et leur nettoyage.
const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");
const { getToolStatus, runTool } = require("./encoder");
const { writeJsonAtomic } = require("./json-file");
const { SOURCES_DIR } = require("./constants");
const { getDirectorySize, listDirectoryEntries, readJsonFile } = require("./fs-utils");
const { readJsonBody, safeDecode, sendJson, sendText, serveVideoFile } = require("./http-utils");
const { INBOX_FILE_PATTERN, hasVideoSignature, readInbox } = require("./inbox");
const { findHistoryJob, jobs, resolveJobInput } = require("./job-store");
const { isSafeJobId, sanitizeNamePart } = require("./names");
const { downloadTikTokVideo, findDownloadedVideo, normalizeTikTokUrl } = require("./tiktok");

// Formats que l'aperçu <video> de Chrome ne lit pas : convertis en MP4 sans perte visible.
const TRANSCODE_PATTERN = /\.(avi|gif|webp|mkv)$/i;

function resolveSourceDir(sourceId) {
  if (!isSafeJobId(sourceId)) return null;
  const sourcesRoot = path.resolve(SOURCES_DIR);
  const sourceDir = path.resolve(SOURCES_DIR, sourceId);
  if (sourceDir !== sourcesRoot && sourceDir.startsWith(`${sourcesRoot}${path.sep}`)) return sourceDir;
  return null;
}

async function writeSourceManifest(sourceDir, source) {
  try {
    await writeJsonAtomic(path.join(sourceDir, "source.json"), source);
  } catch {
    // Source metadata is helpful, not critical.
  }
}

async function readSourceManifest(sourceId) {
  const sourceDir = resolveSourceDir(sourceId);
  if (!sourceDir) return {};
  return (await readJsonFile(path.join(sourceDir, "source.json"))) || {};
}

async function getSourceVideoPath(sourceId, inputName) {
  const sourceDir = resolveSourceDir(sourceId);
  if (!sourceDir) return null;
  if (typeof inputName === "string" && /^[\w.-]+$/.test(inputName)) {
    const filePath = path.resolve(sourceDir, inputName);
    if (path.dirname(filePath) === sourceDir) {
      const stat = await fs.stat(filePath).catch((error) => {
        if (error.code === "ENOENT") return null;
        throw error;
      });
      if (stat?.isFile()) return filePath;
    }
  }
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

// Copie la vidéo reçue dans les sources de KGO (convertie en MP4 si l'aperçu du
// navigateur ne sait pas la lire) : le fichier d'origine n'est jamais modifié.
async function handleCreateInboxSource(_req, res, inboxId) {
  const entry = (await readInbox()).find((item) => item.id === inboxId && item.path);
  if (!entry) {
    sendJson(res, 404, { ok: false, error: "Entrée de boîte d'entrée introuvable." });
    return;
  }
  const stat = await fs.stat(entry.path).catch(() => null);
  if (!stat?.isFile()) {
    sendJson(res, 404, { ok: false, error: "Le fichier envoyé n'existe plus." });
    return;
  }
  // Le fichier a pu être remplacé depuis son dépôt dans la boîte.
  if (!INBOX_FILE_PATTERN.test(entry.path) || !await hasVideoSignature(entry.path)) {
    sendJson(res, 415, { ok: false, error: "Ce fichier n'est pas une vidéo ou un GIF reconnu." });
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
      if (!tools.ffmpeg) throw new Error("FFmpeg est introuvable : impossible de préparer cette source.");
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

// Recopie la vidéo d'origine pour une nouvelle conversion ou une comparaison IA.
async function handleCreateJobSource(_req, res, jobId) {
  const job = jobs.get(jobId) || await findHistoryJob(jobId);
  const inputPath = resolveJobInput(job);
  const stat = inputPath ? await fs.stat(inputPath).catch(() => null) : null;
  if (!stat?.isFile()) {
    sendJson(res, 404, { ok: false, error: "La vidéo source de cette conversion n'existe plus." });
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

module.exports = {
  cleanupSources,
  getSourceVideoPath,
  handleCleanupSources,
  handleCreateInboxSource,
  handleCreateJobSource,
  handleCreateTikTokSource,
  handleSourceVideo,
  readSourceManifest
};
