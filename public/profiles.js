// Export et import des profils personnels (fichier JSON). Fonctions pures,
// chargées par la page et par les tests Node.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.KgoProfiles = api;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const FORMAT = "kgo-custom-profiles";
  const VERSION = 1;
  const MAX_PROFILES = 12;
  const MAX_NAME = 40;
  const MAX_SUMMARY = 80;
  const MAX_SETTING = 200;

  function exportProfiles(profiles, now = new Date()) {
    return JSON.stringify({
      format: FORMAT,
      version: VERSION,
      exportedAt: now.toISOString(),
      profiles: (Array.isArray(profiles) ? profiles : []).map((profile) => ({
        name: profile.name,
        summary: profile.summary || "",
        settings: profile.settings
      }))
    }, null, 2);
  }

  // Réglages : uniquement des valeurs simples, bornées. Un fichier modifié à la
  // main ne peut rien glisser d'autre dans l'éditeur.
  function cleanSettings(settings) {
    if (!settings || typeof settings !== "object" || Array.isArray(settings)) return null;
    const clean = {};
    for (const [key, value] of Object.entries(settings)) {
      if (!/^[A-Za-z][\w]{0,40}$/.test(key)) continue;
      if (key === "profile" || key === "startTime" || key === "endTime") continue;
      if (typeof value === "boolean") clean[key] = value;
      else if (typeof value === "number" && Number.isFinite(value)) clean[key] = String(value);
      else if (typeof value === "string") clean[key] = value.slice(0, MAX_SETTING);
    }
    return Object.keys(clean).length ? clean : null;
  }

  // Lit un fichier exporté et le fusionne aux profils existants : un profil du
  // même nom est remplacé, les autres sont ajoutés, douze au plus.
  function importProfiles(text, existing, makeId) {
    let parsed;
    try {
      parsed = JSON.parse(String(text || ""));
    } catch {
      throw new Error("Fichier illisible : ce n'est pas du JSON.");
    }
    const list = Array.isArray(parsed) ? parsed : parsed?.profiles;
    if (!Array.isArray(list) || (!Array.isArray(parsed) && parsed.format !== FORMAT)) {
      throw new Error("Ce fichier n'est pas un export de profils KGO.");
    }
    const result = Array.isArray(existing) ? existing.slice() : [];
    let added = 0;
    let replaced = 0;
    let skipped = 0;
    for (const entry of list) {
      const name = String(entry?.name || "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME);
      const settings = cleanSettings(entry?.settings);
      if (!name || !settings) {
        skipped += 1;
        continue;
      }
      const profile = {
        id: makeId(),
        name,
        settings,
        summary: String(entry.summary || "").slice(0, MAX_SUMMARY) || "Profil importé"
      };
      const index = result.findIndex((item) => item.name.toLocaleLowerCase("fr") === name.toLocaleLowerCase("fr"));
      if (index !== -1) {
        result[index] = { ...profile, id: result[index].id };
        replaced += 1;
      } else {
        result.push(profile);
        added += 1;
      }
    }
    const kept = result.slice(0, MAX_PROFILES);
    return { profiles: kept, added, replaced, skipped, dropped: result.length - kept.length };
  }

  return { FORMAT, MAX_PROFILES, cleanSettings, exportProfiles, importProfiles };
});
