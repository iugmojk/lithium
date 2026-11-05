// KGO 1.0 : atelier (retouches), sortie vidéo, recherche de boucle, détection des
// bandes noires et lecteur fidèle au Kraken. Tout ce qui est ici tourne dans le
// navigateur ; le serveur applique les mêmes réglages au moment de l'encodage.
(function () {
  "use strict";

  // Réglages propres à chaque entrée de la file, en plus de ceux d'app.js.
  const FIELDS = {
    videoCodec: { type: "select", fallback: "h264" },
    videoFrame: { type: "radio", fallback: "square" },
    videoSize: { type: "select", fallback: "1080" },
    videoQuality: { type: "radio", fallback: "high" },
    videoTargetMiB: { type: "value", fallback: "" },
    videoAudio: { type: "checkbox", on: "keep", off: "remove", fallback: "remove" },
    speed: { type: "select", fallback: "1" },
    brightness: { type: "value", fallback: "0" },
    contrast: { type: "value", fallback: "0" },
    saturation: { type: "value", fallback: "0" },
    sharpen: { type: "value", fallback: "0" },
    flipH: { type: "checkbox", on: "true", off: "", fallback: "" },
    flipV: { type: "checkbox", on: "true", off: "", fallback: "" },
    rotate: { type: "select", fallback: "0" },
    barsCrop: { type: "value", fallback: "" },
    loopMode: { type: "radio", fallback: "normal" },
    crossfade: { type: "value", fallback: "0.5" },
    interpolation: { type: "checkbox", on: "rife", off: "off", fallback: "off" },
    afterConvert: { type: "select", fallback: "none" },
    lumaName: { type: "value", fallback: "" }
  };

  function defaults() {
    const values = {};
    for (const [name, field] of Object.entries(FIELDS)) values[name] = field.fallback;
    return values;
  }

  function readFields(form) {
    const values = {};
    for (const [name, field] of Object.entries(FIELDS)) {
      if (field.type === "radio") {
        values[name] = form.querySelector(`input[name="${name}"]:checked`)?.value || field.fallback;
      } else if (field.type === "checkbox") {
        const input = form.querySelector(`input[name="${name}"]`);
        values[name] = input?.checked ? field.on : field.off;
      } else {
        const input = form.querySelector(`[name="${name}"]`);
        values[name] = input ? String(input.value) : field.fallback;
      }
    }
    return values;
  }

  function writeFields(form, settings) {
    for (const [name, field] of Object.entries(FIELDS)) {
      const value = settings[name] ?? field.fallback;
      if (field.type === "radio") {
        const input = form.querySelector(`input[name="${name}"][value="${value}"]`) ||
          form.querySelector(`input[name="${name}"][value="${field.fallback}"]`);
        if (input) input.checked = true;
      } else if (field.type === "checkbox") {
        const input = form.querySelector(`input[name="${name}"]`);
        if (input) input.checked = value === field.on;
      } else {
        const input = form.querySelector(`[name="${name}"]`);
        if (input) input.value = value;
      }
    }
  }

  function hasStudioWork(settings) {
    return Number(settings.speed || 1) !== 1 ||
      Number(settings.brightness || 0) !== 0 ||
      Number(settings.contrast || 0) !== 0 ||
      Number(settings.saturation || 0) !== 0 ||
      Number(settings.sharpen || 0) !== 0 ||
      settings.flipH === "true" ||
      settings.flipV === "true" ||
      Number(settings.rotate || 0) !== 0 ||
      Boolean(settings.barsCrop) ||
      (settings.loopMode || "normal") !== "normal";
  }

  // Aperçu en direct : l'élément <video> reçoit une approximation CSS des retouches.
  function applyPreviewEffects(video, settings) {
    if (!video) return;
    const brightness = 1 + Number(settings.brightness || 0) / 100 * 0.5;
    const contrast = 1 + Number(settings.contrast || 0) / 100 * (Number(settings.contrast) > 0 ? 0.8 : 0.6);
    const saturation = 1 + Number(settings.saturation || 0) / 100 * (Number(settings.saturation) > 0 ? 1.2 : 1);
    const filters = [];
    if (brightness !== 1) filters.push(`brightness(${brightness.toFixed(3)})`);
    if (contrast !== 1) filters.push(`contrast(${contrast.toFixed(3)})`);
    if (saturation !== 1) filters.push(`saturate(${saturation.toFixed(3)})`);
    video.style.filter = filters.join(" ");
    const transforms = [];
    const rotate = Number(settings.rotate || 0);
    if (rotate) transforms.push(`rotate(${rotate}deg)`);
    if (settings.flipH === "true") transforms.push("scaleX(-1)");
    if (settings.flipV === "true") transforms.push("scaleY(-1)");
    video.style.rotate = "";
    video.style.translate = "";
    video.style.setProperty("--studio-transform", transforms.join(" ") || "none");
    const crop = parseCrop(settings.barsCrop);
    video.style.objectViewBox = crop
      ? `inset(${(crop.y * 100).toFixed(2)}% ${((1 - crop.x - crop.w) * 100).toFixed(2)}% ${((1 - crop.y - crop.h) * 100).toFixed(2)}% ${(crop.x * 100).toFixed(2)}%)`
      : "";
    const speed = Number(settings.speed || 1);
    if (Number.isFinite(speed) && speed > 0 && video.playbackRate !== speed) {
      video.playbackRate = Math.min(4, Math.max(0.25, speed));
    }
  }

  function parseCrop(value) {
    if (!value) return null;
    const parts = String(value).split(",").map(Number);
    if (parts.length !== 4 || parts.some((part) => !Number.isFinite(part))) return null;
    return { x: parts[0], y: parts[1], w: parts[2], h: parts[3] };
  }

  // ------------------------------------------------- lecture image par image

  function createProbeVideo(src) {
    const video = document.createElement("video");
    video.muted = true;
    video.preload = "auto";
    video.playsInline = true;
    video.crossOrigin = "anonymous";
    video.src = src;
    return video;
  }

  function waitFor(target, eventName, timeoutMs = 8000) {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error("La vidéo ne répond pas."));
      }, timeoutMs);
      function cleanup() {
        clearTimeout(timer);
        target.removeEventListener(eventName, done);
        target.removeEventListener("error", failed);
      }
      function done() {
        cleanup();
        resolve();
      }
      function failed() {
        cleanup();
        reject(new Error("Lecture de la vidéo impossible."));
      }
      target.addEventListener(eventName, done, { once: true });
      target.addEventListener("error", failed, { once: true });
    });
  }

  async function openProbe(src) {
    const video = createProbeVideo(src);
    if (video.readyState < 1) await waitFor(video, "loadedmetadata");
    return video;
  }

  async function seekTo(video, seconds) {
    const target = Math.max(0, Math.min(seconds, (video.duration || seconds) - 0.001));
    if (Math.abs(video.currentTime - target) < 0.0005 && video.readyState >= 2) return;
    const seeked = waitFor(video, "seeked");
    video.currentTime = target;
    await seeked;
  }

  function sampleLuma(video, context, size) {
    context.drawImage(video, 0, 0, size, size);
    const pixels = context.getImageData(0, 0, size, size).data;
    const luma = new Float32Array(size * size);
    for (let index = 0; index < luma.length; index += 1) {
      const offset = index * 4;
      luma[index] = 0.299 * pixels[offset] + 0.587 * pixels[offset + 1] + 0.114 * pixels[offset + 2];
    }
    return luma;
  }

  function meanDifference(a, b) {
    let total = 0;
    for (let index = 0; index < a.length; index += 1) total += Math.abs(a[index] - b[index]);
    return total / a.length;
  }

  // Cherche les deux instants les plus semblables, assez éloignés pour faire une
  // vraie boucle : couper à la seconde image fait revenir sans saut à la première.
  async function findLoops(src, start, end, onProgress = () => {}) {
    const video = await openProbe(src);
    const duration = Math.max(0, end - start);
    if (duration < 0.6) throw new Error("Sélection trop courte pour chercher une boucle.");
    const step = Math.min(0.25, Math.max(1 / 15, duration / 160));
    const size = 32;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const samples = [];
    for (let time = start; time <= end - step / 2; time += step) {
      await seekTo(video, time);
      samples.push({ time, luma: sampleLuma(video, context, size) });
      onProgress(Math.round((samples.length * step / duration) * 85));
    }
    const minimum = Math.max(0.6, duration * 0.25);
    const candidates = [];
    for (let i = 0; i < samples.length; i += 1) {
      if (samples[i].time - start > duration * 0.5) break;
      for (let j = i + 1; j < samples.length; j += 1) {
        const length = samples[j].time - samples[i].time;
        if (length < minimum) continue;
        const difference = meanDifference(samples[i].luma, samples[j].luma);
        // À ressemblance égale, la boucle la plus longue l'emporte.
        candidates.push({ i, j, difference, score: difference - Math.min(3, length / duration * 3) });
      }
    }
    candidates.sort((a, b) => a.score - b.score);
    const picked = [];
    for (const candidate of candidates) {
      const startTime = samples[candidate.i].time;
      const endTime = samples[candidate.j].time;
      if (picked.some((item) => Math.abs(item.start - startTime) < 0.5 && Math.abs(item.end - endTime) < 0.5)) continue;
      picked.push({ start: startTime, end: endTime, difference: candidate.difference });
      if (picked.length === 3) break;
    }
    // Affinage de la fin de la meilleure boucle au trentième de seconde.
    if (picked[0]) {
      const best = picked[0];
      await seekTo(video, best.start);
      const reference = sampleLuma(video, context, size);
      let bestTime = best.end;
      let bestDifference = best.difference;
      for (let offset = -step; offset <= step + 1e-6; offset += 1 / 30) {
        const time = best.end + offset;
        if (time <= best.start + minimum || time > end) continue;
        await seekTo(video, time);
        const difference = meanDifference(reference, sampleLuma(video, context, size));
        if (difference < bestDifference) {
          bestDifference = difference;
          bestTime = time;
        }
      }
      best.end = bestTime;
      best.difference = bestDifference;
    }
    onProgress(100);
    video.removeAttribute("src");
    video.load();
    return picked.map((item) => ({
      start: Number(item.start.toFixed(2)),
      end: Number(item.end.toFixed(2)),
      similarity: Math.max(0, Math.min(100, Math.round(100 - item.difference / 2.55)))
    }));
  }

  // Bandes noires : zone éclairée commune à plusieurs images de la sélection.
  async function detectBars(src, start, end) {
    const video = await openProbe(src);
    const width = 192;
    const height = Math.max(2, Math.round(width * (video.videoHeight || 1) / (video.videoWidth || 1)));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { willReadFrequently: true });
    const rowMax = new Float32Array(height);
    const columnMax = new Float32Array(width);
    const span = Math.max(0.01, end - start);
    for (let index = 0; index < 8; index += 1) {
      await seekTo(video, start + span * (index + 0.5) / 8);
      context.drawImage(video, 0, 0, width, height);
      const pixels = context.getImageData(0, 0, width, height).data;
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          const offset = (y * width + x) * 4;
          const luma = 0.299 * pixels[offset] + 0.587 * pixels[offset + 1] + 0.114 * pixels[offset + 2];
          if (luma > rowMax[y]) rowMax[y] = luma;
          if (luma > columnMax[x]) columnMax[x] = luma;
        }
      }
    }
    video.removeAttribute("src");
    video.load();
    const threshold = 28;
    const first = (values) => values.findIndex((value) => value > threshold);
    const last = (values) => values.length - 1 - [...values].reverse().findIndex((value) => value > threshold);
    const top = first(rowMax);
    const left = first(columnMax);
    if (top < 0 || left < 0) return null;
    const bottom = last(rowMax);
    const right = last(columnMax);
    // Un demi-pour-cent de marge : la ligne grise du bord de bande disparaît aussi.
    const margin = 0.005;
    const crop = {
      x: Math.min(1, left / width + (left > 0 ? margin : 0)),
      y: Math.min(1, top / height + (top > 0 ? margin : 0)),
      w: 0,
      h: 0
    };
    crop.w = Math.max(0, (right + 1) / width - crop.x - (right < width - 1 ? margin : 0));
    crop.h = Math.max(0, (bottom + 1) / height - crop.y - (bottom < height - 1 ? margin : 0));
    if (crop.w > 0.985 && crop.h > 0.985) return null;
    if (crop.w < 0.25 || crop.h < 0.25) return null;
    return [crop.x, crop.y, crop.w, crop.h].map((value) => value.toFixed(4)).join(",");
  }

  // ----------------------------------------------- lecteur fidèle au Kraken

  // Les navigateurs affichent 100 ms toute image GIF de 10 ms ou moins : un GIF
  // « 60 FPS » y saccade. Ce lecteur respecte les délais réels, au rythme d'un
  // écran 60 Hz comme celui du Kraken, et mesure la cadence obtenue.
  class KrakenPlayer {
    static get supported() {
      return typeof window.ImageDecoder === "function";
    }

    constructor(canvas, onStats = () => {}) {
      this.canvas = canvas;
      this.context = canvas.getContext("2d");
      this.onStats = onStats;
      this.decoder = null;
      this.token = 0;
    }

    stop() {
      this.token += 1;
      if (this.decoder) {
        try { this.decoder.close(); } catch { /* déjà fermé */ }
      }
      this.decoder = null;
    }

    async play(url) {
      this.stop();
      const token = this.token;
      const response = await fetch(url, { cache: "no-store" });
      if (!response.ok) throw new Error("GIF introuvable.");
      const decoder = new ImageDecoder({ data: response.body, type: "image/gif" });
      this.decoder = decoder;
      await decoder.tracks.ready;
      await decoder.completed;
      const frameCount = decoder.tracks.selectedTrack.frameCount;
      let totalMs = 0;
      let shortest = Infinity;
      let index = 0;
      let shown = 0;
      let windowStart = performance.now();
      let due = performance.now();
      let pending = decoder.decode({ frameIndex: 0 });
      const loop = async () => {
        if (token !== this.token) return;
        const now = performance.now();
        if (now >= due) {
          let result;
          try {
            result = await pending;
          } catch {
            return;
          }
          if (token !== this.token) {
            result.image.close();
            return;
          }
          const frame = result.image;
          const durationMs = Math.max(1, (frame.duration || 100000) / 1000);
          this.context.drawImage(frame, 0, 0, this.canvas.width, this.canvas.height);
          frame.close();
          if (index < frameCount) {
            totalMs += durationMs;
            shortest = Math.min(shortest, durationMs);
          }
          shown += 1;
          index = (index + 1) % frameCount;
          due = Math.max(due + durationMs, now - 250);
          pending = decoder.decode({ frameIndex: index });
          if (now - windowStart >= 1000) {
            this.onStats({
              measuredFps: Math.round(shown * 1000 / (now - windowStart)),
              nominalFps: totalMs ? Math.round(Math.min(index || frameCount, frameCount) * 1000 / totalMs) : null,
              frameCount,
              shortestMs: Number.isFinite(shortest) ? Math.round(shortest) : null
            });
            shown = 0;
            windowStart = now;
          }
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
  }

  window.KGOStudio = {
    FIELDS,
    KrakenPlayer,
    applyPreviewEffects,
    defaults,
    detectBars,
    findLoops,
    hasStudioWork,
    readFields,
    writeFields
  };
})();
