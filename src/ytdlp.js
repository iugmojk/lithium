// yt-dlp : version installée et mise à jour par son propre mécanisme (-U).
// TikTok change souvent son site ; un yt-dlp de quelques semaines suffit à casser les liens.
const { runTool } = require("./encoder");

const STALE_DAYS = 30;
const VERSION_PATTERN = /(\d{4})\.(\d{2})\.(\d{2})(?:\.\d+)?/;
let updateInFlight = null;

function parseYtdlpVersion(text, now = new Date()) {
  const match = String(text || "").match(VERSION_PATTERN);
  if (!match) return null;
  const date = `${match[1]}-${match[2]}-${match[3]}`;
  const ageDays = Math.max(0, Math.floor((now.getTime() - Date.parse(`${date}T00:00:00Z`)) / 86400000));
  return { version: match[0], date, ageDays, stale: ageDays > STALE_DAYS };
}

// runTool rejette sur un code non nul : la sortie reste utile pour expliquer le refus.
async function runCollecting(run, executable, args, timeoutMs) {
  try {
    const { stdout, stderr } = await run(executable, args, { timeoutMs });
    return { ok: true, output: `${stdout}\n${stderr}` };
  } catch (error) {
    return { ok: false, output: `${error.stdout || ""}\n${error.stderr || ""}\n${error.message || ""}` };
  }
}

async function getYtdlpVersion(executable, run = runTool) {
  const result = await runCollecting(run, executable, ["--version"], 15000);
  return parseYtdlpVersion(result.output);
}

function explainUpdateError(message) {
  if (/pip|PyPi/i.test(message)) {
    return "yt-dlp a ete installe avec pip : mets-le a jour avec « pip install -U yt-dlp ».";
  }
  if (/Unable to write|Permission denied|administrator|Access is denied/i.test(message)) {
    return "Windows refuse de remplacer yt-dlp.exe dans ce dossier : place-le dans un dossier a toi (Documents, par exemple).";
  }
  if (/Unable to obtain version info|urlopen|getaddrinfo|timed out|Connection/i.test(message)) {
    return "GitHub est injoignable pour verifier la derniere version de yt-dlp.";
  }
  return `Mise a jour de yt-dlp impossible : ${message}`;
}

// Le texte prime sur le code de sortie : selon les versions, une mise à jour réussie
// peut sortir avec un code non nul, et un refus avec 0.
function interpretUpdateOutput(output, exitedOk) {
  const text = String(output || "");
  if (/Updated yt-dlp to/i.test(text)) return { ok: true, status: "updated" };
  if (/is up to date/i.test(text)) return { ok: true, status: "current" };
  const error = text.match(/^ERROR:\s*(.+)$/m);
  if (error || !exitedOk) {
    const message = error ? error[1].trim() : text.trim().split(/\r?\n/).pop() || "erreur inconnue";
    return { ok: false, error: explainUpdateError(message) };
  }
  return { ok: true, status: "current" };
}

async function updateYtdlp(executable, run = runTool) {
  if (updateInFlight) return updateInFlight;
  updateInFlight = (async () => {
    const before = await getYtdlpVersion(executable, run);
    const result = await runCollecting(run, executable, ["-U"], 180000);
    const outcome = interpretUpdateOutput(result.output, result.ok);
    if (!outcome.ok) return { ...outcome, before };
    const after = await getYtdlpVersion(executable, run);
    return { ...outcome, before, after };
  })();
  try {
    return await updateInFlight;
  } finally {
    updateInFlight = null;
  }
}

function staleHint(info) {
  return info?.stale
    ? ` yt-dlp date de ${info.ageDays} jours : mets-le a jour dans Configuration moteur, puis reessaie.`
    : "";
}

module.exports = {
  STALE_DAYS,
  getYtdlpVersion,
  interpretUpdateOutput,
  parseYtdlpVersion,
  staleHint,
  updateYtdlp
};
