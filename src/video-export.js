// Sortie vidéo : MP4 H.264, MP4 H.265, WebM VP9 ou WebM AV1, carré pour l'écran
// du Kraken ou au format d'origine, à qualité constante ou à taille cible (deux
// passes), avec ou sans le son. Le MP4 pour Luma garde son propre chemin (encoder.js).
const fs = require("fs/promises");
const path = require("path");

const ONE_MIB = 1024 * 1024;

const VIDEO_CODECS = {
  h264: {
    label: "H.264",
    encoder: "libx264",
    extension: "mp4",
    crf: { high: 16, balanced: 21, small: 26 },
    args: ["-preset", "slow", "-profile:v", "high", "-pix_fmt", "yuv420p", "-movflags", "+faststart"],
    audio: ["-c:a", "aac", "-b:a", "160k"],
    audioKbps: 160
  },
  hevc: {
    label: "H.265",
    encoder: "libx265",
    extension: "mp4",
    crf: { high: 20, balanced: 24, small: 28 },
    // hvc1 : lisible par les lecteurs Apple et Windows sans réglage.
    args: ["-preset", "medium", "-pix_fmt", "yuv420p", "-tag:v", "hvc1", "-movflags", "+faststart"],
    audio: ["-c:a", "aac", "-b:a", "160k"],
    audioKbps: 160
  },
  vp9: {
    label: "VP9",
    encoder: "libvpx-vp9",
    extension: "webm",
    crf: { high: 24, balanced: 31, small: 37 },
    args: ["-row-mt", "1", "-deadline", "good", "-cpu-used", "2", "-pix_fmt", "yuv420p"],
    audio: ["-c:a", "libopus", "-b:a", "128k"],
    audioKbps: 128
  },
  av1: {
    label: "AV1",
    encoder: "libaom-av1",
    extension: "webm",
    crf: { high: 26, balanced: 32, small: 38 },
    args: ["-cpu-used", "6", "-row-mt", "1", "-pix_fmt", "yuv420p"],
    audio: ["-c:a", "libopus", "-b:a", "128k"],
    audioKbps: 128
  }
};

const VIDEO_SIZES = ["640", "720", "1080", "source"];

function normalizeVideoOptions(options = {}) {
  const codec = Object.hasOwn(VIDEO_CODECS, options.videoCodec) ? options.videoCodec : "h264";
  const target = Number(options.videoTargetMiB);
  return {
    codec,
    frame: options.videoFrame === "original" ? "original" : "square",
    size: VIDEO_SIZES.includes(String(options.videoSize)) ? String(options.videoSize) : "1080",
    quality: ["high", "balanced", "small"].includes(options.videoQuality) ? options.videoQuality : "high",
    targetMiB: Number.isFinite(target) && target >= 1 && target <= 4000 ? target : null,
    audio: options.videoAudio === "remove" ? "remove" : "keep"
  };
}

// Filtre de taille : carré (recadré ou à bandes, comme pour le Kraken) ou format
// d'origine avec le petit côté ramené à la définition choisie, jamais agrandi.
function buildVideoScaleFilter(video, squareFilter, preFilters = []) {
  if (video.frame === "square") return squareFilter;
  if (video.size === "source") return [...preFilters, "scale=trunc(iw/2)*2:trunc(ih/2)*2"].join(",");
  const side = Number(video.size);
  return [
    ...preFilters,
    `scale='if(lte(iw,ih),min(iw,${side}),-2)':'if(lte(iw,ih),-2,min(ih,${side}))':flags=lanczos`,
    "scale=trunc(iw/2)*2:trunc(ih/2)*2"
  ].join(",");
}

// Débit vidéo (kb/s) pour tenir une taille cible, son compris, avec 3 % de marge.
function targetBitrateKbps(targetMiB, durationSeconds, audioKbps) {
  if (!targetMiB || !durationSeconds || durationSeconds <= 0) return null;
  const totalKbps = (targetMiB * ONE_MIB * 8 * 0.97) / durationSeconds / 1000;
  return Math.floor(totalKbps - audioKbps);
}

function buildOutputName(baseName, video, fps, sizeLabel) {
  const codec = VIDEO_CODECS[video.codec];
  const frame = video.frame === "square" ? "carre" : "video";
  return `${baseName}-${frame}-${sizeLabel}-${Math.round(fps)}fps-${video.codec}.${codec.extension}`;
}

function buildEncodeArgs({ video, inputArgs, inputPath, audioInput, filter, fps, audio, bitrateKbps, pass, passLog, output }) {
  const codec = VIDEO_CODECS[video.codec];
  const rate = bitrateKbps
    ? ["-b:v", `${bitrateKbps}k`, ...(video.codec === "h264" || video.codec === "hevc"
      ? ["-maxrate", `${Math.round(bitrateKbps * 1.5)}k`, "-bufsize", `${bitrateKbps * 2}k`]
      : [])]
    : video.codec === "vp9" || video.codec === "av1"
      ? ["-crf", String(codec.crf[video.quality]), "-b:v", "0"]
      : ["-crf", String(codec.crf[video.quality])];
  const passArgs = [];
  if (pass) {
    if (video.codec === "hevc") {
      passArgs.push("-x265-params", `pass=${pass}:stats=${passLog.replace(/\\/g, "/").replace(/:/g, "\\:")}:log-level=error`);
    } else {
      passArgs.push("-pass", String(pass), "-passlogfile", passLog);
    }
  } else if (video.codec === "hevc") {
    passArgs.push("-x265-params", "log-level=error");
  }
  const firstPass = pass === 1;
  const includeAudio = audio && !firstPass;
  const separateAudio = includeAudio && audioInput;
  return [
    "-hide_banner", "-loglevel", "warning", "-nostats", "-progress", "pipe:1", "-y",
    ...inputArgs,
    "-i", inputPath,
    ...(separateAudio ? [...audioInput.args, "-i", audioInput.path] : []),
    "-map", "0:v:0",
    "-vf", `${filter},fps=${fps}`,
    "-c:v", codec.encoder,
    ...codec.args,
    ...rate,
    ...passArgs,
    ...(includeAudio ? ["-map", separateAudio ? "1:a:0?" : "0:a:0?", ...codec.audio] : ["-an"]),
    ...(firstPass ? ["-f", codec.extension === "mp4" ? "mp4" : "webm", "NUL"] : [output])
  ];
}

async function encodeVideo(context, inputPath, jobDir, options = {}) {
  const {
    tools, runTool, onProgress, inputArgs, durationSeconds, sourceFps, maxFps,
    squareFilter, preFilters = [], watermarkFilter = null, baseName, hasAudio, audioInput, progressStart = 8,
    probeDimensions = null
  } = context;
  const video = normalizeVideoOptions(options);
  const codec = VIDEO_CODECS[video.codec];
  const fps = Number(Math.max(1, Math.min(maxFps || 60, sourceFps || maxFps || 60, 60)).toFixed(3));
  const audio = video.audio === "keep" && hasAudio;
  const bitrateKbps = video.targetMiB
    ? targetBitrateKbps(video.targetMiB, durationSeconds, audio ? codec.audioKbps : 0)
    : null;
  if (video.targetMiB && (bitrateKbps === null || bitrateKbps < 120)) {
    throw new Error(
      `Taille cible trop petite pour ${Math.round(durationSeconds || 0)} s de vidéo : ` +
      "augmente-la, raccourcis l'extrait ou passe en qualité constante."
    );
  }
  const outputDir = path.join(jobDir, "output");
  await fs.mkdir(outputDir, { recursive: true });
  const sizeLabel = video.size === "source" ? "source" : `${video.size}p`;
  // Nom provisoire : le nom final donne la définition réellement obtenue (jamais agrandie).
  const workingPath = path.join(outputDir, `encodage-en-cours.${codec.extension}`);
  const scaleFilter = buildVideoScaleFilter(
    video, squareFilter(video.size === "source" ? 640 : Number(video.size)), preFilters
  );
  // Le filigrane suit la mise a l'echelle : sa taille depend de la definition finale.
  const filter = watermarkFilter ? `${scaleFilter},${watermarkFilter}` : scaleFilter;
  const passLog = path.join(jobDir, "video-pass");
  const passes = bitrateKbps ? [1, 2] : [null];
  const startedAt = Date.now();

  for (const pass of passes) {
    const label = pass === 1 ? "analyse (passe 1/2)" : pass === 2 ? "encodage (passe 2/2)" : "encodage";
    const passStart = pass === 2 ? (progressStart + 97) / 2 : progressStart;
    const passEnd = pass === 1 ? (progressStart + 97) / 2 : 97;
    let lastPercent = -1;
    onProgress({
      stage: "video",
      progress: Math.round(passStart),
      currentAttempt: 1,
      totalAttempts: 1,
      durationSeconds,
      message: `${codec.label} : ${label}`
    });
    await runTool(tools.ffmpegPath, buildEncodeArgs({
      video, inputArgs, inputPath, audioInput, filter, fps, audio, bitrateKbps, pass, passLog, output: workingPath
    }), {
      cwd: jobDir,
      onStdout: (text) => {
        const matches = [...String(text).matchAll(/out_time_us=(\d+)/g)];
        if (!matches.length || !durationSeconds) return;
        const seconds = Number(matches[matches.length - 1][1]) / 1e6;
        const percent = Math.min(100, Math.floor((seconds / durationSeconds) * 100));
        if (percent < lastPercent + 5) return;
        lastPercent = percent;
        onProgress({
          stage: "video",
          progress: Math.round(passStart + (passEnd - passStart) * percent / 100),
          currentAttempt: 1,
          totalAttempts: 1,
          message: `${codec.label} : ${label} ${percent} %`
        });
      }
    });
  }
  await Promise.all(
    (await fs.readdir(jobDir)).filter((name) => name.startsWith("video-pass"))
      .map((name) => fs.rm(path.join(jobDir, name), { force: true }))
  );

  const stat = await fs.stat(workingPath).catch(() => null);
  if (!stat || stat.size < 1024) throw new Error("L'encodage vidéo n'a produit aucun fichier exploitable.");
  const dimensions = probeDimensions ? await probeDimensions(workingPath).catch(() => null) : null;
  const realLabel = dimensions?.width && dimensions?.height
    ? (video.frame === "square" ? `${dimensions.width}px` : `${Math.min(dimensions.width, dimensions.height)}p`)
    : sizeLabel;
  const outputName = buildOutputName(baseName, video, fps, realLabel);
  const outputPath = path.join(outputDir, outputName);
  await fs.rm(outputPath, { force: true });
  await fs.rename(workingPath, outputPath);
  const selected = {
    index: 1,
    engine: codec.encoder,
    format: codec.extension,
    codec: video.codec,
    codecLabel: codec.label,
    frame: video.frame,
    refined: false,
    reason: null,
    bytes: stat.size,
    mib: Number((stat.size / ONE_MIB).toFixed(2)),
    targetMiB: video.targetMiB,
    ok: !video.targetMiB || stat.size <= video.targetMiB * ONE_MIB,
    elapsedSeconds: Number(((Date.now() - startedAt) / 1000).toFixed(1)),
    crf: bitrateKbps ? null : codec.crf[video.quality],
    bitrateKbps,
    audio,
    fps,
    size: dimensions?.width
      ? (video.frame === "square" ? dimensions.width : `${dimensions.width} x ${dimensions.height}`)
      : (video.frame === "square" ? (video.size === "source" ? 640 : Number(video.size)) : sizeLabel),
    width: dimensions?.width || null,
    height: dimensions?.height || null,
    colors: null,
    quality: video.quality,
    dither: null
  };
  onProgress({ stage: "complete", progress: 100, attempts: [selected], selected, message: `${codec.label} prêt` });
  return {
    ok: selected.ok,
    format: codec.extension,
    outputPath,
    outputName,
    durationSeconds,
    selected,
    attempts: [selected],
    targetBytes: video.targetMiB ? video.targetMiB * ONE_MIB : null,
    targetMiB: video.targetMiB,
    tools
  };
}

module.exports = {
  VIDEO_CODECS,
  buildEncodeArgs,
  buildOutputName,
  buildVideoScaleFilter,
  encodeVideo,
  normalizeVideoOptions,
  targetBitrateKbps
};
