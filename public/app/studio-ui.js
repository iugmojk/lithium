// Format de sortie et réglages du studio vidéo.

import {
  barsStatus, clearBarsButton, crossfadeField, form, lumaNameField, lumaNameInput, Studio,
  studioSettings, studioSummary, videoPanel, videoPreview
} from "./dom.js";
import { updateButtonState } from "./queue-control.js";
import {
  getActiveItem, getCheckedValue, normalizeFormatValue, saveActiveItemSettings
} from "./settings.js";
import { getQueueName } from "./queue.js";
import { updateCropPreview, updateEstimate } from "./estimate.js";

// ------------------------------------------------------------- KGO 1.0

export function updateFormatUi() {
  const format = normalizeFormatValue(getCheckedValue("outputFormat", "gif"));
  if (videoPanel) videoPanel.hidden = format !== "video";
  updateButtonState();
  updateEstimate();
}

export function updateStudioUi() {
  const settings = Studio.readFields(form);
  for (const output of document.querySelectorAll("[data-studio-output]")) {
    const name = output.dataset.studioOutput;
    const value = Number(settings[name] || 0);
    output.textContent = name === "crossfade"
      ? `${value.toFixed(1).replace(".", ",")} s`
      : `${value > 0 && name !== "sharpen" ? "+" : ""}${value}`;
  }
  if (crossfadeField) crossfadeField.hidden = settings.loopMode !== "crossfade";
  if (lumaNameField) {
    // Vide : Luma reprend le nom de l'entrée, affiché en filigrane.
    lumaNameField.hidden = settings.afterConvert === "none";
    const active = getActiveItem();
    lumaNameInput.placeholder = active ? getQueueName(active) : "nom de l'entrée";
  }
  const bits = [];
  if (Number(settings.speed) !== 1) bits.push(`×${String(settings.speed).replace(".", ",")}`);
  if (Number(settings.brightness) || Number(settings.contrast) || Number(settings.saturation)) bits.push("couleurs");
  if (Number(settings.sharpen)) bits.push("netteté");
  if (Number(settings.rotate)) bits.push(`${settings.rotate}°`);
  if (settings.flipH === "true" || settings.flipV === "true") bits.push("miroir");
  if (settings.barsCrop) bits.push("sans bandes");
  if (settings.loopMode === "pingpong") bits.push("aller-retour");
  if (settings.loopMode === "crossfade") bits.push("fondu");
  if (studioSummary) {
    studioSummary.textContent = bits.length ? `Actif : ${bits.join(" · ")}` : "Vitesse, couleurs, orientation, bandes noires, boucle";
  }
  studioSettings?.classList.toggle("active", bits.length > 0);
  if (barsStatus) {
    barsStatus.textContent = settings.barsCrop ? "Bandes noires retirées (recadrage appliqué)." : "Aucune bande retirée.";
  }
  if (clearBarsButton) clearBarsButton.hidden = !settings.barsCrop;
  const transforms = [];
  if (Number(settings.rotate)) transforms.push(`rotate(${settings.rotate}deg)`);
  if (settings.flipH === "true") transforms.push("scaleX(-1)");
  if (settings.flipV === "true") transforms.push("scaleY(-1)");
  videoPreview.dataset.studioTransform = transforms.join(" ");
  Studio.applyPreviewEffects(videoPreview, settings);
  updateCropPreview();
}

export function onStudioChanged() {
  updateStudioUi();
  saveActiveItemSettings();
  updateEstimate();
}

export function currentSourceUrl() {
  return videoPreview.currentSrc || videoPreview.src || "";
}
