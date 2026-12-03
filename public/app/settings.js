// Réglages de l'éditeur, profils intégrés et réglages propres à chaque entrée.

import {
  advancedSettings, aiModelSelect, cropX, cropY, cropZoom, endTimeInput, exportLabelInput, form,
  fpsOutput, maxFps, startTimeInput, Studio
} from "./dom.js";
import { state } from "./state.js";
import { applyCustomProfile } from "./custom-profiles.js";
import { persistQueueState } from "./queue-store.js";
import { AI_MODEL_LABELS, updateButtonState } from "./queue-control.js";
import { updateCropPreview, updateEnhancementUi, updateEstimate } from "./estimate.js";
import { updateFormatUi, updateStudioUi } from "./studio-ui.js";

export function getDefaultItemSettings() {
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

export function getActiveItem() {
  return state.queue.find((item) => item.id === state.activeQueueId) || null;
}

export function getItemSettings(item) {
  if (!item) return getDefaultItemSettings();
  item.settings = { ...getDefaultItemSettings(), ...(item.settings || {}) };
  item.settings.allowScaleDown = false;
  return item.settings;
}

export function getCheckedValue(name, fallback = "") {
  return form.querySelector(`input[name="${name}"]:checked`)?.value || fallback;
}

export function getCurrentEditorSettings() {
  return {
    profile: state.activeProfileName || "",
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
    enhancement: getCheckedValue("enhancement", isLumaProfile(state.activeProfileName) ? "anime-ai" : "off"),
    aiModel: aiModelSelect.value,
    outputFormat: normalizeFormatValue(getCheckedValue("outputFormat", "gif")),
    exportLabel: exportLabelInput?.value || "",
    ...Studio.readFields(form)
  };
}

export function normalizeFormatValue(value) {
  return value === "luma-mp4" || value === "video" ? value : "gif";
}

// Settings another source may inherit (new entries, "Même mode pour tous"): the
// extract belongs to one clip's length and the Luma name to one clip, so neither
// carries over to another one.
export function getInheritableEditorSettings() {
  return { ...getCurrentEditorSettings(), startTime: "", endTime: "", lumaName: "" };
}

export function setRadioValue(name, value) {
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
    aiModel: "realesrgan",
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
    video: { videoCodec: "vp9", videoFrame: "original", videoSize: "720", videoQuality: "balanced", videoTargetMiB: "", videoAudio: "keep" }
  }
};

export function applyDefaultEditorSettings() {
  applyEditorSettings({ ...PRESETS.lumaMp4Anisd, profile: "lumaMp4Anisd" });
}

export function getPresetSettings(name) {
  const { video, ...settings } = PRESETS[name];
  return { ...settings, ...video, profile: name };
}

export function isMp4Profile(settings) {
  return settings?.outputFormat === "luma-mp4" ||
    (settings?.outputFormat === "video" && ["h264", "hevc"].includes(settings.videoCodec || "h264"));
}

export function isMp4Preset(name) {
  const preset = PRESETS[name];
  return isMp4Profile({ ...preset, ...preset?.video });
}

export function isLumaProfile(name) {
  return String(name || "").startsWith("luma");
}

export function itemRequiresAnimeAi(item) {
  return isLumaProfile(item?.settings?.profile) || item?.settings?.enhancement === "anime-ai";
}

export function renderProfileSelection(name = null) {
  for (const button of document.querySelectorAll(".profile-button[data-preset]")) {
    const active = Boolean(name && button.dataset.preset === name);
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }
}

export function clearActiveProfile() {
  if (!state.activeProfileName) return;
  state.activeProfileName = null;
  renderProfileSelection();
}

export function applyPreset(name) {
  if (String(name).startsWith("custom:")) {
    applyCustomProfile(name);
    return;
  }
  const preset = PRESETS[name];
  if (!preset) return;

  state.activeProfileName = name;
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
export function isMp4Url(url) {
  return /\.(mp4|webm|mkv|mov)(?:[?#]|$)/i.test(String(url || ""));
}

export function outputLabel(item) {
  const match = String(item?.outputName || item?.downloadUrl || "").match(/\.(mp4|webm|mkv|mov|gif)(?:[?#]|$)/i);
  return match ? match[1].toUpperCase() : "GIF";
}

export function getMaxFpsValue() {
  return Math.max(10, Math.min(Number(maxFps.value || 60), 60));
}

export function updateFpsOutput() {
  fpsOutput.textContent = String(getMaxFpsValue());
}

export function applyEditorSettings(settings) {
  const next = { ...getDefaultItemSettings(), ...(settings || {}) };
  state.activeProfileName = PRESETS[next.profile] || String(next.profile || "").startsWith("custom:")
    ? next.profile
    : null;
  renderProfileSelection(state.activeProfileName);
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

export function saveActiveItemSettings() {
  const item = getActiveItem();
  if (!item) return;
  item.settings = getCurrentEditorSettings();
  persistQueueState();
}
