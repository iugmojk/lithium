const { execFile, spawn } = require("child_process");
const fs = require("fs/promises");
const fsSync = require("fs");
const path = require("path");

const aiWorker = require("./ai-worker");
const jobContext = require("./job-context");
const { readJsonPreservingCorrupt, writeJsonAtomic } = require("./json-file");
const interpolation = require("./interpolation");
const studioTools = require("./studio");
const videoExport = require("./video-export");

const ONE_MIB = 1024 * 1024;
const DEFAULT_SIZE = 640;
const CONFIG_PATH = path.resolve(__dirname, "..", "config.json");
const FFMPEG_TOLERANT_ARGS = ["-max_error_rate", "1", "-err_detect", "ignore_err"];
// Sortie MP4 pour Luma : Luma decode la video une seule fois vers son cache
// Q565, la taille du fichier n'a donc aucune importance. Mesure sur deux clips
// KGO a travers le pipeline Luma : CRF 12 reste a ~3 dB du plafond RGB565 de
// l'ecran, contre ~10 dB de perte pour un GIF gifski. Remesure le 31/10/2026
// sur trois clips (README, « MP4 pour Luma ») : CRF 8 ne gagne que 0,4 a 0,5 dB
// et CRF 4 0,7 a 0,9 dB, pour un fichier 2 a 4 fois plus gros : 12 reste.
const LUMA_MP4_CRF = 12;
// 4:4:4 ne gagne que ~0,5 dB face a une reference RVB complete, et Chrome ne
// lit pas le H.264 4:4:4 : l'apercu <video> de KGO serait casse.
const LUMA_MP4_PIX_FMT = "yuv420p";
const executableCache = new Map();
let toolConfigCache = null;

function execFileText(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    execFile(command, args, { windowsHide: true, ...options }, (error, stdout, stderr) => {
      if (error) {
        error.stdout = stdout;
        error.stderr = stderr;
        reject(error);
        return;
      }
      resolve(String(stdout || "").trim());
    });
  });
}

// Un outil qui n'écrit plus rien (ni progression ni message) pendant ce délai
// est tenu pour bloqué et arrêté : la file ne traite qu'une conversion à la fois,
// un outil figé l'arrêterait pour de bon. KGO_TOOL_IDLE_TIMEOUT_MS le change
// (0 : jamais).
const DEFAULT_TOOL_IDLE_TIMEOUT_MS = 20 * 60 * 1000;

function getToolIdleTimeoutMs() {
  const raw = process.env.KGO_TOOL_IDLE_TIMEOUT_MS;
  if (raw === undefined || raw === "") return DEFAULT_TOOL_IDLE_TIMEOUT_MS;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : DEFAULT_TOOL_IDLE_TIMEOUT_MS;
}

function formatIdleDelay(ms) {
  return ms >= 60000 ? `${Math.round(ms / 60000)} min` : `${Math.max(1, Math.round(ms / 1000))} s`;
}

function idleTimeoutError(command, idleTimeoutMs) {
  const error = new Error(`${path.basename(command)} ne répond plus depuis ${formatIdleDelay(idleTimeoutMs)} : outil arrêté.`);
  error.timedOut = true;
  return error;
}

// Minuterie relancée à chaque sortie de l'outil ; onIdle part si rien ne vient.
function createIdleWatch(idleTimeoutMs, onIdle) {
  if (!idleTimeoutMs) return { touch() {}, stop() {} };
  let timer = null;
  const touch = () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(onIdle, idleTimeoutMs);
    // Le processus de l'outil tient déjà Node en vie : la minuterie seule ne le doit pas.
    timer.unref?.();
  };
  touch();
  return {
    touch,
    stop() {
      if (timer) clearTimeout(timer);
      timer = null;
    }
  };
}

function runTool(command, args, options = {}) {
  return new Promise((resolve, reject) => {
    if (jobContext.isCancelled()) {
      reject(jobContext.cancelledError());
      return;
    }
    const { timeoutMs, idleTimeoutMs = getToolIdleTimeoutMs(), onStdout, onStderr, ...spawnOptions } = options;
    const child = spawn(command, args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"],
      ...spawnOptions
    });

    let stdout = "";
    let stderr = "";
    let settled = false;
    let timeout = null;
    // Annulation de la conversion : l'outil est arrêté et l'erreur l'indique.
    const stopWatchingAbort = jobContext.killOnAbort([child], (error) => finish(reject, error));

    const idle = createIdleWatch(idleTimeoutMs, () => {
      jobContext.killProcessTree(child);
      finish(reject, idleTimeoutError(command, idleTimeoutMs));
    });

    function finish(callback, value) {
      if (settled) return;
      settled = true;
      if (timeout) clearTimeout(timeout);
      idle.stop();
      stopWatchingAbort();
      callback(value);
    }

    if (timeoutMs) {
      timeout = setTimeout(() => {
        jobContext.killProcessTree(child);
        finish(reject, new Error(`${path.basename(command)} timed out after ${timeoutMs}ms`));
      }, timeoutMs);
    }

    child.stdout.on("data", (chunk) => {
      idle.touch();
      stdout += chunk.toString();
      if (stdout.length > 20000) stdout = stdout.slice(-20000);
      if (typeof onStdout === "function") onStdout(chunk.toString());
    });

    child.stderr.on("data", (chunk) => {
      idle.touch();
      stderr += chunk.toString();
      if (stderr.length > 30000) stderr = stderr.slice(-30000);
      if (typeof onStderr === "function") onStderr(chunk.toString());
    });

    child.on("error", (error) => finish(reject, error));
    child.on("close", (code) => {
      if (code === 0) {
        finish(resolve, { stdout, stderr });
        return;
      }

      const error = new Error(`${path.basename(command)} exited with code ${code}`);
      error.exitCode = code;
      error.stdout = stdout;
      error.stderr = stderr;
      finish(reject, error);
    });
  });
}

async function findExecutable(name) {
  if (executableCache.has(name)) return executableCache.get(name);

  const configured = await getConfiguredExecutable(name);
  if (configured) {
    const executable = await validateExecutable(name, configured);
    if (executable) executableCache.set(name, executable);
    return executable;
  }

  for (const envName of getToolEnvNames(name)) {
    if (process.env[envName]) {
      const executable = await validateExecutable(name, process.env[envName]);
      if (executable) executableCache.set(name, executable);
      return executable;
    }
  }

  const bundled = getBundledExecutable(name);
  if (bundled) {
    const executable = await validateExecutable(name, bundled);
    if (executable) {
      executableCache.set(name, executable);
      return executable;
    }
  }

  let executable = null;
  try {
    const output = await execFileText("where.exe", [name]);
    const candidates = output.split(/\r?\n/).filter(Boolean);
    for (const candidate of candidates) {
      if (isKnownGifskiGui(name, candidate)) continue;
      const validCandidate = await validateExecutable(name, candidate);
      if (validCandidate) {
        executable = validCandidate;
        break;
      }
    }
  } catch {
  }

  // A failed lookup is not cached: a transient failure (e.g. a slow spawn
  // under load hitting the validation timeout) would otherwise mark the tool
  // "absent" for the rest of the server's lifetime.
  if (executable) executableCache.set(name, executable);
  return executable;
}

async function getToolConfig() {
  if (toolConfigCache) return toolConfigCache;

  // Un config.json abîmé est mis de côté (config.json.corrupt-<date>) : la
  // sauvegarde suivante ne l'écrase pas sans trace.
  try {
    toolConfigCache = (await readJsonPreservingCorrupt(CONFIG_PATH)) || {};
  } catch {
    return {};
  }
  return toolConfigCache;
}

function clearToolCache() {
  toolConfigCache = null;
  executableCache.clear();
}

function cleanExecutablePath(value) {
  return String(value || "").trim().replace(/^["']|["']$/g, "");
}

function getToolConfigKey(name) {
  if (name === "yt-dlp") return "ytdlpPath";
  if (name === "realesrgan-ncnn-vulkan") return "realesrganPath";
  return `${name}Path`;
}

function getToolEnvNames(name) {
  if (name === "yt-dlp") return ["YTDLP_PATH", "YT_DLP_PATH"];
  if (name === "realesrgan-ncnn-vulkan") return ["REALESRGAN_PATH", "REAL_ESRGAN_PATH"];
  return [`${name.toUpperCase()}_PATH`];
}

function getBundledExecutable(name) {
  if (["ffmpeg", "ffprobe"].includes(name)) return path.resolve(__dirname, "..", "tools", "ffmpeg", `${name}.exe`);
  if (name !== "realesrgan-ncnn-vulkan") return null;
  return path.resolve(__dirname, "..", "tools", "realesrgan", "realesrgan-ncnn-vulkan.exe");
}

async function getConfiguredExecutable(name) {
  const config = await getToolConfig();
  const key = getToolConfigKey(name);
  return typeof config[key] === "string" && config[key].trim() ? cleanExecutablePath(config[key]) : null;
}

function isKnownGifskiGui(name, executable) {
  if (name !== "gifski" || !executable) return false;
  const normalized = path.normalize(executable).toLowerCase();
  return normalized.endsWith("\\program files\\gifski\\gifski.exe") ||
    normalized.endsWith("\\program files (x86)\\gifski\\gifski.exe");
}

async function validateExecutable(name, executable) {
  if (!executable) return null;

  if (name === "gifski") {
    if (isKnownGifskiGui(name, executable)) return null;

    try {
      const result = await runTool(executable, ["--version"], { timeoutMs: 1600 });
      const versionText = `${result.stdout}\n${result.stderr}`;
      return /gifski/i.test(versionText) ? executable : null;
    } catch {
      return null;
    }
  }

  if (name === "yt-dlp") {
    try {
      const result = await runTool(executable, ["--version"], { timeoutMs: 6000 });
      const versionText = `${result.stdout}\n${result.stderr}`;
      return /\d{4}\.\d{2}\.\d{2}/.test(versionText) ? executable : null;
    } catch {
      return null;
    }
  }

  if (name === "realesrgan-ncnn-vulkan") {
    try {
      await fs.access(executable);
      await fs.access(path.join(path.dirname(executable), "models", "realesr-animevideov3-x2.param"));
      return executable;
    } catch {
      return null;
    }
  }

  try { await fs.access(executable); return executable; } catch { return null; }
}

async function validateToolPath(name, executable) {
  const cleaned = cleanExecutablePath(executable);
  if (!cleaned) return { ok: true, path: null };

  if (isKnownGifskiGui(name, cleaned)) {
    return {
      ok: false,
      path: cleaned,
      error: "Cette version de gifski ouvre une fenêtre. Il faut l'exécutable CLI."
    };
  }

  const validPath = await validateExecutable(name, cleaned);
  if (!validPath) {
    return {
      ok: false,
      path: cleaned,
      error: name === "yt-dlp"
        ? "Exécutable yt-dlp non valide ou inaccessible."
        : name === "realesrgan-ncnn-vulkan"
          ? "Real-ESRGAN ou son modèle AnimeVideo-v3 est inaccessible."
          : "Exécutable gifski CLI non valide ou inaccessible."
    };
  }

  return { ok: true, path: validPath };
}

async function getPublicConfig() {
  const config = await getToolConfig();
  return {
    gifskiPath: typeof config.gifskiPath === "string" ? config.gifskiPath : "",
    ytdlpPath: typeof config.ytdlpPath === "string" ? config.ytdlpPath : "",
    realesrganPath: typeof config.realesrganPath === "string" ? config.realesrganPath : ""
  };
}

async function applyToolPathConfig(next, nextConfig, name) {
  const key = getToolConfigKey(name);
  if (!Object.prototype.hasOwnProperty.call(nextConfig, key)) return;

  const toolPath = cleanExecutablePath(nextConfig[key]);
  if (toolPath) {
    const validation = await validateToolPath(name, toolPath);
    if (!validation.ok) {
      const error = new Error(validation.error);
      error.statusCode = 400;
      throw error;
    }
    next[key] = validation.path;
  } else {
    delete next[key];
  }
}

async function savePublicConfig(nextConfig) {
  // Lecture directe, sans le cache ni le repli sur {} de getToolConfig : un
  // config.json verrouillé fait échouer la sauvegarde au lieu d'être écrasé
  // par les seuls chemins d'outils.
  const current = (await readJsonPreservingCorrupt(CONFIG_PATH)) || {};
  const next = { ...current };

  await applyToolPathConfig(next, nextConfig, "gifski");
  await applyToolPathConfig(next, nextConfig, "yt-dlp");
  await applyToolPathConfig(next, nextConfig, "realesrgan-ncnn-vulkan");

  await writeJsonAtomic(CONFIG_PATH, next, { trailingNewline: true });
  clearToolCache();
  return getPublicConfig();
}

async function getToolStatus() {
  const [ffmpeg, ffprobe, gifski, ytdlp, realesrgan, apisr, anisd, rife] = await Promise.all([
    findExecutable("ffmpeg"),
    findExecutable("ffprobe"),
    findExecutable("gifski"),
    findExecutable("yt-dlp"),
    findExecutable("realesrgan-ncnn-vulkan"),
    aiWorker.getApisrStatus(),
    aiWorker.getAnisdStatus(),
    interpolation.getRifeStatus()
  ]);

  return {
    ffmpeg: Boolean(ffmpeg),
    ffmpegPath: ffmpeg,
    ffprobe: Boolean(ffprobe),
    ffprobePath: ffprobe,
    gifski: Boolean(gifski),
    gifskiPath: gifski,
    ytdlp: Boolean(ytdlp),
    ytdlpPath: ytdlp,
    apisr: apisr.ready,
    apisrError: apisr.error || null,
    anisd: anisd.ready,
    anisdError: anisd.error || null,
    realesrgan: Boolean(realesrgan),
    realesrganPath: realesrgan,
    rife: rife.ready,
    rifePath: rife.path
  };
}

async function getDurationSeconds(ffprobePath, inputPath) {
  if (!ffprobePath) return null;

  try {
    const raw = await execFileText(ffprobePath, [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      inputPath
    ]);
    const duration = Number.parseFloat(raw);
    return Number.isFinite(duration) ? duration : null;
  } catch {
    return null;
  }
}

function uniqueNumbers(values) {
  return [...new Set(values.filter((value) => Number.isFinite(value) && value > 0))];
}

const UNLIMITED_TARGET = "unlimited";

// "unlimited" : aucune limite de taille, le meilleur profil est garde tel quel.
function normalizeTargetMiB(value) {
  if (value === UNLIMITED_TARGET) return UNLIMITED_TARGET;
  const targetMiB = Number(value);
  return [32, 60, 100, 200, 250, 300].includes(targetMiB) ? targetMiB : 60;
}

function normalizeOutputFormat(value) {
  return value === "luma-mp4" || value === "video" ? value : "gif";
}

function normalizeEnhancement(value) {
  return ["clean", "anime-ai"].includes(value) ? value : "off";
}

function normalizeOutputSize(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? Math.max(DEFAULT_SIZE, Math.round(parsed)) : DEFAULT_SIZE;
}

function getBaseSettings(options) {
  return {
    maxFps: Math.max(8, Math.min(Number(options.maxFps || 60), 60)),
    targetMiB: normalizeTargetMiB(options.targetMiB),
    priority: options.priority || "quality",
    allowScaleDown: false,
    timing: options.timing || "locked"
  };
}

async function getSourceFps(ffprobePath, inputPath) {
  if (!ffprobePath) return null;

  try {
    const raw = await execFileText(ffprobePath, [
      "-v",
      "error",
      "-select_streams",
      "v:0",
      "-show_entries",
      "stream=avg_frame_rate",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      inputPath
    ]);
    const [numerator, denominator = "1"] = raw.split("/").map(Number);
    const fps = denominator ? numerator / denominator : numerator;
    return Number.isFinite(fps) && fps > 0 ? fps : null;
  } catch {
    return null;
  }
}

function parsePositiveNumber(value, fallback = null) {
  if (value === undefined || value === null || value === "") return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function getTimingOptions(options) {
  const startTime = parsePositiveNumber(options.startTime, 0) || 0;
  const endTime = parsePositiveNumber(options.endTime, null);
  const duration = endTime !== null && endTime > startTime ? endTime - startTime : null;
  return { startTime, endTime, duration };
}

function getFfmpegInputArgs(options) {
  const timing = getTimingOptions(options);
  const args = [];
  if (timing.startTime > 0) args.push("-ss", String(timing.startTime));
  if (timing.duration !== null) args.push("-t", String(timing.duration));
  return args;
}

function getEffectiveDuration(durationSeconds, options) {
  const timing = getTimingOptions(options);
  if (timing.duration !== null) return timing.duration;
  if (durationSeconds !== null && timing.startTime > 0) {
    return Math.max(0, durationSeconds - timing.startTime);
  }
  return durationSeconds;
}

function getCropOptions(options) {
  return {
    zoom: clamp(parsePositiveNumber(options.cropZoom, 1) || 1, 1, 2),
    x: clamp(Number(options.cropX || 0), -100, 100),
    y: clamp(Number(options.cropY || 0), -100, 100)
  };
}

function buildFpsList(maxFps, timing) {
  if (timing === "flexible") {
    const values = [];
    for (let fps = Math.min(maxFps, 60); fps >= 10; fps -= 1) values.push(fps);
    return uniqueNumbers(values).sort((a, b) => b - a);
  }

  const cappedMax = Math.min(maxFps, 60);
  const values = [60, 55, 50, 45, 40, 35, 30, 25, 20, 16, 12, 10];
  return uniqueNumbers(values.filter((fps) => fps <= cappedMax)).sort((a, b) => b - a);
}

function getColorSteps(targetMiB) {
  return targetMiB <= 32
    ? [256, 240, 224, 208, 192, 176, 160, 144, 128, 112, 96, 80, 64, 48]
    : [256, 248, 240, 232, 224, 208, 192, 176, 160, 144, 128, 112, 96, 80, 64];
}

function getQualitySteps(targetMiB) {
  return targetMiB <= 32
    ? [98, 96, 94, 92, 90, 88, 86, 82, 78, 74, 70, 64, 56]
    : [100, 99, 98, 96, 95, 94, 92, 90, 88, 86, 84, 80, 76, 72, 66];
}

function getSizeSteps() {
  return [DEFAULT_SIZE];
}

function getFfmpegWeights(priority) {
  return priority === "smooth"
    ? { fps: 0.52, color: 0.24, size: 0.16, dither: 0.08 }
    : priority === "strict"
      ? { fps: 0.34, color: 0.28, size: 0.30, dither: 0.08 }
      : { fps: 0.38, color: 0.34, size: 0.20, dither: 0.08 };
}

function getGifskiWeights(priority) {
  return priority === "smooth"
    ? { fps: 0.56, quality: 0.28, size: 0.16 }
    : priority === "strict"
      ? { fps: 0.34, quality: 0.28, size: 0.38 }
      : { fps: 0.38, quality: 0.42, size: 0.20 };
}

function scoreFfmpegAttempt(attempt, settings) {
  const fpsScore = attempt.fps / Math.max(settings.maxFps, 1);
  const colorScore = attempt.colors / 256;
  const sizeScore = attempt.size / DEFAULT_SIZE;
  const ditherScore = attempt.dither === "sierra2_4a" ? 1 : attempt.dither?.startsWith("bayer") ? 0.88 : 0.74;
  const weights = getFfmpegWeights(settings.priority);
  return fpsScore * weights.fps +
    colorScore * weights.color +
    sizeScore * weights.size +
    ditherScore * weights.dither;
}

function scoreGifskiAttempt(attempt, settings) {
  const fpsScore = attempt.fps / Math.max(settings.maxFps, 1);
  const qualityScore = attempt.quality / 100;
  const sizeScore = attempt.size / DEFAULT_SIZE;
  const weights = getGifskiWeights(settings.priority);
  return fpsScore * weights.fps +
    qualityScore * weights.quality +
    sizeScore * weights.size;
}

function buildFfmpegAttemptPlan(options) {
  const settings = getBaseSettings(options);
  const { maxFps, targetMiB, allowScaleDown, timing } = settings;
  const fpsBase = buildFpsList(maxFps, timing);
  const colorBase = getColorSteps(targetMiB);
  const sizes = getSizeSteps(allowScaleDown, "ffmpeg");

  const ditherModes = ["sierra2_4a", "bayer:bayer_scale=4", "none"];
  const candidates = [];

  for (const size of sizes) {
    for (const fps of fpsBase) {
      for (const colors of colorBase) {
        for (const dither of ditherModes) {
          const candidate = {
            engine: "ffmpeg",
            fps,
            colors,
            size,
            dither
          };
          candidate.score = scoreFfmpegAttempt(candidate, settings);
          candidates.push(candidate);
        }
      }
    }
  }

  return candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, allowScaleDown ? 84 : 48);
}

function buildGifskiAttemptPlan(options) {
  const settings = getBaseSettings(options);
  const { maxFps, targetMiB, allowScaleDown, timing } = settings;
  const fpsBase = buildFpsList(maxFps, timing);
  const qualityBase = getQualitySteps(targetMiB);
  const sizes = getSizeSteps(allowScaleDown, "gifski");

  const candidates = [];

  for (const size of sizes) {
    for (const fps of fpsBase) {
      for (const quality of qualityBase) {
        const candidate = {
          engine: "gifski",
          fps,
          quality,
          size
        };
        candidate.score = scoreGifskiAttempt(candidate, settings);
        candidates.push(candidate);
      }
    }
  }

  return candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, allowScaleDown ? 64 : 36);
}

function buildAttemptPlan(options, tools) {
  const engine = options.engine || "auto";

  if (engine === "gifski" && !tools.gifski) {
    throw new Error("gifski est introuvable. Passe en mode Auto/FFmpeg ou installe gifski.");
  }

  if (engine === "ffmpeg") {
    return buildFfmpegAttemptPlan(options);
  }

  if (engine === "gifski") {
    return buildGifskiAttemptPlan(options);
  }

  if (tools.gifski) {
    return [
      ...buildGifskiAttemptPlan(options),
      ...buildFfmpegAttemptPlan(options).slice(0, 24)
    ];
  }

  return buildFfmpegAttemptPlan(options);
}

function getEnhancementFilters(mode) {
  if (mode === "clean") {
    return ["hqdn3d=1.0:0.8:3.0:2.0", "unsharp=5:5:0.38:3:3:0.08"];
  }
  return [];
}

// Filigrane de comparaison : texte court, sans caractere special pour FFmpeg.
function normalizeWatermark(value) {
  return String(value || "").replace(/[^\p{L}\p{N} ×·+.\-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 40);
}

const WATERMARK_FONTS = ["segoeuib.ttf", "arialbd.ttf", "arial.ttf"];

// Ajoute a la sortie finale seulement : jamais avant l'IA, qui redessinerait le texte.
function buildWatermarkFilter(value) {
  const text = normalizeWatermark(value);
  if (!text) return null;
  const fontsDir = path.join(process.env.WINDIR || "C:\\Windows", "Fonts");
  const font = WATERMARK_FONTS.map((name) => path.join(fontsDir, name)).find((file) => fsSync.existsSync(file));
  if (!font) throw new Error("Aucune police Windows trouvée pour le filigrane de comparaison.");
  const fontFile = font.replace(/\\/g, "/").replace(/:/g, "\\:");
  return `drawtext=fontfile='${fontFile}':text='${text}':fontsize=h/26:fontcolor=white@0.92:` +
    "borderw=2:bordercolor=black@0.75:x=w*0.03:y=h-th-h*0.03";
}

function withWatermark(filter, options) {
  const watermark = buildWatermarkFilter(options.watermark);
  return watermark ? `${filter},${watermark}` : filter;
}

function buildVideoFilter({ fps, size, fitMode, crop, enhancement = "off" }) {
  const safeSize = normalizeOutputSize(size);
  const fpsFilter = `fps=${fps}`;
  const enhancementFilters = getEnhancementFilters(enhancement);
  if (fitMode === "contain") {
    return [
      fpsFilter,
      ...enhancementFilters,
      `scale=${safeSize}:${safeSize}:force_original_aspect_ratio=decrease:flags=lanczos`,
      `pad=${safeSize}:${safeSize}:(ow-iw)/2:(oh-ih)/2:black`
    ].join(",");
  }

  const safeCrop = crop || { zoom: 1, x: 0, y: 0 };
  const xFactor = ((safeCrop.x + 100) / 200).toFixed(4);
  const yFactor = ((safeCrop.y + 100) / 200).toFixed(4);
  const filters = [
    fpsFilter,
    ...enhancementFilters,
    `scale=${safeSize}:${safeSize}:force_original_aspect_ratio=increase:flags=lanczos`
  ];

  if (safeCrop.zoom > 1) {
    filters.push(`scale=iw*${safeCrop.zoom.toFixed(3)}:ih*${safeCrop.zoom.toFixed(3)}:flags=lanczos`);
  }

  filters.push(`crop=${safeSize}:${safeSize}:(iw-${safeSize})*${xFactor}:(ih-${safeSize})*${yFactor}`);
  return filters.join(",");
}

async function fileSizeBytes(filePath) {
  const stat = await fs.stat(filePath);
  return stat.size;
}

async function hasUsableFile(filePath, minBytes = 1024) {
  try {
    const stat = await fs.stat(filePath);
    return stat.isFile() && stat.size >= minBytes;
  } catch {
    return false;
  }
}

// Lit les lignes out_time_us de -progress et rend la derniere position en secondes.
function progressTimeParser(onTime) {
  return (text) => {
    if (typeof onTime !== "function") return;
    const matches = [...String(text).matchAll(/out_time_us=(\d+)/g)];
    if (matches.length) onTime(Number(matches[matches.length - 1][1]) / 1e6);
  };
}

async function runToolAllowingOutput(command, args, outputPath, options = {}) {
  try {
    return await runTool(command, args, options);
  } catch (error) {
    if (!error.cancelled && outputPath && await hasUsableFile(outputPath)) {
      return {
        stdout: error.stdout || "",
        stderr: error.stderr || error.message || "",
        recovered: true
      };
    }
    throw error;
  }
}

async function encodeWithFfmpeg(ffmpegPath, inputPath, attemptPath, palettePath, attempt, options, onTime) {
  const videoFilter = withWatermark(buildVideoFilter({
    fps: attempt.fps,
    size: attempt.size,
    fitMode: options.fitMode,
    crop: getCropOptions(options),
    enhancement: normalizeEnhancement(options.enhancement)
  }), options);
  const inputArgs = getFfmpegInputArgs(options);

  await runToolAllowingOutput(ffmpegPath, [
    "-hide_banner",
    "-loglevel",
    "warning",
    "-nostats",
    "-progress",
    "pipe:1",
    "-y",
    ...inputArgs,
    ...FFMPEG_TOLERANT_ARGS,
    "-i",
    inputPath,
    "-filter_complex",
    `[0:v]${videoFilter},split[p0][p1];[p0]palettegen=max_colors=${attempt.colors}:reserve_transparent=0:stats_mode=diff[pal];[p1][pal]paletteuse=dither=${attempt.dither}:diff_mode=rectangle`,
    "-loop",
    "0",
    attemptPath
  ], attemptPath, { onStdout: progressTimeParser(onTime) });
}

function runFfmpegToGifski(tools, ffmpegArgs, gifskiArgs, onTime) {
  return new Promise((resolve, reject) => {
    if (jobContext.isCancelled()) {
      reject(jobContext.cancelledError());
      return;
    }
    const ffmpeg = spawn(tools.ffmpegPath, ffmpegArgs, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });
    const gifski = spawn(tools.gifskiPath, gifskiArgs, {
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"]
    });

    let stderr = "";
    const idleTimeoutMs = getToolIdleTimeoutMs();
    const idle = createIdleWatch(idleTimeoutMs, () => {
      jobContext.killProcessTree(ffmpeg);
      jobContext.killProcessTree(gifski);
      reject(idleTimeoutError("ffmpeg -> gifski", idleTimeoutMs));
    });

    function collect(chunk) {
      idle.touch();
      stderr += chunk.toString();
      if (stderr.length > 30000) stderr = stderr.slice(-30000);
    }

    // stdout porte les images : -progress passe par stderr, hors des erreurs gardees.
    const parseTime = progressTimeParser(onTime);
    ffmpeg.stderr.on("data", (chunk) => {
      idle.touch();
      const text = chunk.toString();
      parseTime(text);
      const errors = text.split(/\r?\n/).filter((line) => line && !/^\w+=/.test(line));
      if (errors.length) collect(errors.join("\n") + "\n");
    });
    gifski.stderr.on("data", collect);
    gifski.stdout.on("data", () => {});

    // gifski arrêté (annulation, plantage) pendant que FFmpeg écrit encore : sans
    // ces écoutes, l'EPIPE du tube non géré faisait tomber tout le serveur.
    gifski.stdin.on("error", (error) => collect(`gifski stdin: ${error.code || error.message}\n`));
    ffmpeg.stdout.on("error", (error) => collect(`ffmpeg stdout: ${error.code || error.message}\n`));
    ffmpeg.stdout.pipe(gifski.stdin);

    // Outil introuvable ou impossible à lancer : la minuterie d'inactivité doit
    // tomber aussi, sinon elle garde le processus vivant et tire plus tard.
    const failToStart = (error) => {
      idle.stop();
      stopWatchingAbort();
      jobContext.killProcessTree(ffmpeg);
      jobContext.killProcessTree(gifski);
      reject(error);
    };
    ffmpeg.on("error", failToStart);
    gifski.on("error", failToStart);

    // Un processus tué se ferme avec le code null : la fin se suit par drapeaux.
    const closed = { ffmpeg: false, gifski: false };
    const codes = { ffmpeg: null, gifski: null };
    const stopWatchingAbort = jobContext.killOnAbort([ffmpeg, gifski], reject);

    function maybeDone() {
      if (!closed.ffmpeg || !closed.gifski) return;
      idle.stop();
      stopWatchingAbort();
      if (jobContext.isCancelled()) {
        reject(jobContext.cancelledError());
        return;
      }
      if (codes.ffmpeg === 0 && codes.gifski === 0) {
        resolve({ stderr });
        return;
      }
      const error = new Error(`Pipeline ffmpeg -> gifski failed`);
      error.stderr = stderr;
      reject(error);
    }

    ffmpeg.on("close", (code) => {
      closed.ffmpeg = true;
      codes.ffmpeg = code;
      maybeDone();
    });
    gifski.on("close", (code) => {
      closed.gifski = true;
      codes.gifski = code;
      // Plus personne ne lit les images : FFmpeg resterait bloqué sur son écriture.
      if (!closed.ffmpeg && ffmpeg.exitCode === null && ffmpeg.signalCode === null) {
        ffmpeg.stdout.unpipe(gifski.stdin);
        ffmpeg.stdout.resume();
        try {
          ffmpeg.kill();
        } catch {
          // Déjà terminé.
        }
      }
      maybeDone();
    });
  });
}

async function encodeWithGifski(tools, inputPath, attemptPath, preparedVideoPath, attempt, options, onTime) {
  const outputSize = normalizeOutputSize(attempt.size);
  const videoFilter = withWatermark(buildVideoFilter({
    fps: attempt.fps,
    size: outputSize,
    fitMode: options.fitMode,
    crop: getCropOptions(options),
    enhancement: normalizeEnhancement(options.enhancement)
  }), options);
  const inputArgs = getFfmpegInputArgs(options);

  const ffmpegArgs = [
    "-hide_banner",
    "-loglevel",
    "warning",
    "-nostats",
    "-progress",
    "pipe:2",
    "-y",
    ...inputArgs,
    ...FFMPEG_TOLERANT_ARGS,
    "-i",
    inputPath,
    "-vf",
    videoFilter,
    "-an",
    "-pix_fmt",
    "yuv420p",
    "-f",
    "yuv4mpegpipe",
    "-"
  ];

  const gifskiArgs = [
    "--fps",
    String(attempt.fps),
    "--quality",
    String(attempt.quality),
    "--width",
    String(outputSize),
    "--height",
    String(outputSize),
    "--output",
    attemptPath,
    "-"
  ];

  try {
    await runFfmpegToGifski(tools, ffmpegArgs, gifskiArgs, onTime);
  } catch (error) {
    if (error.cancelled || !(await hasUsableFile(attemptPath))) throw error;
  }
  await fixGifskiCadence(attemptPath, attempt.fps);
}

// Positions des délais (centièmes de seconde, 2 octets) des extensions de
// contrôle graphique d'un GIF, en suivant ses blocs plutôt qu'en cherchant des
// octets qui pourraient aussi apparaître dans les images compressées.
function findGifDelayOffsets(buffer) {
  const offsets = [];
  const skipColorTable = (position, packed) => position + ((packed & 0x80) ? 3 * (2 << (packed & 0x07)) : 0);
  const skipSubBlocks = (position) => {
    while (position < buffer.length && buffer[position] !== 0) position += buffer[position] + 1;
    return position + 1;
  };
  if (buffer.length < 13 || buffer.toString("ascii", 0, 3) !== "GIF") return null;
  let position = skipColorTable(13, buffer[10]);
  while (position < buffer.length) {
    const block = buffer[position];
    if (block === 0x3B) return offsets;
    if (block === 0x21) {
      if (buffer[position + 1] === 0xF9 && buffer[position + 2] === 0x04) offsets.push(position + 4);
      position = skipSubBlocks(position + 2);
    } else if (block === 0x2C) {
      position = skipColorTable(position + 10, buffer[position + 9]);
      position = skipSubBlocks(position + 1);
    } else {
      return null;
    }
  }
  return null;
}

function readGifDelays(buffer) {
  const offsets = findGifDelayOffsets(buffer);
  return offsets ? offsets.map((offset) => buffer.readUInt16LE(offset)) : null;
}

// gifski relève tout délai sous 20 ms à 20 ms : au-dessus de 50 FPS, ses GIF se
// jouent trop lentement (60 FPS -> 50 FPS, 20 % de trop). Quand chaque image a
// gardé ses 20 ms, on remet la timeline exacte, comme FFmpeg : 20, 10, 20 ms...
// Luma accepte les délais de 10 ms. Tout autre cas (images fusionnées, délais
// déjà variés au milieu) est laissé tel quel.
function retimeClampedGif(buffer, fps) {
  if (!(fps > 50)) return null;
  const offsets = findGifDelayOffsets(buffer);
  if (!offsets || offsets.length < 2) return null;
  const delays = offsets.map((offset) => buffer.readUInt16LE(offset));
  // gifski allonge parfois la première ou la dernière image à 30 ms.
  const edge = (delay) => delay === 2 || delay === 3;
  if (!edge(delays[0]) || !edge(delays.at(-1)) || delays.slice(1, -1).some((delay) => delay !== 2)) {
    return null;
  }
  const output = Buffer.from(buffer);
  offsets.forEach((offset, index) => {
    const delay = Math.round((index + 1) * 100 / fps) - Math.round(index * 100 / fps);
    output.writeUInt16LE(delay, offset);
  });
  return output;
}

async function fixGifskiCadence(gifPath, fps) {
  const retimed = retimeClampedGif(await fs.readFile(gifPath), Number(fps));
  if (retimed) await fs.writeFile(gifPath, retimed);
}

async function probeVideo(ffprobePath, inputPath) {
  const data = JSON.parse(await execFileText(ffprobePath, ["-v", "error", "-show_streams", "-show_format", "-of", "json", inputPath], { timeout: 30000, maxBuffer: 2 * 1024 * 1024 }));
  const video = data.streams?.find(stream => stream.codec_type === "video");
  if (!video || !video.width || !video.height) throw new Error("Aucune piste vidéo exploitable.");
  return { width: video.width, height: video.height, codec: video.codec_name,
    duration: Number(data.format?.duration || video.duration) || null,
    frameRate: video.avg_frame_rate, hasAudio: data.streams.some(stream => stream.codec_type === "audio") };
}

function buildNativeAnimeFilter(options, fps) {
  // Restore native pixels: never shrink to the screen size before inference.
  const filters = [`fps=${fps}`, "scale=round(iw*sar):ih", "setsar=1", "format=rgb24"];
  if (options.fitMode !== "contain") {
    const crop = getCropOptions(options);
    const side = `floor(min(iw\\,ih)/${crop.zoom.toFixed(3)})`;
    filters.push(`crop=${side}:${side}:(iw-ow)*${((crop.x + 100) / 200).toFixed(4)}:(ih-oh)*${((crop.y + 100) / 200).toFixed(4)}:exact=1`);
  }
  return filters.join(",");
}

async function prepareAnimeEnhancedSource(tools, inputPath, jobDir, options, onProgress) {
  const aiModel = aiWorker.normalizeAiModel(options.aiModel);
  if (aiModel === "apisr" && !tools.apisr) throw new Error("APISR CUDA est indisponible. Vérifie tools/ai-runtime.");
  if (aiModel === "anisd" && !tools.anisd) throw new Error("AniSD TensorRT est indisponible. Vérifie tools/anisd et tools/ai-runtime.");
  if (aiModel === "realesrgan" && (!tools.realesrgan || !tools.realesrganPath)) {
    throw new Error("Real-ESRGAN est requis pour le mode IA Anime.");
  }

  const workDir = path.join(jobDir, "enhancement");
  const inputFramesDir = path.join(workDir, "input");
  const outputFramesDir = path.join(workDir, "output");
  const enhancedPath = path.join(workDir, "anime-enhanced.mkv");
  await fs.rm(workDir, { recursive: true, force: true });
  await fs.mkdir(inputFramesDir, { recursive: true });
  await fs.mkdir(outputFramesDir, { recursive: true });

  const sourceFps = await getSourceFps(tools.ffprobePath, inputPath);
  const maxFps = Math.max(10, Math.min(Number(options.maxFps || 60), 60));
  const processingFps = Math.max(10, Math.min(maxFps, sourceFps || maxFps));
  const roundedFps = Number(processingFps.toFixed(3));
  const framePattern = path.join(inputFramesDir, "frame-%08d.png");
  const enhancedPattern = path.join(outputFramesDir, "frame-%08d.png");
  const extractionFilter = buildNativeAnimeFilter(options, roundedFps);

  try {
    onProgress({
      stage: "enhance",
      progress: 4,
      message: `Préparation des images pour l'IA Anime à ${roundedFps} FPS`
    });

    await runTool(tools.ffmpegPath, [
      "-hide_banner",
      "-loglevel",
      "warning",
      "-y",
      ...getFfmpegInputArgs(options),
      ...FFMPEG_TOLERANT_ARGS,
      "-i",
      inputPath,
      "-vf",
      extractionFilter,
      framePattern
    ]);

    const inputFrames = (await fs.readdir(inputFramesDir)).filter((name) => name.endsWith(".png"));
    if (!inputFrames.length) throw new Error("Aucune image n'a pu être extraite pour l'IA.");

    onProgress({
      stage: "enhance",
      progress: 5,
      message: `IA Anime: reconstruction de ${inputFrames.length} images`
    });

    if (aiModel === "apisr") {
      await runTool(aiWorker.pythonPath, ["-B", aiWorker.scriptPath, "--input", inputFramesDir, "--output", outputFramesDir, "--batch", "2"], { onStdout: aiWorker.progressParser(onProgress) });
    } else if (aiModel === "anisd") {
      await runTool(aiWorker.pythonPath, ["-B", aiWorker.anisdScriptPath, "--input", inputFramesDir, "--output", outputFramesDir], { onStdout: aiWorker.progressParser(onProgress, "AniSD") });
    } else {
    const modelDir = path.join(path.dirname(tools.realesrganPath), "models");
    let lastReportedPercent = -10;
    await runTool(tools.realesrganPath, [
      "-i",
      inputFramesDir,
      "-o",
      outputFramesDir,
      "-n",
      "realesr-animevideov3",
      "-s",
      "2",
      "-m",
      modelDir,
      "-j",
      "4:2:4",
      "-f",
      "png"
    ], {
      cwd: path.dirname(tools.realesrganPath),
      onStderr: (text) => {
        const matches = [...String(text).matchAll(/(\d+(?:\.\d+)?)%/g)];
        const percent = matches.length ? Math.floor(Number(matches[matches.length - 1][1])) : null;
        if (percent === null || percent < lastReportedPercent + 5) return;
        lastReportedPercent = percent;
        onProgress({
          stage: "enhance",
          progress: Math.min(30, 5 + Math.round(percent * 0.25)),
          message: `IA Anime: ${percent}% de ${inputFrames.length} images`
        });
      }
    });

    }
    const outputFrames = (await fs.readdir(outputFramesDir)).filter((name) => name.endsWith(".png"));
    if (outputFrames.length !== inputFrames.length || inputFrames.some(name => !outputFrames.includes(name))) {
      throw new Error(`L'IA a produit ${outputFrames.length}/${inputFrames.length} images.`);
    }

    onProgress({
      stage: "enhance",
      progress: 31,
      message: "Assemblage de la source améliorée"
    });

    await runTool(tools.ffmpegPath, [
      "-hide_banner",
      "-loglevel",
      "warning",
      "-y",
      "-framerate",
      String(roundedFps),
      "-i",
      enhancedPattern,
      "-vf",
      buildVideoFilter({ fps: roundedFps, size: DEFAULT_SIZE,
        fitMode: options.fitMode === "contain" ? "contain" : "cover",
        crop: { zoom: 1, x: 0, y: 0 } }),
      "-an",
      "-c:v",
      "ffv1",
      "-level",
      "3",
      "-pix_fmt",
      "gbrp",
      enhancedPath
    ]);

    await fs.rm(inputFramesDir, { recursive: true, force: true });
    await fs.rm(outputFramesDir, { recursive: true, force: true });
    return {
      inputPath: enhancedPath,
      options: {
        ...options,
        startTime: "",
        endTime: "",
        cropZoom: "1",
        cropX: "0",
        cropY: "0",
        fitMode: "cover",
        enhancement: "off"
      }
    };
  } catch (error) {
    await fs.rm(workDir, { recursive: true, force: true });
    if (error.cancelled) throw error;
    throw new Error(`Amélioration IA Anime impossible: ${compactError(error)}`);
  }
}

// Fluidification RIFE, apres l'IA (moins d'images a agrandir) ou sur la source.
// Voir interpolation.js pour le traitement des doublons, des poses et des plans.
async function prepareInterpolatedSource(tools, inputPath, jobDir, options, onProgress, progress = { start: 4, end: 30 }) {
  if (!tools.rife) throw new Error("RIFE est introuvable dans tools/rife.");
  const workDir = path.join(jobDir, "interpolation");
  const inputFramesDir = path.join(workDir, "input");
  const rifeFramesDir = path.join(workDir, "rife");
  const outputFramesDir = path.join(workDir, "output");
  const interpolatedPath = path.join(workDir, "interpolated.mkv");
  await fs.rm(workDir, { recursive: true, force: true });
  await Promise.all([inputFramesDir, rifeFramesDir, outputFramesDir].map((dir) => fs.mkdir(dir, { recursive: true })));

  // Le format d'origine d'une video ne doit pas etre recadre en carre ici.
  const keepFrame = options.outputFormat === "video" && options.videoFrame === "original";
  const sourceFps = Math.min(120, (await getSourceFps(tools.ffprobePath, inputPath)) || 30);
  const targetFps = Math.max(10, Math.min(60, Number(options.maxFps) || 60));
  const span = progress.end - progress.start;

  try {
    onProgress({ stage: "interpolate", progress: progress.start, message: "Fluidification : recherche des images en double" });
    await runTool(tools.ffmpegPath, [
      "-hide_banner", "-loglevel", "warning", "-y",
      ...getFfmpegInputArgs(options),
      ...FFMPEG_TOLERANT_ARGS,
      "-i", inputPath,
      "-vf", `${buildNativeAnimeFilter(keepFrame ? { ...options, fitMode: "contain" } : options, sourceFps)},${interpolation.buildDedupeFilter()}`,
      "-fps_mode", "passthrough",
      "-frame_pts", "1",
      path.join("input", "frame-%08d.png")
    ], { cwd: workDir });

    const kept = interpolation.parseSceneScores(await fs.readFile(path.join(workDir, interpolation.SCORES_FILE), "utf8"));
    if (!kept.length) throw new Error("Aucune image n'a pu être extraite pour la fluidification.");
    const durationSeconds = getEffectiveDuration(await getDurationSeconds(tools.ffprobePath, inputPath), options);
    const plan = interpolation.planInterpolation({
      kept,
      sourceFps,
      totalFrames: durationSeconds ? Math.round(durationSeconds * sourceFps) : 0,
      targetFps
    });

    if (plan.needsRife) {
      onProgress({
        stage: "interpolate",
        progress: progress.start + span * 0.1,
        message: `Fluidification RIFE : ${kept.length} dessins vers ${targetFps} FPS`
      });
      let done = 0;
      let lastReported = 0;
      await runTool(tools.rifePath, [
        "-v",
        "-i", inputFramesDir,
        "-o", rifeFramesDir,
        "-n", String(plan.rifeFrameCount),
        "-m", interpolation.RIFE_MODEL_DIR,
        "-f", "%08d.png"
      ], {
        cwd: path.dirname(tools.rifePath),
        onStderr: (text) => {
          done += (String(text).match(/ done/g) || []).length;
          const percent = Math.floor(done / plan.rifeFrameCount * 100);
          if (percent < lastReported + 10) return;
          lastReported = percent;
          onProgress({
            stage: "interpolate",
            progress: progress.start + span * (0.1 + 0.75 * percent / 100),
            message: `Fluidification RIFE : ${percent}%`
          });
        }
      });
    }

    // Sequence finale numerotee : liens vers les dessins d'origine ou les images RIFE.
    await Promise.all(plan.frames.map((frame, index) => {
      const from = frame.rife
        ? path.join(rifeFramesDir, interpolation.rifeFrameName(frame.rife))
        : path.join(inputFramesDir, interpolation.sourceFrameName(frame.source));
      const to = path.join(outputFramesDir, interpolation.sourceFrameName(index + 1));
      return fs.link(from, to).catch(() => fs.copyFile(from, to));
    }));

    onProgress({ stage: "interpolate", progress: progress.end, message: "Assemblage de la source fluidifiée" });
    await runTool(tools.ffmpegPath, [
      "-hide_banner", "-loglevel", "warning", "-y",
      "-framerate", String(targetFps),
      "-start_number", "1",
      "-i", path.join(outputFramesDir, "frame-%08d.png"),
      "-an",
      "-c:v", "ffv1",
      "-level", "3",
      "-pix_fmt", "gbrp",
      interpolatedPath
    ]);

    await Promise.all([inputFramesDir, rifeFramesDir, outputFramesDir].map((dir) => fs.rm(dir, { recursive: true, force: true })));
    return {
      inputPath: interpolatedPath,
      options: {
        ...options,
        startTime: "",
        endTime: "",
        ...(keepFrame ? {} : { cropZoom: "1", cropX: "0", cropY: "0" }),
        maxFps: String(targetFps),
        interpolation: "off"
      }
    };
  } catch (error) {
    await fs.rm(workDir, { recursive: true, force: true });
    if (error.cancelled) throw error;
    throw new Error(`Fluidification RIFE impossible: ${compactError(error)}`);
  }
}

// Source de travail d'une conversion : IA Anime, puis fluidification, chacune en
// option. Les deux ne gardent que les images : le son ne les traverse pas.
async function prepareWorkingSource(tools, inputPath, jobDir, options, onProgress) {
  let working = { inputPath, options, framesOnly: false };
  if (normalizeEnhancement(options.enhancement) === "anime-ai") {
    const prepared = await prepareAnimeEnhancedSource(tools, inputPath, jobDir, options, onProgress);
    working = { ...prepared, framesOnly: true };
  }
  if (interpolation.normalizeInterpolation(options.interpolation) === "rife") {
    const range = working.framesOnly ? { start: 31, end: 33 } : { start: 4, end: 30 };
    const prepared = await prepareInterpolatedSource(tools, working.inputPath, jobDir, working.options, onProgress, range);
    working = { ...prepared, framesOnly: true };
  }
  return working;
}

function compactError(error) {
  const lines = String(error.stderr || error.message || "Erreur inconnue")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const usefulLines = lines.filter((line) => !/Duped color/i.test(line));
  const text = (usefulLines.length ? usefulLines : lines)
    .slice(-5)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > 360 ? `...${text.slice(-360)}` : text;
}

function formatAttemptLabel(attempt) {
  if (attempt.engine === "gifski") {
    return `gifski ${attempt.size}px, ${attempt.fps} FPS, qualité ${attempt.quality}`;
  }

  return `FFmpeg ${attempt.size}px, ${attempt.fps} FPS, ${attempt.colors} couleurs`;
}

function attemptKey(attempt) {
  return [
    attempt.engine,
    attempt.fps,
    attempt.size,
    attempt.colors || "",
    attempt.quality || "",
    attempt.dither || ""
  ].join("|");
}

function nearestLowerSteps(steps, current, estimate, limit = 3) {
  return steps
    .filter((value) => value < current)
    .sort((a, b) => Math.abs(a - estimate) - Math.abs(b - estimate) || b - a)
    .slice(0, limit);
}

function nearestHigherSteps(steps, current, estimate, limit = 3) {
  return steps
    .filter((value) => value > current)
    .sort((a, b) => Math.abs(a - estimate) - Math.abs(b - estimate) || a - b)
    .slice(0, limit);
}

function addRefinement(refinements, existingKeys, attempt, patch, settings, reason) {
  const refined = {
    ...attempt,
    ...patch,
    refined: true,
    reason
  };
  refined.score = refined.engine === "gifski"
    ? scoreGifskiAttempt(refined, settings)
    : scoreFfmpegAttempt(refined, settings);
  const key = attemptKey(refined);
  if (existingKeys.has(key)) return;
  refinements.push(refined);
  existingKeys.add(key);
}

function buildRefinementAttempts(attempt, bytes, targetBytes, options, attemptedKeys) {
  const settings = getBaseSettings(options);
  const ratio = bytes / targetBytes;
  const existingKeys = new Set(attemptedKeys);
  const refinements = [];
  const colorSteps = getColorSteps(settings.targetMiB);
  const qualitySteps = getQualitySteps(settings.targetMiB);
  const sizeSteps = getSizeSteps(settings.allowScaleDown, attempt.engine);

  if (ratio > 1) {
    if (attempt.engine === "ffmpeg") {
      const estimatedColors = Math.max(48, Math.round(attempt.colors / Math.pow(ratio, 0.88)));
      for (const colors of nearestLowerSteps(colorSteps, attempt.colors, estimatedColors, 3)) {
        addRefinement(refinements, existingKeys, attempt, { colors }, settings, "colors-down");
      }

      if (attempt.dither === "sierra2_4a") {
        addRefinement(refinements, existingKeys, attempt, { dither: "bayer:bayer_scale=4" }, settings, "dither-down");
      } else if (attempt.dither?.startsWith("bayer")) {
        addRefinement(refinements, existingKeys, attempt, { dither: "none" }, settings, "dither-down");
      }
    } else {
      const estimatedQuality = Math.max(40, Math.round(attempt.quality / Math.pow(ratio, 0.92)));
      for (const quality of nearestLowerSteps(qualitySteps, attempt.quality, estimatedQuality, 3)) {
        addRefinement(refinements, existingKeys, attempt, { quality }, settings, "quality-down");
      }
    }

    if (attempt.fps > 10) {
      const rawFps = attempt.fps * (targetBytes / bytes);
      const estimatedFps = Math.max(10, Math.min(attempt.fps - 1, Math.floor(rawFps)));
      const fpsCandidates = uniqueNumbers([
        Math.ceil(rawFps),
        estimatedFps,
        estimatedFps - 1,
        Math.floor((attempt.fps + estimatedFps) / 2)
      ])
        .filter((fps) => fps >= 10 && fps < attempt.fps)
        .sort((a, b) => b - a)
        .slice(0, 3);

      for (const fps of fpsCandidates) {
        addRefinement(refinements, existingKeys, attempt, { fps }, settings, "fps-down");
      }
    }

    return refinements.slice(0, 5);
  }

  const fillRatio = ratio;
  if (fillRatio >= getTargetFill(settings.priority)) return [];

  function addFpsUp() {
    if (attempt.fps >= settings.maxFps) return;
    const rawFps = attempt.fps * (targetBytes / Math.max(bytes, 1));
    const fpsCandidates = uniqueNumbers([
      Math.floor(rawFps),
      Math.ceil(rawFps),
      Math.ceil((attempt.fps + Math.min(settings.maxFps, Math.floor(rawFps))) / 2),
      attempt.fps + 1
    ])
      .filter((fps) => fps > attempt.fps && fps <= settings.maxFps)
      .sort((a, b) => Math.abs(a - rawFps) - Math.abs(b - rawFps) || b - a)
      .slice(0, 3);

    for (const fps of fpsCandidates) {
      addRefinement(refinements, existingKeys, attempt, { fps }, settings, "fps-up");
    }
  }

  function addVisualQualityUp() {
    if (attempt.engine === "ffmpeg") {
      const estimatedColors = Math.min(256, Math.round(attempt.colors * Math.pow(targetBytes / Math.max(bytes, 1), 0.74)));
      for (const colors of nearestHigherSteps(colorSteps, attempt.colors, estimatedColors, 3)) {
        addRefinement(refinements, existingKeys, attempt, { colors }, settings, "colors-up");
      }

      if (attempt.dither !== "sierra2_4a") {
        addRefinement(refinements, existingKeys, attempt, { dither: "sierra2_4a" }, settings, "dither-up");
      }
    } else {
      const estimatedQuality = Math.min(100, Math.round(attempt.quality * Math.pow(targetBytes / Math.max(bytes, 1), 0.7)));
      for (const quality of nearestHigherSteps(qualitySteps, attempt.quality, estimatedQuality, 3)) {
        addRefinement(refinements, existingKeys, attempt, { quality }, settings, "quality-up");
      }
    }
  }

  function addSizeUp() {
    const estimatedSize = Math.min(DEFAULT_SIZE, Math.round(attempt.size * Math.sqrt(targetBytes / Math.max(bytes, 1))));
    for (const size of nearestHigherSteps(sizeSteps, attempt.size, estimatedSize, 2)) {
      addRefinement(refinements, existingKeys, attempt, { size }, settings, "size-up");
    }
  }

  const upgradeOrder = settings.priority === "smooth"
    ? [addFpsUp, addVisualQualityUp, addSizeUp]
    : [addVisualQualityUp, addSizeUp, addFpsUp];

  for (const addUpgrades of upgradeOrder) {
    addUpgrades();
  }

  return refinements.slice(0, 6);
}

function getTargetFill(priority) {
  return priority === "strict" ? 0.97 : 0.985;
}

function aiModelNamePart(aiModel) {
  return aiModel === "apisr" || aiModel === "anisd" ? aiModel : "ia-anime";
}

function sanitizeOutputBaseName(value) {
  const cleaned = String(value || "kraken")
    .replace(/[^\w.\-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 100);
  return cleaned || "kraken";
}

function buildFinalOutputName(inputPath, options, selected, ok) {
  const base = sanitizeOutputBaseName(options.outputBaseName || path.parse(inputPath).name || "kraken");
  const targetMiB = normalizeTargetMiB(options.targetMiB || selected.targetMiB);
  const fpsPart = selected.fps ? `${selected.fps}fps` : "autofps";
  const enhancementPart = selected.enhancement === "anime-ai"
    ? `${aiModelNamePart(selected.aiModel)}-`
    : selected.enhancement === "clean"
      ? "nettoye-"
      : "";
  const statusPart = ok ? "kraken" : "kraken-trop-lourd";
  const targetPart = targetMiB === UNLIMITED_TARGET ? "illimite" : `${targetMiB}MiB`;
  return `${base}-${targetPart}-${fpsPart}-${enhancementPart}${statusPart}.gif`;
}

function successfulCandidateScore(candidate, targetBytes) {
  const fill = Math.min(candidate.entry.bytes / targetBytes, 1);
  return (candidate.entry.score || 0) + fill * 0.16;
}

function shouldReplaceSuccess(current, next, targetBytes) {
  if (!current) return true;
  const currentScore = successfulCandidateScore(current, targetBytes);
  const nextScore = successfulCandidateScore(next, targetBytes);
  return nextScore > currentScore + 0.002;
}

function getLumaMp4Fps(options, sourceFps) {
  // Jamais au-dessus de la source : dupliquer des images alourdirait le cache
  // Luma sans rien montrer de plus. 60 FPS est le plafond du worker Kraken.
  const maxFps = Math.max(10, Math.min(Number(options.maxFps || 60), 60));
  return Number(Math.max(10, Math.min(maxFps, sourceFps || maxFps)).toFixed(3));
}

function buildLumaMp4Args({ inputArgs = [], inputPath, videoFilter, outputPath }) {
  return [
    "-hide_banner",
    "-loglevel",
    "warning",
    "-nostats",
    "-progress",
    "pipe:1",
    "-y",
    ...inputArgs,
    ...FFMPEG_TOLERANT_ARGS,
    "-i",
    inputPath,
    "-vf",
    videoFilter,
    "-an",
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    String(LUMA_MP4_CRF),
    "-pix_fmt",
    LUMA_MP4_PIX_FMT,
    "-movflags",
    "+faststart",
    outputPath
  ];
}

function buildLumaMp4OutputName(inputPath, options, selected) {
  const base = sanitizeOutputBaseName(options.outputBaseName || path.parse(inputPath).name || "kraken");
  const enhancementPart = selected.enhancement === "anime-ai"
    ? `${aiModelNamePart(selected.aiModel)}-`
    : selected.enhancement === "clean"
      ? "nettoye-"
      : "";
  return `${base}-luma-${Math.round(selected.fps)}fps-${enhancementPart}h264.mp4`;
}

async function encodeLumaMp4(inputPath, jobDir, options = {}) {
  const onProgress = typeof options.onProgress === "function" ? options.onProgress : () => {};
  const tools = await getToolStatus();
  if (!tools.ffmpeg) {
    throw new Error("FFmpeg est introuvable. Installe FFmpeg et vérifie qu'il est disponible dans le PATH Windows.");
  }

  const enhancement = normalizeEnhancement(options.enhancement);
  const outputDir = path.join(jobDir, "output");
  await fs.mkdir(outputDir, { recursive: true });
  onProgress({ stage: "analyse", progress: 3, message: "Analyse de la vidéo" });

  const sourceDurationSeconds = await getDurationSeconds(tools.ffprobePath, inputPath);
  const durationSeconds = getEffectiveDuration(sourceDurationSeconds, options);

  const working = await prepareWorkingSource(tools, inputPath, jobDir,
    { ...options, maxFps: options.maxFps || 60, enhancement }, onProgress);
  const workingInputPath = working.inputPath;
  const workingOptions = working.options;

  const fps = getLumaMp4Fps(workingOptions, await getSourceFps(tools.ffprobePath, workingInputPath));
  const progressStart = working.framesOnly ? 34 : 8;
  onProgress({
    stage: "x264",
    progress: progressStart,
    currentAttempt: 1,
    totalAttempts: 1,
    durationSeconds,
    message: `Encodage H.264 pour Luma à ${Math.round(fps)} FPS`
  });

  const selectedBase = {
    enhancement,
    aiModel: enhancement === "anime-ai" ? aiWorker.normalizeAiModel(options.aiModel) : null,
    fps
  };
  const outputName = buildLumaMp4OutputName(inputPath, options, selectedBase);
  const outputPath = path.join(outputDir, outputName);
  const startedAt = Date.now();
  let lastPercent = -1;
  await runTool(tools.ffmpegPath, buildLumaMp4Args({
    inputArgs: getFfmpegInputArgs(workingOptions),
    inputPath: workingInputPath,
    videoFilter: withWatermark(buildVideoFilter({
      fps,
      size: DEFAULT_SIZE,
      fitMode: workingOptions.fitMode === "contain" ? "contain" : "cover",
      crop: getCropOptions(workingOptions),
      enhancement: workingOptions.enhancement
    }), workingOptions),
    outputPath
  }), {
    onStdout: (text) => {
      const matches = [...String(text).matchAll(/out_time_us=(\d+)/g)];
      if (!matches.length || !durationSeconds) return;
      const seconds = Number(matches[matches.length - 1][1]) / 1e6;
      const percent = Math.min(100, Math.floor((seconds / durationSeconds) * 100));
      if (percent < lastPercent + 5) return;
      lastPercent = percent;
      onProgress({
        stage: "x264",
        progress: Math.min(97, progressStart + Math.round(percent * (97 - progressStart) / 100)),
        currentAttempt: 1,
        totalAttempts: 1,
        message: `Encodage H.264 pour Luma : ${percent} %`
      });
    }
  });

  if (!(await hasUsableFile(outputPath))) {
    throw new Error("L'encodage MP4 n'a produit aucun fichier exploitable.");
  }
  const bytes = await fileSizeBytes(outputPath);
  const selected = {
    ...selectedBase,
    index: 1,
    engine: "x264",
    format: "mp4",
    refined: false,
    reason: null,
    bytes,
    mib: Number((bytes / ONE_MIB).toFixed(2)),
    targetMiB: null,
    ok: true,
    elapsedSeconds: Number(((Date.now() - startedAt) / 1000).toFixed(1)),
    crf: LUMA_MP4_CRF,
    pixFmt: LUMA_MP4_PIX_FMT,
    size: DEFAULT_SIZE,
    colors: null,
    quality: null,
    dither: null
  };
  const attempts = [selected];
  onProgress({
    stage: "complete",
    progress: 100,
    attempts,
    selected,
    message: "MP4 pour Luma prêt"
  });

  return {
    ok: true,
    format: "mp4",
    outputPath,
    outputName,
    durationSeconds,
    selected,
    attempts,
    targetBytes: null,
    targetMiB: null,
    tools
  };
}

async function optimizeGif(inputPath, jobDir, options = {}) {
  const onProgress = typeof options.onProgress === "function" ? options.onProgress : () => {};
  const format = normalizeOutputFormat(options.outputFormat);
  let workingPath = inputPath;
  let workingOptions = {
    ...options,
    outputBaseName: options.outputBaseName || path.parse(inputPath).name
  };
  const studio = studioTools.normalizeStudioOptions(options);
  if (studioTools.hasStudioWork(studio)) {
    const tools = await getToolStatus();
    if (!tools.ffmpeg) {
      throw new Error("FFmpeg est introuvable. Installe FFmpeg et vérifie qu'il est disponible dans le PATH Windows.");
    }
    const sourceDuration = await getDurationSeconds(tools.ffprobePath, inputPath);
    const prepared = await studioTools.prepareStudioSource({
      tools,
      runTool,
      execFileText,
      inputArgs: [...getFfmpegInputArgs(options), ...FFMPEG_TOLERANT_ARGS],
      sourceFps: await getSourceFps(tools.ffprobePath, inputPath),
      durationSeconds: getEffectiveDuration(sourceDuration, options),
      keepAudio: format === "video" && options.videoAudio === "keep",
      getDuration: (filePath) => getDurationSeconds(tools.ffprobePath, filePath)
    }, inputPath, jobDir, workingOptions, onProgress);
    workingPath = prepared.inputPath;
    workingOptions = {
      ...prepared.options,
      onProgress,
      studioApplied: true,
      sourceHasAudio: Boolean(prepared.hasAudio)
    };
  }

  const result = format === "luma-mp4"
    ? await encodeLumaMp4(workingPath, jobDir, workingOptions)
    : format === "video"
      ? await encodeVideoOutput(workingPath, jobDir, workingOptions)
      : await optimizeGifInternal(workingPath, jobDir, workingOptions);
  if (await hasUsableFile(result.outputPath)) {
    // Intermediaires de cette conversion seulement, une fois le resultat exploitable.
    await fs.rm(path.join(jobDir, "enhancement"), { recursive: true, force: true }).catch(() => {});
    await fs.rm(path.join(jobDir, "interpolation"), { recursive: true, force: true }).catch(() => {});
    await fs.rm(path.join(jobDir, "studio"), { recursive: true, force: true }).catch(() => {});
  }
  if (studioTools.hasStudioWork(studio)) {
    result.selected = { ...result.selected, studio };
  }
  return result;
}

async function encodeVideoOutput(inputPath, jobDir, options = {}) {
  const onProgress = typeof options.onProgress === "function" ? options.onProgress : () => {};
  const tools = await getToolStatus();
  if (!tools.ffmpeg) {
    throw new Error("FFmpeg est introuvable. Installe FFmpeg et vérifie qu'il est disponible dans le PATH Windows.");
  }
  onProgress({ stage: "analyse", progress: 3, message: "Analyse de la vidéo" });
  const sourceDuration = await getDurationSeconds(tools.ffprobePath, inputPath);
  const durationSeconds = getEffectiveDuration(sourceDuration, options);
  const enhancement = normalizeEnhancement(options.enhancement);
  const working = await prepareWorkingSource(tools, inputPath, jobDir,
    { ...options, maxFps: options.maxFps || 60, enhancement }, onProgress);
  const workingPath = working.inputPath;
  const workingOptions = working.options;
  // L'IA et la fluidification reconstruisent les images seules : le son ne les traverse pas.
  const hasAudio = working.framesOnly
    ? false
    : options.studioApplied
      ? Boolean(options.sourceHasAudio)
      : await studioTools.hasAudioStream(execFileText, tools.ffprobePath, inputPath);
  const fitMode = workingOptions.fitMode === "contain" ? "contain" : "cover";
  const crop = getCropOptions(workingOptions);
  return videoExport.encodeVideo({
    tools,
    runTool,
    onProgress,
    inputArgs: [...getFfmpegInputArgs(workingOptions), ...FFMPEG_TOLERANT_ARGS],
    durationSeconds,
    sourceFps: await getSourceFps(tools.ffprobePath, workingPath),
    maxFps: Math.max(10, Math.min(Number(options.maxFps || 60), 60)),
    squareFilter: (size) => buildVideoFilter({
      fps: 60, size, fitMode, crop, enhancement: workingOptions.enhancement
    }).replace(/^fps=[^,]+,/, ""),
    preFilters: getEnhancementFilters(workingOptions.enhancement),
    watermarkFilter: buildWatermarkFilter(options.watermark),
    baseName: sanitizeOutputBaseName(options.outputBaseName || path.parse(inputPath).name || "kraken"),
    hasAudio,
    progressStart: working.framesOnly ? 34 : 8,
    probeDimensions: tools.ffprobePath ? (file) => probeVideo(tools.ffprobePath, file) : null
  }, workingPath, jobDir, options);
}

async function optimizeGifInternal(inputPath, jobDir, options = {}) {
  const onProgress = typeof options.onProgress === "function" ? options.onProgress : () => {};
  const tools = await getToolStatus();
  if (!tools.ffmpeg) {
    throw new Error("FFmpeg est introuvable. Installe FFmpeg et vérifie qu'il est disponible dans le PATH Windows.");
  }

  const targetMiB = normalizeTargetMiB(options.targetMiB);
  const enhancement = normalizeEnhancement(options.enhancement);
  const unlimited = targetMiB === UNLIMITED_TARGET;
  const targetBytes = unlimited ? Infinity : targetMiB * ONE_MIB;
  const outputDir = path.join(jobDir, "output");
  await fs.mkdir(outputDir, { recursive: true });

  onProgress({
    stage: "analyse",
    progress: 3,
    message: "Analyse de la vidéo"
  });

  const sourceDurationSeconds = await getDurationSeconds(tools.ffprobePath, inputPath);
  const durationSeconds = getEffectiveDuration(sourceDurationSeconds, options);
  const working = await prepareWorkingSource(tools, inputPath, jobDir, { ...options, enhancement }, onProgress);
  const workingInputPath = working.inputPath;
  const workingOptions = working.options;
  const attempts = [];
  const plan = buildAttemptPlan(workingOptions, tools);
  const enhancementProgressOffset = working.framesOnly ? 26 : 0;
  const fitMode = workingOptions.fitMode === "contain" ? "contain" : "cover";
  const encodeOptions = {
    ...workingOptions,
    fitMode
  };

  onProgress({
    stage: "plan",
    progress: 7 + enhancementProgressOffset,
    totalAttempts: unlimited ? 1 : plan.length,
    tools,
    durationSeconds,
    message: tools.gifski && (options.engine || "auto") !== "ffmpeg"
      ? "Préparation des essais avec gifski"
      : "Préparation des essais avec FFmpeg"
  });

  let bestOverLimit = null;
  let bestSuccess = null;
  let gifskiDisabled = false;
  let reductionAttemptsAdded = 0;
  let polishAttemptsAdded = 0;
  const maxReductionAttempts = 12;
  const maxPolishAttempts = 8;
  const targetFill = getTargetFill(options.priority || "quality");
  const attemptedKeys = new Set();

  for (let index = 0; index < plan.length; index += 1) {
    jobContext.throwIfCancelled();
    const attempt = plan[index];
    if (attempt.engine === "gifski" && gifskiDisabled) continue;
    const key = attemptKey(attempt);
    if (attemptedKeys.has(key)) continue;
    attemptedKeys.add(key);

    const attemptNumber = attempts.length + 1;
    const attemptName = `attempt-${String(attemptNumber).padStart(2, "0")}.gif`;
    const palettePath = path.join(outputDir, `palette-${String(attemptNumber).padStart(2, "0")}.png`);
    const preparedVideoPath = path.join(outputDir, `gifski-source-${String(attemptNumber).padStart(2, "0")}.mp4`);
    const attemptPath = path.join(outputDir, attemptName);
    // Sans limite, un seul encodage est prevu : il occupe toute la barre et le
    // total ne compte que les essais reellement lances (repli apres un echec gifski).
    const totalAttempts = unlimited ? attemptNumber : plan.length;
    const baseProgress = unlimited
      ? 8 + enhancementProgressOffset
      : 8 + enhancementProgressOffset +
        Math.round((index / Math.max(plan.length, 1)) * (86 - enhancementProgressOffset));
    const attemptSpan = unlimited
      ? 96 - baseProgress
      : Math.ceil(86 / Math.max(plan.length, 1));
    const attemptLabel = `${attempt.refined ? "Affinage" : "Essai"} ${attemptNumber}/${totalAttempts} - ${formatAttemptLabel(attempt)}`;

    onProgress({
      stage: attempt.engine,
      progress: baseProgress,
      currentAttempt: attemptNumber,
      totalAttempts,
      message: attemptLabel
    });

    let lastPercent = 0;
    const onTime = (seconds) => {
      if (!durationSeconds) return;
      const percent = Math.min(100, Math.floor((seconds / durationSeconds) * 100));
      if (percent < lastPercent + 5) return;
      lastPercent = percent;
      onProgress({
        stage: attempt.engine,
        progress: Math.min(96, baseProgress + Math.floor((attemptSpan * percent) / 100)),
        currentAttempt: attemptNumber,
        totalAttempts,
        message: `${attemptLabel} : ${percent} %`
      });
    };

    const startedAt = Date.now();
    try {
      if (attempt.engine === "gifski") {
        await encodeWithGifski(tools, workingInputPath, attemptPath, preparedVideoPath, attempt, encodeOptions, onTime);
      } else {
        await encodeWithFfmpeg(tools.ffmpegPath, workingInputPath, attemptPath, palettePath, attempt, encodeOptions, onTime);
      }

      const bytes = await fileSizeBytes(attemptPath);
      const entry = {
        index: attemptNumber,
        engine: attempt.engine,
        refined: Boolean(attempt.refined),
        reason: attempt.reason || null,
        bytes,
        mib: Number((bytes / ONE_MIB).toFixed(2)),
        targetMiB,
        enhancement,
        aiModel: enhancement === "anime-ai" ? aiWorker.normalizeAiModel(options.aiModel) : null,
        ok: bytes <= targetBytes,
        elapsedSeconds: Number(((Date.now() - startedAt) / 1000).toFixed(1)),
        fps: attempt.fps,
        colors: attempt.colors || null,
        quality: attempt.quality || null,
        size: attempt.size,
        dither: attempt.dither || null,
        score: Number((attempt.score || 0).toFixed(4)),
        fill: unlimited ? null : Number((bytes / targetBytes).toFixed(4))
      };
      attempts.push(entry);

      onProgress({
        stage: attempt.engine,
        progress: Math.min(96, baseProgress + attemptSpan),
        currentAttempt: attemptNumber,
        totalAttempts,
        attempt: entry,
        attempts,
        message: entry.ok
          ? `Profil retenu à ${entry.mib} MiB`
          : `Essai trop lourd à ${entry.mib} MiB`
      });

      const candidate = { entry, path: attemptPath };
      if (entry.ok) {
        if (shouldReplaceSuccess(bestSuccess, candidate, targetBytes)) {
          if (bestSuccess && bestSuccess.path !== attemptPath) {
            await fs.rm(bestSuccess.path, { force: true });
          }
          bestSuccess = candidate;
        } else {
          await fs.rm(attemptPath, { force: true });
        }
      } else if (!bestOverLimit || bytes < bestOverLimit.entry.bytes) {
        if (bestOverLimit) {
          await fs.rm(bestOverLimit.path, { force: true });
        }
        bestOverLimit = candidate;
      } else {
        await fs.rm(attemptPath, { force: true });
      }

      // Sans limite, le premier profil reussi est deja le meilleur : rien a affiner.
      const refinements = unlimited ? [] : buildRefinementAttempts(attempt, bytes, targetBytes, options, attemptedKeys);
      const polishing = Boolean(bestSuccess);
      const remainingAdaptive = polishing
        ? Math.max(0, maxPolishAttempts - polishAttemptsAdded)
        : Math.max(0, maxReductionAttempts - reductionAttemptsAdded);
      const selectedRefinements = refinements.slice(0, remainingAdaptive);
      if (selectedRefinements.length) {
        if (polishing) polishAttemptsAdded += selectedRefinements.length;
        else reductionAttemptsAdded += selectedRefinements.length;
        plan.splice(index + 1, 0, ...selectedRefinements);
        onProgress({
          stage: attempt.engine,
          progress: Math.min(96, baseProgress + 1),
          currentAttempt: attemptNumber,
          totalAttempts: plan.length,
          attempts,
          message: entry.ok
            ? "Polissage ajouté pour se rapprocher de la limite"
            : "Affinage ajouté pour réduire sans casser la fluidité"
        });
        continue;
      }

      if (bestSuccess && bestSuccess.entry.bytes >= targetBytes * targetFill) {
        break;
      }

      if (bestSuccess) {
        break;
      }
    } catch (error) {
      // Une annulation arrête la conversion au lieu de passer à l'essai suivant.
      if (error.cancelled || jobContext.isCancelled()) throw jobContext.cancelledError();
      const failedEntry = {
        index: attemptNumber,
        engine: attempt.engine,
        failed: true,
        refined: Boolean(attempt.refined),
        reason: attempt.reason || null,
        error: compactError(error),
        elapsedSeconds: Number(((Date.now() - startedAt) / 1000).toFixed(1)),
        fps: attempt.fps,
        colors: attempt.colors || null,
        quality: attempt.quality || null,
        size: attempt.size,
        dither: attempt.dither || null
      };
      attempts.push(failedEntry);

      onProgress({
        stage: "fallback",
        progress: baseProgress,
        currentAttempt: attemptNumber,
        totalAttempts,
        attempt: failedEntry,
        attempts,
        message: attempt.engine === "gifski"
          ? "gifski a échoué, passage au profil suivant"
          : "Un essai FFmpeg a échoué"
      });

      if (attempt.engine === "gifski" && (options.engine || "auto") === "auto") {
        gifskiDisabled = true;
        continue;
      }

      if (attempt.engine === "gifski") {
        throw new Error(`gifski n'a pas pu encoder cette vidéo : ${failedEntry.error}`);
      }
    } finally {
      await fs.rm(palettePath, { force: true });
      await fs.rm(preparedVideoPath, { force: true });
    }
  }

  const selected = bestSuccess || bestOverLimit;
  if (!selected) {
    throw new Error("La conversion n'a produit aucun GIF exploitable.");
  }

  const finalName = buildFinalOutputName(inputPath, options, selected.entry, Boolean(bestSuccess));
  const finalPath = path.join(outputDir, finalName);
  if (selected.path !== finalPath) {
    await fs.copyFile(selected.path, finalPath);
  }

  onProgress({
    stage: bestSuccess ? "complete" : "warning",
    progress: 100,
    attempts,
    selected: selected.entry,
    message: unlimited
      ? "GIF généré sans limite de taille"
      : bestSuccess
      ? "GIF généré sous la limite"
      : "Meilleur essai généré, encore au-dessus de la limite"
  });

  return {
    ok: Boolean(bestSuccess),
    outputPath: finalPath,
    outputName: finalName,
    durationSeconds,
    selected: selected.entry,
    attempts,
    targetBytes: unlimited ? null : targetBytes,
    targetMiB,
    tools
  };
}

module.exports = {
  runFfmpegToGifski,
  readGifDelays,
  retimeClampedGif,
  encodeVideoOutput,
  getDurationSeconds,
  getSourceFps,
  runTool,
  buildLumaMp4Args,
  buildLumaMp4OutputName,
  getLumaMp4Fps,
  normalizeOutputFormat,
  probeVideo,
  buildNativeAnimeFilter,
  buildVideoFilter,
  buildWatermarkFilter,
  normalizeWatermark,
  getSizeSteps,
  normalizeOutputSize,
  prepareAnimeEnhancedSource,
  prepareInterpolatedSource,
  getToolStatus,
  getPublicConfig,
  savePublicConfig,
  optimizeGif
};

