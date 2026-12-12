// Table des routes HTTP de KGO et traitement d'une requête.
const path = require("path");
const { getPublicConfig, getToolStatus, savePublicConfig } = require("./encoder");
const ytdlp = require("./ytdlp");
const { APP_VERSION, JOBS_DIR, SOURCES_DIR } = require("./constants");
const { getDirectorySize, listDirectoryEntries } = require("./fs-utils");
const { readJsonBody, rejectUntrustedRequest, sendJson, sendText, serveStatic } = require("./http-utils");
const { handleAddFileToInbox, handleAddTikTokToInbox, handleDeleteInboxItem, handleListInbox } = require("./inbox");
const { handleAddJobToLuma, handleLumaStatus } = require("./job-luma");
const {
  handleCleanup,
  handleDeleteJob,
  handleDownload,
  handleDownloadBatch,
  handleGetJob,
  handleJobInput,
  handleJobThumbnail,
  handleListJobs,
  handleRevealJob
} = require("./job-store");
const {
  handleCancelJob,
  handleCreateJob,
  handleCreateSourceJob,
  handleCreateUrlJob,
  handleGetWatch,
  handleSaveWatch
} = require("./jobs");
const {
  handleCleanupSources,
  handleCreateInboxSource,
  handleCreateJobSource,
  handleCreateTikTokSource,
  handleSourceVideo
} = require("./sources");
const { handleTikTokSearch } = require("./tiktok");

async function handleStatus(_req, res) {
  sendJson(res, 200, { ok: true, appVersion: APP_VERSION, tools: await getToolStatus() });
}

async function handleGetConfig(req, res) {
  sendJson(res, 200, {
    ok: true,
    appVersion: APP_VERSION,
    config: await getPublicConfig(),
    tools: await getToolStatus()
  });
}

async function handleSaveConfig(req, res) {
  const body = await readJsonBody(req);
  const config = await savePublicConfig({
    gifskiPath: body.gifskiPath,
    ytdlpPath: body.ytdlpPath,
    realesrganPath: body.realesrganPath
  });

  sendJson(res, 200, {
    ok: true,
    appVersion: APP_VERSION,
    config,
    tools: await getToolStatus()
  });
}

async function handleGetYtdlp(_req, res) {
  const { ytdlpPath } = await getToolStatus();
  const info = ytdlpPath ? await ytdlp.getYtdlpVersion(ytdlpPath) : null;
  sendJson(res, 200, { ok: true, ytdlp: ytdlpPath ? { path: ytdlpPath, ...info } : null });
}

async function handleUpdateYtdlp(_req, res) {
  const { ytdlpPath } = await getToolStatus();
  if (!ytdlpPath) {
    sendJson(res, 404, { ok: false, error: "yt-dlp est introuvable. Configure d'abord son chemin." });
    return;
  }
  const result = await ytdlp.updateYtdlp(ytdlpPath);
  sendJson(res, result.ok ? 200 : 502, result);
}

async function handleStorage(_req, res) {
  const jobEntries = await listDirectoryEntries(JOBS_DIR);
  const sourceEntries = await listDirectoryEntries(SOURCES_DIR);
  let jobsBytes = 0;
  for (const entry of jobEntries) jobsBytes += await getDirectorySize(path.join(JOBS_DIR, entry.name));
  let sourcesBytes = 0;
  for (const entry of sourceEntries) sourcesBytes += await getDirectorySize(path.join(SOURCES_DIR, entry.name));
  sendJson(res, 200, {
    ok: true,
    jobs: { count: jobEntries.length, bytes: jobsBytes },
    sources: { count: sourceEntries.length, bytes: sourcesBytes }
  });
}

// Route à paramètre : le gestionnaire reçoit le premier groupe capturé.
const withId = (handler) => (req, res, _url, match) => handler(req, res, match[1]);

// Routes évaluées dans l'ordre : la première dont la méthode et le chemin
// correspondent répond. Le chemin est exact (texte) ou une expression régulière.
// Un gestionnaire est appelé avec (req, res, url, match).
// Sans route, GET et HEAD servent les fichiers de public/, le reste reçoit 405.
const ROUTES = [
  ["GET", "/api/status", handleStatus],
  ["GET", "/api/config", handleGetConfig],
  ["POST", "/api/config", handleSaveConfig],
  ["GET", "/api/tools/ytdlp", handleGetYtdlp],
  ["POST", "/api/tools/ytdlp/update", handleUpdateYtdlp],
  ["POST", "/api/jobs", handleCreateJob],
  ["POST", "/api/jobs/url", handleCreateUrlJob],
  ["POST", "/api/jobs/source", handleCreateSourceJob],
  ["POST", "/api/sources/tiktok", handleCreateTikTokSource],
  ["POST", "/api/inbox/tiktok", handleAddTikTokToInbox],
  ["POST", "/api/search/tiktok", handleTikTokSearch],
  ["POST", "/api/inbox/file", handleAddFileToInbox],
  ["POST", /^\/api\/sources\/job\/([\w-]+)$/, withId(handleCreateJobSource)],
  ["POST", /^\/api\/sources\/inbox\/([\w-]+)$/, withId(handleCreateInboxSource)],
  ["GET", "/api/luma/status", handleLumaStatus],
  ["GET", "/api/storage", handleStorage],
  ["POST", "/api/sources/cleanup", handleCleanupSources],
  ["GET", "/api/watch", handleGetWatch],
  ["POST", "/api/watch", handleSaveWatch],
  ["POST", /^\/api\/jobs\/([\w-]+)\/cancel$/, withId(handleCancelJob)],
  ["POST", /^\/api\/jobs\/([\w-]+)\/reveal$/, withId(handleRevealJob)],
  ["POST", /^\/api\/batches\/([\w-]+)\/download$/, withId(handleDownloadBatch)],
  ["DELETE", /^\/api\/jobs\/([\w-]+)$/, withId(handleDeleteJob)],
  ["GET", "/api/inbox", handleListInbox],
  ["DELETE", /^\/api\/inbox\/([\w-]+)$/, withId(handleDeleteInboxItem)],
  ["GET", "/api/jobs", handleListJobs],
  ["DELETE", "/api/jobs", handleCleanup],
  ["POST", /^\/api\/jobs\/([\w-]+)\/luma$/, withId(handleAddJobToLuma)],
  ["GET", /^\/api\/jobs\/([\w-]+)\/input$/, withId(handleJobInput)],
  ["GET", /^\/api\/jobs\/([\w-]+)\/thumbnail$/, withId(handleJobThumbnail)],
  ["GET", /^\/api\/jobs\//, handleGetJob],
  ["GET", /^\/downloads\//, handleDownload],
  ["GET", /^\/sources\//, handleSourceVideo]
];

function findRoute(method, pathname) {
  for (const [routeMethod, routePath, handler] of ROUTES) {
    if (routeMethod !== method) continue;
    if (typeof routePath === "string") {
      if (routePath === pathname) return { handler, match: null };
      continue;
    }
    const match = routePath.exec(pathname);
    if (match) return { handler, match };
  }
  return null;
}

async function requestHandler(req, res) {
  try {
    if (rejectUntrustedRequest(req, res)) return;
    const url = new URL(req.url, `http://${req.headers.host || "localhost"}`);

    const route = findRoute(req.method, url.pathname);
    if (route) {
      await route.handler(req, res, url, route.match);
      return;
    }

    if (req.method === "GET" || req.method === "HEAD") {
      await serveStatic(req, res, url);
      return;
    }

    sendText(res, 405, "Method not allowed");
  } catch (error) {
    sendJson(res, error.statusCode || 500, {
      ok: false,
      error: error.message || "Erreur inconnue."
    });
  }
}

module.exports = {
  requestHandler
};
