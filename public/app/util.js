// Petits utilitaires : bornes, formats, identifiants, texte et confirmation.

export function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function formatBytes(bytes) {
  const mib = bytes / 1024 / 1024;
  return `${mib.toFixed(2)} MiB`;
}

export function formatSeconds(seconds) {
  if (!Number.isFinite(seconds)) return "auto";
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  return minutes > 0 ? `${minutes}:${rest.toFixed(1).padStart(4, "0")}` : `${rest.toFixed(1)}s`;
}

export function formatTimelineTime(seconds) {
  const safeSeconds = Math.max(0, Number(seconds) || 0);
  const minutes = Math.floor(safeSeconds / 60);
  const rest = (safeSeconds - minutes * 60).toFixed(1).padStart(4, "0");
  return `${minutes}:${rest}`;
}

export function formatDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function formatBatchDate(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "date inconnue";
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function makeId() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function appendText(parent, text, tag = "span") {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.appendChild(element);
  return element;
}

// Confirmation dans une boîte de dialogue de KGO (thème, clavier, focus) au
// lieu de window.confirm, qui bloque la page et ignore le thème.
export function confirmAction(message, confirmLabel = "Supprimer") {
  const dialog = document.getElementById("confirmDialog");
  if (!dialog || typeof dialog.showModal !== "function") return Promise.resolve(window.confirm(message));
  document.getElementById("confirmDialogMessage").textContent = message;
  document.getElementById("confirmDialogOk").textContent = confirmLabel;
  dialog.returnValue = "";
  dialog.showModal();
  // Annuler a le focus : Entrée par réflexe ne supprime rien.
  document.getElementById("confirmDialogCancel").focus();
  return new Promise((resolve) => {
    dialog.addEventListener("close", () => resolve(dialog.returnValue === "ok"), { once: true });
  });
}
