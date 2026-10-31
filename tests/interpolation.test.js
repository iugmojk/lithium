const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const interpolation = require('../src/interpolation');
const encoder = require('../src/encoder');

const bundledFfmpeg = path.resolve(__dirname, '../tools/ffmpeg/ffmpeg.exe');
const bundledFfprobe = path.resolve(__dirname, '../tools/ffmpeg/ffprobe.exe');
const canRunRife = fsSync.existsSync(bundledFfmpeg) && fsSync.existsSync(bundledFfprobe) && fsSync.existsSync(interpolation.RIFE_PATH);

function drawings(indices, cutAt = []) {
  return indices.map((index) => ({ index, score: cutAt.includes(index) ? 45 : 0.1 }));
}

test('scene scores printed by FFmpeg give the kept drawings in order', () => {
  const text = 'frame:1    pts:2       pts_time:0.0833\r\nlavfi.scd.score=2.311\r\nframe:0    pts:0       pts_time:0\nlavfi.scd.score=0.000\n';
  assert.deepEqual(interpolation.parseSceneScores(text), [{ index: 0, score: 0 }, { index: 2, score: 2.311 }]);
  assert.match(interpolation.buildDedupeFilter(), /^setpts=N,format=gbrp,mpdecimate,scdet=.*file=scores\.txt$/);
});

test('anime on twos at 24 FPS gets RIFE frames between each drawing at 60 FPS', () => {
  const plan = interpolation.planInterpolation({
    kept: drawings([0, 2, 4, 6, 8, 10]), sourceFps: 24, totalFrames: 12, targetFps: 60
  });
  assert.equal(plan.steps, 5);
  assert.equal(plan.rifeFrameCount, 30);
  assert.equal(plan.frames.length, 30);
  // 1/60 s = 0,4 image source : premier pas RIFE (t = 0,2) du premier écart.
  assert.deepEqual(plan.frames.slice(0, 6), [
    { source: 0 }, { rife: 2 }, { rife: 3 }, { rife: 4 }, { rife: 5 }, { source: 2 }
  ]);
  // Après le dernier dessin, plus rien à inventer.
  assert.deepEqual(plan.frames.at(-1), { source: 10 });
  assert.equal(plan.needsRife, true);
});

test('long holds and scene cuts are kept as they are', () => {
  const plan = interpolation.planInterpolation({
    kept: drawings([0, 2, 48, 50], [48]), sourceFps: 24, totalFrames: 52, targetFps: 60
  });
  const at = (sourcePosition) => plan.frames[Math.round(sourcePosition * 60 / 24)];
  assert.deepEqual(at(20), { source: 2 });
  assert.deepEqual(at(47.6), { source: 2 });
  assert.deepEqual(at(48), { source: 48 });
  assert.ok('rife' in at(49));
});

test('a clip already fluid at the target rate needs no RIFE at all', () => {
  const kept = drawings(Array.from({ length: 60 }, (_, index) => index));
  const plan = interpolation.planInterpolation({ kept, sourceFps: 60, totalFrames: 60, targetFps: 60 });
  assert.equal(plan.needsRife, false);
  assert.deepEqual(plan.frames.map((frame) => frame.source), kept.map((frame) => frame.index));
});

test('RIFE turns a 12-drawing clip into a fluid 60 FPS Luma MP4', { skip: !canRunRife }, async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kgo-rife-'));
  try {
    const input = path.join(dir, 'source.mp4');
    execFileSync(bundledFfmpeg, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=640x640:r=12:d=2,fps=24',
      '-c:v', 'libx264', '-crf', '12', '-pix_fmt', 'yuv420p', input], { windowsHide: true });
    const result = await encoder.optimizeGif(input, dir, {
      outputFormat: 'luma-mp4', interpolation: 'rife', maxFps: '60', outputBaseName: 'clip'
    });
    assert.equal(result.selected.fps, 60);
    const frames = Number(execFileSync(bundledFfprobe, ['-v', 'error', '-count_frames', '-show_entries', 'stream=nb_read_frames',
      '-of', 'csv=p=0', result.outputPath], { windowsHide: true, encoding: 'utf8' }).trim());
    assert.ok(Math.abs(frames - 120) <= 2, String(frames));
    // Source intermédiaire sans perte : 24 dessins seulement, mais presque chaque
    // image à 60 FPS est différente une fois RIFE passé.
    const hashes = execFileSync(bundledFfmpeg, ['-v', 'error', '-i', path.join(dir, 'interpolation', 'interpolated.mkv'),
      '-f', 'framemd5', '-'], { windowsHide: true, encoding: 'utf8' })
      .split(/\r?\n/).filter((line) => line && !line.startsWith('#')).map((line) => line.split(',').at(-1).trim());
    assert.equal(hashes.length, 120);
    assert.ok(new Set(hashes).size > 100, String(new Set(hashes).size));
    await assert.rejects(fs.access(path.join(dir, 'interpolation', 'input')));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
