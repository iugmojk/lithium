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

// 2 s « en deux » : 24 dessins, chacun tenu deux images à 24 FPS.
async function withTwosClip(run) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kgo-rife-'));
  try {
    const input = path.join(dir, 'source.mp4');
    execFileSync(bundledFfmpeg, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=s=640x640:r=12:d=2,fps=24',
      '-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo:d=2',
      '-c:v', 'libx264', '-crf', '12', '-pix_fmt', 'yuv420p', '-c:a', 'aac', input], { windowsHide: true });
    await run(input, dir);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
}

test('RIFE fills the gaps between the 24 drawings of the source', { skip: !canRunRife }, async () => {
  await withTwosClip(async (input, dir) => {
    const tools = await encoder.getToolStatus();
    const prepared = await encoder.prepareInterpolatedSource(tools, input, dir, { maxFps: '60' }, () => {});
    assert.equal(prepared.options.interpolation, 'off');
    // Source intermédiaire sans perte : presque chaque image à 60 FPS est différente.
    const hashes = execFileSync(bundledFfmpeg, ['-v', 'error', '-i', prepared.inputPath, '-f', 'framemd5', '-'],
      { windowsHide: true, encoding: 'utf8' })
      .split(/\r?\n/).filter((line) => line && !line.startsWith('#')).map((line) => line.split(',').at(-1).trim());
    assert.equal(hashes.length, 120);
    assert.ok(new Set(hashes).size > 100, String(new Set(hashes).size));
    await assert.rejects(fs.access(path.join(dir, 'interpolation', 'input')));
  });
});

test('a fluid Luma MP4 keeps trimmed audio at 60 FPS and leaves no intermediate behind', { skip: !canRunRife }, async () => {
  await withTwosClip(async (input, dir) => {
    const result = await encoder.optimizeGif(input, dir, {
      outputFormat: 'luma-mp4', interpolation: 'rife', maxFps: '60', outputBaseName: 'clip',
      startTime: '0.25', endTime: '1.75'
    });
    assert.equal(result.selected.fps, 60);
    const { streams } = JSON.parse(execFileSync(bundledFfprobe, ['-v', 'error', '-count_frames',
      '-show_entries', 'stream=codec_type,codec_name,duration,nb_read_frames', '-of', 'json', result.outputPath],
      { windowsHide: true, encoding: 'utf8' }));
    const video = streams.find((stream) => stream.codec_type === 'video');
    const audio = streams.find((stream) => stream.codec_type === 'audio');
    assert.ok(Math.abs(Number(video.nb_read_frames) - 90) <= 2, video.nb_read_frames);
    assert.equal(audio.codec_name, 'aac');
    assert.ok(Math.abs(Number(audio.duration) - 1.5) < 0.05, audio.duration);
    await assert.rejects(fs.access(path.join(dir, 'interpolation')));
  });
});
