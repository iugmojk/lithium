// Sauvegarde de la file : numéros, fichiers (IndexedDB), état (localStorage)
// et reprise des conversions au rechargement.

import { state } from "./state.js";
import { loadHistory } from "./history.js";
import { readJsonResponse } from "./api.js";
import { getDefaultItemSettings } from "./settings.js";
import { renderQueue, selectQueueItem, updateQueueItem } from "./queue.js";
import { waitForJob } from "./jobs.js";

const QUEUE_STORAGE_KEY = "kraken-queue-v2";
const QUEUE_SEQUENCE_KEY = "kraken-queue-sequence-v1";
const QUEUE_DB_NAME = "kraken-gif-optimizer-v1";
const QUEUE_FILE_STORE = "queue-files";
let queueSequence = readStoredQueueSequence();
let queueDatabasePromise = null;

function readStoredQueueSequence() {
  try {
    const value = Number.parseInt(localStorage.getItem(QUEUE_SEQUENCE_KEY) || "1", 10);
    return Number.isInteger(value) && value > 0 ? value : 1;
  } catch {
    return 1;
  }
}

export function allocateQueueNumber() {
  const usedNumbers = new Set(state.queue.map((item) => Number(item.queueNumber)).filter(Number.isInteger));
  while (usedNumbers.has(queueSequence)) queueSequence += 1;
  const number = queueSequence;
  queueSequence += 1;
  try {
    localStorage.setItem(QUEUE_SEQUENCE_KEY, String(queueSequence));
  } catch {
    // The queue still works for this page when persistent storage is unavailable.
  }
  return number;
}

export function queueNumberLabel(item) {
  const value = Number(item?.queueNumber);
  return Number.isInteger(value) && value > 0 ? `#${String(value).padStart(3, "0")}` : "#---";
}

function openQueueDatabase() {
  if (!window.indexedDB) return Promise.resolve(null);
  if (!queueDatabasePromise) {
    queueDatabasePromise = new Promise((resolve) => {
      const request = window.indexedDB.open(QUEUE_DB_NAME, 1);
      request.onupgradeneeded = () => {
        if (!request.result.objectStoreNames.contains(QUEUE_FILE_STORE)) {
          request.result.createObjectStore(QUEUE_FILE_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    });
  }
  return queueDatabasePromise;
}

function queueFileTransaction(mode, callback) {
  return openQueueDatabase().then((db) => {
    if (!db) return null;
    return new Promise((resolve) => {
      const transaction = db.transaction(QUEUE_FILE_STORE, mode);
      const request = callback(transaction.objectStore(QUEUE_FILE_STORE));
      request.onsuccess = () => resolve(request.result ?? true);
      request.onerror = () => resolve(null);
    });
  });
}

export function storeQueueFile(item) {
  if (!item?.file) return Promise.resolve(null);
  return queueFileTransaction("readwrite", (store) => store.put({
    blob: item.file,
    name: item.file.name,
    type: item.file.type,
    lastModified: item.file.lastModified
  }, item.id));
}

function readQueueFile(item) {
  return queueFileTransaction("readonly", (store) => store.get(item.id)).then((stored) => {
    if (!stored?.blob) return null;
    try {
      return new File([stored.blob], stored.name || item.fileMeta?.name || "video.mp4", {
        type: stored.type || item.fileMeta?.type || "video/mp4",
        lastModified: stored.lastModified || item.fileMeta?.lastModified || Date.now()
      });
    } catch {
      return stored.blob;
    }
  });
}

export function removeQueueFile(id) {
  if (!id) return Promise.resolve(null);
  return queueFileTransaction("readwrite", (store) => store.delete(id));
}

function queueSnapshot(item) {
  const snapshot = { ...item };
  delete snapshot.file;
  if (item.file) {
    snapshot.fileMeta = {
      name: item.file.name,
      size: item.file.size,
      type: item.file.type,
      lastModified: item.file.lastModified
    };
  }
  return snapshot;
}

export function persistQueueState() {
  try {
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify({
      version: 2,
      activeQueueId: state.activeQueueId,
      items: state.queue.map(queueSnapshot)
    }));
  } catch {
    // A full/private local storage must not block conversion.
  }
}

export function mergeJobIntoQueueItem(item, job) {
  if (!job) return;
  Object.assign(item, {
    jobId: job.id,
    batchId: job.batchId || item.batchId,
    batchName: job.batchName || item.batchName,
    batchStartedAt: job.batchStartedAt || item.batchStartedAt,
    queuePosition: job.queuePosition || item.queuePosition,
    batchSize: job.batchSize || item.batchSize,
    queueName: job.queueName || item.queueName,
    inputUrl: job.inputUrl || item.inputUrl,
    downloadUrl: job.downloadUrl || item.downloadUrl,
    outputName: job.outputName || item.outputName,
    selected: job.selected || item.selected,
    accountName: job.accountName || item.accountName,
    accountSlug: job.accountSlug || item.accountSlug,
    error: job.error || item.error
  });
}

function restoreQueueItem(raw) {
  if (!raw?.id) return null;
  const storedNumber = Number(raw.queueNumber);
  const item = {
    ...raw,
    queueNumber: Number.isInteger(storedNumber) && storedNumber > 0 ? storedNumber : allocateQueueNumber(),
    settings: { ...getDefaultItemSettings(), ...(raw.settings || {}) },
    file: null
  };
  if (item.status === "loading" || item.status === "retrying" || (item.status === "running" && !item.jobId)) {
    item.status = "pending";
    item.retryCount = 0;
    item.detail = "Prêt à relancer";
  }
  return item;
}

async function resumeStoredJob(item) {
  if (!item?.jobId) return;
  try {
    const response = await fetch(`/api/jobs/${encodeURIComponent(item.jobId)}`, { cache: "no-store" });
    const payload = await readJsonResponse(response, "Reprise de conversion indisponible.");
    if (!response.ok || !payload.job) throw new Error(payload.error || "Conversion introuvable.");
    const job = payload.job;
    mergeJobIntoQueueItem(item, job);
    if (job.status === "complete") {
      updateQueueItem(item, {
        status: "done",
        progress: 100,
        detail: `${job.outputName || "GIF"} - ${job.selected?.mib || "?"} MiB - ${job.selected?.fps || "?"} FPS`
      });
      await loadHistory();
      return;
    }
    if (job.status === "error") {
      updateQueueItem(item, { status: "error", progress: 100, detail: job.error || "Erreur", error: job.error || "Erreur" });
      return;
    }
    if (job.status === "cancelled") {
      updateQueueItem(item, { status: "pending", progress: 0, detail: "Annulée", jobId: null, error: null });
      return;
    }
    updateQueueItem(item, { status: "running", detail: job.message || "Conversion en cours", progress: job.progress || 0 });
    const finalJob = await waitForJob(job.id, item);
    mergeJobIntoQueueItem(item, finalJob);
    updateQueueItem(item, {
      status: "done",
      progress: 100,
      detail: `${finalJob.outputName || "GIF"} - ${finalJob.selected?.mib || "?"} MiB - ${finalJob.selected?.fps || "?"} FPS`
    });
    await loadHistory();
  } catch (error) {
    if (error.cancelled) {
      updateQueueItem(item, { status: "pending", progress: 0, detail: "Annulée", jobId: null, error: null });
      return;
    }
    if (/introuvable|404/i.test(error.message || "")) {
      item.jobId = null;
      item.status = item.sourceType === "file" && !item.file ? "source-error" : "pending";
      item.detail = item.status === "source-error" ? "Fichier à resélectionner" : "Prêt à relancer";
      persistQueueState();
      renderQueue();
      return;
    }
    updateQueueItem(item, { status: "error", progress: 100, detail: error.message || "Erreur", error: error.message || "Erreur" });
  }
}

export async function restoreQueue() {
  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(QUEUE_STORAGE_KEY) || "null");
  } catch {
    stored = null;
  }
  if (!stored || !Array.isArray(stored.items)) return;

  const restoredItems = stored.items.map(restoreQueueItem).filter(Boolean);
  // Finished conversions stay visible for the session that produced them, then
  // live only in the history: a reopened KGO starts with what is left to do.
  const finishedItems = restoredItems.filter((item) => item.status === "done");
  state.queue = restoredItems.filter((item) => item.status !== "done");
  await Promise.all(finishedItems.map((item) => removeQueueFile(item.id)));
  const highestNumber = Math.max(0, ...state.queue.map((item) => Number(item.queueNumber) || 0));
  queueSequence = Math.max(queueSequence, highestNumber + 1);
  try {
    localStorage.setItem(QUEUE_SEQUENCE_KEY, String(queueSequence));
  } catch {
    // Ignore storage failures.
  }

  for (const item of state.queue) {
    if (item.sourceType === "file") {
      item.file = await readQueueFile(item);
      if (!item.file && item.status !== "done") {
        item.status = "source-error";
        item.detail = "Fichier à resélectionner";
      }
    }
  }

  const requestedActiveId = stored.activeQueueId;
  const restoredActiveId = state.queue.some((item) => item.id === requestedActiveId)
    ? requestedActiveId
    : state.queue[0]?.id || null;
  // The initial editor contains defaults: it must not overwrite the saved item.
  state.activeQueueId = null;
  if (restoredActiveId) selectQueueItem(restoredActiveId);
  else renderQueue();
  persistQueueState();

  for (const item of state.queue.filter((entry) => entry.jobId && ["queued", "running"].includes(entry.status))) {
    resumeStoredJob(item);
  }
}
