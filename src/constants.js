// Chemins des données et limites communs au serveur de KGO. Les variables
// d'environnement (KGO_DATA_DIR, KGO_INBOX_FILE, PORT) sont lues au chargement.
const path = require("path");

const ROOT_DIR = path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");
const DATA_DIR = process.env.KGO_DATA_DIR ? path.resolve(process.env.KGO_DATA_DIR) : ROOT_DIR;
const JOBS_DIR = path.join(DATA_DIR, "jobs");
const SOURCES_DIR = path.join(DATA_DIR, "sources");
const INBOX_FILE = process.env.KGO_INBOX_FILE
  ? path.resolve(process.env.KGO_INBOX_FILE)
  : path.join(DATA_DIR, "inbox.json");
const PORT = Number(process.env.PORT || 4130);
const MAX_UPLOAD_BYTES = 750 * 1024 * 1024;
const MAX_TIKTOK_BYTES = 4 * 1024 * 1024 * 1024;

const APP_VERSION = "2026-11-12-kgo-1.2.0";

const WATCH_FILE = path.join(DATA_DIR, "watch.json");

module.exports = {
  APP_VERSION,
  DATA_DIR,
  INBOX_FILE,
  JOBS_DIR,
  MAX_TIKTOK_BYTES,
  MAX_UPLOAD_BYTES,
  PORT,
  PUBLIC_DIR,
  ROOT_DIR,
  SOURCES_DIR,
  WATCH_FILE
};
