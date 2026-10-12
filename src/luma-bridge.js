// Pont vers Luma (127.0.0.1:43129) : état, bibliothèque, import d'un résultat et
// scène assortie. Uniquement la boucle locale ; Luma reste maître de son matériel.
const crypto = require("crypto");
const http = require("http");

const LUMA_HOST = "127.0.0.1";
const LUMA_PORT = Number(process.env.KGO_LUMA_PORT || 43129);
const LUMA_IMPORT_TIMEOUT_MS = 15 * 60 * 1000;
const LUMA_READ_TIMEOUT_MS = 1500;
const MAX_RESPONSE_BYTES = 8 * 1024 * 1024;
const AFTER_CONVERT = ["none", "add", "scene", "show"];

function normalizeAfterConvert(value) {
  return AFTER_CONVERT.includes(value) ? value : "none";
}

function lumaRequest(method, pathName, body = null, timeoutMs = LUMA_READ_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const payload = body === null ? null : JSON.stringify(body);
    const request = http.request({
      host: LUMA_HOST,
      port: LUMA_PORT,
      path: pathName,
      method,
      headers: payload === null ? {} : {
        "content-type": "application/json",
        "content-length": Buffer.byteLength(payload)
      }
    }, (response) => {
      const chunks = [];
      let total = 0;
      response.on("data", (chunk) => {
        total += chunk.length;
        if (total <= MAX_RESPONSE_BYTES) chunks.push(chunk);
      });
      response.on("end", () => {
        let parsed = {};
        try {
          parsed = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
        } catch {
          reject(new Error("Luma a renvoyé une réponse illisible."));
          return;
        }
        resolve({ status: response.statusCode || 500, payload: parsed });
      });
    });
    request.setTimeout(timeoutMs, () => {
      request.destroy(new Error(timeoutMs >= LUMA_IMPORT_TIMEOUT_MS
        ? "La préparation du média dans Luma a expiré."
        : "Luma ne répond pas."));
    });
    request.on("error", (error) => {
      if (error.code === "ECONNREFUSED") {
        const unavailable = new Error("Luma n'est pas lancé. Ouvre Luma puis réessaie.");
        unavailable.statusCode = 503;
        unavailable.lumaUnavailable = true;
        reject(unavailable);
        return;
      }
      reject(error);
    });
    request.end(payload === null ? undefined : payload);
  });
}

function actionError(result, fallback) {
  const error = new Error(result.payload?.error?.message || fallback);
  error.statusCode = result.status === 404 ? 409 : result.status || 502;
  error.lumaCode = result.payload?.error?.code || null;
  return error;
}

async function runAction(action, parameters, timeoutMs) {
  const result = await lumaRequest("POST", "/v1/actions", {
    request_id: crypto.randomUUID(),
    action,
    parameters
  }, timeoutMs);
  if (result.status >= 400 || result.payload.success !== true) {
    throw actionError(result, "Luma a refusé la demande.");
  }
  return result.payload.result || {};
}

// État léger pour l'en-tête de KGO : jamais d'erreur, seulement « joignable ou non ».
async function getLumaStatus() {
  try {
    const health = await lumaRequest("GET", "/v1/health");
    if (health.status !== 200) return { available: false };
    const status = await lumaRequest("GET", "/v1/status").catch(() => ({ payload: {} }));
    const capabilities = await lumaRequest("GET", "/v1/capabilities").catch(() => ({ payload: {} }));
    const features = capabilities.payload?.features || {};
    return {
      available: true,
      version: health.payload.version || null,
      controlAvailable: health.payload.control_available === true,
      mode: status.payload.mode || null,
      activeProfile: status.payload.active_profile || null,
      sceneFromMedia: features.scene_from_media === true
    };
  } catch {
    return { available: false };
  }
}

async function importToLuma(sourcePath, { name = null, origin = null } = {}) {
  const parameters = { source_path: sourcePath };
  if (name) parameters.name = String(name).slice(0, 120);
  if (origin) parameters.origin = origin;
  return runAction("import_media", parameters, LUMA_IMPORT_TIMEOUT_MS);
}

async function createLumaScene(mediaId, { name = null, apply = false } = {}) {
  const parameters = { media_id: mediaId, apply: Boolean(apply) };
  if (name) parameters.name = String(name).slice(0, 80);
  return runAction("create_scene", parameters, 5 * 60 * 1000);
}

// Ajout du résultat, puis scène assortie si demandé (affichée ou non).
async function sendToLuma(filePath, mode, { name = null, origin = null } = {}) {
  const media = await importToLuma(filePath, { name, origin });
  const outcome = { mode, mediaId: media.media_id, mediaName: media.name, scene: null };
  if (mode === "scene" || mode === "show") {
    outcome.scene = await createLumaScene(media.media_id, { name, apply: mode === "show" });
  }
  return outcome;
}

function describeOutcome(outcome) {
  if (!outcome.scene) return `${outcome.mediaName || "Média"} ajouté à Luma.`;
  return outcome.scene.applied
    ? `Scène « ${outcome.scene.name} » créée et affichée dans Luma.`
    : `Scène « ${outcome.scene.name} » créée dans Luma.`;
}

module.exports = {
  AFTER_CONVERT,
  LUMA_PORT,
  createLumaScene,
  describeOutcome,
  getLumaStatus,
  importToLuma,
  lumaRequest,
  normalizeAfterConvert,
  sendToLuma
};
