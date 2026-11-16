// Icônes Tabler de l'interface.

// Icônes Tabler (docs/ICONES.md) : un <span class="icon icon-…">, jamais un
// caractère ni un emoji.
export function createIcon(name) {
  const icon = document.createElement("span");
  icon.className = `icon icon-${name}`;
  icon.setAttribute("aria-hidden", "true");
  return icon;
}

export function setIcon(element, name) {
  if (!element) return;
  for (const className of [...element.classList]) {
    if (className.startsWith("icon-")) element.classList.remove(className);
  }
  element.classList.add("icon", `icon-${name}`);
  element.textContent = "";
}
