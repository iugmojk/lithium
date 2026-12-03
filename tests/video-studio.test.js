const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');

const encoder = require('../src/encoder');
const studio = require('../src/studio');
const videoExport = require('../src/video-export');

const bundledFfmpeg = path.resolve(__dirname, '../tools/ffmpeg/ffmpeg.exe');
const bundledFfprobe = path.resolve(__dirname, '../tools/ffmpeg/ffprobe.exe');
const hasBundledFfmpeg = fsSync.existsSync(bundledFfmpeg) && fsSync.existsSync(bundledFfprobe);

function probe(file) {
  const raw = execFileSync(bundledFfprobe, [
    '-v', 'error', '-count_frames', '-show_entries',
    'stream=codec_type,codec_name,width,height,avg_frame_rate,nb_read_frames,duration:format=duration',
    '-of', 'json', file
  ], { windowsHide: true });
  const data = JSON.parse(raw);
  return {
    video: data.streams.find((stream) => stream.codec_type === 'video'),
    audio: data.streams.find((stream) => stream.codec_type === 'audio'),
    duration: Number(data.format.duration)
  };
}

async function withClip(prefix, lavfi, run) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  try {
    const input = path.join(dir, 'source.mp4');
    execFileSync(bundledFfmpeg, ['-v', 'error', '-y', ...lavfi, '-shortest', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', input], { windowsHide: true });
    await run(input, dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

const WITH_SOUND = [
  '-f', 'lavfi', '-i', 'testsrc2=size=480x270:rate=30:duration=2',
  '-f', 'lavfi', '-i', 'sine=frequency=440:duration=2'
];

test('studio options are bounded and only active ones do work', () => {
  const neutral = studio.normalizeStudioOptions({});
  assert.equal(studio.hasStudioWork(neutral), false);
  const options = studio.normalizeStudioOptions({
    speed: '9', brightness: '250', sharpen: '-4', rotate: '45', loopMode: 'boomerang',
    flipH: 'true', barsCrop: '0.1,0.05,0.8,0.9', crossfade: '12'
  });
  assert.equal(options.speed, 4);
  assert.equal(options.brightness, 100);
  assert.equal(options.sharpen, 0);
  assert.equal(options.rotate, 0);
  assert.equal(options.loopMode, 'normal');
  assert.equal(options.flipH, true);
  assert.deepEqual(options.barsCrop, { x: 0.1, y: 0.05, w: 0.8, h: 0.9 });
  assert.equal(options.crossfade, 3);
  assert.equal(studio.hasStudioWork(options), true);
  assert.equal(studio.parseBarsCrop('0,0,1,1'), null);
  assert.equal(studio.parseBarsCrop('0.5,0,0.8,1'), null);
});

test('image filters keep a stable order and atempo splits extreme speeds', () => {
  const filters = studio.buildImageFilters(studio.normalizeStudioOptions({
    barsCrop: '0,0.125,1,0.75', rotate: '90', flipV: 'true', saturation: '50', sharpen: '40'
  }));
  assert.match(filters[0], /^crop=/);
  assert.equal(filters[1], 'transpose=clock');
  assert.equal(filters[2], 'vflip');
  assert.match(filters[3], /^eq=brightness=0\.000:contrast=1\.000:saturation=1\.600$/);
  assert.match(filters[4], /^unsharp=/);
  assert.deepEqual(studio.atempoChain(4), ['atempo=2', 'atempo=2.0000']);
  assert.deepEqual(studio.atempoChain(0.25), ['atempo=0.5', 'atempo=0.5000']);
  assert.deepEqual(studio.atempoChain(1), []);
});

test('crossfade output is shorter by the fade and starts the fade at the right time', () => {
  const plan = studio.crossfadeGraph(4, 0.5);
  assert.equal(plan.outputSeconds, 3.5);
  assert.match(plan.graph, /xfade=transition=fade:duration=0\.500:offset=3\.000/);
  assert.equal(Number(studio.crossfadeGraph(0.6, 2).fade.toFixed(3)), 0.2);
});

test('crop detection keeps the most frequent useful area', () => {
  const stderr = 'x crop=640:360:0:60 y\n crop=640:360:0:60\n crop=640:480:0:0';
  assert.deepEqual(studio.parseCropDetect(stderr, 640, 480), { x: 0, y: 0.125, w: 1, h: 0.75 });
  assert.equal(studio.parseCropDetect('crop=640:480:0:0', 640, 480), null);
});

test('video options and target bitrates', () => {
  assert.deepEqual(videoExport.normalizeVideoOptions({}), {
    codec: 'h264', frame: 'square', size: '1080', quality: 'high', targetMiB: null, audio: 'keep'
  });
  assert.equal(videoExport.normalizeVideoOptions({ videoCodec: 'divx' }).codec, 'h264');
  assert.equal(videoExport.normalizeVideoOptions({ videoTargetMiB: '0' }).targetMiB, null);
  assert.equal(videoExport.targetBitrateKbps(10, 20, 160), 3908);
  assert.equal(videoExport.targetBitrateKbps(10, null, 0), null);
  assert.equal(
    videoExport.buildOutputName('clip', { codec: 'vp9', frame: 'original' }, 29.97, '720p'),
    'clip-video-720p-30fps-vp9.webm'
  );
  assert.equal(encoder.normalizeOutputFormat('video'), 'video');
});

test('video output keeps the original frame and its sound in H.264', { skip: !hasBundledFfmpeg }, async () => {
  await withClip('kgo-video-h264-', WITH_SOUND, async (input, dir) => {
    const result = await encoder.optimizeGif(input, dir, {
      outputFormat: 'video', videoCodec: 'h264', videoFrame: 'original', videoSize: '720',
      outputBaseName: 'clip', maxFps: 60
    });
    assert.equal(result.format, 'mp4');
    // Named after the real output: a 480x270 source is never upscaled to 720p.
    assert.equal(result.outputName, 'clip-video-270p-30fps-h264.mp4');
    const info = probe(result.outputPath);
    // Never upscaled: 480x270 stays as is.
    assert.deepEqual([info.video.codec_name, info.video.width, info.video.height], ['h264', 480, 270]);
    assert.equal(info.audio.codec_name, 'aac');
    assert.ok(Math.abs(info.duration - 2) < 0.15);
  });
});

test('square VP9 output reaches a size target in two passes', { skip: !hasBundledFfmpeg }, async () => {
  await withClip('kgo-video-vp9-', WITH_SOUND, async (input, dir) => {
    const events = [];
    const result = await encoder.optimizeGif(input, dir, {
      outputFormat: 'video', videoCodec: 'vp9', videoFrame: 'square', videoSize: '640',
      videoTargetMiB: '1', outputBaseName: 'clip', onProgress: (event) => events.push(event)
    });
    const info = probe(result.outputPath);
    assert.deepEqual([info.video.codec_name, info.video.width, info.video.height], ['vp9', 640, 640]);
    assert.equal(info.audio.codec_name, 'opus');
    assert.ok(result.selected.bytes <= 1024 * 1024, `${result.selected.bytes} bytes`);
    assert.ok(events.some((event) => /passe 1\/2/.test(event.message || '')));
    assert.ok(!(await fs.readdir(dir)).some((name) => name.startsWith('video-pass')));
  });
});

test('a size target too small for the clip is refused before any encoding', async () => {
  let ran = false;
  await assert.rejects(
    videoExport.encodeVideo({
      tools: { ffmpegPath: 'ffmpeg' },
      runTool: async () => { ran = true; },
      onProgress: () => {},
      inputArgs: [],
      durationSeconds: 120,
      sourceFps: 30,
      maxFps: 60,
      squareFilter: () => 'scale=640:640',
      baseName: 'clip',
      hasAudio: true
    }, 'in.mp4', os.tmpdir(), { outputFormat: 'video', videoTargetMiB: '1', videoAudio: 'keep' }),
    /Taille cible trop petite pour 120 s/
  );
  assert.equal(ran, false);
});

test('pingpong doubles the clip and speed halves it, as a Luma MP4', { skip: !hasBundledFfmpeg }, async () => {
  await withClip('kgo-studio-pingpong-', WITH_SOUND, async (input, dir) => {
    const result = await encoder.optimizeGif(input, dir, {
      outputFormat: 'luma-mp4', videoAudio: 'remove', loopMode: 'pingpong', speed: '2', flipH: 'true',
      brightness: '20', outputBaseName: 'clip'
    });
    const info = probe(result.outputPath);
    // 2 s at x2 = 1 s, there and back = 2 s.
    assert.ok(Math.abs(info.duration - 2) < 0.15, String(info.duration));
    assert.equal(info.video.width, 640);
    assert.equal(info.audio.codec_name, 'aac');
    assert.deepEqual(result.selected.studio.loopMode, 'pingpong');
    await assert.rejects(fs.access(path.join(dir, 'studio')));
  });
});

test('Luma MP4 retains audio in crossfade loops', { skip: !hasBundledFfmpeg }, async () => {
  await withClip('kgo-luma-crossfade-', WITH_SOUND, async (input, dir) => {
    const result = await encoder.optimizeGif(input, dir, {
      outputFormat: 'luma-mp4', loopMode: 'crossfade', crossfade: '0.5'
    });
    const info = probe(result.outputPath);
    assert.equal(info.audio.codec_name, 'aac');
    assert.ok(Math.abs(Number(info.audio.duration) - 1.5) < 0.1, String(info.audio.duration));
    assert.ok(Math.abs(Number(info.video.duration) - Number(info.audio.duration)) < 0.1);
  });
});

test('comparison watermark is cleaned for FFmpeg and only added when asked', () => {
  assert.equal(encoder.normalizeWatermark("APISR ×2':%{pts}\\"), 'APISR ×2pts');
  assert.equal(encoder.buildWatermarkFilter(''), null);
  assert.match(encoder.buildWatermarkFilter('AniSD ×2'), /^drawtext=fontfile='[A-Za-z]\\:\/.+\.ttf':text='AniSD ×2':/);
});

test('the watermark lands in the bottom-left corner of the final GIF', { skip: !hasBundledFfmpeg }, async () => {
  await withClip('kgo-watermark-', WITH_SOUND, async (input, dir) => {
    const frames = [];
    for (const watermark of ['', 'APISR ×2']) {
      const out = path.join(dir, watermark ? 'marked' : 'plain');
      await fs.mkdir(out);
      const result = await encoder.optimizeGif(input, out, {
        outputFormat: 'gif', targetMiB: 'unlimited', maxFps: 12, engine: 'ffmpeg', outputBaseName: 'clip', watermark
      });
      frames.push(execFileSync(bundledFfmpeg, ['-v', 'error', '-i', result.outputPath, '-frames:v', '1',
        '-f', 'rawvideo', '-pix_fmt', 'gray', '-'], { windowsHide: true }));
    }
    const meanDiff = (x0, y0, x1, y1) => {
      let total = 0;
      for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) total += Math.abs(frames[0][y * 640 + x] - frames[1][y * 640 + x]);
      return total / ((x1 - x0) * (y1 - y0));
    };
    assert.ok(meanDiff(0, 590, 200, 630) > 10, 'text missing at the bottom left');
    assert.ok(meanDiff(320, 0, 640, 320) < 3, 'the rest of the image changed');
  });
});

test('unlimited GIF keeps the best profile without refining', { skip: !hasBundledFfmpeg }, async () => {
  await withClip('kgo-gif-unlimited-', WITH_SOUND, async (input, dir) => {
    const events = [];
    const result = await encoder.optimizeGif(input, dir, {
      outputFormat: 'gif', targetMiB: 'unlimited', maxFps: 12, engine: 'ffmpeg', outputBaseName: 'clip',
      onProgress: (event) => events.push(event)
    });
    assert.equal(result.ok, true);
    assert.equal(result.targetBytes, null);
    assert.equal(result.attempts.length, 1);
    assert.deepEqual([result.selected.colors, result.selected.fill], [256, null]);
    assert.equal(result.outputName, 'clip-illimite-12fps-kraken.gif');
    // A single planned encode: the bar follows FFmpeg instead of counting a whole plan.
    assert.ok(events.every((event) => !event.totalAttempts || event.totalAttempts === 1));
    assert.ok(events.some((event) => /Essai 1\/1 .* : \d+ %/.test(event.message || '')));
    const progress = events.map((event) => event.progress);
    assert.deepEqual(progress, [...progress].sort((x, y) => x - y));
  });
});

test('crossfade loop and black bars crop feed the GIF optimizer', { skip: !hasBundledFfmpeg }, async () => {
  await withClip('kgo-studio-crossfade-', WITH_SOUND, async (input, dir) => {
    const result = await encoder.optimizeGif(input, dir, {
      outputFormat: 'gif', loopMode: 'crossfade', crossfade: '0.5', barsCrop: '0,0.1,1,0.8',
      targetMiB: '32', maxFps: 20, engine: 'ffmpeg', outputBaseName: 'clip'
    });
    assert.equal(result.ok, true);
    const info = probe(result.outputPath);
    assert.ok(Math.abs(info.duration - 1.5) < 0.2, String(info.duration));
  });
});
