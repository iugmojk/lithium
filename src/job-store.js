// Registre des conversions en mémoire, fiches job.json et historique, et
// fichiers d'une conversion (source, résultat, ouverture dans l'Explorateur).
const { execFile, spawn } = require("child_process");
const { promisify } = require("util");
const fs = require("fs/promises");
const fsSync = require("fs");
const os = require("os");
const path = require("path");
const { findExecutable, normalizeOutputFormat } = require("./encoder");
const { findOriginalTikTokUrl, restoreHistoryTikTokUrls } = require("./history-tiktok");
const { writeJsonAtomic } = require("./json-file");
const { JOBS_DIR } = require("./constants");
const { toSavedFields } = require("./conversion-fields");
const { getDirectorySize, readJsonFile } = require("./fs-utils");
const { MIME_TYPES, safeDecode, sendJson, sendText, serveVideoFile } = require("./http-utils");
const { isSafeJobId } = require("./names");

const JOB_RETENTION_MS = 6 * 60 * 60 * 1000;
const JOB_MANIFEST = "job.json";
const execFileAsync = promisify(execFile);

const jobs = new Map();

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
    sourceUrl: findOriginalTikTokUrl(job),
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
    sourceUrl: publicJob.sourceUrl,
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

// Une conversion « en cours » dans son job.json mais absente de la mémoire du
// serveur a été interrompue par l'arrêt de KGO : elle ne finira jamais.
const INTERRUPTED_MESSAGE = "Conversion interrompue : KGO a été fermé pendant la conversion.";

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

function resolveJobDir(jobId) {
  if (!isSafeJobId(jobId)) return null;
  const jobsRoot = path.resolve(JOBS_DIR);
  const jobDir = path.resolve(JOBS_DIR, jobId);
  if (jobDir !== jobsRoot && jobDir.startsWith(`${jobsRoot}${path.sep}`)) return jobDir;
  return null;
}

async function writeJobManifest(job) {
  try {
    await fs.mkdir(job.jobDir, { recursive: true });
    await writeJsonAtomic(path.join(job.jobDir, JOB_MANIFEST), toHistoryEntry(job));
  } catch {
    // History should never stop a conversion.
  }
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
  await restoreHistoryTikTokUrls(history, resolveJobInput);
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

// GET /api/jobs/<id> : état d'une conversion suivie en mémoire.
async function handleGetJob(_req, res, url) {
  const jobId = url.pathname.split("/").pop();
  const job = jobs.get(jobId);
  if (!job) {
    sendJson(res, 404, { ok: false, error: "Conversion introuvable." });
    return;
  }
  sendJson(res, 200, { ok: true, job: toPublicJob(job) });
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
    sendJson(res, 404, { ok: false, error: "Le fichier résultat n'existe plus." });
    return;
  }
  revealLauncher(filePath);
  sendJson(res, 200, { ok: true, outputName: job.outputName });
}

function expandWindowsEnvVars(value) {
  return value.replace(/%([^%]+)%/g, (match, name) => process.env[name] ?? match);
}

async function resolveDownloadsDir() {
  if (process.env.KGO_DOWNLOADS_DIR) {
    return path.resolve(process.env.KGO_DOWNLOADS_DIR);
  }
  if (process.platform === "win32") {
    try {
      const { stdout } = await execFileAsync("reg", [
        "query",
        "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders",
        "/v",
        "{374DE290-123F-4565-9164-39C4925E467B}"
      ], { windowsHide: true, timeout: 3000 });
      const match = /REG_(?:EXPAND_)?SZ\s+(.+)/i.exec(stdout);
      if (match?.[1]) {
        const expanded = expandWindowsEnvVars(match[1].trim());
        if (expanded) return path.resolve(expanded);
      }
    } catch {
      // Fallback sur le dossier Downloads standard.
    }
  }
  return path.join(os.homedir(), "Downloads");
}

function formatBatchFolderName(dateValue) {
  const parsed = dateValue ? new Date(dateValue) : new Date();
  const date = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const pad = (value) => String(value).padStart(2, "0");
  const day = pad(date.getDate());
  const month = pad(date.getMonth() + 1);
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `File du ${day}-${month} - ${hours}h${minutes}`;
}

async function allocateUniqueDir(parentDir, baseName) {
  await fs.mkdir(parentDir, { recursive: true });
  for (let index = 1; index <= 1000; index += 1) {
    const folderName = index === 1 ? baseName : `${baseName} (${index})`;
    const folderPath = path.join(parentDir, folderName);
    try {
      await fs.mkdir(folderPath);
      return { folderName, folderPath };
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
    }
  }
  throw new Error("Impossible de créer un dossier disponible dans Téléchargements.");
}

function uniqueFileName(usedNames, fileName) {
  const lower = fileName.toLowerCase();
  if (!usedNames.has(lower)) {
    usedNames.add(lower);
    return fileName;
  }
  const parsed = path.parse(fileName);
  for (let index = 2; ; index += 1) {
    const candidate = `${parsed.name} (${index})${parsed.ext}`;
    const candidateLower = candidate.toLowerCase();
    if (!usedNames.has(candidateLower)) {
      usedNames.add(candidateLower);
      return candidate;
    }
  }
}

async function handleDownloadBatch(_req, res, batchId) {
  if (!isSafeJobId(batchId)) {
    sendJson(res, 400, { ok: false, error: "Identifiant de file invalide." });
    return;
  }
  const history = await listJobHistory();
  const batchEntries = history.filter((entry) => entry.batchId === batchId);
  batchEntries.sort((a, b) => {
    const aPosition = Number(a.queuePosition);
    const bPosition = Number(b.queuePosition);
    if (Number.isInteger(aPosition) && Number.isInteger(bPosition) && aPosition !== bPosition) {
      return aPosition - bPosition;
    }
    return (Date.parse(a.completedAt || a.updatedAt || "") || 0)
      - (Date.parse(b.completedAt || b.updatedAt || "") || 0);
  });

  const ready = [];
  for (const entry of batchEntries) {
    const filePath = resolveCompletedOutput(entry);
    const stat = filePath ? await fs.stat(filePath).catch(() => null) : null;
    if (stat?.isFile()) ready.push({ entry, filePath });
  }

  if (!ready.length) {
    sendJson(res, 404, { ok: false, error: "Aucun résultat disponible dans cette file." });
    return;
  }

  const batchDate = batchEntries[0].batchStartedAt || batchEntries[0].startedAt || batchEntries[0].completedAt;
  const downloadsDir = await resolveDownloadsDir();
  const { folderName, folderPath } = await allocateUniqueDir(downloadsDir, formatBatchFolderName(batchDate));

  const usedNames = new Set();
  const copied = [];
  for (const { entry, filePath } of ready) {
    const destName = uniqueFileName(usedNames, entry.outputName);
    await fs.copyFile(filePath, path.join(folderPath, destName));
    copied.push(destName);
  }

  sendJson(res, 200, {
    ok: true,
    folderName,
    folderPath,
    count: copied.length,
    files: copied
  });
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

async function handleJobThumbnail(_req, res, jobId) {
  const jobDir = resolveJobDir(jobId);
  if (!jobDir) return sendText(res, 404, "Not found");
  const job = jobs.get(jobId)
    || await readJsonFile(path.join(jobDir, JOB_MANIFEST))
    || await getLegacyHistoryEntry(jobId, jobDir);
  const output = resolveCompletedOutput(job);
  const stat = output && await fs.stat(output).catch(() => null);
  if (!stat?.isFile()) return sendText(res, 404, "Not found");

  try {
    const ffmpeg = await findExecutable("ffmpeg");
    if (!ffmpeg) return sendText(res, 503, "FFmpeg indisponible.");
    const { stdout } = await execFileAsync(ffmpeg, [
      "-v", "error", "-nostdin", "-threads", "1", "-i", output, "-map", "0:V:0",
      "-vf", "scale=144:144:force_original_aspect_ratio=decrease", "-filter_threads", "1",
      "-frames:v", "1", "-an", "-c:v", "png", "-threads", "1", "-f", "image2pipe", "pipe:1"
    ], { encoding: "buffer", windowsHide: true, timeout: 15000, maxBuffer: 256 * 1024 });
    if (!stdout.length) return sendText(res, 404, "Image introuvable.");
    res.writeHead(200, {
      "content-type": "image/png",
      "content-length": stdout.length,
      "cache-control": "private, max-age=3600"
    });
    res.end(stdout);
  } catch {
    sendText(res, 404, "Image introuvable.");
  }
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

module.exports = {
  JOB_MANIFEST,
  applyProgress,
  findHistoryJob,
  formatBatchFolderName,
  handleCleanup,
  handleDeleteJob,
  handleDownload,
  handleDownloadBatch,
  handleGetJob,
  handleJobInput,
  handleJobThumbnail,
  handleListJobs,
  handleRevealJob,
  jobs,
  listJobHistory,
  pruneOldJobs,
  resolveCompletedOutput,
  resolveJobDir,
  resolveJobInput,
  reviveInterruptedManifest,
  setRevealLauncher,
  toPublicJob,
  updateJob,
  writeJobManifest
};
