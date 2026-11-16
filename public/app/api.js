// Appels à l'API de KGO, attente et rafraîchissement régulier.

export function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Appel à l'API de KGO : délai maximal, message clair si le serveur est arrêté
// ou ne répond plus, réponse JSON lue. Rend { response, payload } ; c'est à
// l'appelant de regarder response.ok.
const API_TIMEOUT_MS = 30000;

export async function apiRequest(url, { method = "GET", json, timeoutMs = API_TIMEOUT_MS, fallback = "Requête impossible." } = {}) {
  let response;
  try {
    response = await fetch(url, {
      method,
      cache: "no-store",
      headers: json === undefined ? undefined : { "content-type": "application/json" },
      body: json === undefined ? undefined : JSON.stringify(json),
      signal: AbortSignal.timeout(timeoutMs)
    });
  } catch (error) {
    throw new Error(error?.name === "TimeoutError"
      ? "Le serveur KGO ne répond pas. Réessaie dans un instant."
      : "Serveur KGO injoignable : vérifie qu'il tourne, puis réessaie.");
  }
  const payload = await readJsonResponse(response, fallback);
  return { response, payload };
}

export async function readJsonResponse(response, fallbackMessage = "Réponse serveur invalide.") {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    const serverMessage = text.trim();
    const message = response.status === 405 || /method not allowed/i.test(serverMessage)
      ? "Le serveur tourne encore sur une ancienne version. Ferme Node.js puis relance Kraken GIF Optimizer."
      : `${fallbackMessage}${serverMessage ? ` ${serverMessage.slice(0, 180)}` : ""}`;
    const error = new Error(message);
    error.statusCode = response.status;
    throw error;
  }
}
// Rafraîchissement régulier : en pause quand l'onglet est caché (relancé dès
// qu'il revient), jamais deux requêtes à la fois, et une attente qui double
// (jusqu'à une minute) tant que le serveur ne répond pas.
export function startPolling(refresh, intervalMs) {
  let timer = null;
  let running = false;
  let failures = 0;
  async function tick() {
    timer = null;
    if (document.hidden || running) return;
    running = true;
    try {
      failures = (await refresh()) === false ? failures + 1 : 0;
    } catch {
      failures += 1;
    } finally {
      running = false;
    }
    schedule();
  }
  function schedule() {
    if (timer || document.hidden) return;
    timer = setTimeout(tick, Math.min(intervalMs * 2 ** Math.min(failures, 6), 60000));
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    if (timer) clearTimeout(timer);
    timer = null;
    tick();
  });
  tick();
}
