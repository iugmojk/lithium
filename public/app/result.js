// Résultat d'une conversion : étapes, statistiques et essais.

import {
  addToLumaButton, attemptsEl, downloadLink, progressSteps, resultLumaNameField,
  resultLumaNameInput, resultMeta, resultPanel, resultStats, resultTitle, runState,
  sceneToLumaButton, showOnKrakenButton
} from "./dom.js";
import { aiModelLabel, setBusy, setProgress } from "./queue-control.js";
import { applyLumaButtonState, lumaImportStates } from "./luma.js";
import { appendText } from "./util.js";
import { getFileLabel } from "./queue.js";
import { showFinalGif } from "./preview.js";

export function markSteps(stage, complete = false) {
  const order = ["upload", "analyse", "plan", "encode", "complete"];
  const stageMap = {
    queued: "upload",
    preparation: "upload",
    download: "upload",
    analyse: "analyse",
    enhance: "analyse",
    plan: "plan",
    gifski: "encode",
    ffmpeg: "encode",
    fallback: "encode",
    warning: "complete",
    complete: "complete",
    error: "complete"
  };
  const activeStage = stageMap[stage] || stage;
  const activeIndex = Math.max(0, order.indexOf(activeStage));

  for (const item of progressSteps) {
    const itemIndex = order.indexOf(item.dataset.step);
    item.classList.toggle("done", itemIndex < activeIndex || (complete && itemIndex <= activeIndex));
    item.classList.toggle("active", !complete && itemIndex === activeIndex);
  }
}

function appendResultStat(label, value, tone = "") {
  const card = document.createElement("div");
  card.className = `result-stat ${tone}`;
  appendText(card, label, "span");
  appendText(card, value, "strong");
  resultStats.appendChild(card);
}

export function computeQualityScore(job) {
  const selected = job.selected || {};
  const target = Number(job.targetMiB || selected.targetMiB || 0);
  const size = Number(selected.mib || 0);
  // Sans limite, il n'y a pas de budget a remplir.
  const unlimited = (job.targetMiB || selected.targetMiB) === "unlimited";
  const fill = unlimited ? 1 : target && size ? Math.min(size / target, 1) : Number(selected.fill || 0);
  const profileScore = Number(selected.score || 0.72);
  const fillScore = Math.min(fill / 0.985, 1);
  const penalty = job.ok === false ? 0.78 : 1;
  return Math.max(0, Math.min(100, Math.round((profileScore * 68 + fillScore * 32) * penalty)));
}

function scoreTone(score) {
  if (score >= 88) return "ok";
  if (score >= 72) return "";
  return "warn";
}

function renderResultStats(job) {
  const selected = job.selected || {};
  const target = Number(job.targetMiB || selected.targetMiB || 0);
  const size = Number(selected.mib || 0);
  const margin = target && size ? target - size : null;
  const engine = selected.engine === "gifski" ? "gifski" : "FFmpeg";
  const detail = selected.quality
    ? `Q${selected.quality}`
    : selected.colors
      ? `${selected.colors} couleurs`
      : "Auto";
  resultStats.innerHTML = "";
  if (/\.gif$/i.test(job.outputName || "")) {
    const score = computeQualityScore(job);
    appendResultStat("Score", `${score}/100`, scoreTone(score));
  }
  appendResultStat("Statut", job.ok ? "Sous limite" : "Trop lourd", job.ok ? "ok" : "warn");
  appendResultStat("Taille", size ? `${size.toFixed(2)} MiB` : "n/a");
  appendResultStat("Marge", Number.isFinite(margin) ? `${margin.toFixed(2)} MiB` : "n/a", Number.isFinite(margin) && margin >= 0 ? "ok" : "warn");
  appendResultStat("FPS", selected.fps ? `${selected.fps}` : "n/a");
  appendResultStat("Moteur", engine);
  appendResultStat("Profil", detail);
  if (selected.enhancement === "anime-ai") appendResultStat("Amélioration", aiModelLabel(selected.aiModel), "ok");
  if (selected.enhancement === "clean") appendResultStat("Amélioration", "Nettoyage");
}

function renderAttempts(attempts) {
  attemptsEl.innerHTML = "";

  for (const attempt of attempts || []) {
    const item = document.createElement("div");
    item.className = `attempt ${attempt.ok ? "ok" : ""} ${attempt.failed ? "failed" : ""}`;

    const engine = attempt.engine === "gifski" ? "gifski" : "FFmpeg";
    const prefix = attempt.reason?.endsWith("-up") ? "Polissage " : attempt.refined ? "Affinage " : "";
    const headline = attempt.failed
      ? `${prefix}${engine} - échoué`
      : `${prefix}${attempt.ok ? "OK" : "Trop lourd"} - ${attempt.mib} MiB`;
    appendText(item, headline, "strong");
    item.appendChild(document.createElement("br"));

    const detail = attempt.engine === "gifski"
      ? `${attempt.size}px, ${attempt.fps} FPS, qualité ${attempt.quality}`
      : `${attempt.size}px, ${attempt.fps} FPS, ${attempt.colors} couleurs`;
    appendText(item, detail);
    item.appendChild(document.createElement("br"));
    appendText(item, `${attempt.elapsedSeconds}s`);

    if (attempt.error) {
      item.appendChild(document.createElement("br"));
      appendText(item, attempt.error);
    }

    attemptsEl.prepend(item);
  }
}

export function renderJob(job) {
  const title = job.status === "complete"
    ? "Terminé"
    : job.status === "error"
      ? "Erreur"
      : job.status === "cancelled"
        ? "Annulée"
        : "En cours";

  setProgress(job.progress, job.message, title);
  markSteps(job.stage, ["complete", "error", "cancelled"].includes(job.status));
  renderAttempts(job.attempts);

  if (job.status === "complete" && job.downloadUrl) {
    const selected = job.selected || {};
    const isVideo = Boolean(selected.codecLabel);
    const isMp4 = selected.format === "mp4" && !isVideo;
    resultTitle.textContent = isVideo
      ? (job.ok ? `Vidéo ${selected.codecLabel} prête` : `Vidéo ${selected.codecLabel} au-dessus de la cible`)
      : isMp4 ? "MP4 pour Luma prêt" : job.ok ? "GIF prêt" : "Meilleur essai disponible";
    const engine = isVideo ? selected.codecLabel : isMp4 ? "H.264" : selected.engine === "gifski" ? "gifski" : "FFmpeg";
    const quality = isVideo
      ? (selected.bitrateKbps ? ` - ${selected.bitrateKbps} kb/s` : ` - CRF ${selected.crf}`) + (selected.audio ? " - son" : "")
      : isMp4 ? ` - CRF ${selected.crf}` : selected.quality ? ` - qualité ${selected.quality}` : "";
    const enhancement = selected.enhancement === "anime-ai"
      ? ` - ${aiModelLabel(selected.aiModel)}`
      : selected.enhancement === "clean"
        ? " - Nettoyage"
        : "";
    const outputName = job.outputName ? `${job.outputName} - ` : "";
    const sizeText = typeof selected.size === "number" ? `${selected.size}px` : selected.size;
    resultMeta.textContent = `${outputName}${selected.mib} MiB - ${sizeText} - ${selected.fps} FPS - ${engine}${quality}${enhancement}`;
    downloadLink.href = job.downloadUrl;
    downloadLink.download = job.outputName || "";
    addToLumaButton.hidden = false;
    addToLumaButton.dataset.lumaImport = job.id;
    sceneToLumaButton.hidden = false;
    sceneToLumaButton.dataset.lumaJob = job.id;
    showOnKrakenButton.hidden = false;
    showOnKrakenButton.dataset.lumaJob = job.id;
    if (resultLumaNameField) {
      resultLumaNameField.hidden = false;
      resultLumaNameInput.value = job.lumaName || "";
      resultLumaNameInput.placeholder = job.queueName || getFileLabel(job);
    }
    if (job.luma?.status === "ok") {
      lumaImportStates.set(job.id, { status: "success", message: job.luma.message });
      runState.textContent = job.luma.message;
    } else if (job.luma?.status === "error" || job.luma?.status === "pending") {
      runState.textContent = `Conversion terminée, mais Luma : ${job.luma.message}`;
    }
    applyLumaButtonState(addToLumaButton, job.id);
    renderResultStats(job);
    showFinalGif(job.downloadUrl);
    resultPanel.hidden = false;
  }
}

function showError(error) {
  setBusy(false, error.message || "Erreur pendant la conversion.");
  setProgress(100, error.message || "Erreur pendant la conversion.", "Erreur");
  markSteps("error", true);
}
