// Comparaison des moteurs IA et optimisation supplémentaire.

import { form, maxFps, runState } from "./dom.js";
import { state } from "./state.js";
import { allocateQueueNumber, persistQueueState, storeQueueFile } from "./queue-store.js";
import { aiModelReady } from "./queue-control.js";
import { makeId } from "./util.js";
import { readJsonResponse } from "./api.js";
import {
  clearActiveProfile, getActiveItem, getInheritableEditorSettings, getItemSettings, isMp4Url,
  saveActiveItemSettings, setRadioValue, updateFpsOutput
} from "./settings.js";
import { getDisplayName, getQueueName, renderQueue, updateQueueItem } from "./queue.js";
import { clearFinalGif } from "./preview.js";
import { runQueueItems } from "./jobs.js";

// Comparaison des IA : une version par moteur disponible, memes reglages, et le nom
// du moteur incruste en bas a gauche (filigrane ajoute a la sortie finale).
const COMPARE_VARIANTS = [
  { label: "Sans IA", enhancement: "off" },
  { label: "Real-ESRGAN", enhancement: "anime-ai", aiModel: "realesrgan" },
  { label: "APISR ×2", enhancement: "anime-ai", aiModel: "apisr" },
  { label: "AniSD ×2", enhancement: "anime-ai", aiModel: "anisd" }
];
const COMPARE_BATCH_PREFIX = "Comparaison IA · ";
const COMPARE_SOURCE_FIELDS = [
  "sourceType", "file", "url", "sourceId", "sourceUrl", "accountName", "accountSlug",
  "inputName", "videoId", "videoUrl", "sizeBytes"
];

export function getCompareVariants() {
  return COMPARE_VARIANTS.filter((variant) => !variant.aiModel || aiModelReady(variant.aiModel));
}

// Une version de plus avec RIFE, sur le moteur choisi pour l'entree (ou sans IA).
function getRifeCompareVariant(settings) {
  if (!state.currentTools.rife) return [];
  const aiModel = settings.aiModel || "realesrgan";
  const base = (settings.enhancement === "anime-ai" && aiModelReady(aiModel)
    && COMPARE_VARIANTS.find((variant) => variant.aiModel === aiModel)) || COMPARE_VARIANTS[0];
  return [{ ...base, label: `${base.label} + RIFE`, interpolation: "rife" }];
}

export function canCompareItem(item) {
  return Boolean(item && (item.file || item.sourceId) && !["loading", "source-error"].includes(item.status));
}

async function compareUpscalers(base, settings) {
  const variants = [...getCompareVariants(), ...getRifeCompareVariant(settings)];
  if (state.isBusy || !canCompareItem(base) || variants.length < 2) return;
  const baseName = getQueueName(base);
  const items = variants.map((variant) => ({
    ...Object.fromEntries(COMPARE_SOURCE_FIELDS.filter((key) => base[key] != null).map((key) => [key, base[key]])),
    id: makeId(),
    queueNumber: allocateQueueNumber(),
    queueName: `${baseName} · ${variant.label}`,
    name: `${baseName} · ${variant.label}`,
    compareLabel: variant.label,
    status: "pending",
    detail: `Comparaison · ${variant.label}`,
    progress: 0,
    downloadUrl: null,
    selected: null,
    error: null,
    settings: {
      ...settings,
      enhancement: variant.enhancement,
      aiModel: variant.aiModel || settings.aiModel || "realesrgan",
      interpolation: variant.interpolation || "off"
    }
  }));
  state.queue.push(...items);
  persistQueueState();
  for (const item of items) storeQueueFile(item);
  renderQueue();
  await runQueueItems(items, "Comparaison des IA...", `${COMPARE_BATCH_PREFIX}${baseName}`);
  const done = items.filter((item) => item.status === "done");
  runState.textContent = `Comparaison : ${done.length}/${items.length} versions dans l'historique, le nom du moteur en bas à gauche.`;
  openComparison(`${COMPARE_BATCH_PREFIX}${baseName}`, done);
}

// Les entrees de l'historique d'avant le comparateur n'ont que leur moteur.
function compareLabelOf(item) {
  if (item.compareLabel) return item.compareLabel;
  const variant = item.enhancement === "off"
    ? COMPARE_VARIANTS[0]
    : COMPARE_VARIANTS.find((entry) => entry.aiModel === item.aiModel);
  return variant?.label || getDisplayName(item);
}

export function isCompareBatch(items) {
  return String(items[0]?.batchName || "").startsWith(COMPARE_BATCH_PREFIX);
}

export function openComparison(title, items) {
  const ready = items.filter((item) => item.downloadUrl);
  if (ready.length < 2 || !window.KGOCompare) return;
  if (!window.KGOCompare.supported && ready.some((item) => !isMp4Url(item.downloadUrl))) {
    runState.textContent = "Le comparateur de GIF demande Chrome ou Edge.";
    return;
  }
  window.KGOCompare.open({
    title,
    fps: Math.max(...ready.map((item) => Number(item.selected?.fps) || 0)) || 60,
    versions: ready.map((item) => ({
      label: compareLabelOf(item),
      url: item.downloadUrl,
      meta: [
        item.selected?.fps ? `${item.selected.fps} FPS` : null,
        item.selected?.mib ? `${item.selected.mib} MiB` : null
      ].filter(Boolean).join(" · ")
    }))
  });
}

export function compareActiveItem() {
  saveActiveItemSettings();
  const item = getActiveItem();
  if (item) compareUpscalers(item, { ...getItemSettings(item) });
}

export async function compareHistoryItem(entry) {
  if (state.isBusy || !entry?.id) return;
  runState.textContent = "Préparation de la source pour la comparaison...";
  try {
    const response = await fetch(`/api/sources/job/${encodeURIComponent(entry.id)}`, { method: "POST" });
    const payload = await readJsonResponse(response, "Source de cette conversion indisponible.");
    if (!response.ok || !payload.source) throw new Error(payload.error || "Source de cette conversion indisponible.");
    const source = payload.source;
    // Reglages actuels de l'editeur, sans l'extrait : il appartenait a l'ancienne video.
    await compareUpscalers({
      sourceType: source.sourceType,
      sourceId: source.id,
      sourceUrl: source.sourceUrl,
      accountName: source.accountName,
      accountSlug: source.accountSlug,
      inputName: source.inputName,
      videoUrl: source.videoUrl,
      sizeBytes: source.sizeBytes,
      queueName: getDisplayName(entry),
      status: "pending"
    }, getInheritableEditorSettings());
  } catch (error) {
    runState.textContent = error.message || "Comparaison impossible.";
  }
}

export async function optimizeActiveItemMore() {
  if (state.isBusy) return;
  const item = getActiveItem();
  if (!item || !item.downloadUrl) return;

  clearActiveProfile();
  const selected = item.selected || {};
  const currentTarget = String(selected.targetMiB || new FormData(form).get("targetMiB") || 60);
  const currentFps = Number(maxFps.value || 60);
  const selectedFps = Number(selected.fps || 0);
  const nextFps = Math.min(60, Math.max(currentFps, selectedFps + 5));

  setRadioValue("targetMiB", currentTarget);
  setRadioValue("priority", "quality");
  setRadioValue("engine", "auto");
  maxFps.value = String(nextFps);
  updateFpsOutput();
  saveActiveItemSettings();

  updateQueueItem(item, {
    status: "pending",
    detail: "Optimisation plus",
    progress: 0,
    downloadUrl: null,
    selected: null,
    error: null
  });
  clearFinalGif();
  await runQueueItems([item], "Optimisation plus...");
}
