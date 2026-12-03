// Conversions : création (envoi de fichier, lien TikTok, source, dossier
// surveillé), file d'exécution une par une, annulation et arrêt de KGO.
const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");
const { normalizeOutputFormat, optimizeGif } = require("./encoder");
const jobContext = require("./job-context");
const lumaBridge = require("./luma-bridge");
const { receiveMultipart } = require("./multipart");
const { FolderWatcher } = require("./watch-folder");
const { JOBS_DIR, MAX_UPLOAD_BYTES, WATCH_FILE } = require("./constants");
const {
  UNLIMITED_TARGET,
  buildEncodeOptions,
  getBatchMetadata,
  getFieldsFromJsonBody,
  normalizeTargetMiB
} = require("./conversion-fields");
const { readJsonBody, sendJson } = require("./http-utils");
const { lumaContext, lumaPending, lumaSuccess } = require("./job-luma");
const {
  applyProgress,
  jobs,
  pruneOldJobs,
  resolveJobDir,
  toPublicJob,
  updateJob,
  writeJobManifest
} = require("./job-store");
const { displayAccountName, sanitizeFileName, sanitizeNamePart } = require("./names");
const { getSourceVideoPath, readSourceManifest } = require("./sources");
const { downloadTikTokVideo, extractTikTokAccountFromUrl, normalizeTikTokUrl } = require("./tiktok");

function resultMessage(result) {
  if (result.selected?.codecLabel) {
    return result.ok
      ? `Vidéo ${result.selected.codecLabel} prête.`
      : `Vidéo ${result.selected.codecLabel} prête, au-dessus de la taille visée.`;
  }
  if (result.format === "mp4") return "MP4 pour Luma prêt.";
  if (result.targetMiB === UNLIMITED_TARGET) return "GIF généré sans limite de taille.";
  return result.ok
    ? "GIF généré sous la limite."
    : "Aucun profil teste ne passe sous la limite. Le meilleur essai est fourni.";
}

function buildOutputBaseName(inputName, fields = {}, job = {}) {
  const sourceBase = fields.queueName || job.accountSlug || path.parse(inputName || "kraken").name;
  const comment = sanitizeNamePart(fields.exportLabel, "");
  return [sanitizeNamePart(sourceBase, "kraken"), comment].filter(Boolean).join("-");
}

// Envois simultanés limités : chacun s'écrit sur le disque pendant sa réception.
const MAX_CONCURRENT_UPLOADS = 3;
let activeUploads = 0;

async function handleCreateJob(req, res) {
  pruneOldJobs();
  if (activeUploads >= MAX_CONCURRENT_UPLOADS) {
    req.resume();
    sendJson(res, 429, { ok: false, error: "Trop d'envois en même temps : réessaie dans un instant." });
    return;
  }

  const jobId = crypto.randomUUID();
  const jobDir = path.join(JOBS_DIR, jobId);
  let received;
  activeUploads += 1;
  try {
    // Le fichier va directement dans le dossier de la conversion, sans passer
    // par la mémoire.
    received = await receiveMultipart(req, { tempDir: jobDir, maxBytes: MAX_UPLOAD_BYTES });
  } catch (error) {
    await fs.rm(jobDir, { recursive: true, force: true }).catch(() => {});
    throw error;
  } finally {
    activeUploads -= 1;
  }
  const { fields, file: upload } = received;

  if (!upload || upload.size === 0) {
    await fs.rm(jobDir, { recursive: true, force: true }).catch(() => {});
    sendJson(res, 400, { ok: false, error: "Aucun MP4 reçu." });
    return;
  }

  const inputName = sanitizeFileName(upload.filename);
  const inputPath = path.join(jobDir, inputName);
  await fs.rename(upload.path, inputPath);

  const job = createJobRecord({
    jobId,
    jobDir,
    fields,
    message: "Fichier reçu",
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
    message: "Lien TikTok reçu",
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
  const sourceManifest = await readSourceManifest(sourceId);
  const sourcePath = await getSourceVideoPath(sourceId, sourceManifest.inputName).catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  if (!sourcePath) {
    sendJson(res, 404, { ok: false, error: "Fichier source introuvable. Ajoute de nouveau la source." });
    return;
  }
  const sourceType = ["history", "luma"].includes(sourceManifest.sourceType) ? sourceManifest.sourceType : "tiktok";
  const sourceMessage = {
    history: "Source de l’historique prête",
    luma: "Source Luma prête",
    tiktok: "Source TikTok prête"
  };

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
    message: sourceMessage[sourceType],
    inputName,
    inputPath,
    sourceType,
    origin: sourceManifest.origin || null,
    sourceUrl: sourceManifest.sourceUrl || body.sourceUrl || null,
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
        : "Démarrage imminent"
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
      message: "Conversion annulée",
      error: null,
      completedAt
    });
    return;
  }
  updateJob(job, {
    status: "error",
    progress: 100,
    stage: "error",
    message: "Conversion arrêtée",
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
    message: "Préparation de la conversion"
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
      message: "Préparation de la conversion"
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
      message: afterConvert === "add" ? "Envoi à Luma" : "Envoi à Luma et création de la scène",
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
    message: meta.message || "Fichier reçu",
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
      batchName: "Dossier surveillé",
      message: "Déposé dans le dossier surveillé",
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

module.exports = {
  cancelJob,
  createLocalFileJob,
  enqueueJob,
  folderWatcher,
  handleCancelJob,
  handleCreateJob,
  handleCreateSourceJob,
  handleCreateUrlJob,
  handleGetWatch,
  handleSaveWatch,
  resultMessage,
  stopForShutdown
};
