const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { execFileSync } = require('node:child_process');
const encoder = require('../src/encoder');
const server = require('../src/server');

test('Chrome cache rejects an unrelated MP4 even when it is the largest file', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kgo-quality-'));
  try {
    const logo = Buffer.alloc(300000); logo.write('ftyp', 4);
    const source = Buffer.alloc(200000); source.write('ftyp', 4);
    await fs.writeFile(path.join(dir, 'logo'), logo);
    await fs.writeFile(path.join(dir, 'source'), source);
    assert.deepEqual(await server.findCachedTikTokVideos(dir, new Set()), []);
    assert.equal((await server.findCachedTikTokVideos(dir, new Set([200000])))[0].filePath, path.join(dir, 'source'));
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
});

test('TikTok duration check rejects a short logo and accepts truncated-second rounding', () => {
  assert.equal(server.matchesTikTokDuration(20, 2.06), false);
  assert.equal(server.matchesTikTokDuration(20, 20.2), true);
  assert.equal(server.matchesTikTokDuration(12, 12.7), true);
  assert.equal(server.matchesTikTokDuration(20, null), false);
});

test('native crop keeps native resolution and exact zoom/position; contain preserves aspect ratio', { skip: !process.env.FFMPEG_PATH }, async () => {
  const base = ['-v','error','-f','lavfi','-i','testsrc=size=960x720:rate=12','-frames:v','1'];
  function frame(options) {
    return execFileSync(process.env.FFMPEG_PATH, [...base, '-vf',encoder.buildNativeAnimeFilter(options,12),'-f','rawvideo','-pix_fmt','rgb24','-'], { windowsHide:true,maxBuffer:4*1024*1024 });
  }
  assert.equal(frame({}).length, 720*720*3);
  assert.equal(frame({cropZoom:2,cropX:100,cropY:-100}).length,360*360*3);
  assert.equal(frame({fitMode:'contain'}).length,960*720*3);
});

test('final render never goes below the 640 px square floor', () => {
  assert.deepEqual(encoder.getSizeSteps(true, "ffmpeg"), [640]);
  assert.equal(encoder.normalizeOutputSize(320), 640);
  assert.match(
    encoder.buildVideoFilter({ fps: 30, size: 320, fitMode: "cover", crop: { zoom: 1, x: 0, y: 0 } }),
    /scale=640:640.*crop=640:640/
  );
});

test('application versions remain synchronized', async () => {
  const versions = await Promise.all(['src/constants.js','public/app/tools.js','launch.vbs'].map(async p => {
    const text = await fs.readFile(path.join(__dirname,'..',p),'utf8');
    return text.match(/APP_VERSION = "([^"]+)"/)[1];
  }));
  assert.equal(new Set(versions).size,1);
});
