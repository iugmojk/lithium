// Estimations de durée et de poids, options IA et recadrage.

import {
  aiModelField, aiModelSelect, cropX, cropXOutput, cropY, cropYOutput, cropZoom, cropZoomOutput,
  endTimeInput, enhancementHint, estimateBadge, estimatePanel, form, interpolationHint,
  interpolationToggle, startTimeInput, Studio, videoEstimate, videoPreview
} from "./dom.js";
import { state } from "./state.js";
import { formatSeconds } from "./util.js";
import {
  getCheckedValue, getMaxFpsValue, isLumaProfile, normalizeFormatValue
} from "./settings.js";

function getSelectedDuration() {
  const start = Number(startTimeInput.value || 0);
  const end = Number(endTimeInput.value || state.currentDuration || 0);
  if (Number.isFinite(start) && Number.isFinite(end) && end > start) return end - start;
  if (Number.isFinite(state.currentDuration) && Number.isFinite(start)) return Math.max(0, state.currentDuration - start);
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
  const done = state.lastHistoryItems.filter((item) => item.status === "complete" && !item.compareLabel && sameWork(item));
  const exact = rates(done.filter((item) => kind(item.outputFormat) === kind(settings.outputFormat)));
  return exact.length ? exact : rates(done);
}

function describeConversionTime(duration) {
  const settings = {
    enhancement: getCheckedValue("enhancement", isLumaProfile(state.activeProfileName) ? "anime-ai" : "off"),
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

export function updateEstimate() {
  updateSizeEstimate();
  const duration = getSelectedDuration();
  if (state.queue.length && Number.isFinite(duration) && duration > 0) {
    estimatePanel.textContent += describeConversionTime(duration);
  }
}

function updateSizeEstimate() {
  const duration = getSelectedDuration();
  const fps = getMaxFpsValue();
  const targetValue = getCheckedValue("targetMiB", "60");
  const unlimited = targetValue === "unlimited";
  const targetMiB = Number(targetValue);
  const enhancement = getCheckedValue("enhancement", isLumaProfile(state.activeProfileName) ? "anime-ai" : "off");

  if (!state.queue.length || !Number.isFinite(duration) || duration <= 0) {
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

export function updateEnhancementUi() {
  const mode = getCheckedValue("enhancement", isLumaProfile(state.activeProfileName) ? "anime-ai" : "off");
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

export function updateCropPreview() {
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
