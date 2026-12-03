# KGO icons

KGO uses a single icon set: **Tabler Icons**, "outline" style,
version **3.52.0** (https://github.com/tabler/tabler-icons, released on
November 14, 2026).

- MIT license, Copyright (c) 2020-2026 Paweł Kuna: full text in
  `public/icons/tabler/LICENSE`, to be kept next to the icons.
- The SVG files are copied as is into `public/icons/tabler/` (never a CDN,
  no npm dependency). For a new icon, take the file of the same version from
  the repository's `icons/outline/` folder and add it to this folder.
- Display: `<span class="icon icon-…" aria-hidden="true"></span>` inside a
  button that carries its own `aria-label` or `title`. The `.icon` class
  (`public/styles.css`) draws the SVG as a CSS mask with the text colour
  (`currentColor`): the icon follows the theme and the button state.
- No emoji or Unicode character used as an icon. The arrows in the text
  (« ← → : une image », « 1.2 → 1.3 ») are typography, not icons.

## Icons in use

| Class | File | Use |
|---|---|---|
| `icon-play` | `player-play.svg` | play (preview, comparison viewer, start an entry) |
| `icon-pause` | `player-pause.svg` | pause |
| `icon-refresh` | `refresh.svg` | run an already converted entry again |
| `icon-pencil` | `pencil.svg` | rename a queue entry |
| `icon-arrow-up` | `arrow-up.svg` | move an entry up |
| `icon-arrow-down` | `arrow-down.svg` | move an entry down |
| `icon-chevron-left` | `chevron-left.svg` | previous frame |
| `icon-chevron-right` | `chevron-right.svg` | next frame, collapsible section |
| `icon-plus` | `plus.svg` | expand a group |
| `icon-minus` | `minus.svg` | collapse a group |
| `icon-volume` | `volume.svg` | sound on |
| `icon-volume-off` | `volume-off.svg` | sound muted |
| `icon-x` | `x.svg` | delete, remove, close |

## Application icon

The browser and the Windows shortcut use the KGO monogram by default.
To customize the icon on your PC, put `app-icon.ico` and, if needed,
`app-icon.png` in `local-icons/` at the root of KGO. Git ignores this folder.
Run `install-start-menu.ps1` again to update the Windows shortcut.
If you set `KGO_DATA_DIR`, put the browser icons in `local-icons/` inside
that data folder. The Windows shortcut reads the icon from the project folder.
