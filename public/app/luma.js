// Envoi vers Luma et état du pont.

import { lumaStatus, lumaStatusText, resultLumaNameInput, runState } from "./dom.js";
import { readJsonResponse } from "./api.js";

export const lumaImportStates = new Map();
let lumaAvailable = false;

export function applyLumaButtonState(button, jobId) {
  const state = lumaImportStates.get(jobId) || { status: "idle", message: "" };
  const labels = {
    idle: "Ajouter à Luma",
    pending: "Ajout…",
    success: "Ajouté à Luma",
    error: "Réessayer"
  };
  button.textContent = labels[state.status] || labels.idle;
  button.disabled = state.status === "pending" || state.status === "success";
  button.classList.toggle("success", state.status === "success");
  button.classList.toggle("error", state.status === "error");
  button.title = state.message || "Ajouter aux médias Luma";
}

function refreshLumaButtons(jobId) {
  for (const button of document.querySelectorAll(`[data-luma-import="${jobId}"]`)) {
    applyLumaButtonState(button, jobId);
  }
}

export async function addJobToLuma(jobId, mode = "add", name = "") {
  if (!jobId || lumaImportStates.get(jobId)?.status === "pending") return;
  if (mode !== "add" && lumaImportStates.get(jobId)?.status === "success") lumaImportStates.delete(jobId);
  lumaImportStates.set(jobId, {
    status: "pending",
    message: mode === "add" ? "Luma prépare le média…" : "Luma prépare le média et la scène…"
  });
  refreshLumaButtons(jobId);
  runState.textContent = mode === "show" ? "Envoi à Luma et affichage sur le Kraken…" : "Envoi à Luma…";
  try {
    const response = await fetch(`/api/jobs/${encodeURIComponent(jobId)}/luma`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(name ? { mode, name } : { mode })
    });
    const payload = await readJsonResponse(response, "Import Luma indisponible.");
    if (!response.ok || !payload.ok) throw new Error(payload.error || "Luma a refusé le GIF.");
    lumaImportStates.set(jobId, {
      status: "success",
      message: payload.message || "GIF ajouté aux médias Luma."
    });
    runState.textContent = payload.message || "Ajouté à Luma.";
  } catch (error) {
    lumaImportStates.set(jobId, {
      status: "error",
      message: error.message || "Import Luma impossible."
    });
    runState.textContent = error.message || "Import Luma impossible.";
  }
  refreshLumaButtons(jobId);
}

// ----------------------------------------------------------- Luma

export async function refreshLumaStatus() {
  try {
    const response = await fetch("/api/luma/status", { cache: "no-store" });
    const payload = await readJsonResponse(response, "État de Luma indisponible.");
    const luma = payload.luma || { available: false };
    lumaAvailable = Boolean(luma.available);
    lumaStatus.classList.toggle("online", lumaAvailable);
    lumaStatusText.textContent = lumaAvailable
      ? `Luma${luma.mode ? ` · ${luma.mode}` : ""}${luma.activeProfile ? ` · ${luma.activeProfile.name}` : ""}`
      : "Luma fermé";
    lumaStatus.title = lumaAvailable
      ? `Luma ${luma.version || ""} joignable sur 127.0.0.1:43129`
      : "Luma n'est pas lancé : ouvre-le pour lui envoyer un résultat.";
    return true;
  } catch {
    lumaAvailable = false;
    lumaStatus.classList.remove("online");
    lumaStatusText.textContent = "Luma : état inconnu";
    return false;
  }
}

export function resultLumaName() {
  return resultLumaNameInput?.value.trim() || "";
}
