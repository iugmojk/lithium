const form = document.querySelector("#convertForm");
const fileInput = document.querySelector("#videoFile");
const dropzone = document.querySelector("#dropzone");
const fileMeta = document.querySelector("#fileMeta");
const toolStatus = document.querySelector("#toolStatus");
const convertButton = document.querySelector("#convertButton");
const runState = document.querySelector("#runState");
const resultPanel = document.querySelector("#resultPanel");
const resultTitle = document.querySelector("#resultTitle");
const resultMeta = document.querySelector("#resultMeta");
const downloadLink = document.querySelector("#downloadLink");
const attemptsEl = document.querySelector("#attempts");
const maxFps = document.querySelector("#maxFps");
const fpsOutput = document.querySelector("#fpsOutput");
const progressBar = document.querySelector("#progressBar");
const progressPercent = document.querySelector("#progressPercent");
const progressTitle = document.querySelector("#progressTitle");
const progressMessage = document.querySelector("#progressMessage");
const progressSteps = document.querySelectorAll("#progressSteps li");
const videoPreview = document.querySelector("#videoPreview");
const gifPreview = document.querySelector("#gifPreview");
const mp4Preview = document.querySelector("#mp4Preview");
const screenPlaceholder = document.querySelector("#screenPlaceholder");
const previewSwitch = document.querySelector("#previewSwitch");
const previewButtons = document.querySelectorAll("[data-preview-mode]");
const previewSourceLabel = document.querySelector("#previewSourceLabel");
const monitorPanel = document.querySelector(".monitor-panel");
const previewEditor = document.querySelector("#previewEditor");
const palettePanel = document.querySelector("#palettePanel");
const paletteStatus = document.querySelector("#paletteStatus");
const paletteSwatches = document.querySelector("#paletteSwatches");
const paletteFrameButton = document.querySelector("#paletteFrameButton");
const paletteClipButton = document.querySelector("#paletteClipButton");
const paletteApplyButton = document.querySelector("#paletteApplyButton");
const paletteCopyButton = document.querySelector("#paletteCopyButton");
const paletteResetButton = document.querySelector("#paletteResetButton");
const paletteCopyText = document.querySelector("#paletteCopyText");
const timelineStart = document.querySelector("#timelineStart");
const timelineEnd = document.querySelector("#timelineEnd");
const timelineScrubber = document.querySelector("#timelineScrubber");
const timelineSelection = document.querySelector("#timelineSelection");
const timelinePlayhead = document.querySelector("#timelinePlayhead");
const timelineCurrentLabel = document.querySelector("#timelineCurrentLabel");
const timelineDurationLabel = document.querySelector("#timelineDurationLabel");
const previewControlHint = document.querySelector("#previewControlHint");
const playPauseButton = document.querySelector("#playPauseButton");
const playPauseIcon = document.querySelector("#playPauseIcon");
const muteButton = document.querySelector("#muteButton");
const muteIcon = document.querySelector("#muteIcon");
const volumeSlider = document.querySelector("#volumeSlider");
const volumeValue = document.querySelector("#volumeValue");
const markStartButton = document.querySelector("#markStartButton");
const markEndButton = document.querySelector("#markEndButton");
const jumpStartButton = document.querySelector("#jumpStartButton");
const tiktokUrlInput = document.querySelector("#tiktokUrlInput");
const addTiktokButton = document.querySelector("#addTiktokButton");
const tiktokMessage = document.querySelector("#tiktokMessage");
const tiktokStatusBadge = document.querySelector("#tiktokStatusBadge");
const gifskiOption = document.querySelector("#gifskiOption");
const gifskiRadio = document.querySelector('input[name="engine"][value="gifski"]');
const autoRadio = document.querySelector('input[name="engine"][value="auto"]');
const gifskiPathInput = document.querySelector("#gifskiPathInput");
const ytdlpPathInput = document.querySelector("#ytdlpPathInput");
const realesrganPathInput = document.querySelector("#realesrganPathInput");
const saveGifskiPathButton = document.querySelector("#saveGifskiPathButton");
const clearGifskiPathButton = document.querySelector("#clearGifskiPathButton");
const clearYtdlpPathButton = document.querySelector("#clearYtdlpPathButton");
const clearRealesrganPathButton = document.querySelector("#clearRealesrganPathButton");
const gifskiConfigBadge = document.querySelector("#gifskiConfigBadge");
const ytdlpConfigBadge = document.querySelector("#ytdlpConfigBadge");
const ytdlpVersionText = document.querySelector("#ytdlpVersionText");
const updateYtdlpButton = document.querySelector("#updateYtdlpButton");
const realesrganConfigBadge = document.querySelector("#realesrganConfigBadge");
const gifskiConfigMessage = document.querySelector("#gifskiConfigMessage");
const animeEnhanceOption = document.querySelector("#animeEnhanceOption");
const animeEnhanceRadio = document.querySelector('input[name="enhancement"][value="anime-ai"]');
const originalEnhanceRadio = document.querySelector('input[name="enhancement"][value="off"]');
const aiModelSelect = document.querySelector("#aiModel");
const interpolationToggle = document.querySelector("#interpolationToggle");
const interpolationHint = document.querySelector("#interpolationHint");
const aiModelField = document.querySelector("#aiModelField");
const enhancementHint = document.querySelector("#enhancementHint");
const themeSwitch = document.querySelector("#themeSwitch");
const queuePanel = document.querySelector("#queuePanel");
const queueTitle = document.querySelector("#queueTitle");
const queueSummary = document.querySelector("#queueSummary");
const queueList = document.querySelector("#queueList");
const pauseQueueButton = document.querySelector("#pauseQueueButton");
const stopQueueButton = document.querySelector("#stopQueueButton");
const applyQueueModeButton = document.querySelector("#applyQueueModeButton");
const convertQueueButton = document.querySelector("#convertQueueButton");
const startTimeInput = document.querySelector("#startTime");
const endTimeInput = document.querySelector("#endTime");
const cropZoom = document.querySelector("#cropZoom");
const cropX = document.querySelector("#cropX");
const cropY = document.querySelector("#cropY");
const exportLabelInput = document.querySelector("#exportLabel");
const cropZoomOutput = document.querySelector("#cropZoomOutput");
const cropXOutput = document.querySelector("#cropXOutput");
const cropYOutput = document.querySelector("#cropYOutput");
const estimatePanel = document.querySelector("#estimatePanel");
const estimateBadge = document.querySelector("#estimateBadge");
const advancedSettings = document.querySelector("#advancedSettings");
const historyTitle = document.querySelector("#historyTitle");
const historyList = document.querySelector("#historyList");
const cleanupButton = document.querySelector("#cleanupButton");
const resultStats = document.querySelector("#resultStats");
const optimizeMoreButton = document.querySelector("#optimizeMoreButton");
const compareButton = document.querySelector("#compareButton");
const addToLumaButton = document.querySelector("#addToLumaButton");
const presetButtons = document.querySelectorAll("[data-preset]");
const lumaStatus = document.querySelector("#lumaStatus");
const lumaStatusText = document.querySelector("#lumaStatusText");
const sceneToLumaButton = document.querySelector("#sceneToLumaButton");
const showOnKrakenButton = document.querySelector("#showOnKrakenButton");
const lumaNameField = document.querySelector("#lumaNameField");
const lumaNameInput = document.querySelector("#lumaName");
const resultLumaNameField = document.querySelector("#resultLumaNameField");
const resultLumaNameInput = document.querySelector("#resultLumaName");
const videoPanel = document.querySelector("#videoPanel");
const videoEstimate = document.querySelector("#videoEstimate");
const studioSettings = document.querySelector("#studioSettings");
const studioSummary = document.querySelector("#studioSummary");
const crossfadeField = document.querySelector("#crossfadeField");
const barsCropInput = document.querySelector("#barsCrop");
const detectBarsButton = document.querySelector("#detectBarsButton");
const clearBarsButton = document.querySelector("#clearBarsButton");
const barsStatus = document.querySelector("#barsStatus");
const findLoopButton = document.querySelector("#findLoopButton");
const loopStatus = document.querySelector("#loopStatus");
const loopSuggestions = document.querySelector("#loopSuggestions");
const resetStudioButton = document.querySelector("#resetStudioButton");
const krakenCanvas = document.querySelector("#krakenCanvas");
const cadenceLabel = document.querySelector("#cadenceLabel");
const customProfiles = document.querySelector("#customProfiles");
const saveProfileButton = document.querySelector("#saveProfileButton");
const historySearch = document.querySelector("#historySearch");
const historyFilter = document.querySelector("#historyFilter");
const cleanupSourcesButton = document.querySelector("#cleanupSourcesButton");
const storageLine = document.querySelector("#storageLine");
const watchFolderInput = document.querySelector("#watchFolderInput");
const watchStartButton = document.querySelector("#watchStartButton");
const watchStopButton = document.querySelector("#watchStopButton");
const watchMessage = document.querySelector("#watchMessage");
const watchEvents = document.querySelector("#watchEvents");
const watchBadge = document.querySelector("#watchBadge");
const Studio = window.KGOStudio;
const CUSTOM_PROFILES_KEY = "kgo-custom-profiles-v1";

const APP_VERSION = "2026-11-12-kgo-1.2.0";
const QUEUE_STORAGE_KEY = "kraken-queue-v2";
const QUEUE_SEQUENCE_KEY = "kraken-queue-sequence-v1";
const AUDIO_STORAGE_KEY = "kraken-audio-v1";
const QUEUE_DB_NAME = "kraken-gif-optimizer-v1";
const QUEUE_FILE_STORE = "queue-files";
const QUEUE_AUTO_RETRIES = 2;
let toolsReady = false;
let isBusy = false;
let queuePaused = false;
let queuePauseResolver = null;
// Arrêt demandé : la conversion en cours est annulée et la file s'arrête.
let queueStopRequested = false;
let runningJobId = null;
// Titre de l'onglet hors conversion ; pendant une file, il porte l'avancement.
const BASE_TITLE = document.title;
let draggedQueueId = null;
let previewUrl = null;
let currentGifUrl = null;
let currentVideoLabel = "Aucune source";
let currentGifLabel = "";
let historyPreviewJobId = null;
let currentHistoryPreview = null;
let currentPreviewMode = "source";
let queue = [];
let currentDuration = null;
let currentTools = {};
// Libelles des moteurs IA ; une valeur inconnue retombe sur Real-ESRGAN comme cote serveur.
const AI_MODEL_LABELS = { realesrgan: "Real-ESRGAN", apisr: "APISR ×2", anisd: "AniSD ×2" };
let activeQueueId = null;
let activeProfileName = "nzxt60";
let currentPalette = [];
let activeTheme = localStorage.getItem("kraken-theme") || "dark";
let paletteExtractionTimer = null;
let queueSequence = readStoredQueueSequence();
let queueDatabasePromise = null;
const expandedHistoryBatches = new Set();
const lumaImportStates = new Map();
let lastHistoryItems = [];
let lumaAvailable = false;
let krakenPlayer = null;

function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function formatBytes(bytes) {
  const mib = bytes / 1024 / 1024;
  return `${mib.toFixed(2)} MiB`;
}

function formatSeconds(seconds) {
  if (!Number.isFinite(seconds)) return "auto";
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return minutes > 0 ? `${minutes}:${rest.toFixed(1).padStart(4, "0")}` : `${rest.toFixed(1)}s`;
}

function formatTimelineTime(seconds) {
  const safeSeconds = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(safeSeconds / 60);
  const rest = (safeSeconds - minutes * 60).toFixed(1).padStart(4, "0");
  return `${minutes}:${rest}`;
}

function formatDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function formatBatchDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "date inconnue";
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function makeId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function readStoredQueueSequence() {
  try {
    const value = Number.parseInt(localStorage.getItem(QUEUE_SEQUENCE_KEY) || "1", 10);
    return Number.isInteger(value) && value > 0 ? value : 1;
  } catch {
    return 1;
  }
}

// Volume des aperçus : 25 % au premier lancement, jamais plein volume par
// défaut ; ensuite le dernier réglage choisi.
const DEFAULT_PREVIEW_VOLUME = 0.25;

function readStoredAudio() {
  try {
    const stored = JSON.parse(localStorage.getItem(AUDIO_STORAGE_KEY) || "null");
    const volume = Number(stored?.volume);
    return {
      volume: stored && Number.isFinite(volume) ? clampNumber(volume, 0, 1) : DEFAULT_PREVIEW_VOLUME,
      muted: Boolean(stored?.muted)
    };
  } catch {
    return { volume: DEFAULT_PREVIEW_VOLUME, muted: false };
  }
}

function saveAudioPreference() {
  try {
    localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify({
      volume: Number(videoPreview.volume) || 0,
      muted: Boolean(videoPreview.muted)
    }));
  } catch {
    // The preview still plays for this page when persistent storage is unavailable.
  }
}

function syncAudioControls() {
  const percent = Math.round((Number(videoPreview.volume) || 0) * 100);
  muteButton.setAttribute("aria-pressed", String(videoPreview.muted));
  muteButton.title = videoPreview.muted ? "Activer le son" : "Couper le son";
  setIcon(muteIcon, videoPreview.muted ? "volume-off" : "volume");
  if (volumeSlider) volumeSlider.value = String(percent);
  if (volumeValue) volumeValue.textContent = videoPreview.muted ? "Muet" : `${percent} %`;
}

function allocateQueueNumber() {
  const usedNumbers = new Set(queue.map((item) => Number(item.queueNumber)).filter(Number.isInteger));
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

function queueNumberLabel(item) {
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

function storeQueueFile(item) {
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

function removeQueueFile(id) {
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

function persistQueueState() {
  try {
    localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify({
      version: 2,
      activeQueueId,
      items: queue.map(queueSnapshot)
    }));
  } catch {
    // A full/private local storage must not block conversion.
  }
}

function mergeJobIntoQueueItem(item, job) {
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

async function restoreQueue() {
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
  queue = restoredItems.filter((item) => item.status !== "done");
  await Promise.all(finishedItems.map((item) => removeQueueFile(item.id)));
  const highestNumber = Math.max(0, ...queue.map((item) => Number(item.queueNumber) || 0));
  queueSequence = Math.max(queueSequence, highestNumber + 1);
  try {
    localStorage.setItem(QUEUE_SEQUENCE_KEY, String(queueSequence));
  } catch {
    // Ignore storage failures.
  }

  for (const item of queue) {
    if (item.sourceType === "file") {
      item.file = await readQueueFile(item);
      if (!item.file && item.status !== "done") {
        item.status = "source-error";
        item.detail = "Fichier à resélectionner";
      }
    }
  }

  const requestedActiveId = stored.activeQueueId;
  const restoredActiveId = queue.some((item) => item.id === requestedActiveId)
    ? requestedActiveId
    : queue[0]?.id || null;
  // The initial editor contains defaults: it must not overwrite the saved item.
  activeQueueId = null;
  if (restoredActiveId) selectQueueItem(restoredActiveId);
  else renderQueue();
  persistQueueState();

  for (const item of queue.filter((entry) => entry.jobId && ["queued", "running"].includes(entry.status))) {
    resumeStoredJob(item);
  }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Appel à l'API de KGO : délai maximal, message clair si le serveur est arrêté
// ou ne répond plus, réponse JSON lue. Rend { response, payload } ; c'est à
// l'appelant de regarder response.ok.
const API_TIMEOUT_MS = 30000;

// Icônes Tabler (docs/ICONES.md) : un <span class="icon icon-…">, jamais un
// caractère ni un emoji.
function createIcon(name) {
  const icon = document.createElement("span");
  icon.className = `icon icon-${name}`;
  icon.setAttribute("aria-hidden", "true");
  return icon;
}

function setIcon(element, name) {
  if (!element) return;
  for (const className of [...element.classList]) {
    if (className.startsWith("icon-")) element.classList.remove(className);
  }
  element.classList.add("icon", `icon-${name}`);
  element.textContent = "";
}

async function apiRequest(url, { method = "GET", json, timeoutMs = API_TIMEOUT_MS, fallback = "Requête impossible." } = {}) {
  let response;
  try {
    response = await fetch(url, {
      method,
      cache: "no-store",
      headers: json === undefined ? undefined : { "content-type": "application/json" },
      body: json === undefined ? undefined : JSON.stringify(json),
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (error) {
    throw new Error(error?.name === "TimeoutError"
      ? "Le serveur KGO ne répond pas. Réessaie dans un instant."
      : "Serveur KGO injoignable : vérifie qu'il tourne, puis réessaie.");
  }
  const payload = await readJsonResponse(response, fallback);
  return { response, payload };
}

async function readJsonResponse(response, fallbackMessage = "Réponse serveur invalide.") {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    const serverMessage = text.trim();
    const message = response.status === 405 || /method not allowed/i.test(serverMessage)
      ? "Le serveur tourne encore sur une ancienne version. Ferme Node.js puis relance Kraken GIF Optimizer."
      : `${fallbackMessage}${serverMessage ? ` ${serverMessage.slice(0, 180)}` : ""}`;
    const error = new Error(message);
    error.statusCode = response.status;
    throw error;
  }
}

function getDefaultItemSettings() {
  return {
    profile: "",
    targetMiB: "60",
    priority: "quality",
    engine: "auto",
    allowScaleDown: false,
    startTime: "",
    endTime: "",
    cropZoom: "1",
    cropX: "0",
    cropY: "0",
    fitMode: "cover",
    maxFps: "60",
    enhancement: "off",
    aiModel: "realesrgan",
    outputFormat: "gif",
    exportLabel: "",
    ...Studio.defaults()
  };
}

function getActiveItem() {
  return queue.find((item) => item.id === activeQueueId) || null;
}

function getItemSettings(item) {
  if (!item) return getDefaultItemSettings();
  item.settings = { ...getDefaultItemSettings(), ...(item.settings || {}) };
  item.settings.allowScaleDown = false;
  return item.settings;
}

function getCheckedValue(name, fallback = "") {
  return form.querySelector(`input[name="${name}"]:checked`)?.value || fallback;
}

function getCurrentEditorSettings() {
  return {
    profile: activeProfileName || "",
    targetMiB: getCheckedValue("targetMiB", "60"),
    priority: getCheckedValue("priority", "quality"),
    engine: getCheckedValue("engine", "auto"),
    allowScaleDown: false,
    startTime: startTimeInput.value,
    endTime: endTimeInput.value,
    cropZoom: cropZoom.value,
    cropX: cropX.value,
    cropY: cropY.value,
    fitMode: getCheckedValue("fitMode", "cover") === "contain" ? "contain" : "cover",
    maxFps: maxFps.value,
    enhancement: getCheckedValue("enhancement", isLumaProfile(activeProfileName) ? "anime-ai" : "off"),
    aiModel: aiModelSelect.value,
    outputFormat: normalizeFormatValue(getCheckedValue("outputFormat", "gif")),
    exportLabel: exportLabelInput?.value || "",
    ...Studio.readFields(form)
  };
}

function normalizeFormatValue(value) {
  return value === "luma-mp4" || value === "video" ? value : "gif";
}

// Settings another source may inherit (new entries, "Même mode pour tous"): the
// extract belongs to one clip's length and the Luma name to one clip, so neither
// carries over to another one.
function getInheritableEditorSettings() {
  return { ...getCurrentEditorSettings(), startTime: "", endTime: "", lumaName: "" };
}

function setRadioValue(name, value) {
  const input = form.querySelector(`input[name="${name}"][value="${value}"]`);
  if (input) input.checked = true;
}

function setCheckboxValue(name, checked) {
  const input = form.querySelector(`input[name="${name}"]`);
  if (input) input.checked = Boolean(checked);
}

const PRESETS = {
  lumaMp4: {
    // Luma decode la video une seule fois vers son cache : ni cible de taille
    // ni palette, et le timing de la source reste exact.
    outputFormat: "luma-mp4",
    targetMiB: "100",
    priority: "quality",
    fitMode: "cover",
    engine: "auto",
    maxFps: "60",
    enhancement: "anime-ai",
    allowScaleDown: false
  },
  // Réglages de la conversion du 31/10/2026 : MP4 pour Luma nettoyé par AniSD,
  // sans fluidification RIFE.
  lumaMp4Anisd: {
    outputFormat: "luma-mp4",
    targetMiB: "unlimited",
    priority: "quality",
    fitMode: "cover",
    engine: "auto",
    maxFps: "60",
    enhancement: "anime-ai",
    aiModel: "anisd",
    interpolation: "off",
    allowScaleDown: false
  },
  nzxt32: {
    targetMiB: "32",
    priority: "quality",
    fitMode: "cover",
    engine: "auto",
    maxFps: "60",
    enhancement: "off",
    allowScaleDown: false
  },
  nzxt60: {
    targetMiB: "60",
    priority: "quality",
    fitMode: "cover",
    engine: "auto",
    maxFps: "60",
    enhancement: "off",
    allowScaleDown: false
  },
  nzxtUnlimited: {
    targetMiB: "unlimited",
    priority: "quality",
    fitMode: "cover",
    engine: "auto",
    maxFps: "60",
    enhancement: "off",
    allowScaleDown: false
  },
  luma100: {
    targetMiB: "100",
    priority: "quality",
    fitMode: "cover",
    engine: "auto",
    maxFps: "60",
    enhancement: "anime-ai",
    allowScaleDown: false
  },
  luma200: {
    targetMiB: "200",
    priority: "quality",
    fitMode: "cover",
    engine: "auto",
    maxFps: "60",
    enhancement: "anime-ai",
    allowScaleDown: false
  },
  luma250: {
    targetMiB: "250",
    priority: "quality",
    fitMode: "cover",
    engine: "auto",
    maxFps: "60",
    enhancement: "anime-ai",
    allowScaleDown: false
  },
  luma300: {
    targetMiB: "300",
    priority: "quality",
    fitMode: "cover",
    engine: "auto",
    maxFps: "60",
    enhancement: "anime-ai",
    allowScaleDown: false
  },
  // Sorties vidéo : pour garder, partager ou publier, pas seulement pour le Kraken.
  videoHd: {
    outputFormat: "video",
    targetMiB: "60",
    priority: "quality",
    fitMode: "cover",
    engine: "auto",
    maxFps: "60",
    enhancement: "off",
    allowScaleDown: false,
    video: { videoCodec: "h264", videoFrame: "original", videoSize: "1080", videoQuality: "high", videoTargetMiB: "", videoAudio: "keep" }
  },
  share25: {
    outputFormat: "video",
    targetMiB: "60",
    priority: "quality",
    fitMode: "cover",
    engine: "auto",
    maxFps: "60",
    enhancement: "off",
    allowScaleDown: false,
    video: { videoCodec: "h264", videoFrame: "original", videoSize: "720", videoQuality: "balanced", videoTargetMiB: "25", videoAudio: "keep" }
  },
  webmLight: {
    outputFormat: "video",
    targetMiB: "60",
    priority: "quality",
    fitMode: "cover",
    engine: "auto",
    maxFps: "60",
    enhancement: "off",
    allowScaleDown: false,
    video: { videoCodec: "vp9", videoFrame: "original", videoSize: "720", videoQuality: "balanced", videoTargetMiB: "", videoAudio: "remove" }
  }
};

function isLumaProfile(name) {
  return String(name || "").startsWith("luma");
}

function itemRequiresAnimeAi(item) {
  return isLumaProfile(item?.settings?.profile) || item?.settings?.enhancement === "anime-ai";
}

function renderProfileSelection(name = null) {
  for (const button of document.querySelectorAll(".profile-button[data-preset]")) {
    const active = Boolean(name && button.dataset.preset === name);
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }
}

function clearActiveProfile() {
  if (!activeProfileName) return;
  activeProfileName = null;
  renderProfileSelection();
}

function applyPreset(name) {
  if (String(name).startsWith("custom:")) {
    applyCustomProfile(name);
    return;
  }
  const preset = PRESETS[name];
  if (!preset) return;

  activeProfileName = name;
  renderProfileSelection(name);
  setRadioValue("targetMiB", preset.targetMiB);
  setRadioValue("priority", preset.priority);
  setRadioValue("fitMode", preset.fitMode);
  setRadioValue("engine", preset.engine);
  setRadioValue("enhancement", preset.enhancement);
  setRadioValue("outputFormat", preset.outputFormat || "gif");
  setCheckboxValue("allowScaleDown", false);
  if (preset.aiModel) aiModelSelect.value = preset.aiModel;
  if (preset.video) Studio.writeFields(form, { ...Studio.readFields(form), ...preset.video });
  if (preset.interpolation) Studio.writeFields(form, { ...Studio.readFields(form), interpolation: preset.interpolation });
  maxFps.value = preset.maxFps;
  updateFpsOutput();
  updateEnhancementUi();
  updateFormatUi();
  updateCropPreview();
  updateEstimate();
  if (advancedSettings) advancedSettings.open = false;
  saveActiveItemSettings();
  updateButtonState();
}

// Résultat vidéo (MP4 pour Luma ou sortie vidéo) : aperçu <video>, pas <img>.
function isMp4Url(url) {
  return /\.(mp4|webm|mkv|mov)(?:[?#]|$)/i.test(String(url || ""));
}

function outputLabel(item) {
  const match = String(item?.outputName || item?.downloadUrl || "").match(/\.(mp4|webm|mkv|mov|gif)(?:[?#]|$)/i);
  return match ? match[1].toUpperCase() : "GIF";
}

function getMaxFpsValue() {
  return Math.max(10, Math.min(Number(maxFps.value || 60), 60));
}

function updateFpsOutput() {
  fpsOutput.textContent = String(getMaxFpsValue());
}

function applyEditorSettings(settings) {
  const next = { ...getDefaultItemSettings(), ...(settings || {}) };
  activeProfileName = PRESETS[next.profile] || String(next.profile || "").startsWith("custom:")
    ? next.profile
    : null;
  renderProfileSelection(activeProfileName);
  setRadioValue("targetMiB", next.targetMiB || "60");
  setRadioValue("priority", next.priority || "quality");
  setRadioValue("engine", next.engine || "auto");
  setCheckboxValue("allowScaleDown", false);
  startTimeInput.value = next.startTime || "";
  endTimeInput.value = next.endTime || "";
  cropZoom.value = next.cropZoom || "1";
  cropX.value = next.cropX || "0";
  cropY.value = next.cropY || "0";
  if (exportLabelInput) exportLabelInput.value = next.exportLabel || "";
  maxFps.value = next.maxFps || "60";
  updateFpsOutput();
  setRadioValue("fitMode", next.fitMode === "contain" ? "contain" : "cover");
  setRadioValue("enhancement", next.enhancement || "off");
  aiModelSelect.value = AI_MODEL_LABELS[next.aiModel] ? next.aiModel : "realesrgan";
  setRadioValue("outputFormat", normalizeFormatValue(next.outputFormat));
  Studio.writeFields(form, next);
  updateEnhancementUi();
  updateStudioUi();
  updateFormatUi();
  updateCropPreview();
}

function saveActiveItemSettings() {
  const item = getActiveItem();
  if (!item) return;
  item.settings = getCurrentEditorSettings();
  persistQueueState();
}

function isTikTokUrl(value) {
  try {
    const parsed = new URL(String(value || "").trim());
    const host = parsed.hostname.toLowerCase();
    return ["http:", "https:"].includes(parsed.protocol) &&
      (host === "tiktok.com" || host.endsWith(".tiktok.com"));
  } catch {
    return false;
  }
}

function getQueueName(item) {
  if (item?.queueName) return item.queueName;
  if (item?.accountName) return item.accountName;
  if (item?.file) return item.file.name;
  return item?.name || "TikTok";
}

function getDisplayName(entry) {
  return entry?.queueName || entry?.accountName || entry?.inputName || entry?.name || "video.mp4";
}

function getFileLabel(entry) {
  return entry?.queueName || entry?.inputName || entry?.name || "video.mp4";
}

function getQueueSize(item) {
  return item?.file?.size || item?.sizeBytes || item?.fileMeta?.size || 0;
}

function setSourceMessage(message, tone = "") {
  tiktokMessage.className = `source-message ${tone}`;
  tiktokMessage.textContent = message || "";
}

const DYNAMIC_THEME_VARS = [
  "--bg",
  "--bg-top",
  "--bg-bottom",
  "--panel",
  "--panel-soft",
  "--field",
  "--chip",
  "--chip-strong",
  "--line",
  "--line-strong",
  "--accent",
  "--accent-strong",
  "--accent-soft",
  "--amber",
  "--amber-soft",
  "--amber-ink",
  "--drop-a",
  "--drop-b",
  "--drop-a-hover",
  "--drop-b-hover",
  "--screen-inner",
  "--screen-text",
  "--button-ink",
  "--shadow"
];

function clearDynamicTheme() {
  for (const variable of DYNAMIC_THEME_VARS) {
    document.documentElement.style.removeProperty(variable);
  }
  document.documentElement.classList.remove("video-theme");
}

function applyTheme(theme) {
  const safeTheme = ["dark", "anime", "anime-oled", "manga", "kraken", "cyber", "ember"].includes(theme) ? theme : "dark";
  activeTheme = safeTheme;
  clearDynamicTheme();
  document.documentElement.dataset.theme = safeTheme;
  localStorage.setItem("kraken-theme", safeTheme);
  const input = themeSwitch?.querySelector(`input[value="${safeTheme}"]`);
  if (input) input.checked = true;
}

function clampByte(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function rgbToHex(color) {
  return `#${[color.r, color.g, color.b]
    .map((value) => clampByte(value).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()}`;
}

function hexToRgb(hex) {
  const clean = String(hex || "").replace("#", "");
  const value = Number.parseInt(clean, 16);
  if (!Number.isFinite(value)) return { r: 65, g: 199, b: 189 };
  return {
    r: (value >> 16) & 255,
    g: (value >> 8) & 255,
    b: value & 255
  };
}

function mixRgb(a, b, amount) {
  const ratio = clampNumber(amount, 0, 1);
  return {
    r: a.r + (b.r - a.r) * ratio,
    g: a.g + (b.g - a.g) * ratio,
    b: a.b + (b.b - a.b) * ratio
  };
}

function rgba(color, alpha) {
  return `rgba(${clampByte(color.r)}, ${clampByte(color.g)}, ${clampByte(color.b)}, ${alpha})`;
}

function rgbToHsl(color) {
  const r = color.r / 255;
  const g = color.g / 255;
  const b = color.b / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const lightness = (max + min) / 2;
  const delta = max - min;
  let hue = 0;
  let saturation = 0;

  if (delta !== 0) {
    saturation = delta / (1 - Math.abs(2 * lightness - 1));
    if (max === r) hue = ((g - b) / delta) % 6;
    else if (max === g) hue = (b - r) / delta + 2;
    else hue = (r - g) / delta + 4;
    hue *= 60;
    if (hue < 0) hue += 360;
  }

  return { hue, saturation, lightness };
}

function colorDistance(a, b) {
  return Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
}

function getMostVibrantColor(colors) {
  return colors
    .map((hex) => {
      const rgb = hexToRgb(hex);
      const hsl = rgbToHsl(rgb);
      return { rgb, score: hsl.saturation * 1.3 + Math.abs(hsl.lightness - 0.52) * -0.35 };
    })
    .sort((a, b) => b.score - a.score)[0]?.rgb || hexToRgb(colors[0]);
}

function applyVideoTheme(colors = currentPalette) {
  if (!colors.length) return;

  const root = document.documentElement;
  const dominant = hexToRgb(colors[0]);
  const accent = getMostVibrantColor(colors);
  const secondary = hexToRgb(colors.find((hex) => colorDistance(hexToRgb(hex), accent) > 56) || colors[1] || colors[0]);
  const black = { r: 0, g: 0, b: 0 };
  const white = { r: 255, g: 255, b: 255 };
  const bg = mixRgb(dominant, black, 0.82);
  const panel = mixRgb(dominant, black, 0.68);
  const field = mixRgb(dominant, black, 0.76);

  root.classList.add("video-theme");
  root.style.setProperty("--bg", rgbToHex(bg));
  root.style.setProperty("--bg-top", rgbToHex(mixRgb(dominant, black, 0.66)));
  root.style.setProperty("--bg-bottom", rgbToHex(mixRgb(dominant, black, 0.9)));
  root.style.setProperty("--panel", rgbToHex(panel));
  root.style.setProperty("--panel-soft", rgbToHex(mixRgb(panel, accent, 0.1)));
  root.style.setProperty("--field", rgbToHex(field));
  root.style.setProperty("--chip", rgbToHex(mixRgb(field, accent, 0.16)));
  root.style.setProperty("--chip-strong", rgbToHex(mixRgb(field, accent, 0.28)));
  root.style.setProperty("--line", rgbToHex(mixRgb(field, accent, 0.38)));
  root.style.setProperty("--line-strong", rgbToHex(mixRgb(field, accent, 0.58)));
  root.style.setProperty("--accent", rgbToHex(accent));
  root.style.setProperty("--accent-strong", rgbToHex(mixRgb(accent, white, 0.5)));
  root.style.setProperty("--accent-soft", rgba(accent, 0.18));
  root.style.setProperty("--amber", rgbToHex(secondary));
  root.style.setProperty("--amber-soft", rgba(secondary, 0.18));
  root.style.setProperty("--amber-ink", rgbToHex(mixRgb(secondary, white, 0.46)));
  root.style.setProperty("--drop-a", rgba(accent, 0.13));
  root.style.setProperty("--drop-b", rgba(secondary, 0.1));
  root.style.setProperty("--drop-a-hover", rgba(accent, 0.21));
  root.style.setProperty("--drop-b-hover", rgba(secondary, 0.16));
  root.style.setProperty("--screen-inner", rgbToHex(mixRgb(panel, black, 0.28)));
  root.style.setProperty("--screen-text", rgbToHex(mixRgb(accent, white, 0.35)));
  root.style.setProperty("--button-ink", rgbToHex(mixRgb(accent, black, 0.82)));
  root.style.setProperty("--shadow", `0 24px 80px ${rgba(black, 0.42)}`);
  if (paletteStatus) paletteStatus.textContent = "Thème appliqué";
}

function setPreviewMode(mode) {
  const canShowGif = Boolean(currentGifUrl);
  const nextMode = mode === "gif" && canShowGif ? "gif" : "source";
  currentPreviewMode = nextMode;

  previewSwitch.hidden = !canShowGif;
  for (const button of previewButtons) {
    const active = button.dataset.previewMode === nextMode;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }

  if (nextMode === "gif") {
    const finalIsVideo = isMp4Url(currentGifUrl);
    const useKraken = !finalIsVideo && Studio.KrakenPlayer.supported;
    videoPreview.hidden = true;
    gifPreview.hidden = finalIsVideo || useKraken;
    krakenCanvas.hidden = !useKraken;
    mp4Preview.hidden = !finalIsVideo;
    if (finalIsVideo) mp4Preview.play().catch(() => {});
    if (useKraken) playOnKrakenCanvas(currentGifUrl);
    else stopKrakenCanvas();
    screenPlaceholder.hidden = true;
    videoPreview.pause();
    setPreviewSourceLabel(currentGifLabel || currentVideoLabel);
    updatePreviewControlState();
    updatePaletteButtons();
    return;
  }

  gifPreview.hidden = true;
  mp4Preview.hidden = true;
  mp4Preview.pause();
  stopKrakenCanvas();
  setPreviewSourceLabel(currentVideoLabel);
  if (videoPreview.src) {
    videoPreview.hidden = false;
    screenPlaceholder.hidden = true;
    videoPreview.play().catch(() => {});
  } else {
    videoPreview.hidden = true;
    screenPlaceholder.hidden = false;
  }
  updatePreviewControlState();
  updatePaletteButtons();
}

function updatePreviewControlState() {
  const hasSource = Boolean(videoPreview.src) && Number.isFinite(currentDuration) && currentDuration > 0;
  const isHistoryGif = Boolean(currentHistoryPreview) && currentPreviewMode === "gif";
  const controlsDisabled = !hasSource || currentPreviewMode !== "source";
  const controls = [
    timelineStart,
    timelineEnd,
    timelineScrubber,
    playPauseButton,
    muteButton,
    volumeSlider,
    markStartButton,
    markEndButton,
    jumpStartButton
  ];

  previewEditor.hidden = !(hasSource || isHistoryGif);
  for (const control of controls) {
    if (control) control.disabled = controlsDisabled;
  }
  if (previewControlHint) {
    previewControlHint.textContent = isHistoryGif
      ? hasSource
        ? "GIF final · sans son. Passe sur Source pour régler le temps et le volume."
        : "GIF final · sans son ; la source originale n'est plus disponible."
      : "";
  }
}

function showFinalGif(url, label = "", historyItem = null) {
  currentGifUrl = url;
  currentGifLabel = label || currentVideoLabel;
  currentHistoryPreview = historyItem;
  document.documentElement.classList.toggle("history-preview-active", Boolean(historyItem));
  const previewSrc = `${url}${url.includes("?") ? "&" : "?"}preview=${Date.now()}`;
  if (isMp4Url(url)) {
    gifPreview.removeAttribute("src");
    mp4Preview.src = previewSrc;
  } else {
    mp4Preview.removeAttribute("src");
    gifPreview.src = previewSrc;
    gifPreview.alt = `Aperçu de ${currentGifLabel || "GIF"}`;
  }
  setPreviewMode("gif");
}

function clearFinalGif() {
  currentGifUrl = null;
  currentGifLabel = "";
  currentHistoryPreview = null;
  document.documentElement.classList.remove("history-preview-active");
  setHistoryPreviewActive(null);
  gifPreview.removeAttribute("src");
  mp4Preview.removeAttribute("src");
  mp4Preview.load();
  setPreviewMode("source");
}

function closeHistoryPreview() {
  if (!currentHistoryPreview && !document.documentElement.classList.contains("history-preview-active")) return;
  clearFinalGif();
}

function setPlaceholderText(text) {
  const label = screenPlaceholder.querySelector("span");
  if (label) label.textContent = text;
}

function setPreviewSourceLabel(text) {
  previewSourceLabel.textContent = text || "Aucune source";
}

function getSelectionBounds() {
  const duration = Number(currentDuration) || 0;
  if (duration <= 0) return { start: 0, end: 0, duration: 0 };

  const minimumGap = Math.min(0.1, duration);
  let start = clampNumber(Number(startTimeInput.value || 0), 0, Math.max(0, duration - minimumGap));
  const rawEnd = endTimeInput.value === "" ? duration : Number(endTimeInput.value);
  let end = clampNumber(Number.isFinite(rawEnd) ? rawEnd : duration, minimumGap, duration);

  if (end <= start) {
    end = Math.min(duration, start + minimumGap);
    if (end <= start) start = Math.max(0, end - minimumGap);
  }

  return { start, end, duration };
}

function setPaletteStatus(text) {
  if (paletteStatus) paletteStatus.textContent = text;
}

function updatePaletteButtons() {
  const hasVideo = Boolean(videoPreview.src) && !videoPreview.hidden && Number.isFinite(currentDuration) && currentDuration > 0;
  const hasPalette = currentPalette.length > 0;
  for (const button of [paletteFrameButton, paletteClipButton]) {
    if (button) button.disabled = !hasVideo;
  }
  if (paletteApplyButton) paletteApplyButton.disabled = !hasPalette;
  if (paletteCopyButton) paletteCopyButton.disabled = !hasPalette;
  if (paletteResetButton) paletteResetButton.disabled = false;
}

function renderPalette(colors, label = "Palette prête") {
  currentPalette = colors.slice(0, 6);
  if (paletteSwatches) {
    paletteSwatches.innerHTML = "";
    const visibleColors = currentPalette.length ? currentPalette : ["#20262D", "#394351", "#41C7BD", "#8EECE5", "#F2A365", "#74E3C5"];
    for (const color of visibleColors) {
      const swatch = document.createElement("div");
      swatch.className = "palette-swatch";
      const chip = document.createElement("span");
      chip.className = "palette-color";
      chip.style.background = color;
      const code = document.createElement("code");
      code.textContent = currentPalette.length ? color : "--";
      swatch.append(chip, code);
      paletteSwatches.appendChild(swatch);
    }
  }

  setPaletteStatus(currentPalette.length ? label : "En attente");
  if (paletteCopyText) {
    paletteCopyText.textContent = currentPalette.length
      ? `Ventilos : ${currentPalette.join("  ")}`
      : "Aucune palette.";
  }
  updatePaletteButtons();
}

function resetPalette() {
  currentPalette = [];
  if (paletteExtractionTimer) {
    clearTimeout(paletteExtractionTimer);
    paletteExtractionTimer = null;
  }
  renderPalette([], "En attente");
}

function waitForVideoReady() {
  if (videoPreview.readyState >= 2 && videoPreview.videoWidth && videoPreview.videoHeight) {
    return Promise.resolve();
  }

  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("Vidéo pas encore prête."));
    }, 3500);

    function cleanup() {
      clearTimeout(timeout);
      videoPreview.removeEventListener("loadeddata", done);
      videoPreview.removeEventListener("canplay", done);
      videoPreview.removeEventListener("error", fail);
    }

    function done() {
      cleanup();
      resolve();
    }

    function fail() {
      cleanup();
      reject(new Error("Lecture vidéo impossible."));
    }

    videoPreview.addEventListener("loadeddata", done, { once: true });
    videoPreview.addEventListener("canplay", done, { once: true });
    videoPreview.addEventListener("error", fail, { once: true });
  });
}

function addCurrentFrameToBuckets(buckets) {
  const sourceWidth = videoPreview.videoWidth;
  const sourceHeight = videoPreview.videoHeight;
  if (!sourceWidth || !sourceHeight) return;

  const longestSide = Math.max(sourceWidth, sourceHeight);
  const scale = Math.min(1, 120 / longestSide);
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas indisponible.");
  context.drawImage(videoPreview, 0, 0, width, height);
  const pixels = context.getImageData(0, 0, width, height).data;

  for (let index = 0; index < pixels.length; index += 16) {
    const alpha = pixels[index + 3];
    if (alpha < 180) continue;
    const r = pixels[index];
    const g = pixels[index + 1];
    const b = pixels[index + 2];
    const key = `${r >> 4}:${g >> 4}:${b >> 4}`;
    const bucket = buckets.get(key) || { r: 0, g: 0, b: 0, count: 0 };
    bucket.r += r;
    bucket.g += g;
    bucket.b += b;
    bucket.count += 1;
    buckets.set(key, bucket);
  }
}

function colorsFromBuckets(buckets, limit = 6) {
  const candidates = [...buckets.values()]
    .filter((bucket) => bucket.count >= 2)
    .map((bucket) => {
      const rgb = {
        r: bucket.r / bucket.count,
        g: bucket.g / bucket.count,
        b: bucket.b / bucket.count
      };
      const hsl = rgbToHsl(rgb);
      const lightPenalty = hsl.lightness < 0.08 || hsl.lightness > 0.94 ? 0.45 : 1;
      const score = bucket.count * (0.72 + hsl.saturation * 1.15) * lightPenalty;
      return { rgb, score };
    })
    .sort((a, b) => b.score - a.score);

  const selected = [];
  for (const candidate of candidates) {
    const minDistance = selected.length < 3 ? 46 : 34;
    if (selected.every((color) => colorDistance(color, candidate.rgb) >= minDistance)) {
      selected.push(candidate.rgb);
    }
    if (selected.length >= limit) break;
  }

  if (selected.length < limit) {
    for (const candidate of candidates) {
      if (selected.every((color) => colorDistance(color, candidate.rgb) >= 22)) {
        selected.push(candidate.rgb);
      }
      if (selected.length >= limit) break;
    }
  }

  return selected.slice(0, limit).map(rgbToHex);
}

async function seekForPalette(seconds) {
  const target = clampNumber(Number(seconds) || 0, 0, currentDuration || 0);
  if (Math.abs(videoPreview.currentTime - target) < 0.04 && videoPreview.readyState >= 2) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    return;
  }

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      cleanup();
      reject(new Error("Déplacement vidéo trop lent."));
    }, 4500);

    function cleanup() {
      clearTimeout(timeout);
      videoPreview.removeEventListener("seeked", done);
      videoPreview.removeEventListener("error", fail);
    }

    function done() {
      cleanup();
      requestAnimationFrame(resolve);
    }

    function fail() {
      cleanup();
      reject(new Error("Image vidéo inaccessible."));
    }

    videoPreview.addEventListener("seeked", done, { once: true });
    videoPreview.addEventListener("error", fail, { once: true });
    videoPreview.currentTime = target;
  });
}

async function extractCurrentPalette(auto = false) {
  if (!videoPreview.src || videoPreview.hidden) return;
  try {
    if (!auto) setPaletteStatus("Analyse image...");
    await waitForVideoReady();
    const buckets = new Map();
    addCurrentFrameToBuckets(buckets);
    const colors = colorsFromBuckets(buckets);
    renderPalette(colors, auto ? "Image actuelle" : "Image analysée");
  } catch (error) {
    if (!auto) setPaletteStatus(error.message || "Palette impossible");
  }
}

async function extractClipPalette() {
  if (!videoPreview.src || !currentDuration) return;
  const bounds = getSelectionBounds();
  const sampleCount = 5;
  const sampleEnd = Math.max(bounds.start, bounds.end - 0.05);
  const step = sampleCount > 1 ? (sampleEnd - bounds.start) / (sampleCount - 1) : 0;
  const times = Array.from({ length: sampleCount }, (_, index) => bounds.start + step * index);
  const wasPlaying = !videoPreview.paused && !videoPreview.ended;
  const originalTime = videoPreview.currentTime;
  const buckets = new Map();

  try {
    setPaletteStatus("Analyse extrait...");
    videoPreview.pause();
    await waitForVideoReady();
    for (const time of times) {
      await seekForPalette(time);
      addCurrentFrameToBuckets(buckets);
    }
    renderPalette(colorsFromBuckets(buckets), "Extrait analysé");
  } catch (error) {
    setPaletteStatus(error.message || "Palette impossible");
  } finally {
    try {
      await seekForPalette(originalTime);
    } catch {
      // Best effort restore.
    }
    if (wasPlaying) videoPreview.play().catch(() => {});
  }
}

function schedulePaletteExtraction() {
  if (!palettePanel || !videoPreview.src || !currentDuration) return;
  if (paletteExtractionTimer) clearTimeout(paletteExtractionTimer);
  paletteExtractionTimer = setTimeout(() => {
    paletteExtractionTimer = null;
    extractCurrentPalette(true);
  }, 360);
}

async function copyPalette() {
  if (!currentPalette.length) return;
  const text = `Palette Kraken / ventilateurs: ${currentPalette.join("  ")}`;
  try {
    await navigator.clipboard.writeText(text);
    setPaletteStatus("Palette copiée");
  } catch {
    setPaletteStatus(text);
  }
}

function updateTimelineVisuals() {
  const bounds = getSelectionBounds();
  if (!bounds.duration) return;

  const current = clampNumber(Number(videoPreview.currentTime) || 0, 0, bounds.duration);
  const startPercent = (bounds.start / bounds.duration) * 100;
  const endPercent = (bounds.end / bounds.duration) * 100;
  const playheadPercent = (current / bounds.duration) * 100;

  timelineSelection.style.left = `${startPercent}%`;
  timelineSelection.style.right = `${100 - endPercent}%`;
  timelinePlayhead.style.left = `${playheadPercent}%`;
  timelineScrubber.value = String(current);
  timelineCurrentLabel.textContent = formatTimelineTime(current);
  timelineDurationLabel.textContent = formatSeconds(bounds.end - bounds.start);
}

// An extract saved for a longer clip exceeds the inputs' max once this video's
// length is known, and would block the form submit: fall back to the full clip.
function clampExtractToDuration() {
  if (!currentDuration || currentHistoryPreview) return false;
  let changed = false;
  if (endTimeInput.value !== "" && Number(endTimeInput.value) > currentDuration) {
    endTimeInput.value = "";
    changed = true;
  }
  if (startTimeInput.value !== "" && Number(startTimeInput.value) > Math.max(0, currentDuration - 0.1)) {
    startTimeInput.value = "";
    changed = true;
  }
  return changed;
}

function syncTimelineFromInputs() {
  const bounds = getSelectionBounds();
  if (!bounds.duration) {
    updatePreviewControlState();
    return;
  }

  startTimeInput.max = String(Math.max(0, bounds.duration - 0.1));
  endTimeInput.max = String(bounds.duration);

  for (const input of [timelineStart, timelineEnd, timelineScrubber]) {
    input.max = String(bounds.duration);
    input.disabled = false;
  }

  timelineStart.value = String(bounds.start);
  timelineEnd.value = String(bounds.end);
  const rawStart = Number(startTimeInput.value || 0);
  const rawEnd = endTimeInput.value === "" ? bounds.duration : Number(endTimeInput.value);
  endTimeInput.setCustomValidity(Number.isFinite(rawEnd) && rawEnd <= rawStart ? "La fin doit être après le début." : "");
  updateTimelineVisuals();
  updateEstimate();
  updatePreviewControlState();
}

function seekPreview(seconds) {
  if (!currentDuration || !videoPreview.src) return;
  if (currentGifUrl && currentPreviewMode === "gif") return;
  if (currentGifUrl) setPreviewMode("source");
  videoPreview.currentTime = clampNumber(Number(seconds) || 0, 0, currentDuration);
  updateTimelineVisuals();
  schedulePaletteExtraction();
}

function updatePlaybackButton() {
  const isPlaying = !videoPreview.paused && !videoPreview.ended;
  setIcon(playPauseIcon, isPlaying ? "pause" : "play");
  playPauseButton.setAttribute("aria-label", isPlaying ? "Mettre en pause" : "Lire");
  playPauseButton.title = isPlaying ? "Mettre en pause" : "Lire l'extrait";
}

function setProgress(value, message, title = "En cours") {
  const safeValue = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  progressBar.style.width = `${safeValue}%`;
  document.documentElement.style.setProperty("--preview-progress", `${safeValue * 3.6}deg`);
  progressPercent.textContent = `${safeValue}%`;
  progressTitle.textContent = title;
  progressMessage.textContent = message || "";
  updateTitleProgress(safeValue);
}

function setBusy(nextBusy, message = "") {
  isBusy = nextBusy;
  runState.textContent = message;
  runState.classList.toggle("busy", isBusy);
  if (!isBusy) document.title = BASE_TITLE;
  updateButtonState();
}

function waitForQueueResume() {
  if (!queuePaused) return Promise.resolve();
  return new Promise((resolve) => {
    queuePauseResolver = resolve;
  });
}

function releaseQueuePause() {
  const resolve = queuePauseResolver;
  queuePauseResolver = null;
  resolve?.();
}

function toggleQueuePause() {
  if (!isBusy) return;
  queuePaused = !queuePaused;
  if (!queuePaused) releaseQueuePause();
  runState.textContent = queuePaused
    ? "Pause demandée : l’élément en cours se termine, puis la file attend."
    : "Reprise de la file...";
  renderQueue();
  updateButtonState();
}

function shouldRetryQueueError(error, item) {
  if (!item || (item.sourceType === "file" && !item.file)) return false;
  const message = String(error?.message || "");
  return !/APISR|Moteur IA inconnu|FFmpeg est introuvable|yt-dlp est introuvable|Real-ESRGAN est requis|Source TikTok introuvable|Aucun MP4|fichier .*introuvable|lien TikTok invalide|configuration .*impossible|executable .*inaccessible|serveur ancien|ancienne version|serveur tourne encore/i.test(message);
}

function getRunnableQueue(items = queue) {
  return items.filter((item) => !["loading", "source-error", "done", "running", "retrying"].includes(item.status));
}

function aiModelLabel(model) {
  return AI_MODEL_LABELS[model] || AI_MODEL_LABELS.realesrgan;
}

function aiModelReady(model) {
  return model === "apisr" || model === "anisd" ? Boolean(currentTools[model]) : Boolean(currentTools.realesrgan);
}
function itemMissingAi(item) {
  return itemRequiresAnimeAi(item) && !aiModelReady(item?.settings?.aiModel);
}
function updateButtonState() {
  const hasLoading = queue.some((item) => item.status === "loading");
  const runnableItems = getRunnableQueue();
  const needsYtdlp = queue.some((item) => item.sourceType === "tiktok" && !item.sourceId);
  const needsAnimeAi = isLumaProfile(activeProfileName) ||
    getCheckedValue("enhancement", "off") === "anime-ai" ||
    runnableItems.some(itemRequiresAnimeAi);
  const missingAnimeAi = runnableItems.some(itemMissingAi) || (needsAnimeAi && !aiModelReady(aiModelSelect.value));
  const queueDisabled = isBusy || !toolsReady || hasLoading || !runnableItems.length ||
    (needsYtdlp && !currentTools.ytdlp) || missingAnimeAi;
  convertButton.disabled = queueDisabled;
  const format = normalizeFormatValue(getCheckedValue("outputFormat", "gif"));
  convertButton.textContent = runnableItems.length > 1
    ? `Convertir la file (${runnableItems.length})`
    : format === "video" ? "Générer la vidéo" : format === "luma-mp4" ? "Générer le MP4 pour Luma" : "Générer le GIF";
  if (convertQueueButton) {
    convertQueueButton.disabled = queueDisabled;
    convertQueueButton.textContent = runnableItems.length > 1
      ? `Convertir ${runnableItems.length} entrées`
      : "Convertir la file";
  }
  if (pauseQueueButton) {
    pauseQueueButton.disabled = !isBusy;
    pauseQueueButton.textContent = queuePaused ? "Reprendre" : "Pause";
    pauseQueueButton.title = queuePaused
      ? "Reprendre la file"
      : "Mettre la file en pause après l’élément en cours";
    pauseQueueButton.setAttribute("aria-label", pauseQueueButton.title);
  }
  if (stopQueueButton) {
    stopQueueButton.disabled = !isBusy || queueStopRequested;
    stopQueueButton.textContent = queueStopRequested ? "Arrêt..." : "Arrêter";
  }
  if (applyQueueModeButton) {
    const applicableItems = queue.filter((item) => item.status !== "loading" && item.status !== "source-error");
    applyQueueModeButton.disabled = isBusy || applicableItems.length < 2;
  }
  if (optimizeMoreButton) {
    const activeItem = getActiveItem();
    // Sans limite, le GIF est deja encode au meilleur profil : rien a gagner.
    const unlimited = activeItem && (activeItem.selected?.targetMiB || activeItem.targetMiB) === "unlimited";
    optimizeMoreButton.disabled = isBusy || !toolsReady || !activeItem || !activeItem.downloadUrl ||
      isMp4Url(activeItem.downloadUrl) || itemMissingAi(activeItem) || unlimited;
    optimizeMoreButton.title = unlimited ? "Déjà encodé au meilleur profil, sans limite de taille" : "";
  }
  if (compareButton) {
    compareButton.disabled = isBusy || !toolsReady || !canCompareItem(getActiveItem()) || getCompareVariants().length < 2;
  }
  if (!isBusy && missingAnimeAi && toolsReady) {
    runState.textContent = "Ce profil Luma demande un moteur IA disponible. Vérifie-le dans Paramètres avancés.";
  }
}

function getSelectedDuration() {
  const start = Number(startTimeInput.value || 0);
  const end = Number(endTimeInput.value || currentDuration || 0);
  if (Number.isFinite(start) && Number.isFinite(end) && end > start) return end - start;
  if (Number.isFinite(currentDuration) && Number.isFinite(start)) return Math.max(0, currentDuration - start);
  return null;
}

// Temps de traitement par seconde de vidéo des conversions terminées semblables
// (même amélioration et même IA, même fluidification, GIF ou vidéo) : la médiane
// tient compte de la carte graphique de cette machine, sans table figée.
function conversionTimeSamples(settings) {
  const kind = (format) => (format === "luma-mp4" || format === "video" ? "video" : "gif");
  const sameWork = (item) => (item.enhancement || "off") === settings.enhancement
    && (settings.enhancement !== "anime-ai" || (item.aiModel || "realesrgan") === settings.aiModel)
    && (item.interpolation || "off") === settings.interpolation;
  const rates = (items) => items.map((item) => {
    const elapsed = (Date.parse(item.completedAt) - Date.parse(item.startedAt)) / 1000;
    return elapsed > 0 && item.durationSeconds > 0 ? elapsed / item.durationSeconds : null;
  }).filter((rate) => rate !== null);
  const done = lastHistoryItems.filter((item) => item.status === "complete" && !item.compareLabel && sameWork(item));
  const exact = rates(done.filter((item) => kind(item.outputFormat) === kind(settings.outputFormat)));
  return exact.length ? exact : rates(done);
}

function describeConversionTime(duration) {
  const settings = {
    enhancement: getCheckedValue("enhancement", isLumaProfile(activeProfileName) ? "anime-ai" : "off"),
    aiModel: aiModelSelect.value,
    interpolation: Studio.readFields(form).interpolation || "off",
    outputFormat: normalizeFormatValue(getCheckedValue("outputFormat", "gif"))
  };
  const samples = conversionTimeSamples(settings).sort((a, b) => a - b);
  if (!samples.length) return "";
  const seconds = duration * samples[Math.floor(samples.length / 2)];
  const label = seconds < 60 ? "moins d'une minute"
    : seconds < 3600 ? `environ ${Math.round(seconds / 60)} min`
      : `environ ${Math.floor(seconds / 3600)} h ${String(Math.round((seconds % 3600) / 60)).padStart(2, "0")}`;
  return ` Durée estimée : ${label} (d'après ${samples.length} conversion${samples.length > 1 ? "s" : ""} semblable${samples.length > 1 ? "s" : ""}).`;
}

function updateEstimate() {
  updateSizeEstimate();
  const duration = getSelectedDuration();
  if (queue.length && Number.isFinite(duration) && duration > 0) {
    estimatePanel.textContent += describeConversionTime(duration);
  }
}

function updateSizeEstimate() {
  const duration = getSelectedDuration();
  const fps = getMaxFpsValue();
  const targetValue = getCheckedValue("targetMiB", "60");
  const unlimited = targetValue === "unlimited";
  const targetMiB = Number(targetValue);
  const enhancement = getCheckedValue("enhancement", isLumaProfile(activeProfileName) ? "anime-ai" : "off");

  if (!queue.length || !Number.isFinite(duration) || duration <= 0) {
    estimateBadge.className = "";
    estimateBadge.textContent = "Estimation en attente";
    estimatePanel.textContent = "Sélectionne une vidéo pour obtenir une estimation.";
    return;
  }

  const frames = Math.round(duration * fps);
  if (getCheckedValue("outputFormat", "gif") === "video") {
    const settings = Studio.readFields(form);
    const target = Number(settings.videoTargetMiB || 0);
    const played = duration / Number(settings.speed || 1) * (settings.loopMode === "pingpong" ? 2 : 1);
    const bitrate = target > 0
      ? Math.floor(target * 1024 * 1024 * 8 * 0.97 / played / 1000) - (settings.videoAudio === "keep" ? 160 : 0)
      : null;
    const tooSmall = bitrate !== null && bitrate < 120;
    estimateBadge.className = tooSmall ? "hard" : bitrate !== null && bitrate < 900 ? "warn" : "good";
    estimateBadge.textContent = tooSmall ? "Cible trop petite" : bitrate !== null ? `${bitrate} kb/s` : "Qualité constante";
    if (videoEstimate) videoEstimate.textContent = estimateBadge.textContent;
    estimatePanel.textContent = tooSmall
      ? `${formatSeconds(played)} joués : ${target} MiB ne suffisent pas. Augmente la taille cible ou raccourcis l'extrait.`
      : bitrate !== null
        ? `${formatSeconds(played)} joués à environ ${bitrate} kb/s pour tenir ${target} MiB (deux passes).`
        : `${formatSeconds(played)} joués, qualité constante : la taille dépend de l'image.`;
    return;
  }
  if (getCheckedValue("outputFormat", "gif") === "luma-mp4") {
    estimateBadge.className = "good";
    estimateBadge.textContent = "Confortable";
    const aiNote = enhancement === "anime-ai"
      ? " L'IA Anime traitera d'abord chaque image et peut prendre plusieurs minutes."
      : "";
    estimatePanel.textContent =
      `${formatSeconds(duration)} à ${fps} FPS max, environ ${frames} images encodées en H.264 pour Luma, sans limite de taille ni palette.${aiNote}`;
    return;
  }
  const enhancementNote = enhancement === "anime-ai"
    ? " L'IA Anime traitera d'abord chaque image et peut prendre plusieurs minutes."
    : enhancement === "clean"
      ? " Le nettoyage réduira les artefacts avant l'encodage."
      : "";
  if (unlimited) {
    // Mesure sur des GIF 640 x 640 au meilleur profil : 60 a 155 Ko par image,
    // environ 117 Ko en mediane. La taille reelle depend surtout du contenu.
    const mib = (kbPerFrame) => Math.max(1, Math.round(frames * kbPerFrame / 1024));
    estimateBadge.className = mib(117) > 300 ? "warn" : "good";
    estimateBadge.textContent = `≈ ${mib(117)} MiB`;
    estimatePanel.textContent = `${formatSeconds(duration)} à ${fps} FPS max, environ ${frames} images encodées au meilleur profil, sans limite de taille : autour de ${mib(117)} MiB (${mib(60)} à ${mib(160)} MiB selon l'image).${enhancementNote}`;
    return;
  }
  const pixelLoad = frames * 640 * 640;
  const density = pixelLoad / Math.max(targetMiB, 1);
  const level = density > 11_000_000 ? "hard" : density > 7_000_000 ? "warn" : "good";
  const label = level === "hard" ? "Difficile" : level === "warn" ? "Moyen" : "Confortable";

  estimateBadge.className = level;
  estimateBadge.textContent = label;
  const fpsLabel = fps >= 60 ? "60 FPS max expérimental" : `${fps} FPS max`;
  const experimentalNote = fps >= 60 ? " Le format GIF peut recaler légèrement le timing selon le lecteur." : "";
  estimatePanel.textContent = `${formatSeconds(duration)} à ${fpsLabel}, environ ${frames} images à optimiser pour ${targetMiB} MiB.${experimentalNote}${enhancementNote} ${
    level === "hard"
      ? "Il faudra probablement baisser FPS, couleurs ou durée."
      : level === "warn"
        ? "L'affinage devrait aider à rester proche de la limite."
        : "La conversion devrait garder une bonne marge de qualité."
  }`;
}

function updateEnhancementUi() {
  const mode = getCheckedValue("enhancement", isLumaProfile(activeProfileName) ? "anime-ai" : "off");
  aiModelField.hidden = mode !== "anime-ai";
  enhancementHint.classList.toggle("ai", mode === "anime-ai");
  enhancementHint.textContent = mode === "anime-ai"
    ? (aiModelSelect.value === "apisr" ? "APISR reconstruit les traits avec ta carte NVIDIA. Compare le rendu selon la source ; les textures peuvent changer."
      : aiModelSelect.value === "anisd" ? "AniSD nettoie la compression sans redessiner, via TensorRT. Plus lent qu'APISR ; le premier usage prépare le moteur (environ 45 s)."
      : "Real-ESRGAN reconstruit les contours et textures avant la conversion.")
    : mode === "clean"
      ? "Nettoyage léger des blocs, du bruit et des contours avec FFmpeg."
      : "Aucun traitement supplémentaire.";
  interpolationHint.hidden = !interpolationToggle.checked;
}

function updateCropPreview() {
  const zoom = Number(cropZoom.value || 1);
  const x = Number(cropX.value || 0);
  const y = Number(cropY.value || 0);
  const fitMode = getCheckedValue("fitMode", "cover") === "contain" ? "contain" : "cover";
  const contain = fitMode === "contain";
  cropZoomOutput.textContent = `${zoom.toFixed(2)}x`;
  cropXOutput.textContent = String(x);
  cropYOutput.textContent = String(y);

  for (const input of [cropZoom, cropX, cropY]) {
    input.disabled = contain;
    input.closest(".range-field")?.classList.toggle("disabled", contain);
  }

  videoPreview.style.objectFit = contain ? "contain" : "cover";
  videoPreview.style.objectPosition = contain ? "50% 50%" : `${(x + 100) / 2}% ${(y + 100) / 2}%`;
  const studioTransform = videoPreview.dataset.studioTransform || "";
  videoPreview.style.transform = [studioTransform, contain ? "" : `scale(${zoom})`]
    .filter(Boolean).join(" ") || "none";
  videoPreview.style.transformOrigin = "center";
}

function renderToolStatus(tools, appVersion = "") {
  currentTools = tools || {};
  const serverVersionOk = appVersion === APP_VERSION;
  const items = [
    ...(serverVersionOk ? [] : [{ label: "Serveur", ok: false, customText: "Serveur ancien" }]),
    { label: "FFmpeg", ok: tools.ffmpeg },
    { label: "FFprobe", ok: tools.ffprobe },
    { label: "gifski", ok: tools.gifski, optional: true },
    { label: "yt-dlp", ok: tools.ytdlp, optional: true },
    { label: "Real-ESRGAN", ok: tools.realesrgan, optional: true },
    { label: "APISR", ok: tools.apisr, optional: true },
    { label: "AniSD", ok: tools.anisd, optional: true },
    { label: "RIFE", ok: tools.rife, optional: true }
  ];

  toolStatus.innerHTML = "";
  for (const item of items) {
    const pill = document.createElement("span");
    pill.className = `pill ${item.ok ? "ok" : "missing"}`;
    pill.textContent = item.customText || (item.ok ? `${item.label} prêt` : `${item.label} absent${item.optional ? " optionnel" : ""}`);
    toolStatus.appendChild(pill);
  }

  toolsReady = Boolean(tools.ffmpeg) && serverVersionOk;
  gifskiRadio.disabled = !tools.gifski;
  gifskiOption.classList.toggle("disabled", !tools.gifski);
  if (!tools.gifski && gifskiRadio.checked) autoRadio.checked = true;
  animeEnhanceRadio.disabled = !(tools.realesrgan || tools.apisr || tools.anisd);
  for (const option of aiModelSelect.options) option.disabled = !aiModelReady(option.value);
  animeEnhanceOption.classList.toggle("disabled", !(tools.realesrgan || tools.apisr || tools.anisd));
  if (!(tools.realesrgan || tools.apisr || tools.anisd) && animeEnhanceRadio.checked && !isLumaProfile(activeProfileName)) originalEnhanceRadio.checked = true;
  interpolationToggle.disabled = !tools.rife;
  if (!tools.rife) interpolationToggle.checked = false;
  updateEnhancementUi();

  tiktokStatusBadge.className = tools.ytdlp ? "ok" : "error";
  tiktokStatusBadge.textContent = tools.ytdlp ? "yt-dlp prêt" : "yt-dlp absent";
  addTiktokButton.disabled = isBusy || !tools.ytdlp || !serverVersionOk;

  if (!serverVersionOk) {
    runState.textContent = "Serveur ancien. Ferme node.exe puis relance Kraken GIF Optimizer.";
  } else if (!tools.ffmpeg) {
    runState.textContent = "FFmpeg doit être installé avant la conversion.";
  } else if (!tools.gifski) {
    runState.textContent = "Auto utilisera FFmpeg. gifski CLI absent.";
  }

  updateButtonState();
}

function renderGifskiConfig(config = {}, tools = {}, message = "", tone = "") {
  const configuredPath = config.gifskiPath || "";
  const configuredYtdlpPath = config.ytdlpPath || "";
  const configuredRealesrganPath = config.realesrganPath || "";
  gifskiPathInput.value = configuredPath;
  ytdlpPathInput.value = configuredYtdlpPath;
  realesrganPathInput.value = configuredRealesrganPath || tools.realesrganPath || "";
  gifskiConfigBadge.className = "";
  ytdlpConfigBadge.className = "";
  realesrganConfigBadge.className = "";

  if (tools.gifski) {
    gifskiConfigBadge.textContent = "gifski prêt";
    gifskiConfigBadge.classList.add("ok");
  } else if (configuredPath) {
    gifskiConfigBadge.textContent = "gifski à vérifier";
    gifskiConfigBadge.classList.add("warn");
  } else {
    gifskiConfigBadge.textContent = "gifski absent";
  }

  if (tools.ytdlp) {
    ytdlpConfigBadge.textContent = "yt-dlp prêt";
    ytdlpConfigBadge.classList.add("ok");
  } else if (configuredYtdlpPath) {
    ytdlpConfigBadge.textContent = "yt-dlp à vérifier";
    ytdlpConfigBadge.classList.add("warn");
  } else {
    ytdlpConfigBadge.textContent = "yt-dlp absent";
  }

  if (tools.realesrgan) {
    realesrganConfigBadge.textContent = "IA Anime prête";
    realesrganConfigBadge.classList.add("ok");
  } else if (configuredRealesrganPath) {
    realesrganConfigBadge.textContent = "IA à vérifier";
    realesrganConfigBadge.classList.add("warn");
  } else {
    realesrganConfigBadge.textContent = "IA absente";
  }

  gifskiConfigMessage.className = tone;
  gifskiConfigMessage.textContent = message || "FFmpeg reste le moteur de base. yt-dlp sert aux liens TikTok.";
  loadYtdlpInfo();
}

// TikTok casse regulierement les anciennes versions de yt-dlp : la date de la
// version est affichee, et yt-dlp se met a jour lui-meme (-U).
function renderYtdlpInfo(info, message = "", tone = "") {
  let text = "yt-dlp absent : les liens TikTok sont indisponibles.";
  let infoTone = "";
  if (info && !info.version) {
    text = "Version de yt-dlp illisible.";
    infoTone = "warn";
  } else if (info) {
    const age = info.ageDays === 0 ? "aujourd'hui" : `il y a ${info.ageDays} jour${info.ageDays > 1 ? "s" : ""}`;
    text = info.stale
      ? `yt-dlp ${info.version}, sorti ${age} : trop ancien, TikTok risque de le bloquer.`
      : `yt-dlp ${info.version}, sorti ${age}.`;
    infoTone = info.stale ? "warn" : "ok";
  }
  ytdlpVersionText.textContent = message || text;
  ytdlpVersionText.className = message ? tone : infoTone;
  updateYtdlpButton.disabled = !info;
}

async function loadYtdlpInfo() {
  try {
    const response = await fetch("/api/tools/ytdlp", { cache: "no-store" });
    const payload = await readJsonResponse(response, "Version de yt-dlp indisponible.");
    if (!response.ok) throw new Error(payload.error || "Version de yt-dlp indisponible.");
    renderYtdlpInfo(payload.ytdlp);
  } catch (error) {
    renderYtdlpInfo(null, error.message || "Version de yt-dlp indisponible.", "error");
  }
}

async function updateYtdlp() {
  updateYtdlpButton.disabled = true;
  updateYtdlpButton.textContent = "Mise à jour...";
  ytdlpVersionText.className = "";
  ytdlpVersionText.textContent = "Recherche de la dernière version de yt-dlp...";
  try {
    const response = await fetch("/api/tools/ytdlp/update", { method: "POST" });
    const payload = await readJsonResponse(response, "Mise à jour de yt-dlp impossible.");
    if (!response.ok || !payload.ok) throw new Error(payload.error || "Mise à jour de yt-dlp impossible.");
    const current = payload.after || payload.before;
    renderYtdlpInfo(current, payload.status === "updated"
      ? `yt-dlp mis à jour : ${payload.before?.version || "?"} → ${current?.version || "?"}.`
      : `yt-dlp est déjà à jour (${current?.version || "?"}).`, "ok");
  } catch (error) {
    ytdlpVersionText.className = "error";
    ytdlpVersionText.textContent = error.message || "Mise à jour de yt-dlp impossible.";
  } finally {
    updateYtdlpButton.textContent = "Mettre à jour yt-dlp";
    updateYtdlpButton.disabled = false;
  }
}

async function loadConfig() {
  try {
    const response = await fetch("/api/config", { cache: "no-store" });
    const payload = await readJsonResponse(response, "Configuration indisponible.");
    if (!response.ok) throw new Error(payload.error || "Configuration indisponible.");
    renderToolStatus(payload.tools || {}, payload.appVersion);
    renderGifskiConfig(payload.config || {}, payload.tools || {});
  } catch {
    renderGifskiConfig({}, {}, "Configuration indisponible.", "error");
    await loadStatus();
  }
}

async function saveGifskiConfig(pathValue) {
  saveGifskiPathButton.disabled = true;
  clearGifskiPathButton.disabled = true;
  clearYtdlpPathButton.disabled = true;
  clearRealesrganPathButton.disabled = true;
  gifskiConfigMessage.className = "";
  gifskiConfigMessage.textContent = "Vérification...";

  try {
    const response = await fetch("/api/config", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        gifskiPath: pathValue,
        ytdlpPath: ytdlpPathInput.value,
        realesrganPath: realesrganPathInput.value
      })
    });
    const payload = await readJsonResponse(response, "Configuration refusée.");
    if (!response.ok) throw new Error(payload.error || "Configuration refusée.");
    renderToolStatus(payload.tools || {}, payload.appVersion);
    renderGifskiConfig(
      payload.config || {},
      payload.tools || {},
      "Configuration enregistrée.",
      "ok"
    );
  } catch (error) {
    gifskiConfigBadge.textContent = "Refusé";
    gifskiConfigBadge.className = "error";
    gifskiConfigMessage.className = "error";
    gifskiConfigMessage.textContent = error.message || "Configuration refusée.";
    await loadStatus();
  } finally {
    saveGifskiPathButton.disabled = false;
    clearGifskiPathButton.disabled = false;
    clearYtdlpPathButton.disabled = false;
    clearRealesrganPathButton.disabled = false;
  }
}

async function loadStatus() {
  try {
    const response = await fetch("/api/status", { cache: "no-store" });
    const data = await readJsonResponse(response, "Statut serveur invalide.");
    renderToolStatus(data.tools || {}, data.appVersion);
  } catch {
    toolStatus.innerHTML = '<span class="pill missing">Serveur indisponible</span>';
  }
}

async function loadHistory() {
  try {
    const response = await fetch("/api/jobs", { cache: "no-store" });
    const payload = await readJsonResponse(response, "Historique indisponible.");
    if (!response.ok) throw new Error(payload.error || "Historique indisponible.");
    renderHistory(payload.jobs || []);
    updateEstimate();
  } catch {
    historyList.innerHTML = '<div class="history-empty">Historique indisponible.</div>';
  }
}

function historyMatches(item) {
  const query = (historySearch?.value || "").trim().toLowerCase();
  const filter = historyFilter?.value || "all";
  if (query) {
    const haystack = [item.outputName, item.queueName, item.inputName, item.accountName, item.batchName]
      .filter(Boolean).join(" ").toLowerCase();
    if (!haystack.includes(query)) return false;
  }
  if (filter === "error") return item.status === "error" || item.status === "cancelled";
  if (filter === "luma") return item.luma?.status === "ok";
  if (filter === "gif") return /\.gif$/i.test(item.outputName || "");
  if (filter === "luma-mp4") return item.outputFormat === "luma-mp4";
  if (filter === "video") return item.outputFormat === "video";
  return true;
}

function renderHistory(allItems) {
  lastHistoryItems = allItems;
  const items = allItems.filter(historyMatches);
  historyTitle.textContent = items.length === allItems.length
    ? `${items.length} conversion${items.length > 1 ? "s" : ""}`
    : `${items.length} / ${allItems.length} conversions`;
  historyList.innerHTML = "";

  if (!items.length) {
    historyList.innerHTML = '<div class="history-empty">Aucune conversion pour le moment.</div>';
    return;
  }

  const groups = new Map();
  for (const item of items.slice(0, 60)) {
    const key = item.batchId || item.id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }

  for (const [batchId, batchItems] of groups) {
    batchItems.sort((a, b) => {
      const aPosition = Number(a.queuePosition);
      const bPosition = Number(b.queuePosition);
      if (Number.isInteger(aPosition) && Number.isInteger(bPosition) && aPosition !== bPosition) {
        return aPosition - bPosition;
      }
      return (Date.parse(a.completedAt || a.updatedAt || "") || 0)
        - (Date.parse(b.completedAt || b.updatedAt || "") || 0);
    });

    if (batchItems.length === 1) {
      historyList.appendChild(renderHistoryItem(batchItems[0]));
      continue;
    }

    const group = document.createElement("section");
    group.className = "history-group";

    const groupButton = document.createElement("button");
    groupButton.className = "history-group-head";
    groupButton.type = "button";
    const initiallyExpanded = batchItems.length === 1 || expandedHistoryBatches.has(batchId);
    groupButton.setAttribute("aria-expanded", String(initiallyExpanded));

    const groupText = document.createElement("span");
    groupText.className = "history-group-text";
    const groupTitle = document.createElement("strong");
    groupTitle.textContent = batchItems[0].batchName || `File du ${formatBatchDate(batchItems[0].batchStartedAt || batchItems[0].startedAt)}`;
    const groupMeta = document.createElement("small");
    const groupDate = batchItems[0].batchStartedAt || batchItems[0].startedAt || batchItems[0].completedAt;
    groupMeta.textContent = `${batchItems.length} GIF${batchItems.length > 1 ? "s" : ""} · ${formatBatchDate(groupDate)}`;
    groupText.append(groupTitle, groupMeta);

    const groupChevron = document.createElement("span");
    groupChevron.className = "history-group-chevron";
    groupChevron.setAttribute("aria-hidden", "true");
    const groupIcon = createIcon(initiallyExpanded ? "minus" : "plus");
    groupChevron.append(groupIcon);
    groupButton.append(groupText, groupChevron);

    const groupItems = document.createElement("div");
    groupItems.className = "history-group-items";
    groupItems.hidden = !initiallyExpanded;
    for (const item of batchItems) groupItems.appendChild(renderHistoryItem(item));

    groupButton.addEventListener("click", () => {
      const expanded = groupButton.getAttribute("aria-expanded") === "true";
      groupButton.setAttribute("aria-expanded", String(!expanded));
      groupItems.hidden = expanded;
      setIcon(groupIcon, expanded ? "plus" : "minus");
      if (expanded) expandedHistoryBatches.delete(batchId);
      else expandedHistoryBatches.add(batchId);
    });

    const comparable = batchItems.filter((item) => item.status === "complete" && item.downloadUrl);
    if (isCompareBatch(batchItems) && comparable.length >= 2) {
      const bar = document.createElement("div");
      bar.className = "history-group-bar";
      const sideBySide = document.createElement("button");
      sideBySide.className = "history-preview";
      sideBySide.type = "button";
      sideBySide.title = "Voir les versions côte à côte, image par image";
      sideBySide.textContent = "Côte à côte";
      sideBySide.addEventListener("click", () => openComparison(groupTitle.textContent, comparable));
      bar.append(groupButton, sideBySide);
      group.append(bar, groupItems);
    } else {
      group.append(groupButton, groupItems);
    }
    historyList.appendChild(group);
  }
}

function renderHistoryItem(item) {
    if (item.luma?.status === "ok" && !lumaImportStates.has(item.id)) {
      lumaImportStates.set(item.id, { status: "success", message: item.luma.message || "Déjà dans Luma." });
    }
    const isGif = /\.gif$/i.test(item.outputName || "");
    const row = document.createElement("div");
    row.className = `history-item ${item.id === historyPreviewJobId ? "previewing" : ""}`;
    row.dataset.jobId = item.id;

    const text = document.createElement("div");
    const title = document.createElement("strong");
    const itemNumber = item.queueNumber ? `${queueNumberLabel(item)} · ` : "";
    title.textContent = `${itemNumber}${getDisplayName(item)}`;
    const meta = document.createElement("small");
    const selected = item.selected || {};
    // Le score et la cible en MiB ne concernent que les GIF.
    const score = item.status === "complete" && isGif ? computeQualityScore(item) : null;
    const bits = [
      item.outputName || getFileLabel(item),
      item.completedAt ? formatDateTime(item.completedAt) : formatDateTime(item.updatedAt),
      item.queuePosition && item.batchSize ? `élément ${item.queuePosition}/${item.batchSize}` : null,
      score ? `score ${score}/100` : null,
      selected.mib ? `${selected.mib} MiB` : null,
      selected.fps ? `${selected.fps} FPS` : null,
      isGif && item.targetMiB ? (item.targetMiB === "unlimited" ? "sans limite" : `${item.targetMiB} MiB cible`) : null
    ].filter(Boolean);
    meta.textContent = bits.join(" - ");
    text.append(title, meta);

    const actions = document.createElement("div");
    actions.className = "history-actions";
    const badge = document.createElement("span");
    badge.className = `history-badge ${item.status === "complete" ? "ok" : item.status === "error" ? "error" : ""}`;
    badge.textContent = item.status === "complete"
      ? "Prêt"
      : item.status === "error"
        ? (item.interrupted ? "Interrompue" : "Erreur")
        : item.status === "cancelled" ? "Annulée" : "En cours";
    actions.appendChild(badge);

    if (item.downloadUrl) {
      const previewButton = document.createElement("button");
      previewButton.className = "history-preview";
      previewButton.type = "button";
      previewButton.dataset.historyPreview = item.id;
      previewButton.setAttribute("aria-pressed", item.id === historyPreviewJobId ? "true" : "false");
      previewButton.textContent = item.id === historyPreviewJobId ? "Affiché" : "Aperçu";
      previewButton.addEventListener("click", () => previewHistoryGif(item));
      actions.appendChild(previewButton);

      const link = document.createElement("a");
      link.className = "history-link";
      link.href = item.downloadUrl;
      link.download = "";
      link.textContent = outputLabel(item);
      actions.appendChild(link);

      const lumaButton = document.createElement("button");
      lumaButton.className = "history-preview luma-history-button";
      lumaButton.type = "button";
      lumaButton.dataset.lumaImport = item.id;
      applyLumaButtonState(lumaButton, item.id);
      lumaButton.addEventListener("click", () => addJobToLuma(item.id));
      actions.appendChild(lumaButton);

      const revealButton = document.createElement("button");
      revealButton.className = "history-preview";
      revealButton.type = "button";
      revealButton.title = "Ouvrir l'Explorateur sur ce fichier";
      revealButton.textContent = "Dossier";
      revealButton.addEventListener("click", () => revealHistoryJob(item));
      actions.appendChild(revealButton);
    }
    if (item.fields && item.status !== "running" && item.status !== "queued") {
      const reuse = document.createElement("button");
      reuse.className = "history-preview";
      reuse.type = "button";
      reuse.title = "Reprendre le format, l'atelier, l'IA et l'envoi à Luma de cette conversion (sans son extrait)";
      reuse.textContent = "Réglages";
      reuse.addEventListener("click", () => applyHistorySettings(item));
      actions.appendChild(reuse);
    }
    if (item.inputUrl && item.status !== "running" && item.status !== "queued") {
      const compare = document.createElement("button");
      compare.className = "history-preview";
      compare.type = "button";
      compare.title = "Régénérer cette vidéo avec chaque IA, le nom du moteur incrusté";
      compare.textContent = "Comparer les IA";
      compare.addEventListener("click", () => compareHistoryItem(item));
      actions.appendChild(compare);
    }
    if (item.luma?.status === "error" || item.luma?.status === "pending") {
      const warning = document.createElement("small");
      warning.className = "history-luma-error";
      warning.textContent = `Luma : ${item.luma.message}`;
      text.appendChild(warning);
    }
    if (item.status !== "running" && item.status !== "queued") {
      const remove = document.createElement("button");
      remove.className = "history-delete";
      remove.type = "button";
      remove.title = "Supprimer cette conversion et ses fichiers";
      remove.setAttribute("aria-label", "Supprimer cette conversion");
      remove.append(createIcon("x"));
      remove.addEventListener("click", () => deleteHistoryJob(item));
      actions.appendChild(remove);
    }

    row.append(text, actions);
    return row;
}

function applyLumaButtonState(button, jobId) {
  const state = lumaImportStates.get(jobId) || { status: "idle", message: "" };
  const labels = {
    idle: "Ajouter à Luma",
    pending: "Ajout…",
    success: "Ajouté à Luma",
    error: "Réessayer"
  };
  button.textContent = labels[state.status] || labels.idle;
  button.disabled = state.status === "pending" || state.status === "success";
  button.classList.toggle("success", state.status === "success");
  button.classList.toggle("error", state.status === "error");
  button.title = state.message || "Ajouter aux médias Luma";
}

function refreshLumaButtons(jobId) {
  for (const button of document.querySelectorAll(`[data-luma-import="${jobId}"]`)) {
    applyLumaButtonState(button, jobId);
  }
}

async function addJobToLuma(jobId, mode = "add", name = "") {
  if (!jobId || lumaImportStates.get(jobId)?.status === "pending") return;
  if (mode !== "add" && lumaImportStates.get(jobId)?.status === "success") lumaImportStates.delete(jobId);
  lumaImportStates.set(jobId, {
    status: "pending",
    message: mode === "add" ? "Luma prépare le média…" : "Luma prépare le média et la scène…"
  });
  refreshLumaButtons(jobId);
  runState.textContent = mode === "show" ? "Envoi à Luma et affichage sur le Kraken…" : "Envoi à Luma…";
  try {
    const response = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/luma`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(name ? { mode, name } : { mode })
    });
    const payload = await readJsonResponse(response, "Import Luma indisponible.");
    if (!response.ok || !payload.ok) throw new Error(payload.error || "Luma a refusé le GIF.");
    lumaImportStates.set(jobId, {
      status: "success",
      message: payload.message || "GIF ajouté aux médias Luma."
    });
    runState.textContent = payload.message || "Ajouté à Luma.";
  } catch (error) {
    lumaImportStates.set(jobId, {
      status: "error",
      message: error.message || "Import Luma impossible."
    });
    runState.textContent = error.message || "Import Luma impossible.";
  }
  refreshLumaButtons(jobId);
}

function setHistoryPreviewActive(jobId) {
  historyPreviewJobId = jobId;
  for (const row of historyList.querySelectorAll(".history-item")) {
    const active = Boolean(jobId) && row.dataset.jobId === jobId;
    row.classList.toggle("previewing", active);
    const button = row.querySelector("[data-history-preview]");
    if (button) {
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.textContent = active ? "Affiché" : "Aperçu";
    }
  }
}

function previewHistoryGif(item) {
  if (!item?.downloadUrl) return;
  const label = item.outputName || getDisplayName(item) || "GIF historique";
  setHistoryPreviewActive(item.id);
  document.documentElement.classList.add("history-preview-active");
  currentHistoryPreview = item;
  currentPreviewMode = "gif";
  loadVideoSource(item.inputUrl || null, `Source - ${label}`);
  showFinalGif(item.downloadUrl, `Historique - ${label}`, item);
  if (window.matchMedia("(max-width: 920px)").matches) {
    monitorPanel?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function loadVideoSource(source, label = "Aucune source") {
  setPlaceholderText("640");
  currentVideoLabel = label || "Aucune source";
  setPreviewSourceLabel(currentVideoLabel);

  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  }

  if (!source) {
    currentDuration = null;
    videoPreview.removeAttribute("src");
    videoPreview.load();
    videoPreview.hidden = true;
    gifPreview.hidden = true;
    mp4Preview.hidden = true;
    screenPlaceholder.hidden = false;
    updatePreviewControlState();
    if (palettePanel) palettePanel.hidden = true;
    resetPalette();
    updateEstimate();
    return;
  }

  if (palettePanel) palettePanel.hidden = false;
  resetPalette();
  setPaletteStatus("Chargement vidéo");
  if (typeof source === "string") {
    videoPreview.src = source;
  } else {
    previewUrl = URL.createObjectURL(source);
    videoPreview.src = previewUrl;
  }
  videoPreview.hidden = currentPreviewMode !== "source";
  screenPlaceholder.hidden = true;
  currentDuration = null;
  videoPreview.onloadedmetadata = () => {
    currentDuration = Number.isFinite(videoPreview.duration) ? videoPreview.duration : null;
    endTimeInput.placeholder = currentDuration ? formatSeconds(currentDuration) : "auto";
    if (clampExtractToDuration()) saveActiveItemSettings();
    syncTimelineFromInputs();
    seekPreview(getSelectionBounds().start);
    updatePlaybackButton();
    schedulePaletteExtraction();
    updatePreviewControlState();
  };
  if (currentPreviewMode === "source") videoPreview.play().catch(() => {});
  updateCropPreview();
  updatePreviewControlState();
  updatePaletteButtons();
}

function showPreview(source, label = "Aucune source") {
  clearFinalGif();
  document.documentElement.classList.remove("history-preview-active");
  currentPreviewMode = "source";
  loadVideoSource(source, label);
}

function showQueuePreview(item) {
  if (!item) {
    showPreview(null);
    return;
  }

  if (item.downloadUrl) {
    currentHistoryPreview = null;
    currentPreviewMode = "gif";
    loadVideoSource(item.inputUrl || null, `Source - ${queueNumberLabel(item)} ${getQueueName(item)}`);
    showFinalGif(item.downloadUrl, `${queueNumberLabel(item)} - ${getQueueName(item)}`);
    return;
  }

  if (item.sourceType === "file") {
    showPreview(item.file, getQueueName(item));
    return;
  }

  if (item.videoUrl) {
    showPreview(item.videoUrl, getQueueName(item));
    return;
  }

  showPreview(null, getQueueName(item));
  setPlaceholderText(item.status === "loading" ? "..." : "TikTok");
}

function selectQueueItem(itemOrId) {
  saveActiveItemSettings();
  const item = typeof itemOrId === "string"
    ? queue.find((entry) => entry.id === itemOrId)
    : itemOrId;

  if (!item) {
    activeQueueId = null;
    applyEditorSettings(getDefaultItemSettings());
    showQueuePreview(null);
    persistQueueState();
    renderQueue();
    return;
  }

  activeQueueId = item.id;
  applyEditorSettings(getItemSettings(item));
  showQueuePreview(item);
  persistQueueState();
  renderQueue();
  updateEstimate();
  updateButtonState();
}

function addFiles(files) {
  const videos = Array.from(files || []).filter((file) => {
    return file.type.startsWith("video/") || /\.(mp4|m4v|mov|webm|mkv)$/i.test(file.name);
  });
  const settings = getInheritableEditorSettings();

  const nextItems = videos.map((file) => ({
    id: makeId(),
    queueNumber: allocateQueueNumber(),
    sourceType: "file",
    file,
    queueName: file.name,
    name: file.name,
    status: "pending",
    detail: formatBytes(file.size),
    progress: 0,
    downloadUrl: null,
    selected: null,
    error: null,
    settings: { ...settings }
  }));

  queue.push(...nextItems);
  persistQueueState();
  for (const item of nextItems) storeQueueFile(item);

  resultPanel.hidden = true;
  resultStats.innerHTML = "";
  attemptsEl.innerHTML = "";
  setProgress(0, "Prêt pour la conversion.", "En attente");
  markSteps("upload", false);
  if (!activeQueueId && nextItems[0]) {
    selectQueueItem(nextItems[0]);
  } else {
    renderQueue();
    updateEstimate();
  }
  updateButtonState();
}

async function prepareTikTokSource(item) {
  updateQueueItem(item, {
    status: "loading",
    detail: "Préparation de la vidéo",
    progress: 5
  });
  if (activeQueueId === item.id) showQueuePreview(item);

  try {
    const response = await fetch("/api/sources/tiktok", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: item.url })
    });
    const payload = await readJsonResponse(response, "Préparation TikTok impossible.");
    if (!response.ok || !payload.source) {
      throw new Error(payload.error || "Préparation TikTok impossible.");
    }

    const source = payload.source;
    updateQueueItem(item, {
      status: "pending",
      name: item.sourceTitle
        ? `${item.sourceTitle} · ${source.accountName || "TikTok"}`
        : item.originTitle
          ? `${item.originTitle} · ${source.accountName || "TikTok"}`
          : source.accountName || source.inputName || "TikTok",
      sourceId: source.id,
      sourceUrl: source.sourceUrl,
      accountName: source.accountName,
      accountSlug: source.accountSlug,
      inputName: source.inputName,
      videoId: source.videoId,
      videoUrl: source.videoUrl,
      sizeBytes: source.sizeBytes,
      detail: `${source.inputName || "MP4"} - ${source.sizeMiB} MiB`,
      progress: 0
    });
    setSourceMessage("TikTok prêt pour la prévisualisation.", "ok");
    if (activeQueueId === item.id) selectQueueItem(item.id);
    if (item.inboxId) {
      // Le retrait de la boîte d'entrée est secondaire : la source est déjà prête.
      await fetch(`/api/inbox/${encodeURIComponent(item.inboxId)}`, { method: "DELETE" }).catch(() => {});
      item.inboxId = "";
      persistQueueState();
    }
  } catch (error) {
    updateQueueItem(item, {
      status: "source-error",
      detail: error.message || "Erreur de préparation",
      progress: 100,
      error: error.message || "Erreur"
    });
    setSourceMessage(error.message || "Erreur de préparation TikTok.", "error");
    if (activeQueueId === item.id) showQueuePreview(item);
  } finally {
    updateButtonState();
  }
}

async function loadKuroInbox() {
  try {
    const response = await fetch("/api/inbox", { cache: "no-store" });
    const payload = await readJsonResponse(response, "Boîte d’entrée Kuro indisponible.");
    if (!response.ok) throw new Error(payload.error || "Boîte d’entrée Kuro indisponible.");
    const knownInboxIds = new Set(queue.map((item) => item.inboxId).filter(Boolean));
    for (const entry of payload.items || []) {
      if (entry?.id && entry.path && !knownInboxIds.has(entry.id)) {
        knownInboxIds.add(entry.id);
        await addInboxFile(entry);
        continue;
      }
      if (!entry?.id || !isTikTokUrl(entry.url) || knownInboxIds.has(entry.id)) continue;
      const item = {
        id: makeId(),
        queueNumber: allocateQueueNumber(),
        inboxId: entry.id,
        originTitle: entry.contextTitle || "Kuro",
        sourceTitle: entry.candidateTitle || "",
        sourceType: "tiktok",
        url: entry.url,
        queueName: entry.candidateTitle || entry.contextTitle || "TikTok",
        name: entry.candidateTitle
          ? `${entry.candidateTitle} · TikTok`
          : `${entry.contextTitle || "Kuro"} · TikTok`,
        status: "loading",
        detail: "Reçu depuis Kuro · préparation de la vidéo",
        progress: 0,
        downloadUrl: null,
        selected: null,
        error: null,
        settings: getInheritableEditorSettings()
      };
      queue.push(item);
      persistQueueState();
      knownInboxIds.add(entry.id);
      if (!activeQueueId) selectQueueItem(item);
      else renderQueue();
      await prepareTikTokSource(item);
    }
  } catch (error) {
    console.warn("Boîte d’entrée Kuro non chargée :", error.message);
  }
}

function addTikTokUrl() {
  if (!currentTools.ytdlp) {
    setSourceMessage("Configure yt-dlp.exe avant d'ajouter un lien TikTok.", "error");
    return;
  }

  const url = tiktokUrlInput.value.trim();
  if (!isTikTokUrl(url)) {
    setSourceMessage("Lien TikTok invalide.", "error");
    return;
  }

  const item = {
    id: makeId(),
    queueNumber: allocateQueueNumber(),
    sourceType: "tiktok",
    url,
    queueName: "TikTok",
    name: "TikTok",
    status: "loading",
    detail: "Préparation de la vidéo",
    progress: 0,
    downloadUrl: null,
    selected: null,
    error: null,
    settings: getInheritableEditorSettings()
  };

  queue.push(item);
  persistQueueState();
  tiktokUrlInput.value = "";
  setSourceMessage("Préparation du TikTok...", "");
  resultPanel.hidden = true;
  resultStats.innerHTML = "";
  attemptsEl.innerHTML = "";
  setProgress(0, "Prêt pour la conversion.", "En attente");
  markSteps("upload", false);
  selectQueueItem(item);
  updateButtonState();
  prepareTikTokSource(item);
}

function moveQueueItem(item, direction) {
  saveActiveItemSettings();
  const index = queue.findIndex((entry) => entry.id === item.id);
  const nextIndex = index + direction;
  if (index < 0 || nextIndex < 0 || nextIndex >= queue.length) return;
  [queue[index], queue[nextIndex]] = [queue[nextIndex], queue[index]];
  persistQueueState();
  renderQueue();
}

async function removeQueueItem(item) {
  if (!item || isBusy) return;
  saveActiveItemSettings();

  if (item.inboxId) {
    try {
      const response = await fetch(`/api/inbox/${encodeURIComponent(item.inboxId)}`, { method: "DELETE" });
      if (!response.ok && response.status !== 404) {
        const payload = await readJsonResponse(response, "Suppression de l'entrée Kuro impossible.");
        throw new Error(payload.error || "Suppression de l'entrée Kuro impossible.");
      }
    } catch (error) {
      runState.textContent = error.message || "Suppression impossible.";
      return;
    }
  }

  queue = queue.filter((entry) => entry.id !== item.id);
  await removeQueueFile(item.id);
  persistQueueState();
  if (activeQueueId === item.id) {
    selectQueueItem(queue[0] || null);
  } else {
    renderQueue();
    updateEstimate();
  }
  updateButtonState();
}

function reorderQueueItem(draggedId, targetId) {
  if (isBusy || !draggedId || !targetId || draggedId === targetId) return;
  saveActiveItemSettings();
  const fromIndex = queue.findIndex((entry) => entry.id === draggedId);
  if (fromIndex < 0) return;
  const [moving] = queue.splice(fromIndex, 1);
  const targetIndex = queue.findIndex((entry) => entry.id === targetId);
  if (targetIndex < 0) {
    queue.splice(fromIndex, 0, moving);
    return;
  }
  queue.splice(targetIndex, 0, moving);
  persistQueueState();
  renderQueue();
}

function renameQueueItem(item, nameElement) {
  if (!item || isBusy || !nameElement?.isConnected) return;
  const input = document.createElement("input");
  input.className = "queue-name-input";
  input.type = "text";
  input.maxLength = 120;
  input.value = getQueueName(item);
  input.setAttribute("aria-label", "Nom de l’entrée");

  let finished = false;
  const finish = (save) => {
    if (finished) return;
    finished = true;
    if (save) {
      const value = input.value.trim();
      if (value) {
        item.queueName = value;
        item.name = value;
        if (lumaNameInput && item.id === activeQueueId) lumaNameInput.placeholder = value;
        persistQueueState();
      }
    }
    renderQueue();
  };

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      finish(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      finish(false);
    }
  });
  input.addEventListener("blur", () => finish(true));
  input.addEventListener("click", (event) => event.stopPropagation());
  nameElement.replaceWith(input);
  input.focus();
  input.select();
}

function renderQueue() {
  queuePanel.hidden = queue.length === 0;
  queueList.innerHTML = "";

  const totalBytes = queue.reduce((sum, item) => sum + getQueueSize(item), 0);
  const localCount = queue.filter((item) => item.sourceType === "file").length;
  const linkCount = queue.filter((item) => item.sourceType === "tiktok").length;
  const sourceBits = [
    localCount ? `${localCount} MP4` : null,
    linkCount ? `${linkCount} TikTok` : null,
    totalBytes ? formatBytes(totalBytes) : null
  ].filter(Boolean);
  fileMeta.textContent = queue.length
    ? sourceBits.join(" - ")
    : "Clips courts, idéalement autour de 30 secondes";

  queueTitle.textContent = `${queue.length} source${queue.length > 1 ? "s" : ""}`;
  const pending = queue.filter((item) => item.status === "pending").length;
  const done = queue.filter((item) => item.status === "done").length;
  const running = queue.filter((item) => item.status === "running").length;
  const retrying = queue.filter((item) => item.status === "retrying").length;
  const errors = queue.filter((item) => item.status === "error").length;
  const loading = queue.filter((item) => item.status === "loading").length;
  const sourceErrors = queue.filter((item) => item.status === "source-error").length;
  queueSummary.textContent = queue.length
    ? [
      pending ? `${pending} en attente` : null,
      running ? `${running} en cours` : null,
      retrying ? `${retrying} en relance` : null,
      done ? `${done} terminé${done > 1 ? "s" : ""}` : null,
      loading ? `${loading} préparé${loading > 1 ? "s" : ""}` : null,
      errors + sourceErrors ? `${errors + sourceErrors} erreur${errors + sourceErrors > 1 ? "s" : ""}` : null
    ].filter(Boolean).join(", ") + (queuePaused ? " · pause" : "")
    : "Prêt";

  for (const [index, item] of queue.entries()) {
    const row = document.createElement("div");
    row.className = `queue-item ${item.status} ${item.id === activeQueueId ? "active" : ""}`;
    row.dataset.queueId = item.id;
    row.draggable = !isBusy;
    row.addEventListener("click", () => selectQueueItem(item.id));
    row.addEventListener("dragstart", (event) => {
      if (isBusy) {
        event.preventDefault();
        return;
      }
      draggedQueueId = item.id;
      row.classList.add("dragging");
      event.dataTransfer?.setData("text/plain", item.id);
      if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
    });
    row.addEventListener("dragover", (event) => {
      if (isBusy || !draggedQueueId || draggedQueueId === item.id) return;
      event.preventDefault();
      row.classList.add("drag-over");
      if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    });
    row.addEventListener("dragleave", () => row.classList.remove("drag-over"));
    row.addEventListener("drop", (event) => {
      event.preventDefault();
      const sourceId = draggedQueueId || event.dataTransfer?.getData("text/plain");
      row.classList.remove("drag-over");
      reorderQueueItem(sourceId, item.id);
    });
    row.addEventListener("dragend", () => {
      draggedQueueId = null;
      row.classList.remove("dragging", "drag-over");
    });

    const number = document.createElement("span");
    number.className = "queue-index";
    number.textContent = queueNumberLabel(item);
    number.title = "Numéro fixe de cette entrée";

    const thumb = document.createElement("div");
    thumb.className = "queue-thumb";
    thumb.textContent = item.downloadUrl ? outputLabel(item) : item.sourceType === "tiktok" ? "TT" : item.sourceType === "luma" ? "LU" : "MP4";

    const text = document.createElement("div");
    text.className = "queue-main";
    const name = document.createElement("strong");
    name.className = "queue-name";
    name.textContent = getQueueName(item);
    name.title = "Double-clique pour renommer";
    name.addEventListener("dblclick", (event) => {
      event.stopPropagation();
      renameQueueItem(item, name);
    });
    const detail = document.createElement("small");
    detail.title = item.detail || "";
    detail.textContent = item.detail || (item.sourceType === "file" ? formatBytes(getQueueSize(item)) : "Lien TikTok");
    const meter = document.createElement("span");
    meter.className = "queue-meter";
    const fill = document.createElement("span");
    fill.style.width = `${item.status === "done" ? 100 : Math.max(0, Math.min(100, item.progress || 0))}%`;
    meter.appendChild(fill);
    text.append(name, detail, meter);

    const actions = document.createElement("div");
    actions.className = "queue-actions";

    const runButton = document.createElement("button");
    runButton.className = "queue-action queue-run-action";
    runButton.type = "button";
    runButton.append(createIcon(item.status === "done" ? "refresh" : "play"));
    runButton.title = item.status === "done" ? "Reconvertir cette entrée" : "Convertir cette entrée";
    runButton.setAttribute("aria-label", runButton.title);
    runButton.disabled = isBusy || ["loading", "running", "retrying", "source-error"].includes(item.status) ||
      (itemMissingAi(item));
    runButton.addEventListener("click", (event) => {
      event.stopPropagation();
      convertQueueItem(item);
    });

    const renameButton = document.createElement("button");
    renameButton.className = "queue-action";
    renameButton.type = "button";
    renameButton.append(createIcon("pencil"));
    renameButton.title = "Renommer cette entrée";
    renameButton.setAttribute("aria-label", renameButton.title);
    renameButton.disabled = isBusy;
    renameButton.addEventListener("click", (event) => {
      event.stopPropagation();
      renameQueueItem(item, name);
    });

    const upButton = document.createElement("button");
    upButton.className = "queue-action";
    upButton.type = "button";
    upButton.append(createIcon("arrow-up"));
    upButton.title = "Monter";
    upButton.setAttribute("aria-label", upButton.title);
    upButton.disabled = index === 0 || isBusy;
    upButton.addEventListener("click", (event) => {
      event.stopPropagation();
      moveQueueItem(item, -1);
    });

    const downButton = document.createElement("button");
    downButton.className = "queue-action";
    downButton.type = "button";
    downButton.append(createIcon("arrow-down"));
    downButton.title = "Descendre";
    downButton.setAttribute("aria-label", downButton.title);
    downButton.disabled = index === queue.length - 1 || isBusy;
    downButton.addEventListener("click", (event) => {
      event.stopPropagation();
      moveQueueItem(item, 1);
    });

    const removeButton = document.createElement("button");
    removeButton.className = "queue-action";
    removeButton.type = "button";
    removeButton.append(createIcon("x"));
    removeButton.title = "Retirer";
    removeButton.setAttribute("aria-label", removeButton.title);
    removeButton.disabled = isBusy;
    removeButton.addEventListener("click", (event) => {
      event.stopPropagation();
      removeQueueItem(item);
    });

    actions.append(runButton, renameButton, upButton, downButton, removeButton);

    const badge = item.downloadUrl ? document.createElement("a") : document.createElement("span");
    badge.className = "queue-badge";
    badge.textContent = item.downloadUrl ? outputLabel(item) : labelForStatus(item.status);
    if (item.downloadUrl) {
      badge.href = item.downloadUrl;
      badge.download = "";
      badge.addEventListener("click", (event) => event.stopPropagation());
    }

    row.append(number, thumb, text, actions, badge);
    queueList.appendChild(row);
  }
}

function labelForStatus(status) {
  if (status === "loading") return "Préparé";
  if (status === "running") return "En cours";
  if (status === "retrying") return "Relance";
  if (status === "done") return "Prêt";
  if (status === "error" || status === "source-error") return "Erreur";
  return "Attente";
}

function updateQueueItem(item, patch) {
  Object.assign(item, patch);
  persistQueueState();
  renderQueue();
}

themeSwitch.addEventListener("change", (event) => {
  if (event.target.name === "theme") applyTheme(event.target.value);
});

for (const button of previewButtons) {
  button.addEventListener("click", () => {
    setPreviewMode(button.dataset.previewMode);
  });
}

document.addEventListener("pointerdown", (event) => {
  if (!document.documentElement.classList.contains("history-preview-active")) return;
  if (monitorPanel?.contains(event.target)) return;
  closeHistoryPreview();
});

if (paletteFrameButton) {
  paletteFrameButton.addEventListener("click", () => extractCurrentPalette(false));
}

if (paletteClipButton) {
  paletteClipButton.addEventListener("click", extractClipPalette);
}

if (paletteApplyButton) {
  paletteApplyButton.addEventListener("click", () => applyVideoTheme());
}

if (paletteCopyButton) {
  paletteCopyButton.addEventListener("click", copyPalette);
}

if (paletteResetButton) {
  paletteResetButton.addEventListener("click", () => applyTheme(activeTheme));
}

for (const button of presetButtons) {
  button.addEventListener("click", () => {
    applyPreset(button.dataset.preset);
  });
}

saveGifskiPathButton.addEventListener("click", () => {
  saveGifskiConfig(gifskiPathInput.value);
});

clearGifskiPathButton.addEventListener("click", () => {
  gifskiPathInput.value = "";
  saveGifskiConfig("");
});

clearYtdlpPathButton.addEventListener("click", () => {
  ytdlpPathInput.value = "";
  saveGifskiConfig(gifskiPathInput.value);
});

clearRealesrganPathButton.addEventListener("click", () => {
  realesrganPathInput.value = "";
  saveGifskiConfig(gifskiPathInput.value);
});

addTiktokButton.addEventListener("click", addTikTokUrl);

tiktokUrlInput.addEventListener("keydown", (event) => {
  if (event.key !== "Enter") return;
  event.preventDefault();
  addTikTokUrl();
});

cleanupButton.addEventListener("click", async () => {
  if (isBusy) return;
  const ok = await confirmAction("Supprimer les conversions terminées de l'historique local ?");
  if (!ok) return;

  cleanupButton.disabled = true;
  cleanupButton.textContent = "Nettoyage";
  try {
    const response = await fetch("/api/jobs", { method: "DELETE" });
    const payload = await readJsonResponse(response, "Nettoyage impossible.");
    cleanupButton.textContent = "Nettoyer";
    runState.textContent = `${payload.deleted || 0} conversion${payload.deleted > 1 ? "s" : ""} supprimée${payload.deleted > 1 ? "s" : ""} (${payload.freedMiB || 0} MiB)`;
    await loadHistory();
  } catch {
    cleanupButton.textContent = "Nettoyer";
    runState.textContent = "Nettoyage impossible.";
  } finally {
    cleanupButton.disabled = false;
  }
});

if (optimizeMoreButton) optimizeMoreButton.addEventListener("click", optimizeActiveItemMore);
if (compareButton) compareButton.addEventListener("click", compareActiveItem);
updateYtdlpButton.addEventListener("click", updateYtdlp);
interpolationToggle.addEventListener("change", updateEnhancementUi);
if (addToLumaButton) {
  addToLumaButton.addEventListener("click", () => addJobToLuma(addToLumaButton.dataset.lumaImport, "add", resultLumaName()));
}

fileInput.addEventListener("change", () => {
  addFiles(fileInput.files);
  fileInput.value = "";
});

for (const eventName of ["dragenter", "dragover"]) {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropzone.classList.add("dragover");
  });
}

for (const eventName of ["dragleave", "drop"]) {
  dropzone.addEventListener(eventName, (event) => {
    event.preventDefault();
    dropzone.classList.remove("dragover");
  });
}

dropzone.addEventListener("drop", (event) => {
  const files = Array.from(event.dataTransfer.files);
  if (!files.length) return;

  const transfer = new DataTransfer();
  for (const file of files) transfer.items.add(file);
  fileInput.files = transfer.files;
  addFiles(files);
  fileInput.value = "";
});

maxFps.addEventListener("input", () => {
  clearActiveProfile();
  updateFpsOutput();
  updateEstimate();
  saveActiveItemSettings();
  updateButtonState();
});

startTimeInput.addEventListener("input", () => {
  const start = Number(startTimeInput.value || 0);
  const rawEnd = endTimeInput.value === "" ? currentDuration : Number(endTimeInput.value);
  endTimeInput.setCustomValidity(Number.isFinite(rawEnd) && rawEnd <= start ? "La fin doit être après le début." : "");
  syncTimelineFromInputs();
  seekPreview(getSelectionBounds().start);
  saveActiveItemSettings();
});

endTimeInput.addEventListener("input", () => {
  const start = Number(startTimeInput.value || 0);
  const rawEnd = endTimeInput.value === "" ? currentDuration : Number(endTimeInput.value);
  endTimeInput.setCustomValidity(Number.isFinite(rawEnd) && rawEnd <= start ? "La fin doit être après le début." : "");
  syncTimelineFromInputs();
  const bounds = getSelectionBounds();
  seekPreview(Math.max(bounds.start, bounds.end - 0.05));
  saveActiveItemSettings();
});

timelineStart.addEventListener("input", () => {
  const end = Number(timelineEnd.value || currentDuration || 0);
  const start = clampNumber(Number(timelineStart.value || 0), 0, Math.max(0, end - 0.1));
  startTimeInput.value = start.toFixed(1);
  syncTimelineFromInputs();
  seekPreview(start);
  saveActiveItemSettings();
});

timelineEnd.addEventListener("input", () => {
  const start = Number(timelineStart.value || 0);
  const end = clampNumber(Number(timelineEnd.value || currentDuration || 0), start + 0.1, currentDuration || 0);
  endTimeInput.value = end.toFixed(1);
  syncTimelineFromInputs();
  seekPreview(Math.max(start, end - 0.05));
  saveActiveItemSettings();
});

timelineScrubber.addEventListener("input", () => {
  seekPreview(Number(timelineScrubber.value || 0));
});

muteButton.addEventListener("click", () => {
  if (videoPreview.muted && !videoPreview.volume) videoPreview.volume = DEFAULT_PREVIEW_VOLUME;
  videoPreview.muted = !videoPreview.muted;
});

if (volumeSlider) {
  volumeSlider.addEventListener("input", () => {
    const percent = clampNumber(Number(volumeSlider.value) || 0, 0, 100);
    videoPreview.volume = percent / 100;
    videoPreview.muted = percent === 0;
  });
}

videoPreview.addEventListener("volumechange", () => {
  syncAudioControls();
  saveAudioPreference();
});

playPauseButton.addEventListener("click", () => {
  if (!currentDuration) return;
  if (videoPreview.paused) {
    const bounds = getSelectionBounds();
    if (videoPreview.currentTime < bounds.start || videoPreview.currentTime >= bounds.end - 0.05) {
      videoPreview.currentTime = bounds.start;
    }
    setPreviewMode("source");
    videoPreview.play().catch(() => {});
  } else {
    videoPreview.pause();
  }
});

markStartButton.addEventListener("click", () => {
  const bounds = getSelectionBounds();
  const start = clampNumber(videoPreview.currentTime, 0, Math.max(0, bounds.end - 0.1));
  startTimeInput.value = start.toFixed(1);
  syncTimelineFromInputs();
  seekPreview(start);
  saveActiveItemSettings();
});

markEndButton.addEventListener("click", () => {
  const bounds = getSelectionBounds();
  const end = clampNumber(videoPreview.currentTime, bounds.start + 0.1, bounds.duration);
  endTimeInput.value = end.toFixed(1);
  syncTimelineFromInputs();
  seekPreview(Math.max(bounds.start, end - 0.05));
  saveActiveItemSettings();
});

jumpStartButton.addEventListener("click", () => {
  seekPreview(getSelectionBounds().start);
});

for (const input of [cropZoom, cropX, cropY]) {
  input.addEventListener("input", () => {
    updateCropPreview();
    updateEstimate();
    saveActiveItemSettings();
    updateButtonState();
  });
}

if (exportLabelInput) exportLabelInput.addEventListener("input", saveActiveItemSettings);

aiModelSelect.addEventListener("change", () => {
  saveActiveItemSettings();
  updateEnhancementUi();
  updateButtonState();
});

for (const input of form.querySelectorAll('input[name="targetMiB"], input[name="priority"], input[name="engine"], input[name="fitMode"], input[name="enhancement"], input[name="allowScaleDown"], input[name="outputFormat"]')) {
  input.addEventListener("change", () => {
    clearActiveProfile();
    updateEnhancementUi();
    updateCropPreview();
    updateEstimate();
    saveActiveItemSettings();
  });
}

videoPreview.addEventListener("timeupdate", () => {
  const bounds = getSelectionBounds();
  if (!videoPreview.paused && bounds.end > bounds.start && videoPreview.currentTime >= bounds.end - 0.02) {
    videoPreview.currentTime = bounds.start;
  }
  updateTimelineVisuals();
});

videoPreview.addEventListener("play", updatePlaybackButton);
videoPreview.addEventListener("pause", () => {
  updatePlaybackButton();
  schedulePaletteExtraction();
});
videoPreview.addEventListener("seeking", updateTimelineVisuals);
videoPreview.addEventListener("seeked", schedulePaletteExtraction);

function markSteps(stage, complete = false) {
  const order = ["upload", "analyse", "plan", "encode", "complete"];
  const stageMap = {
    queued: "upload",
    preparation: "upload",
    download: "upload",
    analyse: "analyse",
    enhance: "analyse",
    plan: "plan",
    gifski: "encode",
    ffmpeg: "encode",
    fallback: "encode",
    warning: "complete",
    complete: "complete",
    error: "complete"
  };
  const activeStage = stageMap[stage] || stage;
  const activeIndex = Math.max(0, order.indexOf(activeStage));

  for (const item of progressSteps) {
    const itemIndex = order.indexOf(item.dataset.step);
    item.classList.toggle("done", itemIndex < activeIndex || (complete && itemIndex <= activeIndex));
    item.classList.toggle("active", !complete && itemIndex === activeIndex);
  }
}

function appendText(parent, text, tag = "span") {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.appendChild(element);
  return element;
}

function appendResultStat(label, value, tone = "") {
  const card = document.createElement("div");
  card.className = `result-stat ${tone}`;
  appendText(card, label, "span");
  appendText(card, value, "strong");
  resultStats.appendChild(card);
}

function computeQualityScore(job) {
  const selected = job.selected || {};
  const target = Number(job.targetMiB || selected.targetMiB || 0);
  const size = Number(selected.mib || 0);
  // Sans limite, il n'y a pas de budget a remplir.
  const unlimited = (job.targetMiB || selected.targetMiB) === "unlimited";
  const fill = unlimited ? 1 : target && size ? Math.min(size / target, 1) : Number(selected.fill || 0);
  const profileScore = Number(selected.score || 0.72);
  const fillScore = Math.min(fill / 0.985, 1);
  const penalty = job.ok === false ? 0.78 : 1;
  return Math.max(0, Math.min(100, Math.round((profileScore * 68 + fillScore * 32) * penalty)));
}

function scoreTone(score) {
  if (score >= 88) return "ok";
  if (score >= 72) return "";
  return "warn";
}

function renderResultStats(job) {
  const selected = job.selected || {};
  const target = Number(job.targetMiB || selected.targetMiB || 0);
  const size = Number(selected.mib || 0);
  const margin = target && size ? target - size : null;
  const engine = selected.engine === "gifski" ? "gifski" : "FFmpeg";
  const detail = selected.quality
    ? `Q${selected.quality}`
    : selected.colors
      ? `${selected.colors} couleurs`
      : "Auto";
  const score = computeQualityScore(job);

  resultStats.innerHTML = "";
  appendResultStat("Score", `${score}/100`, scoreTone(score));
  appendResultStat("Statut", job.ok ? "Sous limite" : "Trop lourd", job.ok ? "ok" : "warn");
  appendResultStat("Taille", size ? `${size.toFixed(2)} MiB` : "n/a");
  appendResultStat("Marge", Number.isFinite(margin) ? `${margin.toFixed(2)} MiB` : "n/a", Number.isFinite(margin) && margin >= 0 ? "ok" : "warn");
  appendResultStat("FPS", selected.fps ? `${selected.fps}` : "n/a");
  appendResultStat("Moteur", engine);
  appendResultStat("Profil", detail);
  if (selected.enhancement === "anime-ai") appendResultStat("Amélioration", aiModelLabel(selected.aiModel), "ok");
  if (selected.enhancement === "clean") appendResultStat("Amélioration", "Nettoyage");
}

function renderAttempts(attempts) {
  attemptsEl.innerHTML = "";

  for (const attempt of attempts || []) {
    const item = document.createElement("div");
    item.className = `attempt ${attempt.ok ? "ok" : ""} ${attempt.failed ? "failed" : ""}`;

    const engine = attempt.engine === "gifski" ? "gifski" : "FFmpeg";
    const prefix = attempt.reason?.endsWith("-up") ? "Polissage " : attempt.refined ? "Affinage " : "";
    const headline = attempt.failed
      ? `${prefix}${engine} - échoué`
      : `${prefix}${attempt.ok ? "OK" : "Trop lourd"} - ${attempt.mib} MiB`;
    appendText(item, headline, "strong");
    item.appendChild(document.createElement("br"));

    const detail = attempt.engine === "gifski"
      ? `${attempt.size}px, ${attempt.fps} FPS, qualité ${attempt.quality}`
      : `${attempt.size}px, ${attempt.fps} FPS, ${attempt.colors} couleurs`;
    appendText(item, detail);
    item.appendChild(document.createElement("br"));
    appendText(item, `${attempt.elapsedSeconds}s`);

    if (attempt.error) {
      item.appendChild(document.createElement("br"));
      appendText(item, attempt.error);
    }

    attemptsEl.prepend(item);
  }
}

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

function requestQueueStop() {
  if (!isBusy || queueStopRequested) return;
  queueStopRequested = true;
  runState.textContent = "Arrêt demandé : annulation de la conversion en cours...";
  queuePaused = false;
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

async function waitForJob(jobId, item) {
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

function renderJob(job) {
  const title = job.status === "complete"
    ? "Terminé"
    : job.status === "error"
      ? "Erreur"
      : job.status === "cancelled"
        ? "Annulée"
        : "En cours";

  setProgress(job.progress, job.message, title);
  markSteps(job.stage, ["complete", "error", "cancelled"].includes(job.status));
  renderAttempts(job.attempts);

  if (job.status === "complete" && job.downloadUrl) {
    const selected = job.selected || {};
    const isVideo = Boolean(selected.codecLabel);
    const isMp4 = selected.format === "mp4" && !isVideo;
    resultTitle.textContent = isVideo
      ? (job.ok ? `Vidéo ${selected.codecLabel} prête` : `Vidéo ${selected.codecLabel} au-dessus de la cible`)
      : isMp4 ? "MP4 pour Luma prêt" : job.ok ? "GIF prêt" : "Meilleur essai disponible";
    const engine = isVideo ? selected.codecLabel : isMp4 ? "H.264" : selected.engine === "gifski" ? "gifski" : "FFmpeg";
    const quality = isVideo
      ? (selected.bitrateKbps ? ` - ${selected.bitrateKbps} kb/s` : ` - CRF ${selected.crf}`) + (selected.audio ? " - son" : "")
      : isMp4 ? ` - CRF ${selected.crf}` : selected.quality ? ` - qualité ${selected.quality}` : "";
    const enhancement = selected.enhancement === "anime-ai"
      ? ` - ${aiModelLabel(selected.aiModel)}`
      : selected.enhancement === "clean"
        ? " - Nettoyage"
        : "";
    const outputName = job.outputName ? `${job.outputName} - ` : "";
    const sizeText = typeof selected.size === "number" ? `${selected.size}px` : selected.size;
    resultMeta.textContent = `${outputName}${selected.mib} MiB - ${sizeText} - ${selected.fps} FPS - ${engine}${quality}${enhancement}`;
    downloadLink.href = job.downloadUrl;
    downloadLink.download = job.outputName || "";
    addToLumaButton.hidden = false;
    addToLumaButton.dataset.lumaImport = job.id;
    sceneToLumaButton.hidden = false;
    sceneToLumaButton.dataset.lumaJob = job.id;
    showOnKrakenButton.hidden = false;
    showOnKrakenButton.dataset.lumaJob = job.id;
    if (resultLumaNameField) {
      resultLumaNameField.hidden = false;
      resultLumaNameInput.value = job.lumaName || "";
      resultLumaNameInput.placeholder = job.queueName || getFileLabel(job);
    }
    if (job.luma?.status === "ok") {
      lumaImportStates.set(job.id, { status: "success", message: job.luma.message });
      runState.textContent = job.luma.message;
    } else if (job.luma?.status === "error" || job.luma?.status === "pending") {
      runState.textContent = `Conversion terminée, mais Luma : ${job.luma.message}`;
    }
    applyLumaButtonState(addToLumaButton, job.id);
    renderResultStats(job);
    showFinalGif(job.downloadUrl);
    resultPanel.hidden = false;
  }
}

function showError(error) {
  setBusy(false, error.message || "Erreur pendant la conversion.");
  setProgress(100, error.message || "Erreur pendant la conversion.", "Erreur");
  markSteps("error", true);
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

function applyCurrentModeToQueue() {
  if (isBusy) return;
  saveActiveItemSettings();
  const settings = getInheritableEditorSettings();
  const applicableItems = queue.filter((item) => item.status !== "loading" && item.status !== "source-error");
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

async function convertQueueItem(item) {
  if (!item || isBusy || ["loading", "source-error", "running"].includes(item.status)) return;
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

async function runQueueItems(runnableQueue, busyLabel = "File en cours...", batchName = null) {
  saveActiveItemSettings();
  if (!runnableQueue.length) return;
  if (runnableQueue.some(itemMissingAi)) {
    runState.textContent = "Un profil Luma de cette file demande un moteur IA disponible. Vérifie-le dans Paramètres avancés.";
    return;
  }

  resultPanel.hidden = true;
  attemptsEl.innerHTML = "";
  queuePaused = false;
  queueStopRequested = false;
  runningJobId = null;
  releaseQueuePause();
  setBusy(true, busyLabel);
  const batch = createBatchContext(runnableQueue, batchName);

  let done = 0;
  let failed = 0;
  for (let index = 0; index < runnableQueue.length; index += 1) {
    await waitForQueueResume();
    if (queueStopRequested) break;
    const item = runnableQueue[index];
    activeQueueId = item.id;
    persistQueueState();
    applyEditorSettings(getItemSettings(item));
    showQueuePreview(item);
    let completed = false;

    for (let retry = 0; retry <= QUEUE_AUTO_RETRIES; retry += 1) {
      await waitForQueueResume();
      if (queueStopRequested) {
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
        if (queueStopRequested) cancelRunningJob();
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
        if (retry < QUEUE_AUTO_RETRIES && !queueStopRequested && shouldRetryQueueError(error, item)) {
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

  const stopped = queueStopRequested;
  queuePaused = false;
  queueStopRequested = false;
  runningJobId = null;
  releaseQueuePause();
  const summary = `${done}/${runnableQueue.length} conversion${done > 1 ? "s" : ""} prête${done > 1 ? "s" : ""}`;
  setBusy(false, stopped ? `File arrêtée · ${summary}` : summary);
  if (!stopped) notifyQueueFinished(done, failed);
  await loadHistory();
  loadStorage();
}

// Comparaison des IA : une version par moteur disponible, memes reglages, et le nom
// du moteur incruste en bas a gauche (filigrane ajoute a la sortie finale).
const COMPARE_VARIANTS = [
  { label: "Sans IA", enhancement: "off" },
  { label: "Real-ESRGAN", enhancement: "anime-ai", aiModel: "realesrgan" },
  { label: "APISR ×2", enhancement: "anime-ai", aiModel: "apisr" },
  { label: "AniSD ×2", enhancement: "anime-ai", aiModel: "anisd" }
];
const COMPARE_BATCH_PREFIX = "Comparaison IA · ";
const COMPARE_SOURCE_FIELDS = [
  "sourceType", "file", "url", "sourceId", "sourceUrl", "accountName", "accountSlug",
  "inputName", "videoId", "videoUrl", "sizeBytes"
];

function getCompareVariants() {
  return COMPARE_VARIANTS.filter((variant) => !variant.aiModel || aiModelReady(variant.aiModel));
}

// Une version de plus avec RIFE, sur le moteur choisi pour l'entree (ou sans IA).
function getRifeCompareVariant(settings) {
  if (!currentTools.rife) return [];
  const aiModel = settings.aiModel || "realesrgan";
  const base = (settings.enhancement === "anime-ai" && aiModelReady(aiModel)
    && COMPARE_VARIANTS.find((variant) => variant.aiModel === aiModel)) || COMPARE_VARIANTS[0];
  return [{ ...base, label: `${base.label} + RIFE`, interpolation: "rife" }];
}

function canCompareItem(item) {
  return Boolean(item && (item.file || item.sourceId) && !["loading", "source-error"].includes(item.status));
}

async function compareUpscalers(base, settings) {
  const variants = [...getCompareVariants(), ...getRifeCompareVariant(settings)];
  if (isBusy || !canCompareItem(base) || variants.length < 2) return;
  const baseName = getQueueName(base);
  const items = variants.map((variant) => ({
    ...Object.fromEntries(COMPARE_SOURCE_FIELDS.filter((key) => base[key] != null).map((key) => [key, base[key]])),
    id: makeId(),
    queueNumber: allocateQueueNumber(),
    queueName: `${baseName} · ${variant.label}`,
    name: `${baseName} · ${variant.label}`,
    compareLabel: variant.label,
    status: "pending",
    detail: `Comparaison · ${variant.label}`,
    progress: 0,
    downloadUrl: null,
    selected: null,
    error: null,
    settings: {
      ...settings,
      enhancement: variant.enhancement,
      aiModel: variant.aiModel || settings.aiModel || "realesrgan",
      interpolation: variant.interpolation || "off"
    }
  }));
  queue.push(...items);
  persistQueueState();
  for (const item of items) storeQueueFile(item);
  renderQueue();
  await runQueueItems(items, "Comparaison des IA...", `${COMPARE_BATCH_PREFIX}${baseName}`);
  const done = items.filter((item) => item.status === "done");
  runState.textContent = `Comparaison : ${done.length}/${items.length} versions dans l'historique, le nom du moteur en bas à gauche.`;
  openComparison(`${COMPARE_BATCH_PREFIX}${baseName}`, done);
}

// Les entrees de l'historique d'avant le comparateur n'ont que leur moteur.
function compareLabelOf(item) {
  if (item.compareLabel) return item.compareLabel;
  const variant = item.enhancement === "off"
    ? COMPARE_VARIANTS[0]
    : COMPARE_VARIANTS.find((entry) => entry.aiModel === item.aiModel);
  return variant?.label || getDisplayName(item);
}

function isCompareBatch(items) {
  return String(items[0]?.batchName || "").startsWith(COMPARE_BATCH_PREFIX);
}

function openComparison(title, items) {
  const ready = items.filter((item) => item.downloadUrl);
  if (ready.length < 2 || !window.KGOCompare) return;
  if (!window.KGOCompare.supported && ready.some((item) => !isMp4Url(item.downloadUrl))) {
    runState.textContent = "Le comparateur de GIF demande Chrome ou Edge.";
    return;
  }
  window.KGOCompare.open({
    title,
    fps: Math.max(...ready.map((item) => Number(item.selected?.fps) || 0)) || 60,
    versions: ready.map((item) => ({
      label: compareLabelOf(item),
      url: item.downloadUrl,
      meta: [
        item.selected?.fps ? `${item.selected.fps} FPS` : null,
        item.selected?.mib ? `${item.selected.mib} MiB` : null
      ].filter(Boolean).join(" · ")
    }))
  });
}

function compareActiveItem() {
  saveActiveItemSettings();
  const item = getActiveItem();
  if (item) compareUpscalers(item, { ...getItemSettings(item) });
}

async function compareHistoryItem(entry) {
  if (isBusy || !entry?.id) return;
  runState.textContent = "Préparation de la source pour la comparaison...";
  try {
    const response = await fetch(`/api/sources/job/${encodeURIComponent(entry.id)}`, { method: "POST" });
    const payload = await readJsonResponse(response, "Source de cette conversion indisponible.");
    if (!response.ok || !payload.source) throw new Error(payload.error || "Source de cette conversion indisponible.");
    const source = payload.source;
    // Reglages actuels de l'editeur, sans l'extrait : il appartenait a l'ancienne video.
    await compareUpscalers({
      sourceType: source.sourceType,
      sourceId: source.id,
      sourceUrl: source.sourceUrl,
      accountName: source.accountName,
      accountSlug: source.accountSlug,
      inputName: source.inputName,
      videoUrl: source.videoUrl,
      sizeBytes: source.sizeBytes,
      queueName: getDisplayName(entry),
      status: "pending"
    }, getInheritableEditorSettings());
  } catch (error) {
    runState.textContent = error.message || "Comparaison impossible.";
  }
}

async function optimizeActiveItemMore() {
  if (isBusy) return;
  const item = getActiveItem();
  if (!item || !item.downloadUrl) return;

  clearActiveProfile();
  const selected = item.selected || {};
  const currentTarget = String(selected.targetMiB || new FormData(form).get("targetMiB") || 60);
  const currentFps = Number(maxFps.value || 60);
  const selectedFps = Number(selected.fps || 0);
  const nextFps = Math.min(60, Math.max(currentFps, selectedFps + 5));

  setRadioValue("targetMiB", currentTarget);
  setRadioValue("priority", "quality");
  setRadioValue("engine", "auto");
  maxFps.value = String(nextFps);
  updateFpsOutput();
  saveActiveItemSettings();

  updateQueueItem(item, {
    status: "pending",
    detail: "Optimisation plus",
    progress: 0,
    downloadUrl: null,
    selected: null,
    error: null
  });
  clearFinalGif();
  await runQueueItems([item], "Optimisation plus...");
}

// "Générer le GIF" goes through native validation: a field hidden in the closed
// advanced settings would block it without any visible bubble, so say why.
form.addEventListener("invalid", (event) => {
  if (advancedSettings) advancedSettings.open = true;
  runState.textContent = `Conversion bloquée : ${event.target.validationMessage}`;
}, true);

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const runnableQueue = getRunnableQueue();
  await runQueueItems(runnableQueue);
});

if (applyQueueModeButton) {
  applyQueueModeButton.addEventListener("click", applyCurrentModeToQueue);
}

stopQueueButton?.addEventListener("click", requestQueueStop);

if (pauseQueueButton) {
  pauseQueueButton.addEventListener("click", toggleQueuePause);
}

if (convertQueueButton) {
  convertQueueButton.addEventListener("click", () => {
    runQueueItems(getRunnableQueue());
  });
}

const storedAudio = readStoredAudio();
videoPreview.volume = storedAudio.volume;
videoPreview.muted = storedAudio.muted;
syncAudioControls();

applyTheme(localStorage.getItem("kraken-theme") || "dark");
renderProfileSelection(activeProfileName);
loadConfig();
loadHistory();
restoreQueue().finally(() => {
  loadKuroInbox();
  setTimeout(loadKuroInbox, 1800);
});



// ------------------------------------------------------------- KGO 1.0

function updateFormatUi() {
  const format = normalizeFormatValue(getCheckedValue("outputFormat", "gif"));
  if (videoPanel) videoPanel.hidden = format !== "video";
  updateButtonState();
  updateEstimate();
}

function updateStudioUi() {
  const settings = Studio.readFields(form);
  for (const output of document.querySelectorAll("[data-studio-output]")) {
    const name = output.dataset.studioOutput;
    const value = Number(settings[name] || 0);
    output.textContent = name === "crossfade"
      ? `${value.toFixed(1).replace(".", ",")} s`
      : `${value > 0 && name !== "sharpen" ? "+" : ""}${value}`;
  }
  if (crossfadeField) crossfadeField.hidden = settings.loopMode !== "crossfade";
  if (lumaNameField) {
    // Vide : Luma reprend le nom de l'entrée, affiché en filigrane.
    lumaNameField.hidden = settings.afterConvert === "none";
    const active = getActiveItem();
    lumaNameInput.placeholder = active ? getQueueName(active) : "nom de l'entrée";
  }
  const bits = [];
  if (Number(settings.speed) !== 1) bits.push(`×${String(settings.speed).replace(".", ",")}`);
  if (Number(settings.brightness) || Number(settings.contrast) || Number(settings.saturation)) bits.push("couleurs");
  if (Number(settings.sharpen)) bits.push("netteté");
  if (Number(settings.rotate)) bits.push(`${settings.rotate}°`);
  if (settings.flipH === "true" || settings.flipV === "true") bits.push("miroir");
  if (settings.barsCrop) bits.push("sans bandes");
  if (settings.loopMode === "pingpong") bits.push("aller-retour");
  if (settings.loopMode === "crossfade") bits.push("fondu");
  if (studioSummary) {
    studioSummary.textContent = bits.length ? `Actif : ${bits.join(" · ")}` : "Vitesse, couleurs, orientation, bandes noires, boucle";
  }
  studioSettings?.classList.toggle("active", bits.length > 0);
  if (barsStatus) {
    barsStatus.textContent = settings.barsCrop ? "Bandes noires retirées (recadrage appliqué)." : "Aucune bande retirée.";
  }
  if (clearBarsButton) clearBarsButton.hidden = !settings.barsCrop;
  const transforms = [];
  if (Number(settings.rotate)) transforms.push(`rotate(${settings.rotate}deg)`);
  if (settings.flipH === "true") transforms.push("scaleX(-1)");
  if (settings.flipV === "true") transforms.push("scaleY(-1)");
  videoPreview.dataset.studioTransform = transforms.join(" ");
  Studio.applyPreviewEffects(videoPreview, settings);
  updateCropPreview();
}

function onStudioChanged() {
  updateStudioUi();
  saveActiveItemSettings();
  updateEstimate();
}

for (const input of form.querySelectorAll("#studioSettings input, #studioSettings select, #videoPanel input, #videoPanel select, #afterConvert")) {
  input.addEventListener("input", onStudioChanged);
  input.addEventListener("change", onStudioChanged);
}
for (const input of form.querySelectorAll('input[name="outputFormat"]')) {
  input.addEventListener("change", () => {
    clearActiveProfile();
    updateFormatUi();
    saveActiveItemSettings();
  });
}

resetStudioButton?.addEventListener("click", () => {
  const defaults = Studio.defaults();
  const current = Studio.readFields(form);
  Studio.writeFields(form, {
    ...current,
    speed: defaults.speed, brightness: defaults.brightness, contrast: defaults.contrast,
    saturation: defaults.saturation, sharpen: defaults.sharpen, flipH: "", flipV: "",
    rotate: defaults.rotate, barsCrop: "", loopMode: "normal", crossfade: defaults.crossfade
  });
  loopSuggestions.innerHTML = "";
  loopStatus.textContent = "";
  onStudioChanged();
});

function currentSourceUrl() {
  return videoPreview.currentSrc || videoPreview.src || "";
}

detectBarsButton?.addEventListener("click", async () => {
  const src = currentSourceUrl();
  if (!src) {
    barsStatus.textContent = "Choisis d'abord une source.";
    return;
  }
  detectBarsButton.disabled = true;
  barsStatus.textContent = "Recherche des bandes noires…";
  try {
    const bounds = getSelectionBounds();
    const crop = await Studio.detectBars(src, bounds.start, bounds.end || currentDuration || 1);
    barsCropInput.value = crop || "";
    onStudioChanged();
    if (!crop) barsStatus.textContent = "Aucune bande noire trouvée.";
  } catch (error) {
    barsStatus.textContent = error.message || "Détection impossible.";
  } finally {
    detectBarsButton.disabled = false;
  }
});

clearBarsButton?.addEventListener("click", () => {
  barsCropInput.value = "";
  onStudioChanged();
});

findLoopButton?.addEventListener("click", async () => {
  const src = currentSourceUrl();
  if (!src) {
    loopStatus.textContent = "Choisis d'abord une source.";
    return;
  }
  findLoopButton.disabled = true;
  loopSuggestions.innerHTML = "";
  loopStatus.textContent = "Analyse…";
  try {
    const bounds = getSelectionBounds();
    const loops = await Studio.findLoops(src, bounds.start, bounds.end || currentDuration || 0, (percent) => {
      loopStatus.textContent = `Analyse ${percent} %`;
    });
    loopStatus.textContent = loops.length ? "Choisis une boucle :" : "Aucune boucle propre trouvée.";
    for (const loop of loops) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "loop-chip";
      chip.textContent = `${formatTimelineTime(loop.start)} → ${formatTimelineTime(loop.end)} · ${loop.similarity} %`;
      chip.title = "Applique ce début et cette fin à l'extrait";
      chip.addEventListener("click", () => {
        startTimeInput.value = loop.start.toFixed(2);
        endTimeInput.value = loop.end.toFixed(2);
        syncTimelineFromInputs();
        seekPreview(loop.start);
        saveActiveItemSettings();
        updateEstimate();
        for (const other of loopSuggestions.querySelectorAll(".loop-chip")) other.classList.toggle("active", other === chip);
      });
      loopSuggestions.appendChild(chip);
    }
  } catch (error) {
    loopStatus.textContent = error.message || "Analyse impossible.";
  } finally {
    findLoopButton.disabled = false;
  }
});

// Lecteur fidèle : les délais réels du GIF, comme sur l'écran du Kraken.
function playOnKrakenCanvas(url) {
  if (!url || !Studio.KrakenPlayer.supported) return;
  if (!krakenPlayer) {
    krakenPlayer = new Studio.KrakenPlayer(krakenCanvas, (stats) => {
      cadenceLabel.hidden = false;
      cadenceLabel.textContent = `Cadence réelle ${stats.measuredFps} i/s` +
        (stats.nominalFps ? ` · prévue ${stats.nominalFps} i/s` : "") +
        (stats.shortestMs ? ` · délai mini ${stats.shortestMs} ms` : "");
    });
  }
  cadenceLabel.hidden = false;
  cadenceLabel.textContent = "Lecture fidèle au Kraken…";
  krakenPlayer.play(url).catch(() => {
    krakenCanvas.hidden = true;
    gifPreview.hidden = false;
    cadenceLabel.hidden = true;
  });
}

function stopKrakenCanvas() {
  if (krakenPlayer) krakenPlayer.stop();
  if (krakenCanvas) krakenCanvas.hidden = true;
  if (cadenceLabel) cadenceLabel.hidden = true;
}

// ----------------------------------------------------------- Luma

async function refreshLumaStatus() {
  try {
    const response = await fetch("/api/luma/status", { cache: "no-store" });
    const payload = await readJsonResponse(response, "État de Luma indisponible.");
    const luma = payload.luma || { available: false };
    lumaAvailable = Boolean(luma.available);
    lumaStatus.classList.toggle("online", lumaAvailable);
    lumaStatusText.textContent = lumaAvailable
      ? `Luma${luma.mode ? ` · ${luma.mode}` : ""}${luma.activeProfile ? ` · ${luma.activeProfile.name}` : ""}`
      : "Luma fermé";
    lumaStatus.title = lumaAvailable
      ? `Luma ${luma.version || ""} joignable sur 127.0.0.1:43129`
      : "Luma n'est pas lancé : ouvre-le pour lui envoyer un résultat.";
    return true;
  } catch {
    lumaAvailable = false;
    lumaStatus.classList.remove("online");
    lumaStatusText.textContent = "Luma : état inconnu";
    return false;
  }
}

function resultLumaName() {
  return resultLumaNameInput?.value.trim() || "";
}

sceneToLumaButton?.addEventListener("click", () => addJobToLuma(sceneToLumaButton.dataset.lumaJob, "scene", resultLumaName()));
showOnKrakenButton?.addEventListener("click", () => addJobToLuma(showOnKrakenButton.dataset.lumaJob, "show", resultLumaName()));

// Fichier déposé par Luma (« Vers KGO ») : copié dans les sources de KGO.
async function addInboxFile(entry) {
  const item = {
    id: makeId(),
    queueNumber: allocateQueueNumber(),
    inboxId: entry.id,
    sourceType: "luma",
    queueName: entry.name || "Luma",
    name: `${entry.name || "Média"} · ${entry.origin === "luma" ? "Luma" : "fichier"}`,
    status: "loading",
    detail: entry.origin === "luma" ? "Reçu depuis Luma · préparation" : "Fichier reçu · préparation",
    progress: 5,
    downloadUrl: null,
    selected: null,
    error: null,
    settings: getInheritableEditorSettings()
  };
  queue.push(item);
  persistQueueState();
  if (!activeQueueId) selectQueueItem(item);
  else renderQueue();
  try {
    const response = await fetch(`/api/sources/inbox/${encodeURIComponent(entry.id)}`, { method: "POST" });
    const payload = await readJsonResponse(response, "Préparation de la source impossible.");
    if (!response.ok || !payload.source) throw new Error(payload.error || "Préparation de la source impossible.");
    const source = payload.source;
    updateQueueItem(item, {
      status: "pending",
      sourceId: source.id,
      inputName: source.inputName,
      videoUrl: source.videoUrl,
      sizeBytes: source.sizeBytes,
      detail: `${source.inputName} - ${source.sizeMiB} MiB`,
      progress: 0
    });
    setSourceMessage(`« ${entry.name} » reçu depuis ${entry.origin === "luma" ? "Luma" : "un fichier local"}.`, "ok");
    await fetch(`/api/inbox/${encodeURIComponent(entry.id)}`, { method: "DELETE" }).catch(() => {});
    item.inboxId = "";
    persistQueueState();
    if (activeQueueId === item.id) selectQueueItem(item.id);
  } catch (error) {
    updateQueueItem(item, {
      status: "source-error",
      detail: error.message || "Erreur de préparation",
      progress: 100,
      error: error.message || "Erreur"
    });
  } finally {
    updateButtonState();
  }
}

// ------------------------------------------------- historique et disque

historySearch?.addEventListener("input", () => renderHistory(lastHistoryItems));
historyFilter?.addEventListener("change", () => renderHistory(lastHistoryItems));

async function loadStorage() {
  if (!storageLine) return;
  try {
    const response = await fetch("/api/storage", { cache: "no-store" });
    const payload = await readJsonResponse(response, "Espace disque indisponible.");
    storageLine.textContent = `Sur le disque : conversions ${formatBytes(payload.jobs.bytes)} (${payload.jobs.count}) · sources ${formatBytes(payload.sources.bytes)} (${payload.sources.count})`;
  } catch {
    storageLine.textContent = "";
  }
}

// Réglages d'une conversion de l'historique appliqués à l'éditeur (et à l'entrée
// active) ; l'extrait, les bandes noires et le nom dans Luma restent ceux en cours.
function applyHistorySettings(entry) {
  if (isBusy || !entry?.fields) return;
  const current = getCurrentEditorSettings();
  applyEditorSettings({
    ...entry.fields,
    startTime: current.startTime,
    endTime: current.endTime,
    barsCrop: current.barsCrop,
    lumaName: current.lumaName,
    profile: ""
  });
  saveActiveItemSettings();
  updateButtonState();
  updateEstimate();
  const target = getActiveItem() ? " à l'entrée active" : "";
  runState.textContent = `Réglages de « ${getDisplayName(entry)} » repris${target} : ${describeSettings(entry.fields)}.`;
}

async function revealHistoryJob(entry) {
  try {
    const response = await fetch(`/api/jobs/${encodeURIComponent(entry.id)}/reveal`, { method: "POST" });
    const payload = await readJsonResponse(response, "Ouverture du dossier impossible.");
    runState.textContent = response.ok
      ? `Explorateur ouvert sur ${payload.outputName}.`
      : payload.error || "Ouverture du dossier impossible.";
  } catch (error) {
    runState.textContent = error.message || "Ouverture du dossier impossible.";
  }
}

// Confirmation dans une boîte de dialogue de KGO (thème, clavier, focus) au
// lieu de window.confirm, qui bloque la page et ignore le thème.
function confirmAction(message, confirmLabel = "Supprimer") {
  const dialog = document.getElementById("confirmDialog");
  if (!dialog || typeof dialog.showModal !== "function") return Promise.resolve(window.confirm(message));
  document.getElementById("confirmDialogMessage").textContent = message;
  document.getElementById("confirmDialogOk").textContent = confirmLabel;
  dialog.returnValue = "";
  dialog.showModal();
  // Annuler a le focus : Entrée par réflexe ne supprime rien.
  document.getElementById("confirmDialogCancel").focus();
  return new Promise((resolve) => {
    dialog.addEventListener("close", () => resolve(dialog.returnValue === "ok"), { once: true });
  });
}

async function deleteHistoryJob(item) {
  if (!await confirmAction(`Supprimer « ${getDisplayName(item)} » et ses fichiers ?`)) return;
  try {
    const { response, payload } = await apiRequest(`/api/jobs/${encodeURIComponent(item.id)}`, { method: "DELETE", fallback: "Suppression impossible." });
    runState.textContent = response.ok
      ? `Conversion supprimée · ${payload.freedMiB} MiB libérés.`
      : payload.error || "Suppression impossible.";
  } catch (error) {
    runState.textContent = error.message || "Suppression impossible.";
    return;
  }
  if (historyPreviewJobId === item.id) closeHistoryPreview();
  await loadHistory();
  loadStorage();
}

cleanupSourcesButton?.addEventListener("click", async () => {
  if (!await confirmAction("Supprimer les sources téléchargées ou reçues depuis plus de 7 jours ? Celles de la file actuelle sont gardées.")) return;
  const keep = queue.map((item) => item.sourceId).filter(Boolean);
  try {
    const { response, payload } = await apiRequest("/api/sources/cleanup", {
      method: "POST",
      json: { olderThanDays: 7, keep },
      fallback: "Nettoyage impossible."
    });
    runState.textContent = response.ok
      ? `${payload.deleted} source${payload.deleted > 1 ? "s" : ""} supprimée${payload.deleted > 1 ? "s" : ""} · ${payload.freedMiB} MiB libérés.`
      : payload.error || "Nettoyage impossible.";
  } catch (error) {
    runState.textContent = error.message || "Nettoyage impossible.";
  }
  loadStorage();
});

// ------------------------------------------------- profils personnels

function readCustomProfiles() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CUSTOM_PROFILES_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((item) => item?.id && item?.name && item?.settings) : [];
  } catch {
    return [];
  }
}

function writeCustomProfiles(profiles) {
  localStorage.setItem(CUSTOM_PROFILES_KEY, JSON.stringify(profiles.slice(0, 12)));
}

function renderCustomProfiles() {
  if (!customProfiles) return;
  customProfiles.innerHTML = "";
  for (const profile of readCustomProfiles()) {
    const wrapper = document.createElement("div");
    wrapper.className = "custom-profile";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "profile-button custom";
    button.dataset.preset = `custom:${profile.id}`;
    const active = activeProfileName === `custom:${profile.id}`;
    button.setAttribute("aria-pressed", String(active));
    button.classList.toggle("active", active);
    const title = document.createElement("strong");
    title.textContent = profile.name;
    const detail = document.createElement("span");
    detail.textContent = profile.summary || "Profil personnel";
    button.append(title, detail);
    button.addEventListener("click", () => applyPreset(`custom:${profile.id}`));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "custom-profile-remove";
    remove.title = `Supprimer le profil « ${profile.name} »`;
    remove.setAttribute("aria-label", remove.title);
    remove.append(createIcon("x"));
    remove.addEventListener("click", () => {
      writeCustomProfiles(readCustomProfiles().filter((item) => item.id !== profile.id));
      if (activeProfileName === `custom:${profile.id}`) clearActiveProfile();
      renderCustomProfiles();
    });
    wrapper.append(button, remove);
    customProfiles.appendChild(wrapper);
  }
}

function describeSettings(settings) {
  const format = settings.outputFormat === "video"
    ? `Vidéo ${String(settings.videoCodec || "h264").toUpperCase()}`
    : settings.outputFormat === "luma-mp4" ? "MP4 Luma"
      : settings.targetMiB === "unlimited" ? "GIF sans limite" : `GIF ${settings.targetMiB} MiB`;
  return [format, Studio.hasStudioWork(settings) ? "atelier" : null].filter(Boolean).join(" · ");
}

saveProfileButton?.addEventListener("click", () => {
  const name = (window.prompt("Nom du profil :", "Mon profil") || "").trim().slice(0, 40);
  if (!name) return;
  const settings = { ...getInheritableEditorSettings(), barsCrop: "" };
  delete settings.profile;
  const profile = { id: makeId(), name, settings, summary: describeSettings(settings) };
  writeCustomProfiles([profile, ...readCustomProfiles()]);
  activeProfileName = `custom:${profile.id}`;
  renderCustomProfiles();
  renderProfileSelection(activeProfileName);
  saveActiveItemSettings();
  runState.textContent = `Profil « ${name} » enregistré.`;
});

function applyCustomProfile(name) {
  const profile = readCustomProfiles().find((item) => `custom:${item.id}` === name);
  if (!profile) return;
  applyEditorSettings({
    ...profile.settings,
    startTime: startTimeInput.value,
    endTime: endTimeInput.value,
    barsCrop: barsCropInput.value,
    profile: name
  });
  activeProfileName = name;
  renderCustomProfiles();
  saveActiveItemSettings();
  updateButtonState();
  updateEstimate();
}

// --------------------------------------------------- dossier surveillé

function renderWatch(watch) {
  if (!watch) return;
  if (document.activeElement !== watchFolderInput) watchFolderInput.value = watch.folder || "";
  watchBadge.textContent = watch.enabled ? (watch.processing ? `Conversion : ${watch.processing}` : "Surveillé") : "Arrêté";
  watchBadge.className = `pill ${watch.enabled ? "ok" : ""}`;
  watchStopButton.disabled = !watch.enabled;
  watchEvents.innerHTML = "";
  for (const event of watch.events || []) {
    const row = document.createElement("li");
    row.className = event.status === "error" ? "error" : "ok";
    row.textContent = `${formatDateTime(event.at)} · ${event.file} · ${event.message}`;
    watchEvents.appendChild(row);
  }
}

async function loadWatch() {
  if (!watchBadge) return true;
  try {
    const response = await fetch("/api/watch", { cache: "no-store" });
    const payload = await readJsonResponse(response, "Dossier surveillé indisponible.");
    const previous = watchEvents.firstElementChild?.textContent || "";
    renderWatch(payload.watch);
    if (previous && (watchEvents.firstElementChild?.textContent || "") !== previous) {
      await loadHistory();
      loadStorage();
    }
    return true;
  } catch {
    watchBadge.textContent = "Indisponible";
    return false;
  }
}

async function saveWatch(enabled) {
  watchMessage.textContent = "";
  const settings = getInheritableEditorSettings();
  delete settings.profile;
  let response;
  let payload;
  try {
    ({ response, payload } = await apiRequest("/api/watch", {
      method: "POST",
      json: { enabled, folder: watchFolderInput.value.trim(), fields: enabled ? settings : undefined },
      fallback: "Réglage impossible."
    }));
  } catch (error) {
    watchMessage.textContent = error.message || "Réglage impossible.";
    watchMessage.className = "error";
    return;
  }
  if (!response.ok) {
    watchMessage.textContent = payload.error || "Réglage impossible.";
    watchMessage.className = "error";
    return;
  }
  watchMessage.className = "";
  watchMessage.textContent = enabled
    ? `Surveillé avec : ${describeSettings(settings)}${settings.afterConvert !== "none" ? " · puis Luma" : ""}.`
    : "Surveillance arrêtée.";
  renderWatch(payload.watch);
}

watchStartButton?.addEventListener("click", () => saveWatch(true));
watchStopButton?.addEventListener("click", () => saveWatch(false));

// ----------------------------------------------------- raccourcis clavier

document.addEventListener("keydown", (event) => {
  const target = event.target;
  const typing = target instanceof HTMLElement &&
    (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) &&
    !(target instanceof HTMLInputElement && ["range", "radio", "checkbox"].includes(target.type));
  if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
    event.preventDefault();
    if (!convertButton.disabled) form.requestSubmit(convertButton);
    return;
  }
  if (typing || event.altKey || event.ctrlKey || event.metaKey) return;
  if (currentPreviewMode !== "source" || !videoPreview.src) return;
  if (event.key === " ") {
    event.preventDefault();
    playPauseButton.click();
  } else if (event.key === "i" || event.key === "I") {
    markStartButton.click();
  } else if (event.key === "o" || event.key === "O") {
    markEndButton.click();
  } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    videoPreview.pause();
    updatePlaybackButton();
    const step = event.shiftKey ? 1 : 1 / 30;
    seekPreview(Math.max(0, videoPreview.currentTime + (event.key === "ArrowLeft" ? -step : step)));
  }
});

// ----------------------------------------- export et import des profils

const exportProfilesButton = document.querySelector("#exportProfilesButton");
const importProfilesButton = document.querySelector("#importProfilesButton");
const importProfilesInput = document.querySelector("#importProfilesInput");

exportProfilesButton?.addEventListener("click", () => {
  const profiles = readCustomProfiles();
  if (!profiles.length) {
    runState.textContent = "Aucun profil personnel à exporter.";
    return;
  }
  const blob = new Blob([KgoProfiles.exportProfiles(profiles)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `kgo-profils-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  runState.textContent = `${profiles.length} profil${profiles.length > 1 ? "s" : ""} exporté${profiles.length > 1 ? "s" : ""}.`;
});

importProfilesButton?.addEventListener("click", () => importProfilesInput?.click());

importProfilesInput?.addEventListener("change", async () => {
  const file = importProfilesInput.files?.[0];
  importProfilesInput.value = "";
  if (!file) return;
  try {
    if (file.size > 256 * 1024) throw new Error("Fichier trop gros pour un export de profils.");
    const result = KgoProfiles.importProfiles(await file.text(), readCustomProfiles(), makeId);
    writeCustomProfiles(result.profiles);
    renderCustomProfiles();
    const bits = [
      result.added ? `${result.added} ajouté${result.added > 1 ? "s" : ""}` : null,
      result.replaced ? `${result.replaced} remplacé${result.replaced > 1 ? "s" : ""}` : null,
      result.skipped ? `${result.skipped} ignoré${result.skipped > 1 ? "s" : ""}` : null,
      result.dropped ? `${result.dropped} au-delà de ${KgoProfiles.MAX_PROFILES} non gardé${result.dropped > 1 ? "s" : ""}` : null
    ].filter(Boolean);
    runState.textContent = `Profils importés : ${bits.join(", ") || "aucun changement"}.`;
  } catch (error) {
    runState.textContent = error.message || "Import des profils impossible.";
  }
});

// ------------------------------------------------- alertes de fin de file
// Carillon produit par KGO (Web Audio), avec son propre volume, 25 % par défaut :
// ni voix ni son système. L'onglet affiche l'avancement dans son titre.

const CHIME_ENABLED_KEY = "kgo-chime-enabled";
const CHIME_VOLUME_KEY = "kgo-chime-volume";
const chimeToggle = document.querySelector("#chimeToggle");
const chimeVolume = document.querySelector("#chimeVolume");
const chimeVolumeOutput = document.querySelector("#chimeVolumeOutput");
const chimeTestButton = document.querySelector("#chimeTestButton");
let chimeContext = null;

function readChimePrefs() {
  const prefs = { enabled: true, volume: 25 };
  try {
    prefs.enabled = localStorage.getItem(CHIME_ENABLED_KEY) !== "false";
    const stored = localStorage.getItem(CHIME_VOLUME_KEY);
    if (stored !== null && Number.isFinite(Number(stored))) prefs.volume = clampNumber(Number(stored), 0, 100);
  } catch {
    // Stockage indisponible : réglages par défaut.
  }
  return prefs;
}

function saveChimePrefs() {
  try {
    localStorage.setItem(CHIME_ENABLED_KEY, String(Boolean(chimeToggle?.checked)));
    localStorage.setItem(CHIME_VOLUME_KEY, String(chimeVolume?.value ?? 25));
  } catch {
    // Préférence gardée pour cette page seulement.
  }
}

function renderChimePrefs() {
  const prefs = readChimePrefs();
  if (chimeToggle) chimeToggle.checked = prefs.enabled;
  if (chimeVolume) chimeVolume.value = String(prefs.volume);
  if (chimeVolumeOutput) chimeVolumeOutput.textContent = `${prefs.volume} %`;
  if (chimeVolume) chimeVolume.disabled = !prefs.enabled;
  if (chimeTestButton) chimeTestButton.disabled = !prefs.enabled || prefs.volume === 0;
}

function playChime(volumePercent) {
  const volume = clampNumber(Number(volumePercent) || 0, 0, 100) / 100;
  if (!volume) return;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  try {
    chimeContext = chimeContext || new AudioContextClass();
    if (chimeContext.state === "suspended") chimeContext.resume().catch(() => {});
    const start = chimeContext.currentTime + 0.02;
    // Deux notes douces (mi puis la), attaque brève et extinction lente.
    for (const [frequency, offset] of [[1318.5, 0], [1760, 0.16]]) {
      const oscillator = chimeContext.createOscillator();
      const gain = chimeContext.createGain();
      const at = start + offset;
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.2 * volume), at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
      oscillator.connect(gain).connect(chimeContext.destination);
      oscillator.start(at);
      oscillator.stop(at + 0.95);
    }
  } catch {
    // Pas de son possible : l'alerte reste visuelle.
  }
}

function updateTitleProgress(percent) {
  if (isBusy) document.title = `${percent} % · ${BASE_TITLE}`;
}

function restoreTitleWhenVisible() {
  if (document.hidden) return;
  document.removeEventListener("visibilitychange", restoreTitleWhenVisible);
  if (!isBusy) document.title = BASE_TITLE;
}

function notifyQueueFinished(done, failed) {
  if (!done && !failed) return;
  const prefs = readChimePrefs();
  if (prefs.enabled) playChime(prefs.volume);
  if (document.hidden) {
    document.title = `${failed ? "Erreur" : "Terminé"} · ${BASE_TITLE}`;
    document.addEventListener("visibilitychange", restoreTitleWhenVisible);
  }
}

chimeToggle?.addEventListener("change", () => {
  saveChimePrefs();
  renderChimePrefs();
});
chimeVolume?.addEventListener("input", () => {
  if (chimeVolumeOutput) chimeVolumeOutput.textContent = `${chimeVolume.value} %`;
});
chimeVolume?.addEventListener("change", () => {
  saveChimePrefs();
  renderChimePrefs();
});
chimeTestButton?.addEventListener("click", () => playChime(readChimePrefs().volume));

renderChimePrefs();
renderCustomProfiles();
updateStudioUi();
updateFormatUi();
// Rafraîchissement régulier : en pause quand l'onglet est caché (relancé dès
// qu'il revient), jamais deux requêtes à la fois, et une attente qui double
// (jusqu'à une minute) tant que le serveur ne répond pas.
function startPolling(refresh, intervalMs) {
  let timer = null;
  let running = false;
  let failures = 0;
  async function tick() {
    timer = null;
    if (document.hidden || running) return;
    running = true;
    try {
      failures = (await refresh()) === false ? failures + 1 : 0;
    } catch {
      failures += 1;
    } finally {
      running = false;
    }
    schedule();
  }
  function schedule() {
    if (timer || document.hidden) return;
    timer = setTimeout(tick, Math.min(intervalMs * 2 ** Math.min(failures, 6), 60000));
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    if (timer) clearTimeout(timer);
    timer = null;
    tick();
  });
  tick();
}

// Filet de sécurité : une erreur oubliée s'affiche au lieu de passer inaperçue.
window.addEventListener("unhandledrejection", (event) => {
  const message = event.reason?.message;
  if (message && runState) runState.textContent = message;
});

startPolling(refreshLumaStatus, 10000);
loadStorage();
startPolling(loadWatch, 6000);
