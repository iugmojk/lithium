const test = require('node:test');
const assert = require('node:assert/strict');
const KgoProfiles = require('../public/profiles');

let next = 0;
const makeId = () => `id${++next}`;

test('exported profiles come back identical, without their local ids', () => {
  const profiles = [
    { id: 'a', name: 'Frieren Luma', summary: 'MP4 Luma', settings: { outputFormat: 'luma-mp4', aiModel: 'anisd', flipH: '' } },
    { id: 'b', name: 'Partage', summary: 'Vidéo H264', settings: { outputFormat: 'video', videoCodec: 'h264' } }
  ];
  const text = KgoProfiles.exportProfiles(profiles, new Date('2026-11-12T10:00:00Z'));
  const parsed = JSON.parse(text);
  assert.equal(parsed.format, 'kgo-custom-profiles');
  assert.equal(parsed.exportedAt, '2026-11-12T10:00:00.000Z');
  assert.equal(parsed.profiles[0].id, undefined);

  const result = KgoProfiles.importProfiles(text, [], makeId);
  assert.equal(result.added, 2);
  assert.deepEqual(result.profiles.map((profile) => profile.name), ['Frieren Luma', 'Partage']);
  assert.deepEqual(result.profiles[0].settings, profiles[0].settings);
});

test('a profile with the same name is replaced in place and keeps its id', () => {
  const existing = [{ id: 'keep', name: 'Partage', summary: 'old', settings: { outputFormat: 'gif' } }];
  const text = JSON.stringify({ format: 'kgo-custom-profiles', profiles: [{ name: ' partage ', settings: { outputFormat: 'video' } }] });
  const result = KgoProfiles.importProfiles(text, existing, makeId);
  assert.equal(result.replaced, 1);
  assert.equal(result.profiles.length, 1);
  assert.equal(result.profiles[0].id, 'keep');
  assert.equal(result.profiles[0].settings.outputFormat, 'video');
});

test('imported settings are bounded and never carry a clip or nested data', () => {
  const settings = KgoProfiles.cleanSettings({
    outputFormat: 'gif', maxFps: 60, startTime: '3', endTime: '9', profile: 'custom:x',
    nested: { evil: true }, list: [1], 'bad key': 'x', flag: true, long: 'x'.repeat(500)
  });
  assert.deepEqual(Object.keys(settings).sort(), ['flag', 'long', 'maxFps', 'outputFormat']);
  assert.equal(settings.maxFps, '60');
  assert.equal(settings.long.length, 200);
});

test('foreign or broken files are refused, empty entries skipped, twelve kept at most', () => {
  assert.throws(() => KgoProfiles.importProfiles('{', [], makeId), /JSON/);
  assert.throws(() => KgoProfiles.importProfiles('{"profiles": []}', [], makeId), /export de profils KGO/);
  const many = Array.from({ length: 15 }, (_, index) => ({ name: `P${index}`, settings: { outputFormat: 'gif' } }));
  many.push({ name: '', settings: { outputFormat: 'gif' } }, { name: 'Vide', settings: {} });
  const result = KgoProfiles.importProfiles(JSON.stringify({ format: 'kgo-custom-profiles', profiles: many }), [], makeId);
  assert.equal(result.profiles.length, KgoProfiles.MAX_PROFILES);
  assert.equal(result.skipped, 2);
  assert.equal(result.dropped, 3);
});
