// Alertes de fin de file : carillon discret et avancement dans le titre.

import { state } from "./state.js";
import { clampNumber } from "./util.js";

// Titre de l'onglet hors conversion ; pendant une file, il porte l'avancement.
export const BASE_TITLE = document.title;

// ------------------------------------------------- alertes de fin de file
// Carillon produit par KGO (Web Audio), avec son propre volume, 25 % par défaut :
// ni voix ni son système. L'onglet affiche l'avancement dans son titre.

const CHIME_ENABLED_KEY = "kgo-chime-enabled";
const CHIME_VOLUME_KEY = "kgo-chime-volume";
export const chimeToggle = document.querySelector("#chimeToggle");
export const chimeVolume = document.querySelector("#chimeVolume");
export const chimeVolumeOutput = document.querySelector("#chimeVolumeOutput");
export const chimeTestButton = document.querySelector("#chimeTestButton");
let chimeContext = null;

export function readChimePrefs() {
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

export function saveChimePrefs() {
  try {
    localStorage.setItem(CHIME_ENABLED_KEY, String(Boolean(chimeToggle?.checked)));
    localStorage.setItem(CHIME_VOLUME_KEY, String(chimeVolume?.value ?? 25));
  } catch {
    // Préférence gardée pour cette page seulement.
  }
}

export function renderChimePrefs() {
  const prefs = readChimePrefs();
  if (chimeToggle) chimeToggle.checked = prefs.enabled;
  if (chimeVolume) chimeVolume.value = String(prefs.volume);
  if (chimeVolumeOutput) chimeVolumeOutput.textContent = `${prefs.volume} %`;
  if (chimeVolume) chimeVolume.disabled = !prefs.enabled;
  if (chimeTestButton) chimeTestButton.disabled = !prefs.enabled || prefs.volume === 0;
}

export function playChime(volumePercent) {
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

export function updateTitleProgress(percent) {
  if (state.isBusy) document.title = `${percent} % · ${BASE_TITLE}`;
}

function restoreTitleWhenVisible() {
  if (document.hidden) return;
  document.removeEventListener("visibilitychange", restoreTitleWhenVisible);
  if (!state.isBusy) document.title = BASE_TITLE;
}

export function notifyQueueFinished(done, failed) {
  if (!done && !failed) return;
  const prefs = readChimePrefs();
  if (prefs.enabled) playChime(prefs.volume);
  if (document.hidden) {
    document.title = `${failed ? "Erreur" : "Terminé"} · ${BASE_TITLE}`;
    document.addEventListener("visibilitychange", restoreTitleWhenVisible);
  }
}
