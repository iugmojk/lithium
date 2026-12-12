// Historique des conversions, stockage et nettoyage.

import {
  form, historyFilter, historyList, historySearch, historyTitle, monitorPanel, runState, storageLine
} from "./dom.js";
import { state } from "./state.js";
import { describeSettings } from "./custom-profiles.js";
import { allocateQueueNumber, persistQueueState, queueNumberLabel } from "./queue-store.js";
import { updateButtonState } from "./queue-control.js";
import { addJobToLuma, applyLumaButtonState, lumaImportStates } from "./luma.js";
import { confirmAction, formatBatchDate, formatBytes, formatDateTime, makeId } from "./util.js";
import { apiRequest, readJsonResponse } from "./api.js";
import { createIcon, setIcon } from "./icons.js";
import {
  applyEditorSettings, getActiveItem, getCurrentEditorSettings, outputLabel,
  saveActiveItemSettings
} from "./settings.js";
import { getDisplayName, getFileLabel, renderQueue, selectQueueItem } from "./queue.js";
import { closeHistoryPreview, loadVideoSource, showFinalGif } from "./preview.js";
import { updateEstimate } from "./estimate.js";
import { computeQualityScore } from "./result.js";
import { compareHistoryItem, isCompareBatch, openComparison } from "./comparison.js";

let historyPreviewJobId = null;
const expandedHistoryBatches = new Set();

export async function loadHistory() {
  try {
    const response = await fetch("/api/jobs", { cache: "no-store" });
    const payload = await readJsonResponse(response, "Historique indisponible.");
    if (!response.ok) throw new Error(payload.error || "Historique indisponible.");
    renderHistory(payload.jobs || []);
    updateEstimate();
  } catch {
    historyList.innerHTML = '<div class="history-empty">Historique indisponible.</div>';
  }
}

function historyMatches(item) {
  const query = (historySearch?.value || "").trim().toLowerCase();
  const filter = historyFilter?.value || "all";
  if (query) {
    const haystack = [item.outputName, item.queueName, item.inputName, item.accountName, item.batchName]
      .filter(Boolean).join(" ").toLowerCase();
    if (!haystack.includes(query)) return false;
  }
  if (filter === "error") return item.status === "error" || item.status === "cancelled";
  if (filter === "luma") return item.luma?.status === "ok";
  if (filter === "gif") return /\.gif$/i.test(item.outputName || "");
  if (filter === "luma-mp4") return item.outputFormat === "luma-mp4";
  if (filter === "video") return item.outputFormat === "video";
  return true;
}

export function renderHistory(allItems) {
  state.lastHistoryItems = allItems;
  const items = allItems.filter(historyMatches);
  historyTitle.textContent = items.length === allItems.length
    ? `${items.length} conversion${items.length > 1 ? "s" : ""}`
    : `${items.length} / ${allItems.length} conversions`;
  historyList.innerHTML = "";

  if (!items.length) {
    historyList.innerHTML = '<div class="history-empty">Aucune conversion pour le moment.</div>';
    return;
  }

  const groups = new Map();
  for (const item of items.slice(0, 60)) {
    const key = item.batchId || item.id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }

  for (const [batchId, batchItems] of groups) {
    batchItems.sort((a, b) => {
      const aPosition = Number(a.queuePosition);
      const bPosition = Number(b.queuePosition);
      if (Number.isInteger(aPosition) && Number.isInteger(bPosition) && aPosition !== bPosition) {
        return aPosition - bPosition;
      }
      return (Date.parse(a.completedAt || a.updatedAt || "") || 0)
        - (Date.parse(b.completedAt || b.updatedAt || "") || 0);
    });

    if (batchItems.length === 1) {
      historyList.appendChild(renderHistoryItem(batchItems[0]));
      continue;
    }

    const group = document.createElement("section");
    group.className = "history-group";

    const groupButton = document.createElement("button");
    groupButton.className = "history-group-head";
    groupButton.type = "button";
    const initiallyExpanded = batchItems.length === 1 || expandedHistoryBatches.has(batchId);
    groupButton.setAttribute("aria-expanded", String(initiallyExpanded));

    const groupText = document.createElement("span");
    groupText.className = "history-group-text";
    const groupTitle = document.createElement("strong");
    groupTitle.textContent = batchItems[0].batchName || `File du ${formatBatchDate(batchItems[0].batchStartedAt || batchItems[0].startedAt)}`;
    const groupMeta = document.createElement("small");
    const groupDate = batchItems[0].batchStartedAt || batchItems[0].startedAt || batchItems[0].completedAt;
    groupMeta.textContent = `${batchItems.length} conversions · ${formatBatchDate(groupDate)}`;
    groupText.append(groupTitle, groupMeta);

    const groupChevron = document.createElement("span");
    groupChevron.className = "history-group-chevron";
    groupChevron.setAttribute("aria-hidden", "true");
    const groupIcon = createIcon(initiallyExpanded ? "minus" : "plus");
    groupChevron.append(groupIcon);
    groupButton.append(groupText, groupChevron);

    const groupItems = document.createElement("div");
    groupItems.className = "history-group-items";
    groupItems.hidden = !initiallyExpanded;
    for (const item of batchItems) groupItems.appendChild(renderHistoryItem(item));

    groupButton.addEventListener("click", () => {
      const expanded = groupButton.getAttribute("aria-expanded") === "true";
      groupButton.setAttribute("aria-expanded", String(!expanded));
      groupItems.hidden = expanded;
      setIcon(groupIcon, expanded ? "plus" : "minus");
      if (expanded) expandedHistoryBatches.delete(batchId);
      else expandedHistoryBatches.add(batchId);
    });

    const downloadable = batchItems.filter((item) => item.status === "complete" && item.downloadUrl);
    if (downloadable.length >= 1) {
      const bar = document.createElement("div");
      bar.className = "history-group-bar";
      bar.append(groupButton);

      const downloadBatch = document.createElement("button");
      downloadBatch.className = "history-preview";
      downloadBatch.type = "button";
      downloadBatch.title = "Enregistrer tous les résultats de la file dans un dossier de Téléchargements";
      downloadBatch.textContent = "Télécharger la file";
      downloadBatch.addEventListener("click", () => downloadHistoryBatch(batchId, downloadBatch));
      bar.append(downloadBatch);

      if (isCompareBatch(batchItems) && downloadable.length >= 2) {
        const sideBySide = document.createElement("button");
        sideBySide.className = "history-preview";
        sideBySide.type = "button";
        sideBySide.title = "Voir les versions côte à côte, image par image";
        sideBySide.textContent = "Côte à côte";
        sideBySide.addEventListener("click", () => openComparison(groupTitle.textContent, downloadable));
        bar.append(sideBySide);
      }

      group.append(bar, groupItems);
    } else {
      group.append(groupButton, groupItems);
    }
    historyList.appendChild(group);
  }
}

function renderHistoryItem(item) {
    if (item.luma?.status === "ok" && !lumaImportStates.has(item.id)) {
      lumaImportStates.set(item.id, { status: "success", message: item.luma.message || "Déjà dans Luma." });
    }
    const isGif = /\.gif$/i.test(item.outputName || "");
    const row = document.createElement("div");
    row.className = `history-item ${item.id === historyPreviewJobId ? "previewing" : ""}`;
    row.dataset.jobId = item.id;

    const text = document.createElement("div");
    const media = document.createElement("div");
    media.className = "history-media";
    if (item.downloadUrl) {
      const thumbnail = document.createElement("img");
      thumbnail.className = "history-thumbnail";
      thumbnail.alt = "";
      thumbnail.loading = "lazy";
      thumbnail.decoding = "async";
      thumbnail.width = 64;
      thumbnail.height = 52;
      thumbnail.addEventListener("error", () => { thumbnail.hidden = true; }, { once: true });
      thumbnail.src = `/api/jobs/${encodeURIComponent(item.id)}/thumbnail`;
      media.appendChild(thumbnail);
    }
    media.appendChild(text);
    const title = document.createElement("strong");
    const itemNumber = item.queueNumber ? `${queueNumberLabel(item)} · ` : "";
    title.textContent = `${itemNumber}${getDisplayName(item)}`;
    const meta = document.createElement("small");
    const selected = item.selected || {};
    // Le score et la cible en MiB ne concernent que les GIF.
    const score = item.status === "complete" && isGif ? computeQualityScore(item) : null;
    const bits = [
      item.outputName || getFileLabel(item),
      item.completedAt ? formatDateTime(item.completedAt) : formatDateTime(item.updatedAt),
      item.queuePosition && item.batchSize ? `élément ${item.queuePosition}/${item.batchSize}` : null,
      score ? `score ${score}/100` : null,
      selected.mib ? `${selected.mib} MiB` : null,
      selected.fps ? `${selected.fps} FPS` : null,
      isGif && item.targetMiB ? (item.targetMiB === "unlimited" ? "sans limite" : `${item.targetMiB} MiB cible`) : null
    ].filter(Boolean);
    meta.textContent = bits.join(" - ");
    text.append(title, meta);

    const actions = document.createElement("div");
    actions.className = "history-actions";
    const badge = document.createElement("span");
    badge.className = `history-badge ${item.status === "complete" ? "ok" : item.status === "error" ? "error" : ""}`;
    badge.textContent = item.status === "complete"
      ? "Prêt"
      : item.status === "error"
        ? (item.interrupted ? "Interrompue" : "Erreur")
        : item.status === "cancelled" ? "Annulée" : "En cours";
    actions.appendChild(badge);

    if (item.sourceUrl) {
      const copy = document.createElement("button");
      copy.className = "history-preview";
      copy.type = "button";
      copy.textContent = "Copier le lien TikTok";
      let reset;
      copy.addEventListener("click", async () => {
        clearTimeout(reset);
        try {
          await navigator.clipboard.writeText(item.sourceUrl);
          copy.textContent = "Lien copié";
        } catch {
          copy.textContent = "Échec de la copie";
        }
        reset = setTimeout(() => { copy.textContent = "Copier le lien TikTok"; }, 2500);
      });
      actions.appendChild(copy);
    }

    if (item.downloadUrl) {
      const previewButton = document.createElement("button");
      previewButton.className = "history-preview";
      previewButton.type = "button";
      previewButton.dataset.historyPreview = item.id;
      previewButton.setAttribute("aria-pressed", item.id === historyPreviewJobId ? "true" : "false");
      previewButton.textContent = item.id === historyPreviewJobId ? "Affiché" : "Aperçu";
      previewButton.addEventListener("click", () => previewHistoryGif(item));
      actions.appendChild(previewButton);

      const link = document.createElement("a");
      link.className = "history-link";
      link.href = item.downloadUrl;
      link.download = "";
      link.textContent = outputLabel(item);
      actions.appendChild(link);

      const lumaButton = document.createElement("button");
      lumaButton.className = "history-preview luma-history-button";
      lumaButton.type = "button";
      lumaButton.dataset.lumaImport = item.id;
      applyLumaButtonState(lumaButton, item.id);
      lumaButton.addEventListener("click", () => addJobToLuma(item.id));
      actions.appendChild(lumaButton);

      const revealButton = document.createElement("button");
      revealButton.className = "history-preview";
      revealButton.type = "button";
      revealButton.title = "Ouvrir l'Explorateur sur ce fichier";
      revealButton.textContent = "Dossier";
      revealButton.addEventListener("click", () => revealHistoryJob(item));
      actions.appendChild(revealButton);
    }
    if (item.fields && item.status !== "running" && item.status !== "queued") {
      const reuse = document.createElement("button");
      reuse.className = "history-preview";
      reuse.type = "button";
      reuse.title = "Reprendre le format, l'atelier, l'IA et l'envoi à Luma de cette conversion (sans son extrait)";
      reuse.textContent = "Réglages";
      reuse.addEventListener("click", () => applyHistorySettings(item));
      actions.appendChild(reuse);
    }
    if (item.inputUrl && item.status !== "running" && item.status !== "queued") {
      const reconvert = document.createElement("button");
      reconvert.className = "history-preview";
      reconvert.type = "button";
      reconvert.textContent = "Reconvertir la source";
      reconvert.title = "Ouvrir la vidéo originale dans la file et choisir un nouveau format";
      const sourceStatus = document.createElement("small");
      sourceStatus.setAttribute("role", "status");
      text.appendChild(sourceStatus);
      reconvert.addEventListener("click", async () => {
        reconvert.disabled = true;
        sourceStatus.textContent = "Préparation de la source…";
        try {
          await reconvertHistorySource(item);
          sourceStatus.textContent = "Source ajoutée à la file.";
        } catch (error) {
          sourceStatus.textContent = error.message;
        } finally {
          reconvert.disabled = false;
        }
      });
      actions.appendChild(reconvert);

      const compare = document.createElement("button");
      compare.className = "history-preview";
      compare.type = "button";
      compare.title = "Régénérer cette vidéo avec chaque IA, le nom du moteur incrusté";
      compare.textContent = "Comparer les IA";
      compare.addEventListener("click", () => compareHistoryItem(item));
      actions.appendChild(compare);
    }
    if (item.luma?.status === "error" || item.luma?.status === "pending") {
      const warning = document.createElement("small");
      warning.className = "history-luma-error";
      warning.textContent = `Luma : ${item.luma.message}`;
      text.appendChild(warning);
    }
    if (item.status !== "running" && item.status !== "queued") {
      const remove = document.createElement("button");
      remove.className = "history-delete";
      remove.type = "button";
      remove.title = "Supprimer cette conversion et ses fichiers";
      remove.setAttribute("aria-label", "Supprimer cette conversion");
      remove.append(createIcon("x"));
      remove.addEventListener("click", () => deleteHistoryJob(item));
      actions.appendChild(remove);
    }

    row.append(media, actions);
    return row;
}

async function reconvertHistorySource(entry) {
  const fallback = "Source de cette conversion indisponible.";
  const { response, payload } = await apiRequest(`/api/sources/job/${encodeURIComponent(entry.id)}`, {
    method: "POST",
    fallback
  });
  if (!response.ok || !payload.source) throw new Error(payload.error || fallback);

  const source = payload.source;
  const item = {
    id: makeId(),
    queueNumber: allocateQueueNumber(),
    queueName: getDisplayName(entry),
    sourceType: source.sourceType,
    sourceId: source.id,
    sourceUrl: source.sourceUrl,
    accountName: source.accountName,
    accountSlug: source.accountSlug,
    inputName: source.inputName,
    videoUrl: source.videoUrl,
    sizeBytes: source.sizeBytes,
    status: "pending",
    detail: `Source de l’historique · ${formatBytes(source.sizeBytes)}`,
    progress: 0,
    settings: { outputFormat: "luma-mp4" }
  };
  state.queue.push(item);
  if (state.isBusy) {
    persistQueueState();
    renderQueue();
    return;
  }
  selectQueueItem(item);
  const format = form.querySelector('[name="outputFormat"][value="luma-mp4"]');
  const formatSection = format?.closest("details");
  if (formatSection) formatSection.open = true;
  format?.focus({ preventScroll: true });
  format?.closest("label")?.scrollIntoView({ block: "center" });
}

export function setHistoryPreviewActive(jobId) {
  historyPreviewJobId = jobId;
  for (const row of historyList.querySelectorAll(".history-item")) {
    const active = Boolean(jobId) && row.dataset.jobId === jobId;
    row.classList.toggle("previewing", active);
    const button = row.querySelector("[data-history-preview]");
    if (button) {
      button.setAttribute("aria-pressed", active ? "true" : "false");
      button.textContent = active ? "Affiché" : "Aperçu";
    }
  }
}

function previewHistoryGif(item) {
  if (!item?.downloadUrl) return;
  const label = item.outputName || getDisplayName(item) || "GIF historique";
  setHistoryPreviewActive(item.id);
  document.documentElement.classList.add("history-preview-active");
  state.currentHistoryPreview = item;
  state.currentPreviewMode = "gif";
  loadVideoSource(item.inputUrl || null, `Source - ${label}`);
  showFinalGif(item.downloadUrl, `Historique - ${label}`, item);
  if (window.matchMedia("(max-width: 920px)").matches) {
    monitorPanel?.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

export async function loadStorage() {
  if (!storageLine) return;
  try {
    const response = await fetch("/api/storage", { cache: "no-store" });
    const payload = await readJsonResponse(response, "Espace disque indisponible.");
    storageLine.textContent = `Sur le disque : conversions ${formatBytes(payload.jobs.bytes)} (${payload.jobs.count}) · sources ${formatBytes(payload.sources.bytes)} (${payload.sources.count})`;
  } catch {
    storageLine.textContent = "";
  }
}

// Réglages d'une conversion de l'historique appliqués à l'éditeur (et à l'entrée
// active) ; l'extrait, les bandes noires et le nom dans Luma restent ceux en cours.
function applyHistorySettings(entry) {
  if (state.isBusy || !entry?.fields) return;
  const current = getCurrentEditorSettings();
  applyEditorSettings({
    ...entry.fields,
    startTime: current.startTime,
    endTime: current.endTime,
    barsCrop: current.barsCrop,
    lumaName: current.lumaName,
    profile: ""
  });
  saveActiveItemSettings();
  updateButtonState();
  updateEstimate();
  const target = getActiveItem() ? " à l'entrée active" : "";
  runState.textContent = `Réglages de « ${getDisplayName(entry)} » repris${target} : ${describeSettings(entry.fields)}.`;
}

async function downloadHistoryBatch(batchId, button) {
  button.disabled = true;
  button.textContent = "Enregistrement…";
  try {
    const { response, payload } = await apiRequest(`/api/batches/${encodeURIComponent(batchId)}/download`, {
      method: "POST",
      fallback: "Téléchargement de la file impossible."
    });
    if (!response.ok) {
      runState.textContent = payload.error || "Téléchargement de la file impossible.";
      button.textContent = "Télécharger la file";
      return;
    }
    runState.textContent = `File enregistrée dans Téléchargements (${payload.folderName} · ${payload.count} fichier${payload.count > 1 ? "s" : ""}).`;
    button.textContent = "Enregistrée";
    setTimeout(() => {
      if (button.isConnected) button.textContent = "Télécharger la file";
    }, 2500);
  } catch (error) {
    runState.textContent = error.message || "Téléchargement de la file impossible.";
    button.textContent = "Télécharger la file";
  } finally {
    button.disabled = false;
  }
}

async function revealHistoryJob(entry) {
  try {
    const response = await fetch(`/api/jobs/${encodeURIComponent(entry.id)}/reveal`, { method: "POST" });
    const payload = await readJsonResponse(response, "Ouverture du dossier impossible.");
    runState.textContent = response.ok
      ? `Explorateur ouvert sur ${payload.outputName}.`
      : payload.error || "Ouverture du dossier impossible.";
  } catch (error) {
    runState.textContent = error.message || "Ouverture du dossier impossible.";
  }
}

async function deleteHistoryJob(item) {
  if (!await confirmAction(`Supprimer « ${getDisplayName(item)} » et ses fichiers ?`)) return;
  try {
    const { response, payload } = await apiRequest(`/api/jobs/${encodeURIComponent(item.id)}`, { method: "DELETE", fallback: "Suppression impossible." });
    runState.textContent = response.ok
      ? `Conversion supprimée · ${payload.freedMiB} MiB libérés.`
      : payload.error || "Suppression impossible.";
  } catch (error) {
    runState.textContent = error.message || "Suppression impossible.";
    return;
  }
  if (historyPreviewJobId === item.id) closeHistoryPreview();
  await loadHistory();
  loadStorage();
}
