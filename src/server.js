// Point d'entrée de KGO : serveur HTTP local, ménage au démarrage et arrêt
// propre. Le code vit dans les modules importés ci-dessous ; ce fichier garde
// ses exports d'avant le découpage (tests).
const fs = require("fs/promises");
const http = require("http");
const path = require("path");
const { DATA_DIR, INBOX_FILE, JOBS_DIR, PORT, ROOT_DIR, SOURCES_DIR, WATCH_FILE } = require("./constants");
const conversionFields = require("./conversion-fields");
const httpUtils = require("./http-utils");
const inbox = require("./inbox");
const jobLuma = require("./job-luma");
const jobStore = require("./job-store");
const jobsModule = require("./jobs");
const { requestHandler } = require("./routes");
const sources = require("./sources");
const tiktok = require("./tiktok");

const { LUMA_RETRY_INTERVAL_MS, retryPendingLumaSends } = jobLuma;
const { folderWatcher, stopForShutdown } = jobsModule;

// Fichiers temporaires d'écriture atomique (job.json, inbox.json, watch.json)
// laissés par un KGO coupé en pleine écriture : <nom>.json.<pid>[.<uuid>].tmp.
const STALE_TEMP_PATTERN = /\.json\.(\d+)(?:\.[0-9a-f-]{36})?\.tmp$/i;

function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === "EPERM";
  }
}

async function removeStaleTempFiles() {
  const dirs = new Set([ROOT_DIR, DATA_DIR, path.dirname(INBOX_FILE), path.dirname(WATCH_FILE)]);
  for (const root of [JOBS_DIR, SOURCES_DIR]) {
    try {
      for (const entry of await fs.readdir(root, { withFileTypes: true })) {
        if (entry.isDirectory()) dirs.add(path.join(root, entry.name));
      }
    } catch {
      // Pas encore de conversions ni de sources.
    }
  }
  let removed = 0;
  for (const dir of dirs) {
    let names;
    try {
      names = await fs.readdir(dir);
    } catch {
      continue;
    }
    for (const name of names) {
      const match = STALE_TEMP_PATTERN.exec(name);
      if (!match) continue;
      const pid = Number(match[1]);
      // Un autre KGO encore ouvert peut être en train d'écrire ce fichier.
      if (pid === process.pid || isProcessAlive(pid)) continue;
      await fs.rm(path.join(dir, name), { force: true }).catch(() => {});
      removed += 1;
    }
  }
  return removed;
}

function installShutdownHandlers() {
  let exiting = false;
  const exit = (code) => {
    if (exiting) return;
    exiting = true;
    stopForShutdown().finally(() => process.exit(code));
  };
  for (const signal of ["SIGINT", "SIGTERM", "SIGBREAK", "SIGHUP"]) {
    process.on(signal, () => exit(0));
  }
  process.on("uncaughtException", (error) => {
    console.error("Erreur fatale :", error);
    exit(1);
  });
  // Une promesse rejetée oubliée ne doit pas couper le serveur : elle est notée.
  process.on("unhandledRejection", (reason) => {
    console.error("Promesse rejetée non gérée :", reason);
  });
}

async function main() {
  await fs.mkdir(JOBS_DIR, { recursive: true });
  await fs.mkdir(SOURCES_DIR, { recursive: true });
  installShutdownHandlers();
  const removedTemps = await removeStaleTempFiles();
  if (removedTemps) console.log(`Fichiers temporaires orphelins supprimés : ${removedTemps}`);
  await folderWatcher.load();
  setInterval(() => retryPendingLumaSends().catch(() => {}), LUMA_RETRY_INTERVAL_MS).unref();
  retryPendingLumaSends().catch(() => {});
  const server = http.createServer(requestHandler);
  server.listen(PORT, "127.0.0.1", () => {
    console.log(`Kraken GIF Optimizer: http://localhost:${PORT}`);
  });
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
}

module.exports = {
  buildEncodeOptions: conversionFields.buildEncodeOptions,
  cancelJob: jobsModule.cancelJob,
  cleanupSources: sources.cleanupSources,
  createLocalFileJob: jobsModule.createLocalFileJob,
  enqueueJob: jobsModule.enqueueJob,
  jobs: jobStore.jobs,
  parseRangeHeader: httpUtils.parseRangeHeader,
  removeStaleTempFiles,
  reviveInterruptedManifest: jobStore.reviveInterruptedManifest,
  stopForShutdown,
  setRevealLauncher: jobStore.setRevealLauncher,
  toSavedFields: conversionFields.toSavedFields,
  folderWatcher,
  getFieldsFromJsonBody: conversionFields.getFieldsFromJsonBody,
  lumaContext: jobLuma.lumaContext,
  normalizeInboxFile: inbox.normalizeInboxFile,
  isKnownVideoHeader: inbox.isKnownVideoHeader,
  resultMessage: jobsModule.resultMessage,
  matchesTikTokDuration: tiktok.matchesTikTokDuration,
  findCachedTikTokVideos: tiktok.findCachedTikTokVideos,
  buildTikTokDownloadArgs: tiktok.buildTikTokDownloadArgs,
  handleAddTikTokToInbox: inbox.handleAddTikTokToInbox,
  handleDeleteInboxItem: inbox.handleDeleteInboxItem,
  handleListInbox: inbox.handleListInbox,
  getBatchMetadata: conversionFields.getBatchMetadata,
  normalizeBatchId: conversionFields.normalizeBatchId,
  normalizeBatchStartedAt: conversionFields.normalizeBatchStartedAt,
  normalizeInboxEntry: inbox.normalizeInboxEntry,
  normalizeTargetMiB: conversionFields.normalizeTargetMiB,
  normalizeTikTokUrl: tiktok.normalizeTikTokUrl,
  parseTikTokSearchResults: tiktok.parseTikTokSearchResults,
  readInbox: inbox.readInbox,
  retryPendingLumaSends,
  findChromeExecutable: tiktok.findChromeExecutable,
  runChromeHeadless: tiktok.runChromeHeadless,
  requestHandler
};
