// File d'attente : sélection, affichage, ordre, renommage et retrait.

import {
  fileMeta, lumaNameInput, queueList, queuePanel, queueSummary, queueTitle, runState
} from "./dom.js";
import { state } from "./state.js";
import { persistQueueState, queueNumberLabel, removeQueueFile } from "./queue-store.js";
import { itemMissingAi, updateButtonState } from "./queue-control.js";
import { formatBytes } from "./util.js";
import { readJsonResponse } from "./api.js";
import { createIcon } from "./icons.js";
import {
  applyEditorSettings, getDefaultItemSettings, getItemSettings, outputLabel,
  saveActiveItemSettings
} from "./settings.js";
import { loadVideoSource, setPlaceholderText, showFinalGif, showPreview } from "./preview.js";
import { updateEstimate } from "./estimate.js";
import { convertQueueItem } from "./jobs.js";

let draggedQueueId = null;

export function getQueueName(item) {
  if (item?.queueName) return item.queueName;
  if (item?.accountName) return item.accountName;
  if (item?.file) return item.file.name;
  return item?.name || "TikTok";
}

export function getDisplayName(entry) {
  return entry?.queueName || entry?.accountName || entry?.inputName || entry?.name || "video.mp4";
}

export function getFileLabel(entry) {
  return entry?.queueName || entry?.inputName || entry?.name || "video.mp4";
}

function getQueueSize(item) {
  return item?.file?.size || item?.sizeBytes || item?.fileMeta?.size || 0;
}

export function showQueuePreview(item) {
  if (!item) {
    showPreview(null);
    return;
  }

  if (item.downloadUrl) {
    state.currentHistoryPreview = null;
    state.currentPreviewMode = "gif";
    loadVideoSource(item.inputUrl || null, `Source - ${queueNumberLabel(item)} ${getQueueName(item)}`);
    showFinalGif(item.downloadUrl, `${queueNumberLabel(item)} - ${getQueueName(item)}`);
    return;
  }

  if (item.sourceType === "file") {
    showPreview(item.file, getQueueName(item));
    return;
  }

  if (item.videoUrl) {
    showPreview(item.videoUrl, getQueueName(item));
    return;
  }

  showPreview(null, getQueueName(item));
  setPlaceholderText(item.status === "loading" ? "..." : "TikTok");
}

export function selectQueueItem(itemOrId) {
  saveActiveItemSettings();
  const item = typeof itemOrId === "string"
    ? state.queue.find((entry) => entry.id === itemOrId)
    : itemOrId;

  if (!item) {
    state.activeQueueId = null;
    applyEditorSettings(getDefaultItemSettings());
    showQueuePreview(null);
    persistQueueState();
    renderQueue();
    return;
  }

  state.activeQueueId = item.id;
  applyEditorSettings(getItemSettings(item));
  showQueuePreview(item);
  persistQueueState();
  renderQueue();
  updateEstimate();
  updateButtonState();
}

function moveQueueItem(item, direction) {
  saveActiveItemSettings();
  const index = state.queue.findIndex((entry) => entry.id === item.id);
  const nextIndex = index + direction;
  if (index < 0 || nextIndex < 0 || nextIndex >= state.queue.length) return;
  [state.queue[index], state.queue[nextIndex]] = [state.queue[nextIndex], state.queue[index]];
  persistQueueState();
  renderQueue();
}

async function removeQueueItem(item) {
  if (!item || state.isBusy) return;
  saveActiveItemSettings();

  if (item.inboxId) {
    try {
      const response = await fetch(`/api/inbox/${encodeURIComponent(item.inboxId)}`, { method: "DELETE" });
      if (!response.ok && response.status !== 404) {
        const payload = await readJsonResponse(response, "Suppression de l'entrée Kuro impossible.");
        throw new Error(payload.error || "Suppression de l'entrée Kuro impossible.");
      }
    } catch (error) {
      runState.textContent = error.message || "Suppression impossible.";
      return;
    }
  }

  state.queue = state.queue.filter((entry) => entry.id !== item.id);
  await removeQueueFile(item.id);
  persistQueueState();
  if (state.activeQueueId === item.id) {
    selectQueueItem(state.queue[0] || null);
  } else {
    renderQueue();
    updateEstimate();
  }
  updateButtonState();
}

function reorderQueueItem(draggedId, targetId) {
  if (state.isBusy || !draggedId || !targetId || draggedId === targetId) return;
  saveActiveItemSettings();
  const fromIndex = state.queue.findIndex((entry) => entry.id === draggedId);
  if (fromIndex < 0) return;
  const [moving] = state.queue.splice(fromIndex, 1);
  const targetIndex = state.queue.findIndex((entry) => entry.id === targetId);
  if (targetIndex < 0) {
    state.queue.splice(fromIndex, 0, moving);
    return;
  }
  state.queue.splice(targetIndex, 0, moving);
  persistQueueState();
  renderQueue();
}

function renameQueueItem(item, nameElement) {
  if (!item || state.isBusy || !nameElement?.isConnected) return;
  const input = document.createElement("input");
  input.className = "queue-name-input";
  input.type = "text";
  input.maxLength = 120;
  input.value = getQueueName(item);
  input.setAttribute("aria-label", "Nom de l’entrée");

  let finished = false;
  const finish = (save) => {
    if (finished) return;
    finished = true;
    if (save) {
      const value = input.value.trim();
      if (value) {
        item.queueName = value;
        item.name = value;
        if (lumaNameInput && item.id === state.activeQueueId) lumaNameInput.placeholder = value;
        persistQueueState();
      }
    }
    renderQueue();
  };

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      finish(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      finish(false);
    }
  });
  input.addEventListener("blur", () => finish(true));
  input.addEventListener("click", (event) => event.stopPropagation());
  nameElement.replaceWith(input);
  input.focus();
  input.select();
}

export function renderQueue() {
  queuePanel.hidden = state.queue.length === 0;
  queueList.innerHTML = "";

  const totalBytes = state.queue.reduce((sum, item) => sum + getQueueSize(item), 0);
  const localCount = state.queue.filter((item) => item.sourceType === "file").length;
  const linkCount = state.queue.filter((item) => item.sourceType === "tiktok").length;
  const sourceBits = [
    localCount ? `${localCount} MP4` : null,
    linkCount ? `${linkCount} TikTok` : null,
    totalBytes ? formatBytes(totalBytes) : null
  ].filter(Boolean);
  fileMeta.textContent = state.queue.length
    ? sourceBits.join(" - ")
    : "Clips courts, idéalement autour de 30 secondes";

  queueTitle.textContent = `${state.queue.length} source${state.queue.length > 1 ? "s" : ""}`;
  const pending = state.queue.filter((item) => item.status === "pending").length;
  const done = state.queue.filter((item) => item.status === "done").length;
  const running = state.queue.filter((item) => item.status === "running").length;
  const retrying = state.queue.filter((item) => item.status === "retrying").length;
  const errors = state.queue.filter((item) => item.status === "error").length;
  const loading = state.queue.filter((item) => item.status === "loading").length;
  const sourceErrors = state.queue.filter((item) => item.status === "source-error").length;
  queueSummary.textContent = state.queue.length
    ? [
      pending ? `${pending} en attente` : null,
      running ? `${running} en cours` : null,
      retrying ? `${retrying} en relance` : null,
      done ? `${done} terminé${done > 1 ? "s" : ""}` : null,
      loading ? `${loading} préparé${loading > 1 ? "s" : ""}` : null,
      errors + sourceErrors ? `${errors + sourceErrors} erreur${errors + sourceErrors > 1 ? "s" : ""}` : null
    ].filter(Boolean).join(", ") + (state.queuePaused ? " · pause" : "")
    : "Prêt";

  for (const [index, item] of state.queue.entries()) {
    const row = document.createElement("div");
    row.className = `queue-item ${item.status} ${item.id === state.activeQueueId ? "active" : ""}`;
    row.dataset.queueId = item.id;
    row.draggable = !state.isBusy;
    row.addEventListener("click", () => selectQueueItem(item.id));
    row.addEventListener("dragstart", (event) => {
      if (state.isBusy) {
        event.preventDefault();
        return;
      }
      draggedQueueId = item.id;
      row.classList.add("dragging");
      event.dataTransfer?.setData("text/plain", item.id);
      if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
    });
    row.addEventListener("dragover", (event) => {
      if (state.isBusy || !draggedQueueId || draggedQueueId === item.id) return;
      event.preventDefault();
      row.classList.add("drag-over");
      if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
    });
    row.addEventListener("dragleave", () => row.classList.remove("drag-over"));
    row.addEventListener("drop", (event) => {
      event.preventDefault();
      const sourceId = draggedQueueId || event.dataTransfer?.getData("text/plain");
      row.classList.remove("drag-over");
      reorderQueueItem(sourceId, item.id);
    });
    row.addEventListener("dragend", () => {
      draggedQueueId = null;
      row.classList.remove("dragging", "drag-over");
    });

    const number = document.createElement("span");
    number.className = "queue-index";
    number.textContent = queueNumberLabel(item);
    number.title = "Numéro fixe de cette entrée";

    const thumb = document.createElement("div");
    thumb.className = "queue-thumb";
    thumb.textContent = item.downloadUrl ? outputLabel(item) : item.sourceType === "tiktok" ? "TT" : item.sourceType === "luma" ? "LU" : "MP4";

    const text = document.createElement("div");
    text.className = "queue-main";
    const name = document.createElement("strong");
    name.className = "queue-name";
    name.textContent = getQueueName(item);
    name.title = "Double-clique pour renommer";
    name.addEventListener("dblclick", (event) => {
      event.stopPropagation();
      renameQueueItem(item, name);
    });
    const detail = document.createElement("small");
    detail.title = item.detail || "";
    detail.textContent = item.detail || (item.sourceType === "file" ? formatBytes(getQueueSize(item)) : "Lien TikTok");
    const meter = document.createElement("span");
    meter.className = "queue-meter";
    const fill = document.createElement("span");
    fill.style.width = `${item.status === "done" ? 100 : Math.max(0, Math.min(100, item.progress || 0))}%`;
    meter.appendChild(fill);
    text.append(name, detail, meter);

    const actions = document.createElement("div");
    actions.className = "queue-actions";

    const runButton = document.createElement("button");
    runButton.className = "queue-action queue-run-action";
    runButton.type = "button";
    runButton.append(createIcon(item.status === "done" ? "refresh" : "play"));
    runButton.title = item.status === "done" ? "Reconvertir cette entrée" : "Convertir cette entrée";
    runButton.setAttribute("aria-label", runButton.title);
    runButton.disabled = state.isBusy || ["loading", "running", "retrying", "source-error"].includes(item.status) ||
      (itemMissingAi(item));
    runButton.addEventListener("click", (event) => {
      event.stopPropagation();
      convertQueueItem(item);
    });

    const renameButton = document.createElement("button");
    renameButton.className = "queue-action";
    renameButton.type = "button";
    renameButton.append(createIcon("pencil"));
    renameButton.title = "Renommer cette entrée";
    renameButton.setAttribute("aria-label", renameButton.title);
    renameButton.disabled = state.isBusy;
    renameButton.addEventListener("click", (event) => {
      event.stopPropagation();
      renameQueueItem(item, name);
    });

    const upButton = document.createElement("button");
    upButton.className = "queue-action";
    upButton.type = "button";
    upButton.append(createIcon("arrow-up"));
    upButton.title = "Monter";
    upButton.setAttribute("aria-label", upButton.title);
    upButton.disabled = index === 0 || state.isBusy;
    upButton.addEventListener("click", (event) => {
      event.stopPropagation();
      moveQueueItem(item, -1);
    });

    const downButton = document.createElement("button");
    downButton.className = "queue-action";
    downButton.type = "button";
    downButton.append(createIcon("arrow-down"));
    downButton.title = "Descendre";
    downButton.setAttribute("aria-label", downButton.title);
    downButton.disabled = index === state.queue.length - 1 || state.isBusy;
    downButton.addEventListener("click", (event) => {
      event.stopPropagation();
      moveQueueItem(item, 1);
    });

    const removeButton = document.createElement("button");
    removeButton.className = "queue-action";
    removeButton.type = "button";
    removeButton.append(createIcon("x"));
    removeButton.title = "Retirer";
    removeButton.setAttribute("aria-label", removeButton.title);
    removeButton.disabled = state.isBusy;
    removeButton.addEventListener("click", (event) => {
      event.stopPropagation();
      removeQueueItem(item);
    });

    actions.append(runButton, renameButton, upButton, downButton, removeButton);

    const badge = item.downloadUrl ? document.createElement("a") : document.createElement("span");
    badge.className = "queue-badge";
    badge.textContent = item.downloadUrl ? outputLabel(item) : labelForStatus(item.status);
    if (item.downloadUrl) {
      badge.href = item.downloadUrl;
      badge.download = "";
      badge.addEventListener("click", (event) => event.stopPropagation());
    }

    row.append(number, thumb, text, actions, badge);
    queueList.appendChild(row);
  }
}

function labelForStatus(status) {
  if (status === "loading") return "Préparé";
  if (status === "running") return "En cours";
  if (status === "retrying") return "Relance";
  if (status === "done") return "Prêt";
  if (status === "error" || status === "source-error") return "Erreur";
  return "Attente";
}

export function updateQueueItem(item, patch) {
  Object.assign(item, patch);
  persistQueueState();
  renderQueue();
}
