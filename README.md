# Lithium · Kraken GIF Optimizer

[![GitHub release](https://img.shields.io/github/v/release/iugmojk/lithium?include_prereleases)](https://github.com/iugmojk/lithium/releases)
[![License: GPL-3.0-only](https://img.shields.io/badge/license-GPL--3.0--only-blue)](LICENSE)

A local Windows app for turning short clips into square GIFs for NZXT Kraken displays or exporting video. The French translation of the browser interface is in progress. This guide gives English equivalents for the labels used below.

![Lithium previewing a GIF made from a synthetic test pattern](docs/images/kgo-interface.png)

## What it does

- Trim clips and preview the crop before encoding.
- Choose a GIF size target or export H.264, H.265, VP9, or AV1 video, depending on your FFmpeg build.
- Queue conversions and reuse settings from local history. Optional tools add GIF encoding, web imports, upscaling, or frame interpolation.

The first GitHub release is a source preview. Standard GIF conversion uses FFmpeg and FFprobe. Luma transfer and some AI profiles require separate components. The companion Luma app's French translation is also in progress. See the [user guide](docs/usage.md) for supported tools and limitations.

## Install on Windows

1. Install [Node.js](https://nodejs.org/) 18 or later and [FFmpeg](https://ffmpeg.org/download.html). Add both `ffmpeg` and `ffprobe` to `PATH`.
2. Download and extract the source ZIP from [GitHub Releases](https://github.com/iugmojk/lithium/releases), or clone with Git.
3. Open PowerShell in the extracted or cloned folder and start the app. It has no npm dependencies.

```powershell
npm start
```

Open <http://localhost:4130>. You can also launch `start.bat` from File Explorer. To create a Start menu shortcut, run `.\install-start-menu.ps1` from the project folder.

## Try a sample conversion

1. Download [lithium-demo.mp4](https://github.com/iugmojk/lithium/releases/download/v1.2.0/lithium-demo.mp4), a two-second silent test pattern.
2. Before adding the clip, open **Paramètres avancés** (Advanced settings). Select **GIF** under **Format**, **32 MiB** under **Taille cible** (Target size), **FFmpeg** under **Moteur** (Encoder), and **Original** under **Amélioration** (Enhancement).
3. Drop the clip into **Déposer des vidéos** (Drop videos) and click **Générer le GIF** (Generate GIF).
4. Preview the GIF in the browser or open the finished file from the conversion history.

Lithium listens on the loopback interface and stores jobs and sources on your PC. Closing the terminal stops `npm start` and interrupts any active conversion.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md) to run tests or submit a change. Use [GitHub Issues](https://github.com/iugmojk/lithium/issues) for bugs and feature requests. See [SECURITY.md](SECURITY.md) for reporting vulnerabilities privately.

## License

Lithium is licensed under the [GNU General Public License v3.0 only](LICENSE). The [Tabler icons](public/icons/tabler/LICENSE) are distributed under their own MIT license.
