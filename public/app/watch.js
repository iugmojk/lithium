// Dossier surveillé.

import { watchBadge, watchEvents, watchFolderInput, watchMessage, watchStopButton } from "./dom.js";
import { describeSettings } from "./custom-profiles.js";
import { loadHistory, loadStorage } from "./history.js";
import { formatDateTime } from "./util.js";
import { apiRequest, readJsonResponse } from "./api.js";
import { getInheritableEditorSettings } from "./settings.js";

// --------------------------------------------------- dossier surveillé

function renderWatch(watch) {
  if (!watch) return;
  if (document.activeElement !== watchFolderInput) watchFolderInput.value = watch.folder || "";
  watchBadge.textContent = watch.enabled ? (watch.processing ? `Conversion : ${watch.processing}` : "Surveillé") : "Arrêté";
  watchBadge.className = `pill ${watch.enabled ? "ok" : ""}`;
  watchStopButton.disabled = !watch.enabled;
  watchEvents.innerHTML = "";
  for (const event of watch.events || []) {
    const row = document.createElement("li");
    row.className = event.status === "error" ? "error" : "ok";
    row.textContent = `${formatDateTime(event.at)} · ${event.file} · ${event.message}`;
    watchEvents.appendChild(row);
  }
}

export async function loadWatch() {
  if (!watchBadge) return true;
  try {
    const response = await fetch("/api/watch", { cache: "no-store" });
    const payload = await readJsonResponse(response, "Dossier surveillé indisponible.");
    const previous = watchEvents.firstElementChild?.textContent || "";
    renderWatch(payload.watch);
    if (previous && (watchEvents.firstElementChild?.textContent || "") !== previous) {
      await loadHistory();
      loadStorage();
    }
    return true;
  } catch {
    watchBadge.textContent = "Indisponible";
    return false;
  }
}

export async function saveWatch(enabled) {
  watchMessage.textContent = "";
  const settings = getInheritableEditorSettings();
  delete settings.profile;
  let response;
  let payload;
  try {
    ({ response, payload } = await apiRequest("/api/watch", {
      method: "POST",
      json: { enabled, folder: watchFolderInput.value.trim(), fields: enabled ? settings : undefined },
      fallback: "Réglage impossible."
    }));
  } catch (error) {
    watchMessage.textContent = error.message || "Réglage impossible.";
    watchMessage.className = "error";
    return;
  }
  if (!response.ok) {
    watchMessage.textContent = payload.error || "Réglage impossible.";
    watchMessage.className = "error";
    return;
  }
  watchMessage.className = "";
  watchMessage.textContent = enabled
    ? `Surveillé avec : ${describeSettings(settings)}${settings.afterConvert !== "none" ? " · puis Luma" : ""}.`
    : "Surveillance arrêtée.";
  renderWatch(payload.watch);
}
