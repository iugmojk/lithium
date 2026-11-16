// Palette de couleurs extraite de l'aperçu.

import {
  paletteApplyButton, paletteClipButton, paletteCopyButton, paletteCopyText, paletteFrameButton,
  palettePanel, paletteResetButton, paletteStatus, paletteSwatches, videoPreview
} from "./dom.js";
import { state } from "./state.js";
import { clampNumber } from "./util.js";
import { colorDistance, rgbToHex, rgbToHsl } from "./theme.js";
import { getSelectionBounds } from "./preview.js";

let paletteExtractionTimer = null;

export function setPaletteStatus(text) {
  if (paletteStatus) paletteStatus.textContent = text;
}

export function updatePaletteButtons() {
  const hasVideo = Boolean(videoPreview.src) && !videoPreview.hidden && Number.isFinite(state.currentDuration) && state.currentDuration > 0;
  const hasPalette = state.currentPalette.length > 0;
  for (const button of [paletteFrameButton, paletteClipButton]) {
    if (button) button.disabled = !hasVideo;
  }
  if (paletteApplyButton) paletteApplyButton.disabled = !hasPalette;
  if (paletteCopyButton) paletteCopyButton.disabled = !hasPalette;
  if (paletteResetButton) paletteResetButton.disabled = false;
}

function renderPalette(colors, label = "Palette prête") {
  state.currentPalette = colors.slice(0, 6);
  if (paletteSwatches) {
    paletteSwatches.innerHTML = "";
    const visibleColors = state.currentPalette.length ? state.currentPalette : ["#20262D", "#394351", "#41C7BD", "#8EECE5", "#F2A365", "#74E3C5"];
    for (const color of visibleColors) {
      const swatch = document.createElement("div");
      swatch.className = "palette-swatch";
      const chip = document.createElement("span");
      chip.className = "palette-color";
      chip.style.background = color;
      const code = document.createElement("code");
      code.textContent = state.currentPalette.length ? color : "--";
      swatch.append(chip, code);
      paletteSwatches.appendChild(swatch);
    }
  }

  setPaletteStatus(state.currentPalette.length ? label : "En attente");
  if (paletteCopyText) {
    paletteCopyText.textContent = state.currentPalette.length
      ? `Ventilos : ${state.currentPalette.join("  ")}`
      : "Aucune palette.";
  }
  updatePaletteButtons();
}

export function resetPalette() {
  state.currentPalette = [];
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
  const target = clampNumber(Number(seconds) || 0, 0, state.currentDuration || 0);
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

export async function extractCurrentPalette(auto = false) {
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

export async function extractClipPalette() {
  if (!videoPreview.src || !state.currentDuration) return;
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

export function schedulePaletteExtraction() {
  if (!palettePanel || !videoPreview.src || !state.currentDuration) return;
  if (paletteExtractionTimer) clearTimeout(paletteExtractionTimer);
  paletteExtractionTimer = setTimeout(() => {
    paletteExtractionTimer = null;
    extractCurrentPalette(true);
  }, 360);
}

export async function copyPalette() {
  if (!state.currentPalette.length) return;
  const text = `Palette Kraken / ventilateurs: ${state.currentPalette.join("  ")}`;
  try {
    await navigator.clipboard.writeText(text);
    setPaletteStatus("Palette copiée");
  } catch {
    setPaletteStatus(text);
  }
}
