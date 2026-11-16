// Champs des réglages d'une conversion : une seule table décrit ce qui va à
// l'encodeur, ce qui est gardé dans l'historique et comment chaque champ est lu
// dans un corps JSON. Aussi : taille visée et informations de la file.
const crypto = require("crypto");
const { normalizeOutputFormat } = require("./encoder");
const { normalizeAfterConvert } = require("./luma-bridge");

const UNLIMITED_TARGET = "unlimited";

// "unlimited" : aucune limite de taille, le meilleur profil est garde tel quel.
function normalizeTargetMiB(value) {
  if (value === UNLIMITED_TARGET) return UNLIMITED_TARGET;
  const targetMiB = Number(value);
  return [32, 60, 100, 200, 250, 300].includes(targetMiB) ? targetMiB : 60;
}

// Lecture d'un corps JSON : le champ est recopié tel quel, même absent ou objet.
const COPY = "copy";

// Table unique des champs. Pour chacun :
// - encode : transmis à l'encodeur (buildEncodeOptions) ;
// - saved : gardé dans l'historique pour reprendre les réglages (toSavedFields) ;
// - fromJson : lecture d'un corps JSON (getFieldsFromJsonBody), par une
//   fonction de normalisation ou par COPY. Sans fromJson, un champ de
//   l'encodeur n'est repris que s'il a une valeur simple (ni objet ni null).
// Seuls les réglages d'encodage et l'envoi à Luma sont gardés : pas l'extrait ni
// les bandes noires détectées, propres à l'ancienne vidéo, ni le filigrane de la
// comparaison des IA.
const CONVERSION_FIELDS = [
  // Après la conversion : envoi à Luma.
  { name: "afterConvert", saved: true, fromJson: normalizeAfterConvert },
  // Réglages de l'encodeur.
  { name: "targetMiB", encode: true, saved: true, fromJson: normalizeTargetMiB },
  { name: "outputFormat", encode: true, saved: true, fromJson: normalizeOutputFormat },
  { name: "maxFps", encode: true, saved: true, fromJson: COPY },
  { name: "priority", encode: true, saved: true, fromJson: COPY },
  { name: "fitMode", encode: true, saved: true, fromJson: COPY },
  { name: "allowScaleDown", encode: true, saved: true, fromJson: COPY },
  { name: "engine", encode: true, saved: true, fromJson: COPY },
  { name: "enhancement", encode: true, saved: true, fromJson: COPY },
  { name: "aiModel", encode: true, saved: true, fromJson: COPY },
  { name: "timing", encode: true, saved: true, fromJson: COPY },
  { name: "startTime", encode: true, saved: false, fromJson: COPY },
  { name: "endTime", encode: true, saved: false, fromJson: COPY },
  { name: "cropZoom", encode: true, saved: true, fromJson: COPY },
  { name: "cropX", encode: true, saved: true, fromJson: COPY },
  { name: "cropY", encode: true, saved: true, fromJson: COPY },
  { name: "exportLabel", encode: true, saved: false, fromJson: COPY },
  { name: "videoCodec", encode: true, saved: true },
  { name: "videoFrame", encode: true, saved: true },
  { name: "videoSize", encode: true, saved: true },
  { name: "videoQuality", encode: true, saved: true },
  { name: "videoTargetMiB", encode: true, saved: true },
  { name: "videoAudio", encode: true, saved: true },
  { name: "speed", encode: true, saved: true },
  { name: "brightness", encode: true, saved: true },
  { name: "contrast", encode: true, saved: true },
  { name: "saturation", encode: true, saved: true },
  { name: "sharpen", encode: true, saved: true },
  { name: "flipH", encode: true, saved: true },
  { name: "flipV", encode: true, saved: true },
  { name: "rotate", encode: true, saved: true },
  { name: "barsCrop", encode: true, saved: false },
  { name: "loopMode", encode: true, saved: true },
  { name: "crossfade", encode: true, saved: true },
  { name: "watermark", encode: true, saved: false },
  { name: "interpolation", encode: true, saved: true },
  // File d'attente et nom pour Luma (getBatchMetadata).
  { name: "batchId", fromJson: COPY },
  { name: "batchName", fromJson: COPY },
  { name: "batchStartedAt", fromJson: COPY },
  { name: "queueNumber", fromJson: COPY },
  { name: "queuePosition", fromJson: COPY },
  { name: "batchSize", fromJson: COPY },
  { name: "queueName", fromJson: COPY },
  { name: "lumaName", fromJson: COPY }
];

const ENCODE_FIELD_NAMES = CONVERSION_FIELDS.filter((field) => field.encode).map((field) => field.name);
// Réglages de l'encodeur d'abord, puis l'envoi à Luma : ordre des clés du job.json.
const SAVED_FIELD_NAMES = [
  ...CONVERSION_FIELDS.filter((field) => field.encode && field.saved),
  ...CONVERSION_FIELDS.filter((field) => !field.encode && field.saved)
].map((field) => field.name);
const JSON_FIELDS = CONVERSION_FIELDS.filter((field) => field.fromJson);

function buildEncodeOptions(fields = {}) {
  const options = {};
  for (const key of ENCODE_FIELD_NAMES) {
    if (fields[key] !== undefined) options[key] = fields[key];
  }
  return options;
}

function toSavedFields(fields) {
  if (!fields || typeof fields !== "object") return null;
  const saved = {};
  for (const key of SAVED_FIELD_NAMES) {
    const value = fields[key];
    if (value === undefined || value === null || typeof value === "object") continue;
    saved[key] = String(value).slice(0, 200);
  }
  return Object.keys(saved).length ? saved : null;
}

function getFieldsFromJsonBody(body) {
  const rawFields = body && typeof body.fields === "object" && body.fields !== null ? body.fields : body;
  const fields = {};
  // Réglages de l'encodeur ayant une valeur simple...
  for (const key of ENCODE_FIELD_NAMES) {
    if (rawFields[key] !== undefined && typeof rawFields[key] !== "object") fields[key] = rawFields[key];
  }
  // ... puis les champs toujours présents, normalisés ou recopiés.
  for (const { name, fromJson } of JSON_FIELDS) {
    fields[name] = fromJson === COPY ? rawFields[name] : fromJson(rawFields[name]);
  }
  return fields;
}

function normalizeBatchId(value) {
  const batchId = String(value || "").trim();
  return /^[\w-]{1,80}$/.test(batchId) ? batchId : null;
}

function normalizeBatchLabel(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

function normalizePositiveInteger(value, maximum = 1000000) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 && number <= maximum ? number : null;
}

function normalizeBatchStartedAt(value) {
  const parsed = Date.parse(String(value || ""));
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : new Date().toISOString();
}

function getBatchMetadata(fields = {}) {
  const batchStartedAt = normalizeBatchStartedAt(fields.batchStartedAt);
  const batchName = normalizeBatchLabel(fields.batchName);
  return {
    batchId: normalizeBatchId(fields.batchId) || crypto.randomUUID(),
    batchName: batchName || `File du ${batchStartedAt}`,
    batchStartedAt,
    queueNumber: normalizePositiveInteger(fields.queueNumber),
    queuePosition: normalizePositiveInteger(fields.queuePosition),
    batchSize: normalizePositiveInteger(fields.batchSize),
    queueName: normalizeBatchLabel(fields.queueName) || null,
    lumaName: normalizeBatchLabel(fields.lumaName) || null
  };
}

module.exports = {
  UNLIMITED_TARGET,
  buildEncodeOptions,
  getBatchMetadata,
  getFieldsFromJsonBody,
  normalizeBatchId,
  normalizeBatchLabel,
  normalizeBatchStartedAt,
  normalizeTargetMiB,
  toSavedFields
};
