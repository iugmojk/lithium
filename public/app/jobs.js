// Conversions côté serveur : création, suivi, annulation et passage de la file.

import { attemptsEl, form, resultPanel, runState } from "./dom.js";
import { state } from "./state.js";
import { mergeJobIntoQueueItem, persistQueueState, queueNumberLabel } from "./queue-store.js";
import {
  itemMissingAi, QUEUE_AUTO_RETRIES, releaseQueuePause, setBusy, setProgress,
  shouldRetryQueueError, updateButtonState, waitForQueueResume
} from "./queue-control.js";
import { notifyQueueFinished } from "./chime.js";
import { loadHistory, loadStorage } from "./history.js";
import { formatBatchDate, makeId } from "./util.js";
import { delay, readJsonResponse } from "./api.js";
import {
  applyEditorSettings, getInheritableEditorSettings, getItemSettings, saveActiveItemSettings
} from "./settings.js";
import { getQueueName, renderQueue, showQueuePreview, updateQueueItem } from "./queue.js";
import { updateEstimate } from "./estimate.js";
import { markSteps, renderJob } from "./result.js";

let runningJobId = null;

function createBatchContext(items, name = null) {
  const batchStartedAt = new Date().toISOString();
  return {
    batchId: makeId(),
    batchName: name || (items.length > 1
      ? `File du ${formatBatchDate(batchStartedAt)}`
      : `Conversion du ${formatBatchDate(batchStartedAt)}`),
    batchStartedAt,
    batchSize: items.length
  };
}

function createJob(formData, item, index, total) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/jobs");
    xhr.responseType = "json";

    xhr.upload.addEventListener("progress", (event) => {
      if (!event.lengthComputable) return;
      const uploadProgress = Math.round((event.loaded / event.total) * 8);
      setProgress(uploadProgress, `Import ${index}/${total} - ${Math.round((event.loaded / event.total) * 100)}%`, "Import");
      markSteps("upload");
      updateQueueItem(item, {
        detail: `Import ${Math.round((event.loaded / event.total) * 100)}%`,
        progress: uploadProgress
      });
    });

    xhr.addEventListener("load", () => {
      const payload = xhr.response || {};
      if (xhr.status >= 200 && xhr.status < 300 && payload.job) {
        resolve(payload.job);
        return;
      }
      reject(new Error(payload.error || "Création de la conversion impossible."));
    });

    xhr.addEventListener("error", () => {
      reject(new Error("Envoi du fichier impossible."));
    });

    xhr.send(formData);
  });
}

function getJobSettings(item, batch = null, position = 1, total = 1) {
  const data = new FormData(form);
  data.delete("video");
  return {
    ...Object.fromEntries(data.entries()),
    ...getItemSettings(item),
    ...(item.compareLabel ? { watermark: item.compareLabel } : {}),
    queueName: getQueueName(item),
    ...(batch ? {
      batchId: batch.batchId,
      batchName: batch.batchName,
      batchStartedAt: batch.batchStartedAt,
      queuePosition: position,
      batchSize: total
    } : {})
  };
}

async function createUrlJob(item, index, total, batch = null) {
  setProgress(2, `Préparation ${index}/${total} - lien TikTok`, "Source");
  markSteps("upload");
  updateQueueItem(item, {
    detail: "Création du job",
    progress: 2
  });

  const response = await fetch("/api/jobs/url", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      url: item.url,
      fields: getJobSettings(item, batch, index, total)
    })
  });
  const payload = await readJsonResponse(response, "Création de la conversion TikTok impossible.");
  if (!response.ok || !payload.job) {
    throw new Error(payload.error || "Création de la conversion TikTok impossible.");
  }
  return payload.job;
}

async function createSourceJob(item, index, total, batch = null) {
  setProgress(2, `Préparation ${index}/${total} - source TikTok`, "Source");
  markSteps("upload");
  updateQueueItem(item, {
    detail: "Création du job",
    progress: 2
  });

  const response = await fetch("/api/jobs/source", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      sourceId: item.sourceId,
      sourceUrl: item.sourceUrl || item.url,
      accountName: item.accountName,
      accountSlug: item.accountSlug,
      fields: getJobSettings(item, batch, index, total)
    })
  });
  const payload = await readJsonResponse(response, "Création de la conversion TikTok impossible.");
  if (!response.ok || !payload.job) {
    throw new Error(payload.error || "Création de la conversion TikTok impossible.");
  }
  return payload.job;
}

function cancelledJobError() {
  const error = new Error("Conversion annulée.");
  error.cancelled = true;
  return error;
}

async function cancelRunningJob() {
  if (!runningJobId) return;
  try {
    const response = await fetch(`/api/jobs/${encodeURIComponent(runningJobId)}/cancel`, { method: "POST" });
    await readJsonResponse(response, "Annulation impossible.");
  } catch {
    // La conversion a pu se terminer entre-temps : le suivi le dira.
  }
}

export function requestQueueStop() {
  if (!state.isBusy || state.queueStopRequested) return;
  state.queueStopRequested = true;
  runState.textContent = "Arrêt demandé : annulation de la conversion en cours...";
  state.queuePaused = false;
  releaseQueuePause();
  cancelRunningJob();
  updateButtonState();
}

// Une coupure passagère (serveur occupé, réseau local, redémarrage) ne doit pas
// faire échouer l'entrée : la conversion continue côté serveur. Le suivi
// réessaie avec un délai croissant et n'abandonne qu'après ce délai sans réponse.
const JOB_POLL_MS = 900;
const JOB_POLL_GIVE_UP_MS = 2 * 60 * 1000;

async function fetchJobStatus(jobId) {
  let response;
  try {
    response = await fetch(`/api/jobs/${jobId}`, { cache: "no-store", signal: AbortSignal.timeout(10000) });
  } catch (error) {
    error.transient = true;
    throw error;
  }
  let payload;
  try {
    payload = await readJsonResponse(response, "Suivi de conversion indisponible.");
  } catch (error) {
    // Corps coupé ou illisible : passager, sauf la réponse d'un serveur ancien (405).
    error.transient = response.status !== 404 && response.status !== 405;
    throw error;
  }
  if (response.status === 404) {
    throw new Error(payload.error || "Conversion introuvable (404).");
  }
  if (!response.ok || !payload.job) {
    const error = new Error(payload.error || "Suivi de conversion indisponible.");
    error.transient = response.status >= 500;
    throw error;
  }
  return payload.job;
}

export async function waitForJob(jobId, item) {
  let failingSince = 0;
  let failures = 0;
  while (true) {
    let job;
    try {
      job = await fetchJobStatus(jobId);
    } catch (error) {
      if (!error.transient) throw error;
      failures += 1;
      failingSince = failingSince || Date.now();
      if (Date.now() - failingSince >= JOB_POLL_GIVE_UP_MS) {
        throw new Error("Suivi perdu : le serveur ne répond plus. La conversion a pu continuer, voir l'historique.");
      }
      updateQueueItem(item, { detail: "Serveur injoignable, nouvel essai…" });
      await delay(Math.min(JOB_POLL_MS * 2 ** Math.min(failures, 3), 8000));
      continue;
    }
    failingSince = 0;
    failures = 0;
    renderJob(job);

    if (job.status === "complete") return job;
    if (job.status === "error") throw new Error(job.error || "Conversion impossible.");
    if (job.status === "cancelled") throw cancelledJobError();

    const attemptCount = job.attempts?.length || 0;
    updateQueueItem(item, {
      status: "running",
      detail: attemptCount ? `${attemptCount} essai${attemptCount > 1 ? "s" : ""}` : job.message,
      progress: job.progress || 0
    });
    await delay(JOB_POLL_MS);
  }
}

function buildJobFormData(file, item, batch = null, position = 1, total = 1) {
  const data = new FormData(form);
  data.delete("video");
  for (const [key, value] of Object.entries(getJobSettings(item, batch, position, total))) {
    data.set(key, value);
  }
  data.set("video", file);
  return data;
}

export function applyCurrentModeToQueue() {
  if (state.isBusy) return;
  saveActiveItemSettings();
  const settings = getInheritableEditorSettings();
  const applicableItems = state.queue.filter((item) => item.status !== "loading" && item.status !== "source-error");
  for (const item of applicableItems) {
    item.settings = {
      ...settings,
      startTime: item.settings?.startTime || "",
      endTime: item.settings?.endTime || ""
    };
  }
  persistQueueState();
  renderQueue();
  updateEstimate();
  runState.textContent = `${applicableItems.length} entrées utilisent maintenant le même mode.`;
}

export async function convertQueueItem(item) {
  if (!item || state.isBusy || ["loading", "source-error", "running"].includes(item.status)) return;
  if (itemMissingAi(item)) {
    runState.textContent = "Ce profil Luma demande un moteur IA disponible. Vérifie-le dans Paramètres avancés.";
    return;
  }
  if (item.status === "done") {
    updateQueueItem(item, {
      status: "pending",
      detail: "Prêt à reconvertir",
      progress: 0,
      jobId: null,
      downloadUrl: null,
      outputName: null,
      selected: null,
      error: null
    });
  }
  await runQueueItems([item], `Conversion ${queueNumberLabel(item)}...`);
}

export async function runQueueItems(runnableQueue, busyLabel = "File en cours...", batchName = null) {
  saveActiveItemSettings();
  if (!runnableQueue.length) return;
  if (runnableQueue.some(itemMissingAi)) {
    runState.textContent = "Un profil Luma de cette file demande un moteur IA disponible. Vérifie-le dans Paramètres avancés.";
    return;
  }

  resultPanel.hidden = true;
  attemptsEl.innerHTML = "";
  state.queuePaused = false;
  state.queueStopRequested = false;
  runningJobId = null;
  releaseQueuePause();
  setBusy(true, busyLabel);
  const batch = createBatchContext(runnableQueue, batchName);

  let done = 0;
  let failed = 0;
  for (let index = 0; index < runnableQueue.length; index += 1) {
    await waitForQueueResume();
    if (state.queueStopRequested) break;
    const item = runnableQueue[index];
    state.activeQueueId = item.id;
    persistQueueState();
    applyEditorSettings(getItemSettings(item));
    showQueuePreview(item);
    let completed = false;

    for (let retry = 0; retry <= QUEUE_AUTO_RETRIES; retry += 1) {
      await waitForQueueResume();
      if (state.queueStopRequested) {
        if (retry) updateQueueItem(item, { status: "pending", progress: 0, detail: "Annulée", retryCount: 0 });
        break;
      }
      const retryLabel = retry
        ? `Relance automatique ${retry + 1}/${QUEUE_AUTO_RETRIES + 1}`
        : "Préparation";
      updateQueueItem(item, {
        status: retry ? "retrying" : "running",
        detail: retryLabel,
        progress: retry ? 0 : item.progress || 0,
        retryCount: retry
      });
      setProgress(retry ? 0 : item.progress || 0, `${retryLabel} - ${index + 1}/${runnableQueue.length}`, retry ? "Relance" : "Import");
      markSteps("upload");

      try {
        const job = item.sourceType !== "file"
          ? await createSourceJob(item, index + 1, runnableQueue.length, batch)
          : await createJob(buildJobFormData(item.file, item, batch, index + 1, runnableQueue.length), item, index + 1, runnableQueue.length);
        mergeJobIntoQueueItem(item, job);
        persistQueueState();
        renderJob(job);
        runningJobId = job.id;
        // Arrêt demandé pendant l'envoi du fichier : annuler dès que le serveur l'a reçu.
        if (state.queueStopRequested) cancelRunningJob();
        const finalJob = await waitForJob(job.id, item);
        runningJobId = null;
        const selected = finalJob.selected || {};
        done += 1;
        completed = true;
        updateQueueItem(item, {
          status: "done",
          detail: `${finalJob.outputName || "GIF"} - ${selected.mib} MiB - ${selected.fps} FPS`,
          progress: 100,
          retryCount: 0,
          downloadUrl: finalJob.downloadUrl,
          outputName: finalJob.outputName,
          inputUrl: finalJob.inputUrl || item.inputUrl,
          accountName: finalJob.accountName || item.accountName,
          accountSlug: finalJob.accountSlug || item.accountSlug,
          selected,
          error: null
        });
        await loadHistory();
        break;
      } catch (error) {
        runningJobId = null;
        if (error.cancelled) {
          updateQueueItem(item, { status: "pending", progress: 0, detail: "Annulée", retryCount: 0, jobId: null, error: null });
          setProgress(0, "Conversion annulée.", "Annulée");
          break;
        }
        if (retry < QUEUE_AUTO_RETRIES && !state.queueStopRequested && shouldRetryQueueError(error, item)) {
          updateQueueItem(item, {
            status: "retrying",
            detail: `${error.message || "Erreur"} · nouvelle tentative ${retry + 2}/${QUEUE_AUTO_RETRIES + 1}`,
            progress: 0,
            retryCount: retry + 1,
            error: error.message || "Erreur"
          });
          setProgress(0, `Nouvelle tentative ${retry + 2}/${QUEUE_AUTO_RETRIES + 1} dans un instant.`, "Relance");
          await delay(1200 * (retry + 1));
          continue;
        }

        updateQueueItem(item, {
          status: "error",
          detail: error.message || "Erreur",
          progress: 100,
          retryCount: retry,
          error: error.message || "Erreur"
        });
        setProgress(100, error.message || "Erreur pendant la conversion.", "Erreur");
        markSteps("error", true);
        failed += 1;
        break;
      }
    }

    if (!completed) await loadHistory();
  }

  const stopped = state.queueStopRequested;
  state.queuePaused = false;
  state.queueStopRequested = false;
  runningJobId = null;
  releaseQueuePause();
  const summary = `${done}/${runnableQueue.length} conversion${done > 1 ? "s" : ""} prête${done > 1 ? "s" : ""}`;
  setBusy(false, stopped ? `File arrêtée · ${summary}` : summary);
  if (!stopped) notifyQueueFinished(done, failed);
  await loadHistory();
  loadStorage();
}
