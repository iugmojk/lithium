// Thème clair ou sombre, et couleurs tirées de la vidéo.

import { paletteStatus, themeSwitch } from "./dom.js";
import { state } from "./state.js";
import { clampNumber } from "./util.js";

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

export function applyTheme(theme) {
  const safeTheme = ["dark", "anime", "anime-oled", "manga", "kraken", "cyber", "ember"].includes(theme) ? theme : "dark";
  state.activeTheme = safeTheme;
  clearDynamicTheme();
  document.documentElement.dataset.theme = safeTheme;
  localStorage.setItem("kraken-theme", safeTheme);
  const input = themeSwitch?.querySelector(`input[value="${safeTheme}"]`);
  if (input) input.checked = true;
}

function clampByte(value) {
  return Math.max(0, Math.min(255, Math.round(value)));
}

export function rgbToHex(color) {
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

export function rgbToHsl(color) {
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

export function colorDistance(a, b) {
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

export function applyVideoTheme(colors = state.currentPalette) {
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
