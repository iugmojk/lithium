const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const encoder = require('../src/encoder');

const bundledFfmpeg = path.resolve(__dirname, '../tools/ffmpeg/ffmpeg.exe');
const hasBundledFfmpeg = fsSync.existsSync(bundledFfmpeg);

// FFmpeg à 50 FPS écrit 20 ms partout : exactement ce que gifski laisse à 60 FPS.
async function clampedGif(frames) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kgo-gif-cadence-'));
  const gif = path.join(dir, 'clamped.gif');
  execFileSync(bundledFfmpeg, ['-v', 'error', '-y', '-f', 'lavfi', '-i', `testsrc2=size=64x64:rate=50`, '-frames:v', String(frames), gif], { windowsHide: true });
  const buffer = await fs.readFile(gif);
  await fs.rm(dir, { recursive: true, force: true });
  return buffer;
}

test('a gifski GIF clamped to 20 ms gets back the exact 60 FPS timeline', { skip: !hasBundledFfmpeg }, async () => {
  const buffer = await clampedGif(60);
  const before = encoder.readGifDelays(buffer);
  assert.equal(before.length, 60);
  assert.ok(before.slice(0, -1).every((delay) => delay === 2));

  const delays = encoder.readGifDelays(encoder.retimeClampedGif(buffer, 60));

  assert.equal(delays.length, 60);
  assert.deepEqual(delays.slice(0, 6), [2, 1, 2, 2, 1, 2]);
  assert.equal(delays.reduce((sum, delay) => sum + delay, 0), 100);
});

test('the timeline is left alone at 50 FPS or when gifski merged frames', { skip: !hasBundledFfmpeg }, async () => {
  const buffer = await clampedGif(10);
  assert.equal(encoder.retimeClampedGif(buffer, 50), null);
  assert.equal(encoder.retimeClampedGif(Buffer.from('not a gif'), 60), null);

  // Une image tenue deux fois (40 ms) : ce n'est plus le motif à corriger.
  const merged = Buffer.from(buffer);
  const secondDelayOffset = merged.indexOf(Buffer.from([0x21, 0xF9, 0x04]),
    merged.indexOf(Buffer.from([0x21, 0xF9, 0x04])) + 1) + 4;
  merged.writeUInt16LE(4, secondDelayOffset);
  assert.equal(encoder.readGifDelays(merged)[1], 4);
  assert.equal(encoder.retimeClampedGif(merged, 60), null);
});

test('a first frame stretched to 30 ms by gifski is still retimed', { skip: !hasBundledFfmpeg }, async () => {
  const buffer = Buffer.from(await clampedGif(12));
  buffer.writeUInt16LE(3, buffer.indexOf(Buffer.from([0x21, 0xF9, 0x04])) + 4);

  const delays = encoder.readGifDelays(encoder.retimeClampedGif(buffer, 60));

  assert.deepEqual(delays, [2, 1, 2, 2, 1, 2, 2, 1, 2, 2, 1, 2]);
});
