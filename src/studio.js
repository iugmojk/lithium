// Atelier : retouches appliquées à la source avant l'encodage (GIF, MP4 pour Luma
// ou vidéo). Vitesse, couleurs, netteté, miroir, rotation, bandes noires et boucles
// (aller-retour, fondu enchaîné) produisent une source intermédiaire sans perte ;
// le reste du pipeline (IA, recadrage, essais GIF) la lit comme une vidéo ordinaire.
const fs = require("fs/promises");
const path = require("path");

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];
const LOOP_MODES = ["normal", "pingpong", "crossfade"];
const ROTATIONS = [0, 90, 180, 270];
// La source intermédiaire ne dépasse pas 1080 px de petit côté : assez pour la
// sortie vidéo la plus fine, sans fichier sans perte démesuré.
const MASTER_SHORT_SIDE = 1080;
// Tranche relue à l'envers pour l'aller-retour : la mémoire de FFmpeg reste bornée.
const REVERSE_CHUNK_SECONDS = 2;

function finiteNumber(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function isTrue(value) {
  return value === true || value === "true" || value === "1" || value === "on";
}

function parseBarsCrop(value) {
  if (!value) return null;
  const parts = String(value).split(",").map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isFinite(part))) return null;
  const [x, y, w, h] = parts;
  if (w <= 0.2 || h <= 0.2 || x < 0 || y < 0 || x + w > 1.0001 || y + h > 1.0001) return null;
  // Rien à retirer : moins d'un pour cent de chaque côté.
  if (w > 0.985 && h > 0.985) return null;
  return { x, y, w, h };
}

function normalizeStudioOptions(options = {}) {
  const speed = finiteNumber(options.speed, 1);
  const rotate = Number(options.rotate || 0);
  const loopMode = LOOP_MODES.includes(options.loopMode) ? options.loopMode : "normal";
  return {
    speed: SPEEDS.includes(speed) ? speed : clamp(speed, 0.25, 4),
    brightness: clamp(Math.round(finiteNumber(options.brightness, 0)), -100, 100),
    contrast: clamp(Math.round(finiteNumber(options.contrast, 0)), -100, 100),
    saturation: clamp(Math.round(finiteNumber(options.saturation, 0)), -100, 100),
    sharpen: clamp(Math.round(finiteNumber(options.sharpen, 0)), 0, 100),
    flipH: isTrue(options.flipH),
    flipV: isTrue(options.flipV),
    rotate: ROTATIONS.includes(rotate) ? rotate : 0,
    barsCrop: parseBarsCrop(options.barsCrop),
    loopMode,
    crossfade: clamp(finiteNumber(options.crossfade, 0.5), 0.1, 3)
  };
}

function hasStudioWork(studio) {
  return studio.speed !== 1 ||
    studio.brightness !== 0 ||
    studio.contrast !== 0 ||
    studio.saturation !== 0 ||
    studio.sharpen !== 0 ||
    studio.flipH ||
    studio.flipV ||
    studio.rotate !== 0 ||
    studio.barsCrop !== null ||
    studio.loopMode !== "normal";
}

// Filtres image, dans l'ordre : bandes noires, orientation, couleurs, netteté.
function buildImageFilters(studio) {
  const filters = [];
  if (studio.barsCrop) {
    const { x, y, w, h } = studio.barsCrop;
    filters.push(
      `crop=trunc(iw*${w.toFixed(4)}/2)*2:trunc(ih*${h.toFixed(4)}/2)*2:` +
      `trunc(iw*${x.toFixed(4)}):trunc(ih*${y.toFixed(4)})`
    );
  }
  if (studio.rotate === 90) filters.push("transpose=clock");
  else if (studio.rotate === 180) filters.push("hflip", "vflip");
  else if (studio.rotate === 270) filters.push("transpose=cclock");
  if (studio.flipH) filters.push("hflip");
  if (studio.flipV) filters.push("vflip");
  if (studio.brightness || studio.contrast || studio.saturation) {
    // Curseurs de -100 à +100 ramenés aux plages utiles du filtre eq.
    const brightness = (studio.brightness / 100) * 0.25;
    const contrast = 1 + (studio.contrast / 100) * (studio.contrast > 0 ? 0.8 : 0.6);
    const saturation = 1 + (studio.saturation / 100) * (studio.saturation > 0 ? 1.2 : 1);
    filters.push(
      `eq=brightness=${brightness.toFixed(3)}:contrast=${contrast.toFixed(3)}:saturation=${saturation.toFixed(3)}`
    );
  }
  if (studio.sharpen) {
    const amount = (studio.sharpen / 100) * 1.4;
    filters.push(`unsharp=5:5:${amount.toFixed(3)}:5:5:0`);
  }
  return filters;
}

function scaleToMasterFilter() {
  // Jamais d'agrandissement ; dimensions paires pour les encodeurs 4:2:0.
  const side = MASTER_SHORT_SIDE;
  return `scale='if(lte(iw,ih),min(iw,${side}),-2)':'if(lte(iw,ih),-2,min(ih,${side}))':flags=lanczos,` +
    "scale=trunc(iw/2)*2:trunc(ih/2)*2";
}

function atempoChain(speed) {
  // atempo n'accepte que 0,5 à 2 par étage : les vitesses extrêmes s'enchaînent.
  const stages = [];
  let remaining = speed;
  while (remaining > 2) {
    stages.push("atempo=2");
    remaining /= 2;
  }
  while (remaining < 0.5) {
    stages.push("atempo=0.5");
    remaining /= 0.5;
  }
  if (Math.abs(remaining - 1) > 1e-6) stages.push(`atempo=${remaining.toFixed(4)}`);
  return stages;
}

function masterFps(studio, sourceFps) {
  const base = Number.isFinite(sourceFps) && sourceFps > 0 ? sourceFps : 30;
  return Number(Math.max(1, Math.min(60, base * studio.speed)).toFixed(3));
}

// Graphe du fondu enchaîné : la fin de l'extrait se fond dans son début.
// Sortie de durée D - F : rejouée en boucle, elle ne montre plus de saut.
function crossfadeGraph(durationSeconds, crossfadeSeconds) {
  const fade = Math.min(crossfadeSeconds, Math.max(0.1, durationSeconds / 3));
  const body = Math.max(0.1, durationSeconds - fade);
  const offset = Math.max(0, body - fade);
  return {
    fade,
    outputSeconds: body,
    graph: `split[kgoMain][kgoHead];` +
      `[kgoHead]trim=0:${fade.toFixed(3)},setpts=PTS-STARTPTS[kgoH];` +
      `[kgoMain]trim=${fade.toFixed(3)},setpts=PTS-STARTPTS[kgoM];` +
      `[kgoM][kgoH]xfade=transition=fade:duration=${fade.toFixed(3)}:offset=${offset.toFixed(3)}`
  };
}

function encodeMasterArgs(output, withAudio) {
  return [
    "-c:v", "ffv1", "-level", "3", "-pix_fmt", "yuv420p",
    ...(withAudio ? ["-c:a", "pcm_s16le"] : ["-an"]),
    output
  ];
}

async function hasAudioStream(execFileText, ffprobePath, inputPath) {
  if (!ffprobePath) return false;
  try {
    const raw = await execFileText(ffprobePath, [
      "-v", "error", "-select_streams", "a", "-show_entries", "stream=index",
      "-of", "csv=p=0", inputPath
    ]);
    return raw.trim().length > 0;
  } catch {
    return false;
  }
}

// Prépare la source retouchée ; renvoie le nouveau chemin et les options à jour
// (l'extrait est déjà appliqué : début et fin sont remis à zéro).
async function prepareStudioSource(context, inputPath, jobDir, options, onProgress = () => {}) {
  const studio = normalizeStudioOptions(options);
  if (!hasStudioWork(studio)) return { inputPath, options, studio, applied: false };
  const { tools, runTool, execFileText, inputArgs, sourceFps, durationSeconds, keepAudio } = context;
  const workDir = path.join(jobDir, "studio");
  await fs.rm(workDir, { recursive: true, force: true });
  await fs.mkdir(workDir, { recursive: true });
  const fps = masterFps(studio, sourceFps);
  const audio = keepAudio && await hasAudioStream(execFileText, tools.ffprobePath, inputPath);
  const videoFilters = [
    ...buildImageFilters(studio),
    scaleToMasterFilter(),
    ...(studio.speed !== 1 ? [`setpts=PTS/${studio.speed}`] : []),
    `fps=${fps}`
  ];
  const playedSeconds = durationSeconds ? durationSeconds / studio.speed : null;
  const forward = path.join(workDir, "forward.mkv");

  onProgress({ stage: "studio", progress: 3, message: "Atelier : retouches de la source" });
  const audioFilters = audio ? atempoChain(studio.speed) : [];
  await runTool(tools.ffmpegPath, [
    "-hide_banner", "-loglevel", "warning", "-y",
    ...inputArgs,
    "-i", inputPath,
    "-vf", videoFilters.join(","),
    ...(audio && audioFilters.length ? ["-af", audioFilters.join(",")] : []),
    ...encodeMasterArgs(forward, audio)
  ]);

  let output = forward;
  if (studio.loopMode === "pingpong") {
    onProgress({ stage: "studio", progress: 5, message: "Atelier : boucle aller-retour" });
    output = await renderPingPong(context, forward, workDir, playedSeconds, audio);
  } else if (studio.loopMode === "crossfade") {
    onProgress({ stage: "studio", progress: 5, message: "Atelier : boucle en fondu enchaîné" });
    const seconds = playedSeconds || await context.getDuration(forward) || 0;
    const { graph, fade, outputSeconds } = crossfadeGraph(seconds, studio.crossfade);
    const audioGraph = audio
      ? `;[0:a:0]apad,asplit[kgoAudioMain][kgoAudioHead];` +
        `[kgoAudioMain]atrim=duration=${outputSeconds.toFixed(3)}[kgoAudioBody];` +
        `[kgoAudioHead]atrim=duration=${fade.toFixed(3)}[kgoAudioIntro];` +
        `[kgoAudioBody][kgoAudioIntro]acrossfade=d=${fade.toFixed(3)}`
      : "";
    output = path.join(workDir, "crossfade.mkv");
    await runTool(tools.ffmpegPath, [
      "-hide_banner", "-loglevel", "warning", "-y",
      "-i", forward,
      "-filter_complex", `[0:v]${graph}${audioGraph}`,
      ...encodeMasterArgs(output, audio)
    ]);
  }

  return {
    inputPath: output,
    options: { ...options, startTime: "", endTime: "" },
    studio,
    applied: true,
    hasAudio: audio
  };
}

// Aller-retour : la source à l'endroit puis à l'envers. L'envers est rendu par
// tranches de 2 s pour borner la mémoire de FFmpeg.
async function renderPingPong(context, forward, workDir, playedSeconds, audio) {
  const { tools, runTool } = context;
  const total = playedSeconds || await context.getDuration(forward) || 0;
  if (total <= 0) throw new Error("Durée de la source inconnue : aller-retour impossible.");
  const chunks = [];
  for (let start = 0, index = 0; start < total - 0.001; start += REVERSE_CHUNK_SECONDS, index += 1) {
    const length = Math.min(REVERSE_CHUNK_SECONDS, total - start);
    const chunk = path.join(workDir, `reverse-${String(index).padStart(4, "0")}.mkv`);
    await runTool(tools.ffmpegPath, [
      "-hide_banner", "-loglevel", "warning", "-y",
      "-ss", start.toFixed(3), "-t", length.toFixed(3),
      "-i", forward,
      "-vf", "reverse",
      ...(audio ? ["-af", "areverse"] : []),
      ...encodeMasterArgs(chunk, audio)
    ]);
    chunks.push(chunk);
  }
  const listPath = path.join(workDir, "pingpong.txt");
  const entries = [forward, ...chunks.reverse()]
    .map((file) => `file '${file.replace(/\\/g, "/").replace(/'/g, "'\\''")}'`);
  await fs.writeFile(listPath, `${entries.join("\n")}\n`, "utf8");
  const output = path.join(workDir, "pingpong.mkv");
  // Mêmes paramètres partout (FFV1, PCM) : simple mise bout à bout, sans réencodage.
  // L'image du demi-tour s'affiche deux fois de suite : une seule image, invisible.
  await runTool(tools.ffmpegPath, [
    "-hide_banner", "-loglevel", "warning", "-y",
    "-f", "concat", "-safe", "0", "-i", listPath,
    "-c", "copy",
    output
  ]);
  return output;
}

// Bandes noires : la zone utile commune à plusieurs images, en fractions de l'image.
function parseCropDetect(stderr, width, height) {
  const matches = [...String(stderr).matchAll(/crop=(\d+):(\d+):(\d+):(\d+)/g)];
  if (!matches.length || !width || !height) return null;
  const counts = new Map();
  for (const match of matches) counts.set(match[0], (counts.get(match[0]) || 0) + 1);
  const [best] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
  const [w, h, x, y] = best.replace("crop=", "").split(":").map(Number);
  const crop = { x: x / width, y: y / height, w: w / width, h: h / height };
  return parseBarsCrop([crop.x, crop.y, crop.w, crop.h].map((value) => value.toFixed(4)).join(","));
}

module.exports = {
  LOOP_MODES,
  SPEEDS,
  atempoChain,
  buildImageFilters,
  crossfadeGraph,
  hasAudioStream,
  hasStudioWork,
  masterFps,
  normalizeStudioOptions,
  parseBarsCrop,
  parseCropDetect,
  prepareStudioSource
};
