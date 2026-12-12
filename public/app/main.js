// Point d'entrée de l'interface : branchements des événements et démarrage.

import {
  addTiktokButton, addToLumaButton, advancedSettings, aiModelSelect, applyQueueModeButton,
  barsCropInput, barsStatus, cleanupButton, cleanupSourcesButton, clearBarsButton,
  clearGifskiPathButton, clearRealesrganPathButton, clearYtdlpPathButton, compareButton,
  convertButton, convertQueueButton, cropX, cropY, cropZoom, customProfiles, detectBarsButton, dropzone,
  endTimeInput, exportLabelInput, fileInput, findLoopButton, form, gifskiPathInput, historyFilter,
  historySearch, interpolationToggle, jumpStartButton, loopStatus, loopSuggestions, markEndButton,
  markStartButton, maxFps, monitorPanel, mp4Preview, muteButton, optimizeMoreButton, paletteApplyButton,
  paletteClipButton, paletteCopyButton, paletteFrameButton, paletteResetButton, pauseQueueButton,
  playPauseButton, presetButtons, previewButtons, realesrganPathInput, resetStudioButton,
  runState, saveGifskiPathButton, saveProfileButton, sceneToLumaButton, showOnKrakenButton,
  startTimeInput, stopQueueButton, Studio, themeSwitch, tiktokUrlInput, timelineEnd,
  timelineScrubber, timelineStart, updateYtdlpButton, videoPreview, volumeSlider,
  watchStartButton, watchStopButton, ytdlpPathInput
} from "./dom.js";
import { state } from "./state.js";
import {
  describeSettings, readCustomProfiles, renderCustomProfiles, writeCustomProfiles
} from "./custom-profiles.js";
import { loadConfig, saveGifskiConfig, updateYtdlp } from "./tools.js";
import { restoreQueue } from "./queue-store.js";
import {
  DEFAULT_PREVIEW_VOLUME, readStoredAudio, saveAudioPreference, syncAudioControls
} from "./audio.js";
import { getRunnableQueue, toggleQueuePause, updateButtonState } from "./queue-control.js";
import {
  chimeTestButton, chimeToggle, chimeVolume, chimeVolumeOutput, playChime, readChimePrefs,
  renderChimePrefs, saveChimePrefs
} from "./chime.js";
import { loadHistory, loadStorage, renderHistory } from "./history.js";
import { addJobToLuma, refreshLumaStatus, resultLumaName } from "./luma.js";
import { clampNumber, confirmAction, formatTimelineTime, makeId } from "./util.js";
import { apiRequest, readJsonResponse, startPolling } from "./api.js";
import {
  applyDefaultEditorSettings, applyPreset, clearActiveProfile, getInheritableEditorSettings,
  isMp4Preset, renderProfileSelection,
  saveActiveItemSettings, updateFpsOutput
} from "./settings.js";
import { addFiles, addTikTokUrl, loadKuroInbox } from "./sources.js";
import { applyTheme, applyVideoTheme } from "./theme.js";
import {
  closeHistoryPreview, getSelectionBounds, seekPreview, setPreviewMode, syncTimelineFromInputs,
  updatePlaybackButton, updateTimelineVisuals
} from "./preview.js";
import {
  copyPalette, extractClipPalette, extractCurrentPalette, schedulePaletteExtraction
} from "./palette.js";
import { updateCropPreview, updateEnhancementUi, updateEstimate } from "./estimate.js";
import { applyCurrentModeToQueue, requestQueueStop, runQueueItems } from "./jobs.js";
import { compareActiveItem, optimizeActiveItemMore } from "./comparison.js";
import { currentSourceUrl, onStudioChanged, updateFormatUi, updateStudioUi } from "./studio-ui.js";
import { loadWatch, saveWatch } from "./watch.js";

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
  paletteResetButton.addEventListener("click", () => applyTheme(state.activeTheme));
}

const nzxtCamPresets = new Set(["nzxt32", "nzxt60", "nzxtUnlimited"]);
for (const button of presetButtons) {
  const preset = button.dataset.preset;
  button.hidden = !isMp4Preset(preset) && !nzxtCamPresets.has(preset);
  button.addEventListener("click", () => {
    applyPreset(preset);
  });
}

const profileChoices = document.getElementById("profileChoices");
const toggleProfilesButton = document.getElementById("toggleProfilesButton");
const profileChoicesKey = "kgo-profile-choices-hidden";

function setProfileChoicesHidden(hidden) {
  profileChoices.hidden = hidden;
  customProfiles.hidden = hidden;
  toggleProfilesButton.setAttribute("aria-expanded", String(!hidden));
  toggleProfilesButton.textContent = hidden ? "Afficher les profils" : "Masquer les profils";
}

setProfileChoicesHidden(localStorage.getItem(profileChoicesKey) === "true");
toggleProfilesButton.addEventListener("click", () => {
  setProfileChoicesHidden(!profileChoices.hidden);
  localStorage.setItem(profileChoicesKey, String(profileChoices.hidden));
});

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
  if (state.isBusy) return;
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
  const rawEnd = endTimeInput.value === "" ? state.currentDuration : Number(endTimeInput.value);
  endTimeInput.setCustomValidity(Number.isFinite(rawEnd) && rawEnd <= start ? "La fin doit être après le début." : "");
  syncTimelineFromInputs();
  seekPreview(getSelectionBounds().start);
  saveActiveItemSettings();
});

endTimeInput.addEventListener("input", () => {
  const start = Number(startTimeInput.value || 0);
  const rawEnd = endTimeInput.value === "" ? state.currentDuration : Number(endTimeInput.value);
  endTimeInput.setCustomValidity(Number.isFinite(rawEnd) && rawEnd <= start ? "La fin doit être après le début." : "");
  syncTimelineFromInputs();
  const bounds = getSelectionBounds();
  seekPreview(Math.max(bounds.start, bounds.end - 0.05));
  saveActiveItemSettings();
});

timelineStart.addEventListener("input", () => {
  const end = Number(timelineEnd.value || state.currentDuration || 0);
  const start = clampNumber(Number(timelineStart.value || 0), 0, Math.max(0, end - 0.1));
  startTimeInput.value = start.toFixed(1);
  syncTimelineFromInputs();
  seekPreview(start);
  saveActiveItemSettings();
});

timelineEnd.addEventListener("input", () => {
  const start = Number(timelineStart.value || 0);
  const end = clampNumber(Number(timelineEnd.value || state.currentDuration || 0), start + 0.1, state.currentDuration || 0);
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
  mp4Preview.volume = videoPreview.volume;
  mp4Preview.muted = videoPreview.muted;
  syncAudioControls();
  saveAudioPreference();
});

playPauseButton.addEventListener("click", () => {
  if (!mp4Preview.hidden) {
    if (mp4Preview.paused) mp4Preview.play().catch(() => {});
    else mp4Preview.pause();
    return;
  }
  if (!state.currentDuration) return;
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
mp4Preview.addEventListener("play", updatePlaybackButton);
mp4Preview.addEventListener("pause", updatePlaybackButton);
videoPreview.addEventListener("pause", () => {
  updatePlaybackButton();
  schedulePaletteExtraction();
});
videoPreview.addEventListener("seeking", updateTimelineVisuals);
videoPreview.addEventListener("seeked", schedulePaletteExtraction);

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
applyDefaultEditorSettings();
loadConfig();
const aiComparisonLink = document.querySelector("#aiComparisonLink");
if (aiComparisonLink) {
  fetch(aiComparisonLink.href, { method: "HEAD" }).then(
    response => { aiComparisonLink.hidden = !response.ok; },
    () => { aiComparisonLink.hidden = true; }
  );
}
loadHistory();
restoreQueue().finally(() => {
  loadKuroInbox();
  setTimeout(loadKuroInbox, 1800);
});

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
    const crop = await Studio.detectBars(src, bounds.start, bounds.end || state.currentDuration || 1);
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
    const loops = await Studio.findLoops(src, bounds.start, bounds.end || state.currentDuration || 0, (percent) => {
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

sceneToLumaButton?.addEventListener("click", () => addJobToLuma(sceneToLumaButton.dataset.lumaJob, "scene", resultLumaName()));
showOnKrakenButton?.addEventListener("click", () => addJobToLuma(showOnKrakenButton.dataset.lumaJob, "show", resultLumaName()));

// ------------------------------------------------- historique et disque

historySearch?.addEventListener("input", () => renderHistory(state.lastHistoryItems));
historyFilter?.addEventListener("change", () => renderHistory(state.lastHistoryItems));

cleanupSourcesButton?.addEventListener("click", async () => {
  if (!await confirmAction("Supprimer les sources téléchargées ou reçues depuis plus de 7 jours ? Celles de la file actuelle sont gardées.")) return;
  const keep = state.queue.map((item) => item.sourceId).filter(Boolean);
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

saveProfileButton?.addEventListener("click", () => {
  const name = (window.prompt("Nom du profil :", "Mon profil") || "").trim().slice(0, 40);
  if (!name) return;
  const settings = { ...getInheritableEditorSettings(), barsCrop: "" };
  delete settings.profile;
  const profile = { id: makeId(), name, settings, summary: describeSettings(settings) };
  writeCustomProfiles([profile, ...readCustomProfiles()]);
  state.activeProfileName = `custom:${profile.id}`;
  renderCustomProfiles();
  renderProfileSelection(state.activeProfileName);
  saveActiveItemSettings();
  runState.textContent = `Profil « ${name} » enregistré.`;
});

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
  if (state.currentPreviewMode !== "source" || !videoPreview.src) return;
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

// Filet de sécurité : une erreur oubliée s'affiche au lieu de passer inaperçue.
window.addEventListener("unhandledrejection", (event) => {
  const message = event.reason?.message;
  if (message && runState) runState.textContent = message;
});

startPolling(refreshLumaStatus, 10000);
loadStorage();
startPolling(loadWatch, 6000);
