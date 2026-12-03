// Aperçu : source, GIF final, frise du moment choisi, écran Kraken simulé.

import {
  cadenceLabel, endTimeInput, gifPreview, jumpStartButton, krakenCanvas, markEndButton,
  markStartButton, mp4Preview, muteButton, palettePanel, playPauseButton, playPauseIcon,
  previewButtons, previewControlHint, previewEditor, previewSourceLabel, previewSwitch,
  screenPlaceholder, startTimeInput, Studio, timelineCurrentLabel, timelineDurationLabel,
  timelineEnd, timelinePlayhead, timelineScrubber, timelineSelection, timelineStart, videoPreview,
  volumeSlider
} from "./dom.js";
import { state } from "./state.js";
import { setHistoryPreviewActive } from "./history.js";
import { clampNumber, formatSeconds, formatTimelineTime } from "./util.js";
import { setIcon } from "./icons.js";
import { isMp4Url, saveActiveItemSettings } from "./settings.js";
import {
  resetPalette, schedulePaletteExtraction, setPaletteStatus, updatePaletteButtons
} from "./palette.js";
import { updateCropPreview, updateEstimate } from "./estimate.js";

let previewUrl = null;
let currentGifUrl = null;
let currentVideoLabel = "Aucune source";
let currentGifLabel = "";
let krakenPlayer = null;

export function setPreviewMode(mode) {
  const canShowGif = Boolean(currentGifUrl);
  const nextMode = mode === "gif" && canShowGif ? "gif" : "source";
  state.currentPreviewMode = nextMode;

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
    videoPreview.pause();
    if (finalIsVideo) {
      mp4Preview.volume = videoPreview.volume;
      mp4Preview.muted = videoPreview.muted;
      mp4Preview.play().catch(() => {});
    }
    if (useKraken) playOnKrakenCanvas(currentGifUrl);
    else stopKrakenCanvas();
    screenPlaceholder.hidden = true;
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
  const hasSource = Boolean(videoPreview.src) && Number.isFinite(state.currentDuration) && state.currentDuration > 0;
  const isHistoryGif = Boolean(state.currentHistoryPreview) && state.currentPreviewMode === "gif";
  const finalIsVideo = state.currentPreviewMode === "gif" && !mp4Preview.hidden;
  const controlsDisabled = !hasSource || state.currentPreviewMode !== "source";
  const controls = [
    timelineStart,
    timelineEnd,
    timelineScrubber,
    markStartButton,
    markEndButton,
    jumpStartButton
  ];

  previewEditor.hidden = !(hasSource || isHistoryGif || finalIsVideo);
  for (const control of controls) {
    if (control) control.disabled = controlsDisabled;
  }
  for (const control of [playPauseButton, muteButton, volumeSlider]) {
    control.disabled = controlsDisabled && !finalIsVideo;
  }
  updatePlaybackButton();
  if (previewControlHint) {
    previewControlHint.textContent = isHistoryGif && !finalIsVideo
      ? hasSource
        ? "GIF final · sans son. Passe sur Source pour régler le temps et le volume."
        : "GIF final · sans son ; la source originale n'est plus disponible."
      : "";
  }
}

export function showFinalGif(url, label = "", historyItem = null) {
  currentGifUrl = url;
  currentGifLabel = label || currentVideoLabel;
  state.currentHistoryPreview = historyItem;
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

export function clearFinalGif() {
  currentGifUrl = null;
  currentGifLabel = "";
  state.currentHistoryPreview = null;
  document.documentElement.classList.remove("history-preview-active");
  setHistoryPreviewActive(null);
  gifPreview.removeAttribute("src");
  mp4Preview.removeAttribute("src");
  mp4Preview.load();
  setPreviewMode("source");
}

export function closeHistoryPreview() {
  if (!state.currentHistoryPreview && !document.documentElement.classList.contains("history-preview-active")) return;
  clearFinalGif();
}

export function setPlaceholderText(text) {
  const label = screenPlaceholder.querySelector("span");
  if (label) label.textContent = text;
}

function setPreviewSourceLabel(text) {
  previewSourceLabel.textContent = text || "Aucune source";
}

export function getSelectionBounds() {
  const duration = Number(state.currentDuration) || 0;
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

export function updateTimelineVisuals() {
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
  if (!state.currentDuration || state.currentHistoryPreview) return false;
  let changed = false;
  if (endTimeInput.value !== "" && Number(endTimeInput.value) > state.currentDuration) {
    endTimeInput.value = "";
    changed = true;
  }
  if (startTimeInput.value !== "" && Number(startTimeInput.value) > Math.max(0, state.currentDuration - 0.1)) {
    startTimeInput.value = "";
    changed = true;
  }
  return changed;
}

export function syncTimelineFromInputs() {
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

export function seekPreview(seconds) {
  if (!state.currentDuration || !videoPreview.src) return;
  if (currentGifUrl && state.currentPreviewMode === "gif") return;
  if (currentGifUrl) setPreviewMode("source");
  videoPreview.currentTime = clampNumber(Number(seconds) || 0, 0, state.currentDuration);
  updateTimelineVisuals();
  schedulePaletteExtraction();
}

export function updatePlaybackButton() {
  const player = mp4Preview.hidden ? videoPreview : mp4Preview;
  const isPlaying = !player.paused && !player.ended;
  setIcon(playPauseIcon, isPlaying ? "pause" : "play");
  playPauseButton.setAttribute("aria-label", isPlaying ? "Mettre en pause" : "Lire");
  playPauseButton.title = isPlaying ? "Mettre en pause" : "Lire l'extrait";
}

export function loadVideoSource(source, label = "Aucune source") {
  setPlaceholderText("640");
  currentVideoLabel = label || "Aucune source";
  setPreviewSourceLabel(currentVideoLabel);

  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  }

  if (!source) {
    state.currentDuration = null;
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
  videoPreview.hidden = state.currentPreviewMode !== "source";
  screenPlaceholder.hidden = true;
  state.currentDuration = null;
  videoPreview.onloadedmetadata = () => {
    state.currentDuration = Number.isFinite(videoPreview.duration) ? videoPreview.duration : null;
    endTimeInput.placeholder = state.currentDuration ? formatSeconds(state.currentDuration) : "auto";
    if (clampExtractToDuration()) saveActiveItemSettings();
    syncTimelineFromInputs();
    seekPreview(getSelectionBounds().start);
    updatePlaybackButton();
    schedulePaletteExtraction();
    updatePreviewControlState();
  };
  if (state.currentPreviewMode === "source") videoPreview.play().catch(() => {});
  updateCropPreview();
  updatePreviewControlState();
  updatePaletteButtons();
}

export function showPreview(source, label = "Aucune source") {
  clearFinalGif();
  document.documentElement.classList.remove("history-preview-active");
  state.currentPreviewMode = "source";
  loadVideoSource(source, label);
}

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
