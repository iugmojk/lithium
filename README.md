# Kraken GIF Optimizer

Local Windows application that converts a short video into a GIF optimized for an NZXT Kraken Elite 360 RGB screen, into an MP4 for Luma, or into a video (H.264, H.265, VP9, AV1).

The French translation of KGO's interface is still in progress. This README
quotes the French labels as they appear on screen and gives their English
equivalents where helpful.

## Quick start

1. Install Node.js 18 or later and add FFmpeg and FFprobe to the Windows `PATH`.
2. Clone the repository or download its archive from GitHub, then extract it.
3. Run `start.bat` or `npm start`, then open <http://localhost:4130>.

There are no npm dependencies to install. For a first GIF conversion, drop a
local video and pick the `NZXT CAM 32` profile. GIF and video exports work
with FFmpeg and FFprobe. Sending results to [Luma](#luma--coming-soon)
requires it to be running on the same PC.

To create a Start menu shortcut, run `./install-start-menu.ps1` from
PowerShell in the project folder.
To run the tests, run `npm test`.

## Luma — Coming Soon

Lithium started as a companion app for **Luma** (project codename **Bismuth**),
an independent Windows application for hardware control and personalization.

Luma aims to provide the following features.

- Centralized RGB control for devices from multiple brands.
- Direct USB communication with NZXT Kraken displays, independently of NZXT CAM.
- Animated lighting effects and customizable scenes.
- GIF and video playback with optimized media caching.
- Hardware monitoring and cooling control.
- Integration with Lithium for media processing.

Luma is in active development. Its repository remains private while the
architecture, performance, stability, and hardware compatibility are refined.
The Luma interface is currently being translated into French.

[Luma (Bismuth) on GitHub — private repository](https://github.com/iugmojk/bismuth)

## License

KGO's code is licensed under the [GNU General Public License version 3](LICENSE)
(`GPL-3.0-only`).

The [Tabler icons](public/icons/tabler/LICENSE) are under the MIT license.

## What's new in version 1.2 (November 12, 2026)

- **`Arrêter`** (Stop, in the queue header): cancels the running conversion,
  including AI, RIFE, FFmpeg, gifski and yt-dlp, then stops the queue. The
  entry goes back to « en attente » (waiting), marked « Annulée » (cancelled);
  the cancelled conversion stays in the history with its source, without its
  attempts. Route: `POST /api/jobs/{id}/cancel` (200 if it was waiting, 202 if
  it was running).
- **One conversion at a time**: the server processes conversions in order of
  arrival, watch folder included, instead of running them in parallel on the
  graphics card. A waiting conversion shows « En attente : N conversions avant
  celle-ci » (waiting: N conversions ahead of this one).
- **`Réglages`** (Settings, in the history): applies the format, the workshop
  settings, the AI, the frame interpolation and the Luma send of a past
  conversion to the active entry. The excerpt, the detected black bars and the
  name in Luma stay those of the entry. Conversions made before 1.2 did not
  keep their settings.
- **`Dossier`** (Folder, in the history): opens File Explorer with the file
  selected (`POST /api/jobs/{id}/reveal`, Windows only).
- **End-of-queue chime** (`Paramètres avancés > Alertes`, i.e. Advanced
  settings > Alerts): a small chime produced by KGO, with its own volume (25 %
  by default), when a queue or a conversion finishes; it can be turned off.
  While a queue runs, the tab title shows the progress
  (`42 % · Kraken GIF Optimizer`), then « Terminé » (done) or « Erreur »
  (error) if the tab was in the background.
- **`Exporter les profils` / `Importer`** (Export profiles / Import, below the
  profiles): saves the personal profiles to a JSON file and loads them back; a
  profile with the same name is replaced, twelve at most.

Fixes:

- A gifski process that stopped while FFmpeg was still sending it frames
  (crash or cancellation) brought down the whole server (unhandled `EPIPE`);
  the attempt now fails cleanly.
- A conversion cut off by closing KGO stayed « En cours » (in progress)
  forever and `Nettoyer` (Clean up) did not delete it: it now shows up as
  « Interrompue » (interrupted).
- `job.json` is written atomically: a shutdown in the middle of a write no
  longer leaves an empty file, which the history used to take for an old
  finished conversion, showing an intermediate attempt as the result.
- A `Range: bytes=-N` request (end of file) received the start of the file.
- A badly encoded address (`%E0`) gave a 500 error; a neighbouring folder
  named `public…` can no longer be reached through the static files.
- An upload that is too large now gets a 413 response with the limit
  (750 MiB) instead of a 500 error.

## What's new in version 1.1 (October 31, 2026)

- **`Fluidifier (RIFE)`** (Smooth with RIFE): intermediate frames for anime
  animated on twos or threes (see [RIFE frame interpolation](#rife-frame-interpolation-october-31-2026)
  below).
- **Side-by-side viewer** for the versions produced by « Comparer les IA »
  (Compare AIs), which also adds a `+ RIFE` version when RIFE is installed.
- **One-click yt-dlp update** from `Configuration moteur` (Engine
  configuration).
- **Security**: a web page can no longer change anything in KGO (see
  [Local contract added](#local-contract-added)).

After updating, close KGO's `node.exe` and start it again: the interface shows
« Serveur ancien » (old server) as long as the old server is running.

## What's new in version 1.0 (October 12, 2026)

KGO no longer only makes GIFs for the Kraken screen: it is a small local video
studio, connected to Luma in both directions.

- **Video output** (`Format > Vidéo`, or the `Vidéo HD`, `Partage 25 Mo` and
  `WebM léger` profiles): MP4 H.264, MP4 H.265, WebM VP9 or WebM AV1; square
  frame for the Kraken or original aspect ratio; 640, 720, 1080 px or the
  source resolution, never upscaled (the file name gives the resolution
  actually obtained); constant quality (high, balanced, light) or a **target
  size** in MiB, met in two passes; sound kept or removed.
- **`Atelier`** (Workshop): speed from ×0.25 to ×4 (the sound follows),
  brightness, contrast, saturation, sharpness, mirroring, rotation. The
  preview shows these adjustments live.
- **Black bars**: « Détecter et retirer » (Detect and remove) finds the useful
  area shared by several frames of the excerpt and crops to it.
- **Perfect loop**: `Aller-retour` (ping-pong: the video, then the video
  reversed) or `Fondu` (crossfade: the end fades into the start, adjustable
  duration). « Trouver la boucle » (Find the loop) searches the excerpt for
  the two most similar moments and offers three loops ready to apply.
- **Kraken-accurate preview**: browsers display any GIF frame of 10 ms or less
  for 100 ms, so a 60 FPS GIF stutters there. The result preview now respects
  the real delays, at the pace of a 60 Hz screen, and shows the measured frame
  rate.
- **Live Luma link**: the badge in the header shows whether Luma is open and
  which scene it is displaying. A result can be added to Luma, become a
  **matching scene** (the media on the Kraken, its colours on the fans, the RAM
  and the GPU) or be **shown on the Kraken right away**. The
  `Après la conversion` (After conversion) menu does the same automatically
  for each entry. The `Nom dans Luma` (Name in Luma) field, below that menu and
  in the result, names the media and the scene; if empty, Luma receives the
  entry's name. The provenance (TikTok account and link) is passed along in
  every case.
- **Luma → KGO**: the « Vers KGO » (To KGO) button on a Luma media item drops
  it into KGO's queue (starting KGO if needed) to crop, enhance or convert it.
- **Watch folder** (`Paramètres avancés`): each new video dropped into a
  folder is converted with the saved settings, then goes through
  `Après la conversion`. What was already there is not converted, and the
  files in the folder are never modified.
- **Personal profiles**: « Enregistrer ces réglages comme profil » (Save these
  settings as a profile) keeps the format, the workshop settings and the Luma
  send under a name (twelve at most).
- **History**: search, filter (GIF, MP4 for Luma, videos, sent to Luma,
  errors), deletion of a single conversion, disk space used and « Nettoyer les
  sources » (Clean up sources: sources older than 7 days, except those in the
  queue). « Reconvertir la source » (Reconvert the source) opens the original
  media in the queue and preselects « MP4 pour Luma » (MP4 for Luma). You can
  pick another format before starting the export.
- **Shortcuts**: Space play, I / O start and end, ← → one frame (Shift: one
  second), Ctrl+Enter convert.
- **Input formats**: MKV, AVI and GIF in addition to MP4, MOV and WebM.
- Fix: the progress of the « MP4 pour Luma » encode stayed stuck (missing `\d`
  pattern).

### Local contract added

Everything stays on `127.0.0.1`:

- `GET /api/luma/status`: whether Luma is reachable, version, mode, active
  scene;
- `POST /api/jobs/{id}/luma` with `{"mode": "add" | "scene" | "show"}`;
- `POST /api/inbox/file` with `{"path", "name", "origin"}`: absolute path of a
  video or a GIF; refused with a foreign `Origin` header or without
  `Content-Type: application/json`, so that a web page cannot drop a path
  there;
- `POST /api/sources/inbox/{id}`: copy (or conversion to MP4 for the preview)
  of the received file into `sources/`;
- `GET /api/storage`, `DELETE /api/jobs/{id}`, `POST /api/sources/cleanup`;
- `GET /api/watch` and `POST /api/watch` (`watch.json` in the data folder).

`KGO_LUMA_PORT` changes Luma's port (tests); 43129 by default.

The whole API refuses a `Host` header other than `localhost`, `127.0.0.1` or
`[::1]` on KGO's port (DNS rebinding), and any `POST` or `DELETE` request
carrying a foreign `Origin` header: a web page can neither change the
configuration (tool paths), nor start, nor delete anything. The interface
itself and clients without `Origin` (Luma, Yoru) get through.
A Chrome extension (`chrome-extension://…`) is only allowed Kuro's two
uploads: `POST /api/inbox/tiktok` and `POST /api/jobs`. `POST /api/config`,
`POST /api/tools/ytdlp/update` and `POST /api/watch`, which designate an
executable that KGO runs or a folder that it converts, require KGO's own
`Origin` header: only its interface can call them.

`POST /api/inbox/file` refuses (415) a file whose content is not a recognized
video or GIF, even if renamed to `.mp4`. An upload through `POST /api/jobs` is
written to disk while it is received (no more in-memory copy); three uploads
at most at the same time (429 beyond that). An unreadable `inbox.json`,
`watch.json` or `config.json` is set aside as `<name>.corrupt-<date>` instead
of being overwritten.

### Still to check by hand

The automated tests encode real videos with FFmpeg and make KGO talk to a
simulated Luma API. Still to check in real use: AV1 and H.265 on long videos
(encoding time), the H.265 preview in Chrome depending on the hardware
decoder, and the display on the real Kraken of a scene created from KGO.

## Requirements

- The gifski CLI is optional. The application can use it in Auto mode if a console binary is available.
- yt-dlp is required to import a TikTok link.
- Real-ESRGAN and RIFE are optional. The tools and models are installed separately.

## Quick profiles

The profile buttons give direct access to the common output modes:

- `Luma MP4`: 640 x 640 H.264 video for Luma, source FPS up to 60,
  Real-ESRGAN AI upscaling, no size target (see below);
- `Luma MP4 AniSD`: same output, cleaned up by AniSD ×2, without RIFE frame
  interpolation (settings of the October 31, 2026 conversion);
- `NZXT CAM 32`: 32 MiB target, 60 FPS maximum, no AI upscaling;
- `NZXT CAM 60`: 60 MiB target, 60 FPS maximum, no AI upscaling;
- `NZXT CAM illimité` (unlimited): no size limit, 60 FPS, no AI upscaling,
  best GIF profile;
- `Vidéo HD`, `Partage 25 Mo` and `WebM léger`: video outputs (see above);
- `Luma 100`, `Luma 200`, `Luma 250` and `Luma 300`: matching target,
  60 FPS maximum, Real-ESRGAN AI upscaling and quality priority.

The detailed settings are grouped under `Paramètres avancés` (Advanced
settings). They can change the selected profile before the conversion. The
final output is always at least 640 x 640, even if an old queue or a request
asks for a lower resolution.

## MP4 for Luma

Luma also accepts a video as input. It decodes it only once into its Kraken
cache: the file size therefore does not matter, and the GIF compromises
(256-colour palette, dithering, lower FPS to meet a MiB target) become
needless losses. The `MP4 pour Luma` format (`Luma MP4` profile or
`Paramètres avancés > Format`) replaces the whole loop of GIF attempts with a
single H.264 pass: 640 x 640, CRF 12, `yuv420p`, AAC audio, at the source FPS
capped at 60 (never any duplicated frames). AI, cropping and time selection
apply as for a GIF.

Measured on September 30, 2026 on three clips run through Luma's real
pipeline (decoding, 640 preparation, RGB565 quantization of the screen):

- image quality: about 38 dB in MP4 versus 30 to 32 dB for the gifski GIF,
  the screen ceiling being around 41.5 to 42 dB; file 5 to 6 times smaller;
- timing: a "60 FPS" GIF made by gifski only stores 20 ms delays and
  therefore plays at 50 FPS, 20 % slower than the source (FFmpeg, on the other
  hand, alternates 10 and 20 ms, see "60 FPS" in
  [Advanced options](#advanced-options)); the MP4 keeps the exact timing;
- `yuv444p` only gains about 0.5 dB, and Chrome does not play 4:4:4 H.264
  (the KGO preview would be broken): `yuv420p` is used.

Measured again on October 31, 2026 on three TikTok clips (240 frames at
60 FPS, PSNR on the screen after RGB565 reduction, reference: the 640 x 640
frames given to x264):

| CRF | Screen PSNR | Size (MiB per minute) |
|---|---|---|
| RGB565 ceiling | 41.6 to 42.8 dB | — |
| 4 | 39.8 to 40.7 dB | 72 to 106 |
| 8 | 39.4 to 40.5 dB | 38 to 62 |
| **12 (chosen)** | 38.9 to 40.1 dB | 19 to 38 |
| 16 | 38.1 to 39.6 dB | 10 to 25 |

Going below CRF 12 only gains 0.4 to 0.9 dB, invisible to the eye, for a file
2 to 4 times larger: CRF 12 stays. Even at CRF 4, about 2 dB remain up to the
ceiling; 4:2:0 only accounts for about 0.5 dB of it (September 30
measurement), the rest has not been attributed.

There is no longer any duration limit, neither in KGO nor in Luma (before
October 31, 2026: 120 s). A long clip mostly costs AI time and disk space in
Luma's Kraken cache, about 10 MB per second at 60 FPS.

On the real Kraken (supervised Luma test, October 31, 2026), a "60 FPS" MP4
for Luma is displayed at **30.7 FPS**: this is the ceiling of the screen's USB
protocol (25 to 35 FPS depending on the content, NZXT CAM included). The
timing stays exact, Luma simply skips the extra frames; a GIF does no better.

## Advanced options

- Web source: paste a TikTok link and add it to the queue. The application immediately prepares a local MP4 with yt-dlp, then you can preview, trim and frame it before starting the conversion.
- Excerpt: enter a start and/or an end in seconds to convert only part of the video.
- Timeline: move the start/end handles, browse the MP4 and play only the selection in a loop before the conversion. Sound is on by default; the speaker button next to Play/Pause mutes or unmutes it for the following previews in the page. The Volume slider below the buttons sets the preview level: the volume and the muted state are remembered in the browser and restored as they were at the next launch, even after a restart. If the browser blocks autoplay with sound, click Play. Exported GIFs stay silent.
- Framing: adjust the zoom and the horizontal/vertical offset of the square crop.
- Real-time preview: the `Recadrer`/`Bandes` mode (Crop/Bars), the zoom and the position are reproduced directly in the Kraken simulation.
- Estimate: the interface estimates the difficulty from the selected duration, the max FPS and the target limit (32, 60, 100, 200, 250 or 300 MiB). It also gives the expected conversion time, based on the median of similar finished conversions in the history (same enhancement and same AI, same frame interpolation, GIF or video); without a similar conversion, it shows none.
- 60 FPS: this is the default value of every profile. A GIF only stores its delays in hundredths of a second: FFmpeg therefore alternates 20, 10 and 20 ms, which makes exactly 60 FPS on average (Luma accepts 10 ms delays). gifski, on the other hand, raises any delay under 20 ms to 20 ms: its "60 FPS" GIFs played at 50 FPS (49.97 FPS measured on four GIFs from October 29, 2026). Since October 31, 2026, KGO then writes the exact timeline back into the GIF (20, 10, 20 ms...) when all its frames kept 20 ms; otherwise it leaves it as is. If the MiB target cannot be met, the optimizer lowers the FPS on its own.

## Notes

GIF is a heavy format. To stay under 32 MiB or 60 MiB, the application tries several profiles, first keeping a clean square output, then gradually lowering the frame rate and the number of colours. The render resolution never goes below 640 x 640.

When an attempt exceeds the limit, the application directly estimates the useful FPS from the target / obtained size ratio, then only tests a few values around that estimate. For example, if 30 FPS gives 60.65 MiB for a 60 MiB target, it tests around 29 FPS instead of slowly stepping down.

After the first valid GIF, a separate polishing budget remains available to increase colours, quality, resolution or FPS. The application aims for the upper range under the limit while keeping the candidate judged to have the best quality.

Several MP4 files and TikTok links can be added to the same queue. Each
entry gets a fixed number (`#001`, `#002`, etc.) that does not change when you
reorder the queue. Drag a row to move it, or use the pencil button (or
double-click its name) to give it a custom name. Click a row to preview that
source and set its excerpt/framing; the play button converts a single entry
and `Convertir la file` (Convert the queue) processes the waiting entries in
order. `Même mode pour tous` (Same mode for all) copies the active entry's
settings to the whole queue, except the excerpt (start/end), which is specific
to each video. A new entry likewise takes the current mode but starts from the
whole video, and an excerpt that goes beyond its video's duration is reset to
the whole video on load. A running queue can be paused after the current item,
then resumed; an error is retried automatically up to three attempts in total.

The browser queue is kept locally (metadata in local storage, MP4 files in
IndexedDB) so the entries can be found again after reopening KGO. The
conversions created on the server side also keep their number, their position
and their timestamped batch in `jobs/<id>/job.json`.

A converted entry stays in the queue during the session (refresh button to
convert it again), then is removed from it the next time KGO is opened: the
queue only keeps what is left to do, and the finished GIF can be found in the
history. Entries that are waiting, in error or whose file must be selected
again are kept.

The history groups the conversions of a single run under a `File du` (Queue
of) heading with the exact date and time. Click the group to expand its GIFs
and find each number. The preview panel stays pinned to the right on a large
screen; a history preview shows the final GIF and, when the original source
exists, the `Source` button gives access to the timeline and the volume. The
GIF itself stays silent, like every exported GIF.

On an entry that still has its original video, `Reconvertir la source` adds
that whole video to the queue in the `MP4 pour Luma` format. You can
pick another format or adjust the excerpt before starting the conversion.

When Luma is running, the `Ajouter à Luma` (Add to Luma) button imports a
finished GIF or MP4 directly into its Media library. The button waits for the
copy, the thumbnail and the Kraken preparation before confirming the addition.
The exchange stays strictly local between KGO and `127.0.0.1:43129`.

If Luma is closed when an automatic send happens (`Après la conversion`), the
send stays « en attente » (pending) in the `job.json` and goes out as soon as
Luma responds: KGO checks every 15 s, and on startup resumes the sends left
pending. Conversions made before this change keep their error; the history's
`Ajouter à Luma` button sends them.

## Kuro inbox

This integration uses Kuro and Yoru, which are separate projects. You can
also import TikTok links directly in KGO.

From a Kuro entry marked `J'aime` (Like), Yoru can suggest public TikTok
edits. Kuro can also add a TikTok video directly with its discreet `+ KGO`
button. The link is kept in Kuro's small local queue if KGO is closed, then
sent automatically when the interface opens. When KGO is already running, the
upload goes straight into its local inbox on `127.0.0.1:4130`.

The link persists in `inbox.json` on the KGO side: it is only removed after
KGO has successfully downloaded and prepared the source in its queue.

Kuro and Yoru do not download any video. KGO validates the TikTok domain
again, uses its existing isolated yt-dlp/Chrome flow and keeps the framing and
quality settings under the user's control. The `Ajouter à Luma` step stays
separate and applies no hardware profile.

Local contract:

- `POST /api/search/tiktok` receives a bounded Yoru query and a limit from
  1 to 8. KGO loads the search in a temporary headless Chrome profile,
  extracts only the `/@creator/video/{id}` URLs, deletes the profile and
  keeps the result in memory for 15 minutes. This step downloads nothing;
- `POST /api/inbox/tiktok` receives `url`, `contextTitle`, `candidateTitle` and
  `candidateId`. Only HTTP(S) TikTok domains are accepted;
- `GET /api/inbox` returns the pending links, capped at the last 100;
- `DELETE /api/inbox/{id}` acknowledges a link after successful preparation;
- a URL that is already pending is deduplicated and returned with
  `duplicate: true`.

The inbox is local, without network authentication, because the server
listens exclusively on `127.0.0.1`. It must not be exposed on the LAN.

Each conversion writes a small `job.json` in its folder. The history can therefore find finished GIFs after a restart. The `Nettoyer` (Clean up) button deletes finished conversions and their local files in `jobs/`.

To use a real gifski CLI, enter its path in the `Configuration moteur` (Engine configuration) panel of the interface. The official CLI can receive an FFmpeg stream, so the application sends it frames prepared by FFmpeg instead of asking it to open the MP4 directly.

To use TikTok links, also enter the `yt-dlp.exe` path in the same panel if the application does not detect it automatically. Links are only accepted from a TikTok domain.

TikTok regularly breaks old versions of yt-dlp. Below its path,
`Configuration moteur` shows the date of the version in use (in orange beyond
30 days) and the `Mettre à jour yt-dlp` (Update yt-dlp) button runs its own
update (`yt-dlp -U`, same stable or nightly channel). It replaces the
executable in place, so a `yt-dlp.exe` stored in a protected folder (Program
Files) or installed with pip cannot update itself this way: the message says
so. When a TikTok link fails with a yt-dlp that is too old, the error offers
the update.
Routes: `GET /api/tools/ytdlp` and `POST /api/tools/ytdlp/update`.

## AI enhancement engines

In `Paramètres avancés → Amélioration → IA Anime` (Advanced settings →
Enhancement → Anime AI), the `Moteur IA` (AI engine) menu lets you choose
APISR ×2, AniSD ×2 or Real-ESRGAN. The choice is kept per queue entry.
Older settings keep using Real-ESRGAN. APISR and AniSD require a CUDA runtime
and local integration scripts that are not provided in the public repository.

AniSD ×2 ("maximum fidelity", added on October 29, 2026) cleans up compression
without redrawing the lines, whereas APISR reconstructs them. It runs through
TensorRT: about 1.6 times slower than APISR, and the first use builds the
engine for the graphics card (about 45 s).

Comparing AIs: the « Comparer les IA » (Compare AIs) button (active video in
the queue: file or TikTok link) and the same button on a history row generate
one version per available engine (no AI, Real-ESRGAN, APISR, AniSD), with the
current settings. The engine name is burned into the bottom left of each
output, after the AI; the versions are processed one at a time in a
« Comparaison IA » (AI comparison) batch. From the history, the excerpt
(start/end) of the old conversion is not reused.

The comparison viewer opens at the end of a comparison, and from the history
with « Côte à côte » (Side by side) on the « Comparaison IA » batch. All
versions follow a shared clock: GIFs are decoded with their real delays
(Chrome or Edge, `ImageDecoder`), videos are synced to it. Two layouts:
`Rideau` (Curtain: two versions on top of each other, drag on the image to
move the split) and `Grille` (Grid: up to four). Space play, ← → one frame,
Z zoom ×2 then ×4 in real pixels, centred under the mouse. Each version shows
its FPS and its size.

## RIFE frame interpolation (October 31, 2026)

`Paramètres avancés → Amélioration → Fluidifier (RIFE)` invents the missing
frames up to `FPS max` (60 at most), with or without Anime AI (after it: fewer
frames to upscale). Anime is often animated "on twos" or "on threes" (one
drawing held for 2 or 3 frames): KGO first removes these duplicates
(`mpdecimate`), then RIFE creates the steps between two close drawings, at the
exact instants of the target frame rate. Two drawings separated by more than
0.15 s (a pose) or by a shot change (`scdet`, score ≥ 10) stay as they are,
without a crossfade.
Video exports keep the sound by default, including after AI and RIFE.

Extract the [rife-ncnn-vulkan 20221029 Windows archive](https://github.com/nihui/rife-ncnn-vulkan/releases/tag/20221029)
into `tools/rife/`. Place `rife-ncnn-vulkan.exe`, its DLLs and the
`rife-v4.6/` model folder directly inside that directory.

On an RTX 4070 Ti SUPER, RIFE generated about 110 frames per second.
Measured on a test pattern animated "on twos" at 24 FPS: 120 frames at
60 FPS, more than 100 of them distinct, versus 24 drawings originally. The
result on real anime is a matter of taste: the `+ RIFE` version in the
comparison viewer is there to judge it.

To isolate tests, set `KGO_DATA_DIR` to a dedicated folder before starting
the server. This variable moves jobs, sources and the Kuro inbox, without
changing the code directory or the tool settings.

A tool (FFmpeg, gifski, AI, RIFE) that writes nothing for 20 minutes is
stopped, along with everything it started, to free the queue; yt-dlp is
stopped after 3 minutes. `KGO_TOOL_IDLE_TIMEOUT_MS` changes the first delay
(0: never). Closing KGO (Ctrl+C) stops the running conversion: it shows up as
« Interrompue » (interrupted) at the next launch, which also deletes orphaned
temporary files.
