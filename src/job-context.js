// Contexte d'une conversion en cours : le signal d'annulation suit toute la
// chaîne asynchrone (IA, RIFE, essais FFmpeg ou gifski) sans être passé de
// fonction en fonction. Chaque outil lancé pendant la conversion est arrêté
// dès que l'annulation est demandée.
const { AsyncLocalStorage } = require("async_hooks");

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

// Arrête les processus donnés à l'annulation ; renvoie la fonction qui retire
// l'écoute (à appeler quand les processus sont terminés).
function killOnAbort(children, onAbort) {
  const signal = currentSignal();
  if (!signal) return () => {};
  const listener = () => {
    for (const child of children) {
      try {
        child.kill();
      } catch {
        // Déjà terminé.
      }
    }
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
  runWithSignal,
  throwIfCancelled
};
