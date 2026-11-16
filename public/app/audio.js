// Volume des aperçus vidéo, mémorisé dans le navigateur.

import { muteButton, muteIcon, videoPreview, volumeSlider, volumeValue } from "./dom.js";
import { clampNumber } from "./util.js";
import { setIcon } from "./icons.js";

const AUDIO_STORAGE_KEY = "kraken-audio-v1";

// Volume des aperçus : 25 % au premier lancement, jamais plein volume par
// défaut ; ensuite le dernier réglage choisi.
export const DEFAULT_PREVIEW_VOLUME = 0.25;

export function readStoredAudio() {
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

export function saveAudioPreference() {
  try {
    localStorage.setItem(AUDIO_STORAGE_KEY, JSON.stringify({
      volume: Number(videoPreview.volume) || 0,
      muted: Boolean(videoPreview.muted)
    }));
  } catch {
    // The preview still plays for this page when persistent storage is unavailable.
  }
}

export function syncAudioControls() {
  const percent = Math.round((Number(videoPreview.volume) || 0) * 100);
  muteButton.setAttribute("aria-pressed", String(videoPreview.muted));
  muteButton.title = videoPreview.muted ? "Activer le son" : "Couper le son";
  setIcon(muteIcon, videoPreview.muted ? "volume-off" : "volume");
  if (volumeSlider) volumeSlider.value = String(percent);
  if (volumeValue) volumeValue.textContent = videoPreview.muted ? "Muet" : `${percent} %`;
}
