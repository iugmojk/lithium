// Fluidification RIFE (rife-ncnn-vulkan, modele v4.6). L'anime est souvent anime
// « en deux » ou « en trois » : les images en double sont d'abord retirees, RIFE
// invente les images intermediaires entre deux dessins proches, puis la sequence est
// reechantillonnee a la cadence visee. Les longues poses et les changements de plan
// restent tels quels : les fondre donnerait un glissement ou un fantome.
const fs = require("fs/promises");
const path = require("path");

const RIFE_DIR = path.resolve(__dirname, "..", "tools", "rife");
const RIFE_PATH = path.join(RIFE_DIR, "rife-ncnn-vulkan.exe");
// Le nom du dossier doit contenir « rife-v4 » : l'exe y reconnait un modele a pas libre.
const RIFE_MODEL_DIR = path.join(RIFE_DIR, "rife-v4.6");
// Au-dela, l'ecart entre deux dessins est une pose, pas un mouvement (un dessin
// tenu trois images a 24 FPS dure 0,125 s).
const MAX_GAP_SECONDS = 0.15;
// Score scdet (0 a 100) a partir duquel deux dessins appartiennent a deux plans.
const SCENE_SCORE = 10;
const MAX_STEPS = 8;
const SCORES_FILE = "scores.txt";

function normalizeInterpolation(value) {
  return value === "rife" ? "rife" : "off";
}

async function getRifeStatus() {
  try {
    await fs.access(RIFE_PATH);
    await fs.access(path.join(RIFE_MODEL_DIR, "flownet.param"));
    return { ready: true, path: RIFE_PATH };
  } catch {
    return { ready: false, path: null };
  }
}

// Filtre ajoute apres l'extraction : numero d'image source comme horodatage, doublons
// retires (en gbrp, sans perte), score de changement de plan entre dessins successifs.
function buildDedupeFilter() {
  return [
    "setpts=N",
    "format=gbrp",
    "mpdecimate",
    "scdet=threshold=100",
    `metadata=mode=print:key=lavfi.scd.score:file=${SCORES_FILE}`
  ].join(",");
}

// Sortie de « metadata=print » : une ligne frame/pts, puis le score du dessin.
function parseSceneScores(text) {
  const kept = [];
  for (const match of String(text || "").matchAll(/pts:(\d+)[^\n]*\r?\n\s*lavfi\.scd\.score=([\d.]+)/g)) {
    kept.push({ index: Number(match[1]), score: Number(match[2]) });
  }
  return kept.sort((a, b) => a.index - b.index);
}

// Plan de la sequence finale : pour chaque image a la cadence visee, soit un dessin
// d'origine, soit l'image RIFE de l'ecart concerne. RIFE, en mode dossier, produit
// `steps` images par ecart (pas 0, 1/steps, ...), numerotees a partir de 1.
function planInterpolation({ kept, sourceFps, totalFrames, targetFps }) {
  if (!kept.length || !(sourceFps > 0) || !(targetFps > 0)) throw new Error("Plan d'interpolation impossible.");
  const lastIndex = kept[kept.length - 1].index;
  const sourceFrames = Math.max(totalFrames || 0, lastIndex + 1);
  const smooth = kept.slice(0, -1).map((frame, j) => {
    const next = kept[j + 1];
    return (next.index - frame.index) / sourceFps <= MAX_GAP_SECONDS && next.score < SCENE_SCORE;
  });
  const widestGap = smooth.reduce((widest, isSmooth, j) => (
    isSmooth ? Math.max(widest, (kept[j + 1].index - kept[j].index) / sourceFps) : widest
  ), 0);
  const steps = Math.max(1, Math.min(MAX_STEPS, Math.ceil(widestGap * targetFps - 1e-9)));
  const outputCount = Math.max(1, Math.round(sourceFrames / sourceFps * targetFps));

  const frames = [];
  let j = 0;
  for (let output = 0; output < outputCount; output += 1) {
    const position = output * sourceFps / targetFps;
    while (j + 1 < kept.length && kept[j + 1].index <= position + 1e-9) j += 1;
    if (j + 1 >= kept.length || !smooth[j] || steps === 1) {
      frames.push({ source: kept[j].index });
      continue;
    }
    const start = kept[j].index;
    const step = Math.round((position - start) / (kept[j + 1].index - start) * steps);
    if (step <= 0) frames.push({ source: start });
    else if (step >= steps) frames.push({ source: kept[j + 1].index });
    else frames.push({ rife: j * steps + step + 1 });
  }
  return {
    steps,
    rifeFrameCount: kept.length * steps,
    needsRife: frames.some((frame) => frame.rife),
    frames
  };
}

function sourceFrameName(index) {
  return `frame-${String(index).padStart(8, "0")}.png`;
}

function rifeFrameName(number) {
  return `${String(number).padStart(8, "0")}.png`;
}

module.exports = {
  MAX_GAP_SECONDS,
  RIFE_MODEL_DIR,
  RIFE_PATH,
  SCENE_SCORE,
  SCORES_FILE,
  buildDedupeFilter,
  getRifeStatus,
  normalizeInterpolation,
  parseSceneScores,
  planInterpolation,
  rifeFrameName,
  sourceFrameName
};
