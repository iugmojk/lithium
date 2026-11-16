// Liens TikTok : validation, téléchargement par yt-dlp, secours par Chrome
// headless (cache disque) et recherche isolée avec son cache.
const crypto = require("crypto");
const { spawn } = require("child_process");
const fs = require("fs/promises");
const fsSync = require("fs");
const path = require("path");
const { getToolStatus, probeVideo, runTool } = require("./encoder");
const jobContext = require("./job-context");
const ytdlp = require("./ytdlp");
const { MAX_TIKTOK_BYTES, SOURCES_DIR } = require("./constants");
const { readJsonBody, sendJson } = require("./http-utils");
const { displayAccountName, normalizeInboxText, sanitizeFileName, sanitizeNamePart } = require("./names");

const CHROME_FALLBACK_TIMEOUT_MS = 45 * 1000;
// yt-dlp affiche sa progression en continu : trois minutes sans rien, il est bloqué.
const YTDLP_IDLE_TIMEOUT_MS = 3 * 60 * 1000;
const TIKTOK_SEARCH_TIMEOUT_MS = 55 * 1000;
const CHROME_FALLBACK_MAX_HTML_BYTES = 24 * 1024 * 1024;

const tiktokSearchRequests = new Map();
const tiktokSearchCache = new Map();

function extractTikTokAccountFromUrl(value) {
  try {
    const parsed = new URL(String(value || ""));
    const match = parsed.pathname.match(/\/@([^/]+)/);
    return match ? decodeURIComponent(match[1]) : "";
  } catch {
    return "";
  }
}

function normalizeTikTokUrl(value) {
  let parsed = null;
  try {
    parsed = new URL(String(value || "").trim());
  } catch {
    const error = new Error("Lien TikTok invalide.");
    error.statusCode = 400;
    throw error;
  }

  const host = parsed.hostname.toLowerCase();
  const isTikTokHost = host === "tiktok.com" || host.endsWith(".tiktok.com");
  if (!["http:", "https:"].includes(parsed.protocol) || !isTikTokHost) {
    const error = new Error("Seuls les liens TikTok sont acceptés ici.");
    error.statusCode = 400;
    throw error;
  }

  parsed.hash = "";
  return parsed.toString();
}

function compactToolError(text) {
  return String(text || "")
    .trim()
    .split(/\r?\n/)
    .slice(-4)
    .join(" ")
    .slice(0, 420);
}

function parseYtdlpProgress(text) {
  const matches = [...String(text || "").matchAll(/\[download\]\s+(\d+(?:\.\d+)?)%/g)];
  if (!matches.length) return null;
  const value = Number(matches[matches.length - 1][1]);
  return Number.isFinite(value) ? value : null;
}

async function findChromeExecutable() {
  const candidates = [
    process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, "Google", "Chrome", "Application", "chrome.exe"),
    process.env["PROGRAMFILES(X86)"] && path.join(process.env["PROGRAMFILES(X86)"], "Google", "Chrome", "Application", "chrome.exe"),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe")
  ].filter(Boolean);

  for (const candidate of candidates) {
    try {
      await fs.access(candidate, fsSync.constants.X_OK);
      return candidate;
    } catch {
      // Try the next standard Chrome location.
    }
  }
  return null;
}

function isTikTokBrowserFallbackError(error) {
  return /unexpected response|unable to extract|challenge|captcha|blocked|forbidden|http error 403/i.test(
    String(error && error.message || "")
  );
}

function parseTikTokPageData(html, sourceUrl) {
  const marker = 'id="__UNIVERSAL_DATA_FOR_REHYDRATION__"';
  const markerIndex = html.indexOf(marker);
  const bodyStart = markerIndex >= 0 ? html.indexOf(">", markerIndex) + 1 : -1;
  const bodyEnd = bodyStart > 0 ? html.indexOf("</script>", bodyStart) : -1;
  if (markerIndex < 0 || bodyStart <= 0 || bodyEnd <= bodyStart) {
    throw new Error("Chrome a ouvert TikTok, mais les données de la vidéo sont absentes.");
  }

  let itemInfo = null;
  try {
    const pageData = JSON.parse(html.slice(bodyStart, bodyEnd));
    itemInfo = pageData.__DEFAULT_SCOPE__?.["webapp.video-detail"]?.itemInfo || null;
  } catch {
    throw new Error("Chrome a ouvert TikTok, mais les données de la vidéo sont illisibles.");
  }

  const item = itemInfo?.itemStruct;
  const hasErrorStatus = itemInfo?.statusCode !== undefined &&
    itemInfo?.statusCode !== null &&
    Number(itemInfo.statusCode) !== 0;
  if (!item || hasErrorStatus || !item.video) {
    throw new Error(itemInfo?.statusMsg || "TikTok n'a pas fourni de vidéo publique à Chrome.");
  }

  const expectedSizes = new Set();
  const addSize = (value) => {
    const size = Number(value);
    if (Number.isFinite(size) && size > 128 * 1024) expectedSizes.add(size);
  };
  addSize(item.video.size);
  for (const entry of item.video.bitrateInfo || []) {
    addSize(entry?.PlayAddr?.DataSize);
  }

  return {
    expectedSizes,
    expectedDuration: Number(item.video.duration) || null,
    metadata: buildTikTokMetadata(sourceUrl, {
      uploader_id: item.author?.uniqueId || item.author?.nickname,
      id: item.id,
      webpage_url: sourceUrl
    })
  };
}

async function listFilesRecursive(rootDir) {
  const files = [];
  const pending = [rootDir];
  while (pending.length) {
    const currentDir = pending.pop();
    let entries = [];
    try {
      entries = await fs.readdir(currentDir, { withFileTypes: true });
    } catch {
      continue;
    }

    for (const entry of entries) {
      const entryPath = path.join(currentDir, entry.name);
      if (entry.isDirectory()) pending.push(entryPath);
      else if (entry.isFile()) files.push(entryPath);
    }
  }
  return files;
}

async function hasMp4Signature(filePath) {
  let handle = null;
  try {
    handle = await fs.open(filePath, "r");
    const header = Buffer.alloc(12);
    const { bytesRead } = await handle.read(header, 0, header.length, 0);
    return bytesRead >= 8 && header.toString("ascii", 4, 8) === "ftyp";
  } catch {
    return false;
  } finally {
    await handle?.close().catch(() => {});
  }
}

async function findCachedTikTokVideos(cacheDir, expectedSizes) {
  const candidates = [];
  for (const filePath of await listFilesRecursive(cacheDir)) {
    try {
      const stat = await fs.stat(filePath);
      if (stat.size < 128 * 1024 || !expectedSizes.has(stat.size)) continue;
      candidates.push({ filePath, size: stat.size });
    } catch {
      // Chrome may remove cache entries while it closes.
    }
  }

  candidates.sort((left, right) => right.size - left.size);
  const validCandidates = [];
  for (const candidate of candidates) {
    if (await hasMp4Signature(candidate.filePath)) validCandidates.push(candidate);
  }
  return validCandidates;
}

function runChromeHeadless(chromePath, args, timeoutMs = CHROME_FALLBACK_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const child = spawn(chromePath, args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });
    const chunks = [];
    let totalBytes = 0;
    let errorOutput = "";
    let timedOut = false;
    // Chrome lance ses propres processus : l'arrêt doit les emporter aussi.
    const stopWatchingAbort = jobContext.killOnAbort([child]);

    const timer = setTimeout(() => {
      timedOut = true;
      jobContext.killProcessTree(child);
    }, timeoutMs);

    child.stdout.on("data", (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > CHROME_FALLBACK_MAX_HTML_BYTES) {
        jobContext.killProcessTree(child);
        return;
      }
      chunks.push(chunk);
    });
    child.stderr.on("data", (chunk) => {
      errorOutput = `${errorOutput}${chunk.toString()}`.slice(-8000);
    });
    child.on("error", (error) => {
      clearTimeout(timer);
      stopWatchingAbort();
      reject(error);
    });
    child.on("close", (code) => {
      clearTimeout(timer);
      stopWatchingAbort();
      if (jobContext.isCancelled()) {
        reject(jobContext.cancelledError());
        return;
      }
      if (timedOut) {
        reject(new Error("Le secours Chrome a dépassé 45 secondes."));
        return;
      }
      if (totalBytes > CHROME_FALLBACK_MAX_HTML_BYTES) {
        reject(new Error("La page TikTok reçue par Chrome est anormalement volumineuse."));
        return;
      }
      if (code !== 0) {
        reject(new Error(compactToolError(errorOutput) || `Chrome a quitté avec le code ${code}.`));
        return;
      }
      resolve(Buffer.concat(chunks).toString("utf8"));
    });
  });
}

function decodeHtmlText(value) {
  return String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([a-f0-9]+);/gi, (_, code) => String.fromCodePoint(parseInt(code, 16)))
    .replace(/&quot;/gi, '"')
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function parseTikTokSearchResults(html, limit = 6) {
  const candidates = [];
  const seen = new Set();
  const anchorPattern = /<a\b[^>]*href="([^"]*\/@[^"<>]+\/video\/\d+[^"<>]*)"[^>]*>([\s\S]*?)<\/a>/gi;
  for (const match of String(html || "").matchAll(anchorPattern)) {
    let url = "";
    try {
      url = normalizeTikTokUrl(new URL(decodeHtmlText(match[1]), "https://www.tiktok.com").toString());
    } catch {
      continue;
    }
    const parsed = new URL(url);
    const pathMatch = parsed.pathname.match(/^\/@([^/]+)\/video\/(\d+)\/?$/i);
    if (!pathMatch || seen.has(url)) continue;
    seen.add(url);
    const creator = `@${decodeURIComponent(pathMatch[1])}`;
    const text = decodeHtmlText(match[2]).slice(0, 300);
    candidates.push({
      id: crypto.createHash("sha256").update(url).digest("hex").slice(0, 20),
      url,
      title: text || `TikTok de ${creator}`,
      creator,
      videoId: pathMatch[2]
    });
    if (candidates.length >= limit) break;
  }
  return candidates;
}

async function searchTikTokWithChrome(query, limit) {
  const chromePath = await findChromeExecutable();
  if (!chromePath) {
    const error = new Error("Chrome est introuvable pour la recherche TikTok isolee.");
    error.statusCode = 503;
    throw error;
  }
  const profileDir = path.join(SOURCES_DIR, `.search-${crypto.randomUUID()}`);
  await fs.mkdir(profileDir, { recursive: true });
  try {
    const html = await runChromeHeadless(chromePath, [
      "--headless=new",
      "--disable-gpu",
      "--disable-extensions",
      "--disable-component-update",
      "--no-first-run",
      "--no-default-browser-check",
      "--mute-audio",
      "--virtual-time-budget=8000",
      `--user-data-dir=${profileDir}`,
      "--dump-dom",
      `https://www.tiktok.com/search?q=${encodeURIComponent(query)}`
    ], TIKTOK_SEARCH_TIMEOUT_MS);
    return parseTikTokSearchResults(html, limit);
  } finally {
    await fs.rm(profileDir, { recursive: true, force: true });
  }
}

async function handleTikTokSearch(req, res) {
  const body = await readJsonBody(req);
  const query = normalizeInboxText(body?.query, 400);
  const limit = Math.max(1, Math.min(8, Number(body?.limit) || 6));
  if (!query) {
    sendJson(res, 400, { ok: false, error: "La requête TikTok est obligatoire." });
    return;
  }
  const cacheKey = `${query.toLocaleLowerCase()}|${limit}`;
  const cached = tiktokSearchCache.get(cacheKey);
  if (cached && Date.now() - cached.createdAt < 15 * 60 * 1000) {
    sendJson(res, 200, { ok: true, query, candidates: cached.candidates, cached: true });
    return;
  }
  if (!tiktokSearchRequests.has(cacheKey)) {
    const request = searchTikTokWithChrome(query, limit).finally(() => {
      tiktokSearchRequests.delete(cacheKey);
    });
    tiktokSearchRequests.set(cacheKey, request);
  }
  const candidates = await tiktokSearchRequests.get(cacheKey);
  tiktokSearchCache.set(cacheKey, { createdAt: Date.now(), candidates });
  if (tiktokSearchCache.size > 20) {
    tiktokSearchCache.delete(tiktokSearchCache.keys().next().value);
  }
  sendJson(res, 200, { ok: true, query, candidates, cached: false });
}

async function downloadTikTokWithChrome(url, jobDir, onProgress) {
  const chromePath = await findChromeExecutable();
  if (!chromePath) {
    throw new Error("Chrome est introuvable pour le secours TikTok.");
  }

  const fallbackDir = path.join(jobDir, ".chrome-fallback");
  const profileDir = path.join(fallbackDir, "profile");
  const cacheDir = path.join(fallbackDir, "cache");
  await fs.rm(fallbackDir, { recursive: true, force: true });
  await fs.mkdir(cacheDir, { recursive: true });

  onProgress({
    stage: "download",
    progress: 7,
    message: "TikTok bloque yt-dlp - secours Chrome"
  });

  try {
    const html = await runChromeHeadless(chromePath, [
      "--headless=new",
      "--disable-gpu",
      "--disable-extensions",
      "--disable-component-update",
      "--no-first-run",
      "--no-default-browser-check",
      "--mute-audio",
      "--autoplay-policy=no-user-gesture-required",
      `--user-data-dir=${profileDir}`,
      `--disk-cache-dir=${cacheDir}`,
      `--disk-cache-size=${MAX_TIKTOK_BYTES}`,
      "--dump-dom",
      url
    ]);

    onProgress({
      stage: "download",
      progress: 13,
      message: "Chrome a chargé la vidéo TikTok"
    });

    const page = parseTikTokPageData(html, url);
    const cachedVideos = await findCachedTikTokVideos(cacheDir, page.expectedSizes);
    if (!cachedVideos.length) {
      throw new Error(
        "Chrome a lu la page, mais le MP4 n'a pas été retrouvé dans son cache " +
        "(vidéo servie par morceaux, probablement trop volumineuse pour tenir en un seul fichier de cache)."
      );
    }

    const videoPath = path.join(jobDir, "tiktok-source.mp4");
    const tools = await getToolStatus();
    let lastError = null;
    for (const cachedVideo of cachedVideos) {
      if (cachedVideo.size > MAX_TIKTOK_BYTES) {
        lastError = new Error("La vidéo TikTok dépasse la limite de 4 GiB.");
        continue;
      }
      await fs.copyFile(cachedVideo.filePath, videoPath);
      const media = await probeVideo(tools.ffprobePath, videoPath).catch(() => null);
      if (media && matchesTikTokDuration(page.expectedDuration, media.duration)) {
        return { videoPath, metadata: { ...page.metadata, acquisition: "chrome-cache", qualityVerified: false } };
      }
      await fs.rm(videoPath, { force: true }).catch(() => {});
      lastError = new Error("Le fichier du cache ne correspond pas à la durée de la vidéo TikTok.");
    }
    throw lastError;
  } finally {
    await fs.rm(fallbackDir, { recursive: true, force: true }).catch(() => {});
  }
}

async function findDownloadedVideo(jobDir) {
  const entries = await fs.readdir(jobDir, { withFileTypes: true });
  const videos = entries
    .filter((entry) => entry.isFile() && /\.(mp4|m4v|mov|webm|mkv)$/i.test(entry.name))
    .map((entry) => path.join(jobDir, entry.name));

  const mp4 = videos.find((filePath) => /\.mp4$/i.test(filePath));
  return mp4 || videos[0] || null;
}

async function findInfoJson(jobDir) {
  let entries = [];
  try {
    entries = await fs.readdir(jobDir, { withFileTypes: true });
  } catch {
    return null;
  }

  const infoFile = entries.find((entry) => entry.isFile() && /\.info\.json$/i.test(entry.name));
  return infoFile ? path.join(jobDir, infoFile.name) : null;
}

async function readTikTokInfo(jobDir) {
  const infoPath = await findInfoJson(jobDir);
  if (!infoPath) return {};
  try {
    return JSON.parse(await fs.readFile(infoPath, "utf8"));
  } catch {
    return {};
  }
}

function buildTikTokMetadata(sourceUrl, info = {}) {
  const accountRaw = info.uploader_id ||
    info.uploader ||
    info.channel_id ||
    info.channel ||
    info.creator ||
    extractTikTokAccountFromUrl(sourceUrl) ||
    "tiktok";
  const accountSlug = sanitizeNamePart(accountRaw, "tiktok");
  const videoId = sanitizeNamePart(info.id || "", "");

  return {
    accountName: displayAccountName(accountSlug),
    accountSlug,
    videoId,
    webpageUrl: info.webpage_url || sourceUrl
  };
}

async function renameTikTokVideo(videoPath, metadata) {
  const ext = path.extname(videoPath).toLowerCase() || ".mp4";
  const targetName = sanitizeFileName(`${metadata.accountSlug || "tiktok"}${ext}`);
  const targetPath = path.join(path.dirname(videoPath), targetName);
  if (path.resolve(videoPath) === path.resolve(targetPath)) return videoPath;

  try {
    await fs.rm(targetPath, { force: true });
    await fs.rename(videoPath, targetPath);
    return targetPath;
  } catch {
    return videoPath;
  }
}

function matchesTikTokDuration(expected, actual) {
  // TikTok's itemStruct.video.duration is an integer number of seconds (often
  // truncated), so the real duration can legitimately sit ~1s above it.
  return !expected || (Number.isFinite(actual) && Math.abs(expected - actual) <= Math.max(1.5, expected * 0.03));
}

function buildTikTokDownloadArgs(outputTemplate, url) {
  return ["--ignore-config", "--no-playlist", "--max-filesize", "4G",
    "--write-info-json", "--windows-filenames", "--restrict-filenames",
    "--no-mtime", "--newline", "--merge-output-format", "mp4",
    "--remux-video", "mp4", "-f", "bv*+ba/b",
    "-S", "res,fps,codec,br", "-o", outputTemplate, url];
}

// Un yt-dlp ancien est la premiere cause d'echec TikTok : le message le dit.
async function withYtdlpHint(error, executable) {
  const info = await ytdlp.getYtdlpVersion(executable).catch(() => null);
  error.message += ytdlp.staleHint(info);
  return error;
}

async function downloadTikTokVideo(url, jobDir, onProgress) {
  const tools = await getToolStatus();
  if (!tools.ytdlp) {
    throw new Error("yt-dlp est introuvable. Configure le chemin yt-dlp.exe pour utiliser les liens TikTok.");
  }

  const outputTemplate = path.join(jobDir, "tiktok-source.%(ext)s");
  const args = buildTikTokDownloadArgs(outputTemplate, url);

  onProgress({
    stage: "download",
    progress: 3,
    tools,
    message: "Connexion à TikTok"
  });

  let chromeDownload = null;
  try {
    let combinedOutput = "";

    function collect(text) {
      combinedOutput += text;
      if (combinedOutput.length > 40000) combinedOutput = combinedOutput.slice(-40000);

      const percent = parseYtdlpProgress(text);
      if (percent !== null) {
        onProgress({
          stage: "download",
          progress: 3 + percent * 0.15,
          message: `Téléchargement TikTok - ${Math.round(percent)}%`
        });
      } else if (/Extracting URL|Downloading webpage|Downloading video/i.test(text)) {
        onProgress({
          stage: "download",
          progress: 6,
          message: "Préparation du MP4 TikTok"
        });
      }
    }

    try {
      await runTool(tools.ytdlpPath, args, {
        idleTimeoutMs: YTDLP_IDLE_TIMEOUT_MS,
        onStdout: collect,
        onStderr: collect
      });
    } catch (error) {
      if (jobContext.isCancelled()) throw jobContext.cancelledError();
      if (error.cancelled || error.timedOut || error.exitCode === undefined) throw error;
      throw new Error(compactToolError(combinedOutput) || `yt-dlp a quitté avec le code ${error.exitCode}.`);
    }
  } catch (error) {
    if (error.cancelled) throw error;
    if (!isTikTokBrowserFallbackError(error)) throw await withYtdlpHint(error, tools.ytdlpPath);
    try {
      chromeDownload = await downloadTikTokWithChrome(url, jobDir, onProgress);
    } catch (chromeError) {
      throw await withYtdlpHint(
        new Error(`TikTok bloque yt-dlp et le secours Chrome a échoué : ${chromeError.message}`),
        tools.ytdlpPath
      );
    }
  }

  let videoPath = chromeDownload?.videoPath || await findDownloadedVideo(jobDir);
  if (!videoPath) {
    throw new Error("La préparation TikTok n'a pas produit de MP4 exploitable.");
  }

  const info = chromeDownload ? null : await readTikTokInfo(jobDir);
  const metadata = chromeDownload?.metadata || { ...buildTikTokMetadata(url, info),
    acquisition: "yt-dlp", selectedFormat: info.format_id || null };
  metadata.media = await probeVideo(tools.ffprobePath, videoPath);
  videoPath = await renameTikTokVideo(videoPath, metadata);

  onProgress({
    stage: "download",
    progress: 19,
    message: `${metadata.accountName} prêt`
  });

  return { videoPath, metadata };
}

module.exports = {
  buildTikTokDownloadArgs,
  downloadTikTokVideo,
  extractTikTokAccountFromUrl,
  findCachedTikTokVideos,
  findChromeExecutable,
  findDownloadedVideo,
  handleTikTokSearch,
  matchesTikTokDuration,
  normalizeTikTokUrl,
  parseTikTokSearchResults,
  runChromeHeadless
};
