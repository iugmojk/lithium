// Comparateur des IA : les versions d'une « Comparaison IA » côte à côte, sur une
// horloge commune (GIF décodés image par image, vidéos recalées sur cette horloge),
// en rideau ou en grille, avec un zoom en pixels réels.
(function () {
  "use strict";

  const VIDEO_PATTERN = /\.(mp4|m4v|webm|mov)(?:[?#]|$)/i;
  const ZOOMS = [1, 2, 4];
  // Écart toléré entre une vidéo en lecture et l'horloge commune avant de la recaler.
  const VIDEO_DRIFT_S = 0.12;

  function loopTime(t, duration) {
    return duration > 0 ? ((t % duration) + duration) % duration : 0;
  }

  function formatTime(seconds) {
    return `${seconds.toFixed(2).replace(".", ",")} s`;
  }

  // GIF : délais réels de chaque image, décodage à la demande (une image à la fois).
  class GifLayer {
    constructor(url) {
      this.url = url;
      this.element = document.createElement("canvas");
      this.decoder = null;
      this.starts = [];
      this.durations = [];
      this.duration = 0;
      this.shown = -1;
      this.wanted = -1;
      this.drawing = false;
      this.closed = false;
    }

    async load() {
      const response = await fetch(this.url, { cache: "no-store" });
      if (!response.ok) throw new Error("Version introuvable.");
      this.decoder = new ImageDecoder({ data: response.body, type: "image/gif" });
      await this.decoder.tracks.ready;
      await this.decoder.completed;
      const frameCount = this.decoder.tracks.selectedTrack.frameCount;
      for (let index = 0; index < frameCount; index += 1) {
        const { image } = await this.decoder.decode({ frameIndex: index });
        if (index === 0) {
          this.element.width = image.displayWidth;
          this.element.height = image.displayHeight;
        }
        this.starts.push(this.duration);
        const seconds = Math.max(0.01, (image.duration || 100000) / 1e6);
        this.durations.push(seconds);
        this.duration += seconds;
        image.close();
      }
    }

    get size() {
      return { width: this.element.width, height: this.element.height };
    }

    get frameStep() {
      return Math.min(...this.durations);
    }

    frameAt(t) {
      const time = loopTime(t, this.duration);
      let low = 0;
      let high = this.starts.length - 1;
      while (low < high) {
        const middle = Math.ceil((low + high) / 2);
        if (this.starts[middle] <= time) low = middle;
        else high = middle - 1;
      }
      return low;
    }

    show(t) {
      this.wanted = this.frameAt(t);
      if (!this.drawing && this.wanted !== this.shown) this.draw();
    }

    async draw() {
      this.drawing = true;
      while (!this.closed && this.wanted !== this.shown) {
        const index = this.wanted;
        try {
          const { image } = await this.decoder.decode({ frameIndex: index });
          if (!this.closed) this.element.getContext("2d").drawImage(image, 0, 0);
          image.close();
        } catch {
          break;
        }
        this.shown = index;
      }
      this.drawing = false;
    }

    close() {
      this.closed = true;
      try { this.decoder?.close(); } catch { /* déjà fermé */ }
    }
  }

  class VideoLayer {
    constructor(url) {
      this.url = url;
      this.element = document.createElement("video");
      this.element.muted = true;
      this.element.loop = true;
      this.element.playsInline = true;
      this.element.preload = "auto";
      this.duration = 0;
    }

    load() {
      return new Promise((resolve, reject) => {
        this.element.addEventListener("loadeddata", () => {
          this.duration = this.element.duration || 0;
          resolve();
        }, { once: true });
        this.element.addEventListener("error", () => reject(new Error("Version illisible.")), { once: true });
        this.element.src = this.url;
      });
    }

    get size() {
      return { width: this.element.videoWidth, height: this.element.videoHeight };
    }

    get frameStep() {
      return null;
    }

    show(t, playing) {
      const video = this.element;
      const target = loopTime(t, this.duration);
      const gap = Math.abs(video.currentTime - target);
      const drift = Math.min(gap, this.duration - gap);
      if (playing) {
        if (video.paused) video.play().catch(() => {});
        if (drift > VIDEO_DRIFT_S) video.currentTime = target;
      } else {
        if (!video.paused) video.pause();
        if (drift > 0.001) video.currentTime = target;
      }
    }

    close() {
      this.element.pause();
      this.element.removeAttribute("src");
      this.element.load();
    }
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  class Comparator {
    constructor({ title, versions, fps }) {
      this.versions = versions;
      this.fps = fps;
      this.layers = versions.map((version) => (
        VIDEO_PATTERN.test(version.url) ? new VideoLayer(version.url) : new GifLayer(version.url)
      ));
      this.mode = versions.length > 2 ? "grid" : "curtain";
      this.left = 0;
      this.right = 1;
      this.split = 50;
      this.zoom = 1;
      this.origin = { x: 50, y: 50 };
      this.time = 0;
      this.playing = false;
      this.clockStart = 0;
      this.duration = 0;
      this.frame = 0;
      this.build(title);
    }

    build(title) {
      const dialog = el("dialog", "compare-dialog");
      dialog.setAttribute("aria-label", title);

      const head = el("header", "compare-head");
      const heading = el("div", "compare-heading");
      heading.append(el("strong", "", title), el("small", "", `${this.versions.length} versions, mêmes réglages`));
      const modes = el("div", "compare-modes");
      modes.setAttribute("role", "group");
      modes.setAttribute("aria-label", "Disposition");
      this.modeButtons = {};
      for (const [mode, label] of [["curtain", "Rideau"], ["grid", "Grille"]]) {
        const button = el("button", "compare-chip", label);
        button.type = "button";
        button.addEventListener("click", () => this.setMode(mode));
        this.modeButtons[mode] = button;
        modes.appendChild(button);
      }
      const close = el("button", "compare-close");
      const closeIcon = el("span", "icon icon-x");
      closeIcon.setAttribute("aria-hidden", "true");
      close.appendChild(closeIcon);
      close.type = "button";
      close.setAttribute("aria-label", "Fermer le comparateur");
      close.addEventListener("click", () => dialog.close());
      head.append(heading, modes, close);

      this.pickers = el("div", "compare-pickers");
      this.leftSelect = this.picker("À gauche", (index) => { this.left = index; this.layout(); });
      this.rightSelect = this.picker("À droite", (index) => { this.right = index; this.layout(); });

      this.stage = el("div", "compare-stage");
      this.status = el("p", "compare-status", "Chargement des versions...");
      this.stage.appendChild(this.status);
      this.bindStage();

      const transport = el("footer", "compare-transport");
      const previous = this.button("chevron-left", "Image précédente (←)", () => this.step(-1));
      this.playButton = this.button("play", "Lecture (Espace)", () => this.toggle());
      const next = this.button("chevron-right", "Image suivante (→)", () => this.step(1));
      this.timeline = el("input", "compare-timeline");
      Object.assign(this.timeline, { type: "range", min: "0", max: "1", step: "any", value: "0" });
      this.timeline.setAttribute("aria-label", "Position");
      this.timeline.addEventListener("input", () => {
        this.pause();
        this.seek(Number(this.timeline.value));
      });
      this.clock = el("span", "compare-clock", formatTime(0));
      this.zoomButton = this.button("×1", "Zoom en pixels réels (Z)", () => this.cycleZoom());
      this.zoomButton.classList.add("compare-zoom-button");
      transport.append(previous, this.playButton, next, this.timeline, this.clock, this.zoomButton);

      const hint = el("p", "compare-hint",
        "Espace lecture · ← → une image · Z zoom, qui suit la souris · glisse sur l'image pour déplacer le rideau");

      dialog.append(head, this.pickers, this.stage, transport, hint);
      dialog.addEventListener("keydown", (event) => this.onKey(event));
      dialog.addEventListener("close", () => this.destroy());
      this.dialog = dialog;
    }

    picker(label, onChange) {
      const wrap = el("label", "compare-picker");
      const select = el("select");
      this.versions.forEach((version, index) => select.appendChild(new Option(version.label, String(index))));
      select.addEventListener("change", () => onChange(Number(select.value)));
      wrap.append(el("span", "", label), select);
      this.pickers.appendChild(wrap);
      return select;
    }

    // Bouton à icône Tabler (docs/ICONES.md) ; le titre sert de libellé.
    button(iconName, title, onClick) {
      const button = el("button", "compare-chip");
      const icon = el("span", `icon icon-${iconName}`);
      icon.setAttribute("aria-hidden", "true");
      button.appendChild(icon);
      button.type = "button";
      button.title = title;
      button.setAttribute("aria-label", title);
      button.addEventListener("click", onClick);
      return button;
    }

    bindStage() {
      let dragging = false;
      const position = (event) => {
        const box = this.stage.querySelector(".compare-cell")?.getBoundingClientRect();
        if (!box) return null;
        return {
          x: Math.max(0, Math.min(100, ((event.clientX - box.left) / box.width) * 100)),
          y: Math.max(0, Math.min(100, ((event.clientY - box.top) / box.height) * 100))
        };
      };
      this.stage.addEventListener("pointerdown", (event) => {
        if (this.mode !== "curtain" || !this.ready) return;
        dragging = true;
        this.stage.setPointerCapture(event.pointerId);
        const point = position(event);
        if (point) this.setSplit(point.x);
      });
      this.stage.addEventListener("pointermove", (event) => {
        if (!this.ready) return;
        if (this.mode === "grid") {
          // En grille, l'origine du zoom est prise dans la case survolée.
          const cell = event.target.closest(".compare-cell");
          if (!cell || this.zoom === 1) return;
          const box = cell.getBoundingClientRect();
          this.setOrigin(((event.clientX - box.left) / box.width) * 100, ((event.clientY - box.top) / box.height) * 100);
          return;
        }
        const point = position(event);
        if (!point) return;
        if (dragging) this.setSplit(point.x);
        else if (this.zoom > 1) this.setOrigin(point.x, point.y);
      });
      const stop = () => { dragging = false; };
      this.stage.addEventListener("pointerup", stop);
      this.stage.addEventListener("pointercancel", stop);
    }

    async open() {
      document.body.appendChild(this.dialog);
      this.dialog.showModal();
      try {
        await Promise.all(this.layers.map((layer) => layer.load()));
      } catch (error) {
        this.status.textContent = error.message || "Impossible de charger les versions.";
        return;
      }
      if (!this.dialog.open) return;
      this.duration = Math.max(...this.layers.map((layer) => layer.duration));
      const steps = this.layers.map((layer) => layer.frameStep).filter(Boolean);
      this.frame = steps.length ? Math.min(...steps) : 1 / (this.fps || 60);
      this.timeline.max = String(this.duration);
      const { width, height } = this.layers[0].size;
      if (width && height) {
        this.stage.style.setProperty("--compare-ratio", `${width} / ${height}`);
        this.stage.style.setProperty("--compare-aspect", String(width / height));
      }
      this.stage.style.setProperty("--compare-rows", String(Math.ceil(this.versions.length / 2)));
      this.status.remove();
      this.ready = true;
      this.leftSelect.value = String(this.left);
      this.rightSelect.value = String(this.right);
      this.layout();
      this.render();
      this.tick = this.tick.bind(this);
      requestAnimationFrame(this.tick);
    }

    setMode(mode) {
      this.mode = mode;
      this.layout();
    }

    caption(index, extraClass = "") {
      const version = this.versions[index];
      const caption = el("div", `compare-caption ${extraClass}`.trim());
      caption.append(el("strong", "", version.label));
      if (version.meta) caption.append(el("small", "", version.meta));
      return caption;
    }

    layer(index, extraClass = "") {
      const layer = el("div", `compare-layer ${extraClass}`.trim());
      if (index != null) layer.appendChild(this.layers[index].element);
      return layer;
    }

    layout() {
      for (const [mode, button] of Object.entries(this.modeButtons)) {
        button.setAttribute("aria-pressed", String(mode === this.mode));
      }
      this.pickers.hidden = this.mode !== "curtain";
      if (!this.ready) return;
      this.stage.replaceChildren();
      this.stage.className = `compare-stage ${this.mode}`;
      if (this.mode === "curtain") {
        // Une seule case : la version de droite par-dessus, découpée à la position du rideau.
        // Une même version des deux côtés n'a qu'un élément : le calque du dessus reste vide.
        const cell = el("div", "compare-cell");
        this.overLayer = this.layer(this.left === this.right ? null : this.right, "compare-over");
        this.divider = el("div", "compare-divider");
        cell.append(
          this.layer(this.left),
          this.overLayer,
          this.caption(this.left),
          this.caption(this.right, "compare-caption-right"),
          this.divider
        );
        this.stage.appendChild(cell);
      } else {
        this.overLayer = null;
        this.divider = null;
        this.versions.forEach((_, index) => {
          const cell = el("div", "compare-cell");
          cell.append(this.layer(index), this.caption(index));
          this.stage.appendChild(cell);
        });
      }
      this.setSplit(this.split);
      this.applyZoom();
    }

    setSplit(percent) {
      this.split = percent;
      if (this.overLayer) this.overLayer.style.clipPath = `inset(0 0 0 ${percent}%)`;
      if (this.divider) this.divider.style.left = `${percent}%`;
    }

    setOrigin(x, y) {
      this.origin = { x, y };
      this.applyZoom();
    }

    cycleZoom() {
      this.zoom = ZOOMS[(ZOOMS.indexOf(this.zoom) + 1) % ZOOMS.length];
      this.zoomButton.textContent = `×${this.zoom}`;
      this.applyZoom();
    }

    applyZoom() {
      this.stage.classList.toggle("zoomed", this.zoom > 1);
      for (const layer of this.layers) {
        layer.element.style.transform = this.zoom > 1 ? `scale(${this.zoom})` : "";
        layer.element.style.transformOrigin = `${this.origin.x}% ${this.origin.y}%`;
      }
    }

    toggle() {
      if (this.playing) this.pause();
      else this.play();
    }

    play() {
      if (!this.ready) return;
      this.playing = true;
      this.clockStart = performance.now() - this.time * 1000;
      this.playButton.querySelector(".icon").className = "icon icon-pause";
    }

    pause() {
      // Position exacte à l'instant de la pause, même si l'onglet a sauté des images.
      if (this.playing) this.time = loopTime((performance.now() - this.clockStart) / 1000, this.duration);
      this.playing = false;
      this.playButton.querySelector(".icon").className = "icon icon-play";
      this.render();
    }

    seek(time) {
      this.time = loopTime(time, this.duration);
      this.render();
    }

    step(direction) {
      if (!this.ready) return;
      this.pause();
      // Calé sur la grille des images pour ne jamais tomber entre deux.
      const index = Math.round(this.time / this.frame) + direction;
      this.seek(index * this.frame);
    }

    tick(now) {
      if (!this.dialog.open) return;
      if (this.playing) {
        this.time = loopTime((now - this.clockStart) / 1000, this.duration);
        this.render();
      }
      requestAnimationFrame(this.tick);
    }

    render() {
      if (!this.ready) return;
      for (const layer of this.layers) layer.show(this.time, this.playing);
      this.timeline.value = String(this.time);
      this.clock.textContent = formatTime(this.time);
    }

    onKey(event) {
      // Les raccourcis de l'éditeur ne doivent pas agir derrière le comparateur.
      event.stopPropagation();
      if (event.target instanceof HTMLSelectElement || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === " ") {
        event.preventDefault();
        this.toggle();
      } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        this.step(event.key === "ArrowLeft" ? -1 : 1);
      } else if (event.key === "z" || event.key === "Z") {
        this.cycleZoom();
      }
    }

    destroy() {
      this.playing = false;
      for (const layer of this.layers) layer.close();
      this.dialog.remove();
    }
  }

  window.KGOCompare = {
    // Les GIF passent par ImageDecoder (Chrome, Edge) pour tenir l'horloge commune.
    supported: typeof window.ImageDecoder === "function",
    loopTime,
    open(options) {
      const comparator = new Comparator(options);
      comparator.open();
      return comparator;
    }
  };
})();
