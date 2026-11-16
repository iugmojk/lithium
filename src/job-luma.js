// Envoi des résultats à Luma : automatique après une conversion, à la demande
// depuis l'historique, et reprise des envois en attente quand Luma rouvre.
const fs = require("fs/promises");
const path = require("path");
const { writeJsonAtomic } = require("./json-file");
const lumaBridge = require("./luma-bridge");
const { normalizeBatchLabel } = require("./conversion-fields");
const { readJsonFile } = require("./fs-utils");
const { readJsonBody, sendJson } = require("./http-utils");
const {
  JOB_MANIFEST,
  findHistoryJob,
  jobs,
  listJobHistory,
  resolveCompletedOutput,
  resolveJobDir,
  writeJobManifest
} = require("./job-store");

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
        if (!filePath) throw new Error("Le fichier résultat n'existe plus.");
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
    sendJson(res, 404, { ok: false, error: "Résultat terminé introuvable." });
    return;
  }
  try {
    const stat = await fs.stat(filePath);
    if (!stat.isFile()) throw new Error("not a file");
  } catch {
    sendJson(res, 404, { ok: false, error: "Le fichier résultat n'existe plus." });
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

async function handleLumaStatus(_req, res) {
  sendJson(res, 200, { ok: true, luma: await lumaBridge.getLumaStatus() });
}

module.exports = {
  LUMA_RETRY_INTERVAL_MS,
  handleAddJobToLuma,
  handleLumaStatus,
  lumaContext,
  lumaPending,
  lumaSuccess,
  retryPendingLumaSends
};
