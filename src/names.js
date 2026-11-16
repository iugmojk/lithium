// Identifiants reçus dans les adresses, noms de fichiers et textes courts.

function sanitizeFileName(name) {
  const fallback = "input.mp4";
  const cleaned = String(name || fallback)
    .replace(/[^\w.\-]+/g, "_")
    .replace(/^_+/, "")
    .slice(0, 100);
  return cleaned || fallback;
}

function sanitizeNamePart(value, fallback = "tiktok") {
  const cleaned = String(value || fallback)
    .trim()
    .replace(/^@+/, "")
    .replace(/[^\w.\-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64);
  return cleaned || fallback;
}

function displayAccountName(value) {
  const cleaned = sanitizeNamePart(value, "");
  return cleaned ? `@${cleaned}` : "TikTok";
}

function isSafeJobId(jobId) {
  return /^[\w-]+$/.test(String(jobId || ""));
}

function normalizeInboxText(value, maxLength) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, maxLength);
}

module.exports = {
  displayAccountName,
  isSafeJobId,
  normalizeInboxText,
  sanitizeFileName,
  sanitizeNamePart
};
