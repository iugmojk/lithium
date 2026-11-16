const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');
const plan = require('../src/gif-plan');

// Test de caractérisation : fige la liste d'affinages produite par
// buildRefinementAttempts (relevée sur le code d'origine, avant découpage)
// pour des essais FFmpeg et gifski, des tailles trop lourdes ou trop légères,
// plusieurs cibles, priorités, FPS max et essais déjà tentés.
const MiB = 1024 * 1024;
const attempts = [
  { engine: 'ffmpeg', fps: 60, colors: 256, size: 640, dither: 'sierra2_4a', score: 1 },
  { engine: 'ffmpeg', fps: 30, colors: 128, size: 640, dither: 'bayer:bayer_scale=4', score: 0.7 },
  { engine: 'ffmpeg', fps: 10, colors: 48, size: 480, dither: 'none', score: 0.4 },
  { engine: 'gifski', fps: 60, quality: 100, size: 640, score: 1 },
  { engine: 'gifski', fps: 25, quality: 88, size: 640, score: 0.8 },
  { engine: 'gifski', fps: 10, quality: 56, size: 512, score: 0.3 }
];
const ratios = [3.1, 1.45, 1.02, 0.99, 0.9, 0.55, 0.18];
const optionSets = [
  {},
  { targetMiB: 32, priority: 'smooth', maxFps: 30 },
  { targetMiB: 200, priority: 'strict', maxFps: 50, timing: 'flexible' },
  { targetMiB: '300', priority: 'quality', maxFps: 24 }
];

function buildCases() {
  const cases = [];
  for (const attempt of attempts) {
    for (const ratio of ratios) {
      for (const options of optionSets) {
        const targetBytes = plan.normalizeTargetMiB(options.targetMiB) * MiB;
        cases.push({ attempt, bytes: Math.round(targetBytes * ratio), targetBytes, options, attemptedKeys: [] });
      }
    }
  }
  // Essais déjà tentés : leurs clés sont écartées.
  cases.push({ attempt: attempts[0], bytes: 2 * 60 * MiB, targetBytes: 60 * MiB, options: {},
    attemptedKeys: ['ffmpeg|60|640|240||sierra2_4a', 'ffmpeg|60|640|256||bayer:bayer_scale=4', 'ffmpeg|45|640|256||sierra2_4a'] });
  cases.push({ attempt: attempts[4], bytes: 30 * MiB, targetBytes: 60 * MiB, options: { priority: 'smooth' },
    attemptedKeys: ['gifski|26|640||88|', 'gifski|25|640||92|'] });
  cases.push({ attempt: attempts[1], bytes: 0, targetBytes: 60 * MiB, options: {}, attemptedKeys: [] });
  return cases;
}

const project = (r) => [r.reason, r.engine, r.fps, r.size, r.colors ?? null, r.quality ?? null, r.dither ?? null, r.score];

test('refinement attempts stay identical to the recorded list', () => {
  const expected = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'refinement-attempts.json'), 'utf8'));
  const cases = buildCases();
  assert.equal(cases.length, expected.length);
  cases.forEach((c, index) => {
    const keys = new Set(c.attemptedKeys);
    const result = plan.buildRefinementAttempts(c.attempt, c.bytes, c.targetBytes, c.options, keys);
    assert.deepEqual(result.map(project), expected[index], `cas ${index}`);
    for (const refined of result) {
      assert.deepEqual(Object.keys(refined), [...Object.keys(c.attempt), 'refined', 'reason'], `cas ${index}`);
      assert.equal(refined.refined, true);
    }
    // Les clés déjà tentées ne sont jamais modifiées par le calcul.
    assert.deepEqual([...keys], c.attemptedKeys);
  });
});

test('recorded refinements cover every strategy', () => {
  const expected = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'refinement-attempts.json'), 'utf8'));
  const reasons = new Set(expected.flat().map((row) => row[0]));
  for (const reason of ['colors-down', 'dither-down', 'quality-down', 'fps-down', 'fps-up', 'colors-up', 'dither-up', 'quality-up', 'size-up']) {
    assert.ok(reasons.has(reason), reason);
  }
  assert.ok(expected.some((rows) => rows.length === 0));
});
