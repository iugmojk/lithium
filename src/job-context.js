// Contexte d'une conversion en cours : le signal d'annulation suit toute la
// chaîne asynchrone (IA, RIFE, essais FFmpeg ou gifski) sans être passé de
// fonction en fonction. Chaque outil lancé pendant la conversion est arrêté
// dès que l'annulation est demandée.
const { AsyncLocalStorage } = require("async_hooks");
const { spawn } = require("child_process");

const storage = new AsyncLocalStorage();

function runWithSignal(signal, callback) {
  return storage.run({ signal }, callback);
}

function currentSignal() {
  return storage.getStore()?.signal || null;
}

function cancelledError() {
  const error = new Error("Conversion annulee.");
  error.cancelled = true;
  return error;
}

function isCancelled() {
  return Boolean(currentSignal()?.aborted);
}

function throwIfCancelled() {
  if (isCancelled()) throw cancelledError();
}

// Arrête un processus et tout ce qu'il a lancé. Sous Windows, child.kill() ne
// touche que le processus direct : le FFmpeg lancé par yt-dlp ou les processus
// de rendu de Chrome continueraient d'écrire dans le dossier de la conversion.
function killProcessTree(child, { spawnImpl = spawn, platform = process.platform } = {}) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
  if (platform === "win32" && child.pid) {
    try {
      const killer = spawnImpl("taskkill", ["/PID", String(child.pid), "/T", "/F"], {
        windowsHide: true,
        stdio: "ignore"
      });
      killer.on("error", () => killDirect(child));
      killer.on("close", (code) => {
        if (code !== 0) killDirect(child);
      });
      return;
    } catch {
      // taskkill indisponible : arrêt du seul processus direct.
    }
  }
  killDirect(child);
}

function killDirect(child) {
  try {
    child.kill();
  } catch {
    // Déjà terminé.
  }
}

// Arrête les processus donnés à l'annulation ; renvoie la fonction qui retire
// l'écoute (à appeler quand les processus sont terminés).
function killOnAbort(children, onAbort) {
  const signal = currentSignal();
  if (!signal) return () => {};
  const listener = () => {
    for (const child of children) killProcessTree(child);
    if (typeof onAbort === "function") onAbort(cancelledError());
  };
  if (signal.aborted) {
    listener();
    return () => {};
  }
  signal.addEventListener("abort", listener, { once: true });
  return () => signal.removeEventListener("abort", listener);
}

module.exports = {
  cancelledError,
  currentSignal,
  isCancelled,
  killOnAbort,
  killProcessTree,
  runWithSignal,
  throwIfCancelled
};
