// Profils personnels enregistrés dans le navigateur.

import { barsCropInput, customProfiles, endTimeInput, startTimeInput, Studio } from "./dom.js";
import { state } from "./state.js";
import { updateButtonState } from "./queue-control.js";
import { createIcon } from "./icons.js";
import {
  applyEditorSettings, applyPreset, clearActiveProfile, isMp4Profile, saveActiveItemSettings
} from "./settings.js";
import { updateEstimate } from "./estimate.js";

const CUSTOM_PROFILES_KEY = "kgo-custom-profiles-v1";

// ------------------------------------------------- profils personnels

export function readCustomProfiles() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CUSTOM_PROFILES_KEY) || "[]");
    return Array.isArray(parsed) ? parsed.filter((item) => item?.id && item?.name && item?.settings) : [];
  } catch {
    return [];
  }
}

export function writeCustomProfiles(profiles) {
  localStorage.setItem(CUSTOM_PROFILES_KEY, JSON.stringify(profiles.slice(0, 12)));
}

export function renderCustomProfiles() {
  if (!customProfiles) return;
  customProfiles.innerHTML = "";
  for (const profile of readCustomProfiles()) {
    if (!isMp4Profile(profile.settings)) continue;
    const wrapper = document.createElement("div");
    wrapper.className = "custom-profile";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "profile-button custom";
    button.dataset.preset = `custom:${profile.id}`;
    const active = state.activeProfileName === `custom:${profile.id}`;
    button.setAttribute("aria-pressed", String(active));
    button.classList.toggle("active", active);
    const title = document.createElement("strong");
    title.textContent = profile.name;
    const detail = document.createElement("span");
    detail.textContent = profile.summary || "Profil personnel";
    button.append(title, detail);
    button.addEventListener("click", () => applyPreset(`custom:${profile.id}`));
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "custom-profile-remove";
    remove.title = `Supprimer le profil « ${profile.name} »`;
    remove.setAttribute("aria-label", remove.title);
    remove.append(createIcon("x"));
    remove.addEventListener("click", () => {
      writeCustomProfiles(readCustomProfiles().filter((item) => item.id !== profile.id));
      if (state.activeProfileName === `custom:${profile.id}`) clearActiveProfile();
      renderCustomProfiles();
    });
    wrapper.append(button, remove);
    customProfiles.appendChild(wrapper);
  }
}

export function describeSettings(settings) {
  const format = settings.outputFormat === "video"
    ? `Vidéo ${String(settings.videoCodec || "h264").toUpperCase()}`
    : settings.outputFormat === "luma-mp4" ? "MP4 Luma"
      : settings.targetMiB === "unlimited" ? "GIF sans limite" : `GIF ${settings.targetMiB} MiB`;
  return [format, Studio.hasStudioWork(settings) ? "atelier" : null].filter(Boolean).join(" · ");
}

export function applyCustomProfile(name) {
  const profile = readCustomProfiles().find((item) => `custom:${item.id}` === name);
  if (!profile) return;
  applyEditorSettings({
    ...profile.settings,
    startTime: startTimeInput.value,
    endTime: endTimeInput.value,
    barsCrop: barsCropInput.value,
    profile: name
  });
  state.activeProfileName = name;
  renderCustomProfiles();
  saveActiveItemSettings();
  updateButtonState();
  updateEstimate();
}
