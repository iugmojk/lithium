// Outils externes (FFmpeg, gifski, yt-dlp, Real-ESRGAN) : état et chemins.

import {
  addTiktokButton, aiModelSelect, animeEnhanceOption, animeEnhanceRadio, autoRadio,
  clearGifskiPathButton, clearRealesrganPathButton, clearYtdlpPathButton, gifskiConfigBadge,
  gifskiConfigMessage, gifskiOption, gifskiPathInput, gifskiRadio, interpolationToggle,
  originalEnhanceRadio, realesrganConfigBadge, realesrganPathInput, runState,
  saveGifskiPathButton, tiktokStatusBadge, toolStatus, updateYtdlpButton, ytdlpConfigBadge,
  ytdlpPathInput, ytdlpVersionText
} from "./dom.js";
import { state } from "./state.js";
import { aiModelReady, updateButtonState } from "./queue-control.js";
import { readJsonResponse } from "./api.js";
import { isLumaProfile } from "./settings.js";
import { updateEnhancementUi } from "./estimate.js";

const APP_VERSION = "2026-11-12-kgo-1.2.0";

function renderToolStatus(tools, appVersion = "") {
  state.currentTools = tools || {};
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

  state.toolsReady = Boolean(tools.ffmpeg) && serverVersionOk;
  gifskiRadio.disabled = !tools.gifski;
  gifskiOption.classList.toggle("disabled", !tools.gifski);
  if (!tools.gifski && gifskiRadio.checked) autoRadio.checked = true;
  animeEnhanceRadio.disabled = !(tools.realesrgan || tools.apisr || tools.anisd);
  for (const option of aiModelSelect.options) option.disabled = !aiModelReady(option.value);
  animeEnhanceOption.classList.toggle("disabled", !(tools.realesrgan || tools.apisr || tools.anisd));
  if (!(tools.realesrgan || tools.apisr || tools.anisd) && animeEnhanceRadio.checked && !isLumaProfile(state.activeProfileName)) originalEnhanceRadio.checked = true;
  interpolationToggle.disabled = !tools.rife;
  if (!tools.rife) interpolationToggle.checked = false;
  updateEnhancementUi();

  tiktokStatusBadge.className = tools.ytdlp ? "ok" : "error";
  tiktokStatusBadge.textContent = tools.ytdlp ? "yt-dlp prêt" : "yt-dlp absent";
  addTiktokButton.disabled = state.isBusy || !tools.ytdlp || !serverVersionOk;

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

export async function updateYtdlp() {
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

export async function loadConfig() {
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

export async function saveGifskiConfig(pathValue) {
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
