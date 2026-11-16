// Ajout de sources : fichiers, liens TikTok, boîte d'entrée de Kuro.

import { attemptsEl, resultPanel, resultStats, tiktokMessage, tiktokUrlInput } from "./dom.js";
import { state } from "./state.js";
import { allocateQueueNumber, persistQueueState, storeQueueFile } from "./queue-store.js";
import { setProgress, updateButtonState } from "./queue-control.js";
import { formatBytes, makeId } from "./util.js";
import { readJsonResponse } from "./api.js";
import { getInheritableEditorSettings } from "./settings.js";
import { renderQueue, selectQueueItem, showQueuePreview, updateQueueItem } from "./queue.js";
import { updateEstimate } from "./estimate.js";
import { markSteps } from "./result.js";

function isTikTokUrl(value) {
  try {
    const parsed = new URL(String(value || "").trim());
    const host = parsed.hostname.toLowerCase();
    return ["http:", "https:"].includes(parsed.protocol) &&
      (host === "tiktok.com" || host.endsWith(".tiktok.com"));
  } catch {
    return false;
  }
}

function setSourceMessage(message, tone = "") {
  tiktokMessage.className = `source-message ${tone}`;
  tiktokMessage.textContent = message || "";
}

export function addFiles(files) {
  const videos = Array.from(files || []).filter((file) => {
    return file.type.startsWith("video/") || /\.(mp4|m4v|mov|webm|mkv)$/i.test(file.name);
  });
  const settings = getInheritableEditorSettings();

  const nextItems = videos.map((file) => ({
    id: makeId(),
    queueNumber: allocateQueueNumber(),
    sourceType: "file",
    file,
    queueName: file.name,
    name: file.name,
    status: "pending",
    detail: formatBytes(file.size),
    progress: 0,
    downloadUrl: null,
    selected: null,
    error: null,
    settings: { ...settings }
  }));

  state.queue.push(...nextItems);
  persistQueueState();
  for (const item of nextItems) storeQueueFile(item);

  resultPanel.hidden = true;
  resultStats.innerHTML = "";
  attemptsEl.innerHTML = "";
  setProgress(0, "Prêt pour la conversion.", "En attente");
  markSteps("upload", false);
  if (!state.activeQueueId && nextItems[0]) {
    selectQueueItem(nextItems[0]);
  } else {
    renderQueue();
    updateEstimate();
  }
  updateButtonState();
}

async function prepareTikTokSource(item) {
  updateQueueItem(item, {
    status: "loading",
    detail: "Préparation de la vidéo",
    progress: 5
  });
  if (state.activeQueueId === item.id) showQueuePreview(item);

  try {
    const response = await fetch("/api/sources/tiktok", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ url: item.url })
    });
    const payload = await readJsonResponse(response, "Préparation TikTok impossible.");
    if (!response.ok || !payload.source) {
      throw new Error(payload.error || "Préparation TikTok impossible.");
    }

    const source = payload.source;
    updateQueueItem(item, {
      status: "pending",
      name: item.sourceTitle
        ? `${item.sourceTitle} · ${source.accountName || "TikTok"}`
        : item.originTitle
          ? `${item.originTitle} · ${source.accountName || "TikTok"}`
          : source.accountName || source.inputName || "TikTok",
      sourceId: source.id,
      sourceUrl: source.sourceUrl,
      accountName: source.accountName,
      accountSlug: source.accountSlug,
      inputName: source.inputName,
      videoId: source.videoId,
      videoUrl: source.videoUrl,
      sizeBytes: source.sizeBytes,
      detail: `${source.inputName || "MP4"} - ${source.sizeMiB} MiB`,
      progress: 0
    });
    setSourceMessage("TikTok prêt pour la prévisualisation.", "ok");
    if (state.activeQueueId === item.id) selectQueueItem(item.id);
    if (item.inboxId) {
      // Le retrait de la boîte d'entrée est secondaire : la source est déjà prête.
      await fetch(`/api/inbox/${encodeURIComponent(item.inboxId)}`, { method: "DELETE" }).catch(() => {});
      item.inboxId = "";
      persistQueueState();
    }
  } catch (error) {
    updateQueueItem(item, {
      status: "source-error",
      detail: error.message || "Erreur de préparation",
      progress: 100,
      error: error.message || "Erreur"
    });
    setSourceMessage(error.message || "Erreur de préparation TikTok.", "error");
    if (state.activeQueueId === item.id) showQueuePreview(item);
  } finally {
    updateButtonState();
  }
}

export async function loadKuroInbox() {
  try {
    const response = await fetch("/api/inbox", { cache: "no-store" });
    const payload = await readJsonResponse(response, "Boîte d’entrée Kuro indisponible.");
    if (!response.ok) throw new Error(payload.error || "Boîte d’entrée Kuro indisponible.");
    const knownInboxIds = new Set(state.queue.map((item) => item.inboxId).filter(Boolean));
    for (const entry of payload.items || []) {
      if (entry?.id && entry.path && !knownInboxIds.has(entry.id)) {
        knownInboxIds.add(entry.id);
        await addInboxFile(entry);
        continue;
      }
      if (!entry?.id || !isTikTokUrl(entry.url) || knownInboxIds.has(entry.id)) continue;
      const item = {
        id: makeId(),
        queueNumber: allocateQueueNumber(),
        inboxId: entry.id,
        originTitle: entry.contextTitle || "Kuro",
        sourceTitle: entry.candidateTitle || "",
        sourceType: "tiktok",
        url: entry.url,
        queueName: entry.candidateTitle || entry.contextTitle || "TikTok",
        name: entry.candidateTitle
          ? `${entry.candidateTitle} · TikTok`
          : `${entry.contextTitle || "Kuro"} · TikTok`,
        status: "loading",
        detail: "Reçu depuis Kuro · préparation de la vidéo",
        progress: 0,
        downloadUrl: null,
        selected: null,
        error: null,
        settings: getInheritableEditorSettings()
      };
      state.queue.push(item);
      persistQueueState();
      knownInboxIds.add(entry.id);
      if (!state.activeQueueId) selectQueueItem(item);
      else renderQueue();
      await prepareTikTokSource(item);
    }
  } catch (error) {
    console.warn("Boîte d’entrée Kuro non chargée :", error.message);
  }
}

export function addTikTokUrl() {
  if (!state.currentTools.ytdlp) {
    setSourceMessage("Configure yt-dlp.exe avant d'ajouter un lien TikTok.", "error");
    return;
  }

  const url = tiktokUrlInput.value.trim();
  if (!isTikTokUrl(url)) {
    setSourceMessage("Lien TikTok invalide.", "error");
    return;
  }

  const item = {
    id: makeId(),
    queueNumber: allocateQueueNumber(),
    sourceType: "tiktok",
    url,
    queueName: "TikTok",
    name: "TikTok",
    status: "loading",
    detail: "Préparation de la vidéo",
    progress: 0,
    downloadUrl: null,
    selected: null,
    error: null,
    settings: getInheritableEditorSettings()
  };

  state.queue.push(item);
  persistQueueState();
  tiktokUrlInput.value = "";
  setSourceMessage("Préparation du TikTok...", "");
  resultPanel.hidden = true;
  resultStats.innerHTML = "";
  attemptsEl.innerHTML = "";
  setProgress(0, "Prêt pour la conversion.", "En attente");
  markSteps("upload", false);
  selectQueueItem(item);
  updateButtonState();
  prepareTikTokSource(item);
}

// Fichier déposé par Luma (« Vers KGO ») : copié dans les sources de KGO.
async function addInboxFile(entry) {
  const item = {
    id: makeId(),
    queueNumber: allocateQueueNumber(),
    inboxId: entry.id,
    sourceType: "luma",
    queueName: entry.name || "Luma",
    name: `${entry.name || "Média"} · ${entry.origin === "luma" ? "Luma" : "fichier"}`,
    status: "loading",
    detail: entry.origin === "luma" ? "Reçu depuis Luma · préparation" : "Fichier reçu · préparation",
    progress: 5,
    downloadUrl: null,
    selected: null,
    error: null,
    settings: getInheritableEditorSettings()
  };
  state.queue.push(item);
  persistQueueState();
  if (!state.activeQueueId) selectQueueItem(item);
  else renderQueue();
  try {
    const response = await fetch(`/api/sources/inbox/${encodeURIComponent(entry.id)}`, { method: "POST" });
    const payload = await readJsonResponse(response, "Préparation de la source impossible.");
    if (!response.ok || !payload.source) throw new Error(payload.error || "Préparation de la source impossible.");
    const source = payload.source;
    updateQueueItem(item, {
      status: "pending",
      sourceId: source.id,
      inputName: source.inputName,
      videoUrl: source.videoUrl,
      sizeBytes: source.sizeBytes,
      detail: `${source.inputName} - ${source.sizeMiB} MiB`,
      progress: 0
    });
    setSourceMessage(`« ${entry.name} » reçu depuis ${entry.origin === "luma" ? "Luma" : "un fichier local"}.`, "ok");
    await fetch(`/api/inbox/${encodeURIComponent(entry.id)}`, { method: "DELETE" }).catch(() => {});
    item.inboxId = "";
    persistQueueState();
    if (state.activeQueueId === item.id) selectQueueItem(item.id);
  } catch (error) {
    updateQueueItem(item, {
      status: "source-error",
      detail: error.message || "Erreur de préparation",
      progress: 100,
      error: error.message || "Erreur"
    });
  } finally {
    updateButtonState();
  }
}
