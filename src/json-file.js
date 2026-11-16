// Fichiers JSON de KGO (job.json, inbox.json, watch.json, source.json,
// config.json) : écriture atomique et lecture qui ne perd jamais un fichier
// abîmé en l'écrasant.
const crypto = require("crypto");
const fs = require("fs/promises");
const path = require("path");

// Fichier temporaire puis renommage : un arrêt de KGO en pleine écriture ne
// laisse jamais un fichier vide ou tronqué. Le nom du temporaire
// (<nom>.<pid>.<uuid>.tmp) permet au démarrage suivant de le reconnaître.
async function writeJsonAtomic(filePath, value, { trailingNewline = false } = {}) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const temporary = `${filePath}.${process.pid}.${crypto.randomUUID()}.tmp`;
  const text = JSON.stringify(value, null, 2) + (trailingNewline ? "\n" : "");
  try {
    await fs.writeFile(temporary, text, "utf8");
    await fs.rename(temporary, filePath);
  } catch (error) {
    await fs.rm(temporary, { force: true }).catch(() => {});
    throw error;
  }
}

function corruptBackupPath(filePath, now = new Date()) {
  return `${filePath}.corrupt-${now.toISOString().replace(/[:.]/g, "-")}`;
}

// Rend l'objet lu, ou null si le fichier n'existe pas. Un fichier illisible
// (coupure, édition à la main) ou qui n'est pas un objet JSON est mis de côté
// en <nom>.corrupt-<date> avant de rendre null : la prochaine écriture repart
// de zéro sans détruire ce qu'il contenait. Une autre erreur de lecture
// (fichier verrouillé) est levée : l'appelant ne doit alors rien écrire.
async function readJsonPreservingCorrupt(filePath) {
  let raw;
  try {
    raw = await fs.readFile(filePath, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
  let data = null;
  try {
    data = JSON.parse(raw);
  } catch {
    data = null;
  }
  if (data && typeof data === "object" && !Array.isArray(data)) return data;
  const backup = corruptBackupPath(filePath);
  await fs.rename(filePath, backup).catch(() => {});
  console.warn(`Fichier JSON illisible mis de côté : ${backup}`);
  return null;
}

module.exports = {
  readJsonPreservingCorrupt,
  writeJsonAtomic
};
