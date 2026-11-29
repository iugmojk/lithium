// Réponses HTTP, lecture du corps JSON, fichiers statiques et vidéos (requêtes
// Range), contrôle de l'hôte et de l'origine des requêtes.
const fs = require("fs/promises");
const fsSync = require("fs");
const path = require("path");
const { DATA_DIR, PORT, PUBLIC_DIR } = require("./constants");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".m4v": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".mkv": "video/x-matroska"
};

function sendJson(res, statusCode, body) {
  const payload = JSON.stringify(body, null, 2);
  res.writeHead(statusCode, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(payload)
  });
  res.end(payload);
}

function sendText(res, statusCode, message) {
  res.writeHead(statusCode, { "content-type": "text/plain; charset=utf-8" });
  res.end(message);
}

// Segment d'URL décodé, ou null s'il est mal encodé (« %E0 » seul, par exemple) :
// une adresse invalide donne 403/404, jamais une erreur 500.
function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

function getPublicPath(urlPath) {
  const requestPath = urlPath === "/" ? "/index.html" : urlPath;
  const decoded = safeDecode(requestPath);
  if (decoded === null || decoded.includes("\0")) return null;
  const resolved = path.resolve(PUBLIC_DIR, `.${decoded}`);
  // Séparateur exigé : « public-autre » n'est pas dans « public ».
  if (!resolved.startsWith(`${PUBLIC_DIR}${path.sep}`)) return null;
  return resolved;
}

async function serveStatic(req, res, url) {
  let filePath = getPublicPath(url.pathname);
  if (!filePath) {
    sendText(res, 403, "Forbidden");
    return;
  }

  try {
    let stat;
    if (url.pathname === "/app-icon.ico" || url.pathname === "/app-icon.png") {
      const localIcon = path.join(DATA_DIR, "local-icons", path.basename(url.pathname));
      const localStat = await fs.stat(localIcon).catch(() => null);
      if (localStat?.isFile()) {
        filePath = localIcon;
        stat = localStat;
      }
    }
    stat ??= await fs.stat(filePath);
    if (!stat.isFile()) {
      sendText(res, 404, "Not found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "content-type": MIME_TYPES[ext] || "application/octet-stream",
      "content-length": stat.size,
      "cache-control": "no-store"
    });
    fsSync.createReadStream(filePath).pipe(res);
  } catch {
    sendText(res, 404, "Not found");
  }
}

function readJsonBody(req, maxBytes = 64 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;

    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        const error = new Error("Requête trop longue.");
        error.statusCode = 413;
        reject(error);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });

    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8").trim();
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        const error = new Error("JSON invalide.");
        error.statusCode = 400;
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

// Première plage d'un en-tête Range, bornée au fichier. « bytes=-500 » désigne
// les 500 derniers octets (plage suffixe), pas les 501 premiers.
function parseRangeHeader(header, size) {
  const match = String(header || "").match(/^bytes=(\d*)-(\d*)/);
  if (!match || (!match[1] && !match[2]) || size <= 0) return null;
  let start;
  let end;
  if (!match[1]) {
    const suffix = Number(match[2]);
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return null;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Number(match[2]) : size - 1;
  }
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start > end || start >= size) return null;
  return { start, end: Math.min(end, size - 1) };
}

async function serveVideoFile(req, res, filePath) {
  try {
    const stat = await fs.stat(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const range = req.headers.range;

    if (range) {
      const parsed = parseRangeHeader(range, stat.size);
      if (!parsed) {
        res.writeHead(416, { "content-range": `bytes */${stat.size}` });
        res.end();
        return;
      }

      const { start, end: safeEnd } = parsed;
      res.writeHead(206, {
        "content-type": contentType,
        "accept-ranges": "bytes",
        "content-range": `bytes ${start}-${safeEnd}/${stat.size}`,
        "content-length": safeEnd - start + 1
      });
      fsSync.createReadStream(filePath, { start, end: safeEnd }).pipe(res);
      return;
    }

    res.writeHead(200, {
      "content-type": contentType,
      "accept-ranges": "bytes",
      "content-length": stat.size
    });
    fsSync.createReadStream(filePath).pipe(res);
  } catch {
    sendText(res, 404, "Not found");
  }
}

const LOCAL_HOSTNAMES = new Set(["localhost", "127.0.0.1", "[::1]"]);
// Kuro appelle KGO depuis son service worker (identifiant non fixé, extension
// décompressée) : une extension ne peut donc pas être reconnue à son
// identifiant. Elle n'a droit qu'aux deux envois de Kuro ; toute autre
// extension installée ne peut rien changer d'autre dans KGO.
const EXTENSION_ORIGIN_PATTERN = /^chrome-extension:\/\/[a-p]{32}$/;
const EXTENSION_ROUTES = new Set(["POST /api/inbox/tiktok", "POST /api/jobs"]);
// Routes qui choisissent un exécutable lancé ensuite par KGO ou un dossier
// dont il convertit le contenu : réservées à l'interface de KGO (en-tête
// Origin de KGO exigé). Luma, Kuro et Yoru ne s'en servent pas.
const OWN_ORIGIN_ROUTES = new Set(["POST /api/config", "POST /api/tools/ytdlp/update", "POST /api/watch"]);
const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function getRequestPathname(req) {
  try {
    return new URL(req.url, "http://localhost").pathname;
  } catch {
    return "";
  }
}

function isOwnOrigin(origin, port = PORT) {
  return origin === `http://localhost:${port}` || origin === `http://127.0.0.1:${port}`;
}

function isLocalHost(host, port) {
  try {
    const parsed = new URL(`http://${host}`);
    return LOCAL_HOSTNAMES.has(parsed.hostname) && parsed.port === String(port);
  } catch {
    return false;
  }
}

// Toute l'API : un en-tête Host étranger (rebinding DNS) est refusé, et une page
// web d'une autre origine ne peut rien modifier, même par une requête « simple »
// (formulaire, text/plain) qui échappe au contrôle CORS.
function rejectUntrustedRequest(req, res) {
  const port = req.socket.localPort;
  const host = req.headers.host;
  if (host && !isLocalHost(host, port)) {
    sendJson(res, 403, { ok: false, error: "Hôte non local refusé." });
    return true;
  }
  if (SAFE_METHODS.has(req.method)) return false;
  const origin = req.headers.origin;
  const route = `${req.method} ${getRequestPathname(req)}`;
  if (OWN_ORIGIN_ROUTES.has(route)) {
    if (!isOwnOrigin(origin, port)) {
      sendJson(res, 403, { ok: false, error: "Réglage réservé à l'interface de KGO." });
      return true;
    }
    return false;
  }
  if (!origin || isOwnOrigin(origin, port)) return false;
  if (EXTENSION_ORIGIN_PATTERN.test(origin) && EXTENSION_ROUTES.has(route)) return false;
  sendJson(res, 403, { ok: false, error: "Requête d'une autre origine refusée." });
  return true;
}

// Une page web ouverte dans le navigateur ne peut pas déposer de chemin local :
// en-tête Origin étranger refusé, JSON exigé (une requête « simple » ne passe pas).
function rejectForeignRequest(req, res) {
  const origin = req.headers.origin;
  if (origin && !isOwnOrigin(origin, req.socket.localPort)) {
    sendJson(res, 403, { ok: false, error: "Requête d'une autre origine refusée." });
    return true;
  }
  if (!String(req.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
    sendJson(res, 415, { ok: false, error: "Content-Type doit etre application/json." });
    return true;
  }
  return false;
}

module.exports = {
  MIME_TYPES,
  parseRangeHeader,
  readJsonBody,
  rejectForeignRequest,
  rejectUntrustedRequest,
  safeDecode,
  sendJson,
  sendText,
  serveStatic,
  serveVideoFile
};
