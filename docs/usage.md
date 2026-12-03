# User guide

See the [README](../README.md) for installation and the first conversion.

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

## Optional tools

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
the server. This variable moves jobs, sources and the local inbox, without
changing the code directory or the tool settings.

A tool (FFmpeg, gifski, AI, RIFE) that writes nothing for 20 minutes is
stopped, along with everything it started, to free the queue; yt-dlp is
stopped after 3 minutes. `KGO_TOOL_IDLE_TIMEOUT_MS` changes the first delay
(0: never). Closing KGO (Ctrl+C) stops the running conversion: it shows up as
« Interrompue » (interrupted) at the next launch, which also deletes orphaned
temporary files.
