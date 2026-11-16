// Plan des essais d'encodage GIF : profils de départ (FFmpeg, gifski), score
// de chaque profil et affinages proposés après un essai trop lourd ou trop léger.
// Code sans effet de bord, extrait d'encoder.js.

const DEFAULT_SIZE = 640;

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

function getBaseSettings(options) {
  return {
    maxFps: Math.max(8, Math.min(Number(options.maxFps || 60), 60)),
    targetMiB: normalizeTargetMiB(options.targetMiB),
    priority: options.priority || "quality",
    allowScaleDown: false,
    timing: options.timing || "locked"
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

// Contexte commun aux stratégies d'affinage : l'essai mesuré, sa taille, la
// cible, les paliers disponibles et add(patch, reason) qui ajoute un affinage
// (sauf s'il a déjà été tenté).
function createRefinementContext(attempt, bytes, targetBytes, options, attemptedKeys) {
  const settings = getBaseSettings(options);
  const existingKeys = new Set(attemptedKeys);
  const refinements = [];
  return {
    attempt,
    bytes,
    targetBytes,
    settings,
    ratio: bytes / targetBytes,
    refinements,
    colorSteps: getColorSteps(settings.targetMiB),
    qualitySteps: getQualitySteps(settings.targetMiB),
    sizeSteps: getSizeSteps(settings.allowScaleDown, attempt.engine),
    add(patch, reason) {
      addRefinement(refinements, existingKeys, attempt, patch, settings, reason);
    }
  };
}

// Essai trop lourd, FFmpeg : moins de couleurs, puis un tramage plus léger.
function addFfmpegReductions(ctx) {
  const { attempt, ratio } = ctx;
  const estimatedColors = Math.max(48, Math.round(attempt.colors / Math.pow(ratio, 0.88)));
  for (const colors of nearestLowerSteps(ctx.colorSteps, attempt.colors, estimatedColors, 3)) {
    ctx.add({ colors }, "colors-down");
  }

  if (attempt.dither === "sierra2_4a") {
    ctx.add({ dither: "bayer:bayer_scale=4" }, "dither-down");
  } else if (attempt.dither?.startsWith("bayer")) {
    ctx.add({ dither: "none" }, "dither-down");
  }
}

// Essai trop lourd, gifski : qualité plus basse.
function addGifskiReductions(ctx) {
  const { attempt, ratio } = ctx;
  const estimatedQuality = Math.max(40, Math.round(attempt.quality / Math.pow(ratio, 0.92)));
  for (const quality of nearestLowerSteps(ctx.qualitySteps, attempt.quality, estimatedQuality, 3)) {
    ctx.add({ quality }, "quality-down");
  }
}

// Essai trop lourd, tous moteurs : moins d'images par seconde (10 au minimum).
function addFpsDown(ctx) {
  const { attempt, bytes, targetBytes } = ctx;
  if (attempt.fps <= 10) return;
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
    ctx.add({ fps }, "fps-down");
  }
}

// Essai trop léger : plus d'images par seconde, jusqu'au FPS max.
function addFpsUp(ctx) {
  const { attempt, bytes, targetBytes, settings } = ctx;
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
    ctx.add({ fps }, "fps-up");
  }
}

// Essai trop léger, FFmpeg : plus de couleurs, puis le tramage le plus fin.
function addFfmpegVisualUpgrades(ctx) {
  const { attempt, bytes, targetBytes } = ctx;
  const estimatedColors = Math.min(256, Math.round(attempt.colors * Math.pow(targetBytes / Math.max(bytes, 1), 0.74)));
  for (const colors of nearestHigherSteps(ctx.colorSteps, attempt.colors, estimatedColors, 3)) {
    ctx.add({ colors }, "colors-up");
  }

  if (attempt.dither !== "sierra2_4a") {
    ctx.add({ dither: "sierra2_4a" }, "dither-up");
  }
}

// Essai trop léger, gifski : qualité plus haute.
function addGifskiVisualUpgrades(ctx) {
  const { attempt, bytes, targetBytes } = ctx;
  const estimatedQuality = Math.min(100, Math.round(attempt.quality * Math.pow(targetBytes / Math.max(bytes, 1), 0.7)));
  for (const quality of nearestHigherSteps(ctx.qualitySteps, attempt.quality, estimatedQuality, 3)) {
    ctx.add({ quality }, "quality-up");
  }
}

function addVisualQualityUp(ctx) {
  if (ctx.attempt.engine === "ffmpeg") {
    addFfmpegVisualUpgrades(ctx);
  } else {
    addGifskiVisualUpgrades(ctx);
  }
}

// Essai trop léger : image plus grande, sans dépasser DEFAULT_SIZE.
function addSizeUp(ctx) {
  const { attempt, bytes, targetBytes } = ctx;
  const estimatedSize = Math.min(DEFAULT_SIZE, Math.round(attempt.size * Math.sqrt(targetBytes / Math.max(bytes, 1))));
  for (const size of nearestHigherSteps(ctx.sizeSteps, attempt.size, estimatedSize, 2)) {
    ctx.add({ size }, "size-up");
  }
}

function buildRefinementAttempts(attempt, bytes, targetBytes, options, attemptedKeys) {
  const ctx = createRefinementContext(attempt, bytes, targetBytes, options, attemptedKeys);

  if (ctx.ratio > 1) {
    if (attempt.engine === "ffmpeg") {
      addFfmpegReductions(ctx);
    } else {
      addGifskiReductions(ctx);
    }
    addFpsDown(ctx);
    return ctx.refinements.slice(0, 5);
  }

  const fillRatio = ctx.ratio;
  if (fillRatio >= getTargetFill(ctx.settings.priority)) return [];

  const upgradeOrder = ctx.settings.priority === "smooth"
    ? [addFpsUp, addVisualQualityUp, addSizeUp]
    : [addVisualQualityUp, addSizeUp, addFpsUp];

  for (const addUpgrades of upgradeOrder) {
    addUpgrades(ctx);
  }

  return ctx.refinements.slice(0, 6);
}

function getTargetFill(priority) {
  return priority === "strict" ? 0.97 : 0.985;
}

module.exports = {
  DEFAULT_SIZE,
  UNLIMITED_TARGET,
  normalizeTargetMiB,
  getSizeSteps,
  buildAttemptPlan,
  formatAttemptLabel,
  attemptKey,
  buildRefinementAttempts,
  getTargetFill
};
