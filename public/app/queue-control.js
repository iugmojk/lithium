// Avancement, occupation, pause de la file et état des boutons.

import {
  aiModelSelect, applyQueueModeButton, compareButton, convertButton, convertQueueButton,
  optimizeMoreButton, pauseQueueButton, progressBar, progressMessage, progressPercent,
  progressTitle, runState, stopQueueButton
} from "./dom.js";
import { state } from "./state.js";
import { BASE_TITLE, updateTitleProgress } from "./chime.js";
import {
  getActiveItem, getCheckedValue, isLumaProfile, isMp4Url, itemRequiresAnimeAi,
  normalizeFormatValue
} from "./settings.js";
import { renderQueue } from "./queue.js";
import { canCompareItem, getCompareVariants } from "./comparison.js";

export const QUEUE_AUTO_RETRIES = 2;
let queuePauseResolver = null;
// Libelles des moteurs IA ; une valeur inconnue retombe sur Real-ESRGAN comme cote serveur.
export const AI_MODEL_LABELS = { realesrgan: "Real-ESRGAN", apisr: "APISR ×2", anisd: "AniSD ×2" };

export function setProgress(value, message, title = "En cours") {
  const safeValue = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  progressBar.style.width = `${safeValue}%`;
  document.documentElement.style.setProperty("--preview-progress", `${safeValue * 3.6}deg`);
  progressPercent.textContent = `${safeValue}%`;
  progressTitle.textContent = title;
  progressMessage.textContent = message || "";
  updateTitleProgress(safeValue);
}

export function setBusy(nextBusy, message = "") {
  state.isBusy = nextBusy;
  runState.textContent = message;
  runState.classList.toggle("busy", state.isBusy);
  if (!state.isBusy) document.title = BASE_TITLE;
  updateButtonState();
}

export function waitForQueueResume() {
  if (!state.queuePaused) return Promise.resolve();
  return new Promise((resolve) => {
    queuePauseResolver = resolve;
  });
}

export function releaseQueuePause() {
  const resolve = queuePauseResolver;
  queuePauseResolver = null;
  resolve?.();
}

export function toggleQueuePause() {
  if (!state.isBusy) return;
  state.queuePaused = !state.queuePaused;
  if (!state.queuePaused) releaseQueuePause();
  runState.textContent = state.queuePaused
    ? "Pause demandée : l’élément en cours se termine, puis la file attend."
    : "Reprise de la file...";
  renderQueue();
  updateButtonState();
}

export function shouldRetryQueueError(error, item) {
  if (!item || (item.sourceType === "file" && !item.file)) return false;
  const message = String(error?.message || "");
  return !/APISR|Moteur IA inconnu|FFmpeg est introuvable|yt-dlp est introuvable|Real-ESRGAN est requis|Source TikTok introuvable|Aucun MP4|fichier .*introuvable|lien TikTok invalide|configuration .*impossible|executable .*inaccessible|serveur ancien|ancienne version|serveur tourne encore/i.test(message);
}

export function getRunnableQueue(items = state.queue) {
  return items.filter((item) => !["loading", "source-error", "done", "running", "retrying"].includes(item.status));
}

export function aiModelLabel(model) {
  return AI_MODEL_LABELS[model] || AI_MODEL_LABELS.realesrgan;
}

export function aiModelReady(model) {
  return model === "apisr" || model === "anisd" ? Boolean(state.currentTools[model]) : Boolean(state.currentTools.realesrgan);
}
export function itemMissingAi(item) {
  return itemRequiresAnimeAi(item) && !aiModelReady(item?.settings?.aiModel);
}
export function updateButtonState() {
  const hasLoading = state.queue.some((item) => item.status === "loading");
  const runnableItems = getRunnableQueue();
  const needsYtdlp = state.queue.some((item) => item.sourceType === "tiktok" && !item.sourceId);
  const needsAnimeAi = isLumaProfile(state.activeProfileName) ||
    getCheckedValue("enhancement", "off") === "anime-ai" ||
    runnableItems.some(itemRequiresAnimeAi);
  const missingAnimeAi = runnableItems.some(itemMissingAi) || (needsAnimeAi && !aiModelReady(aiModelSelect.value));
  const queueDisabled = state.isBusy || !state.toolsReady || hasLoading || !runnableItems.length ||
    (needsYtdlp && !state.currentTools.ytdlp) || missingAnimeAi;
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
    pauseQueueButton.disabled = !state.isBusy;
    pauseQueueButton.textContent = state.queuePaused ? "Reprendre" : "Pause";
    pauseQueueButton.title = state.queuePaused
      ? "Reprendre la file"
      : "Mettre la file en pause après l’élément en cours";
    pauseQueueButton.setAttribute("aria-label", pauseQueueButton.title);
  }
  if (stopQueueButton) {
    stopQueueButton.disabled = !state.isBusy || state.queueStopRequested;
    stopQueueButton.textContent = state.queueStopRequested ? "Arrêt..." : "Arrêter";
  }
  if (applyQueueModeButton) {
    const applicableItems = state.queue.filter((item) => item.status !== "loading" && item.status !== "source-error");
    applyQueueModeButton.disabled = state.isBusy || applicableItems.length < 2;
  }
  if (optimizeMoreButton) {
    const activeItem = getActiveItem();
    // Sans limite, le GIF est deja encode au meilleur profil : rien a gagner.
    const unlimited = activeItem && (activeItem.selected?.targetMiB || activeItem.targetMiB) === "unlimited";
    optimizeMoreButton.disabled = state.isBusy || !state.toolsReady || !activeItem || !activeItem.downloadUrl ||
      isMp4Url(activeItem.downloadUrl) || itemMissingAi(activeItem) || unlimited;
    optimizeMoreButton.title = unlimited ? "Déjà encodé au meilleur profil, sans limite de taille" : "";
  }
  if (compareButton) {
    compareButton.disabled = state.isBusy || !state.toolsReady || !canCompareItem(getActiveItem()) || getCompareVariants().length < 2;
  }
  if (!state.isBusy && missingAnimeAi && state.toolsReady) {
    runState.textContent = "Ce profil Luma demande un moteur IA disponible. Vérifie-le dans Paramètres avancés.";
  }
}
