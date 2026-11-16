// Tests de caractérisation : figent la sortie de getFieldsFromJsonBody,
// buildEncodeOptions et toSavedFields (champs des réglages de conversion).
// L'instantané a été produit par le code d'avant la table unique des champs.
// Pour le refaire après un changement voulu :
//   KGO_WRITE_SNAPSHOT=1 node --test tests/conversion-fields.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fsSync = require('node:fs');
const os = require('node:os');
const path = require('node:path');

process.env.KGO_DATA_DIR = path.join(os.tmpdir(), `kgo-fields-${process.pid}`);
const server = require('../src/server');

const SNAPSHOT_PATH = path.join(__dirname, 'fixtures', 'conversion-fields.snapshot.json');

// Les 35 réglages transmis à l'encodeur, tous en texte comme dans un formulaire.
const STRING_FIELDS = {
  targetMiB: '100', outputFormat: 'luma-mp4', maxFps: '60', priority: 'quality', fitMode: 'contain',
  allowScaleDown: 'true', engine: 'gifski', enhancement: 'anime-ai', aiModel: 'anisd', timing: 'exact',
  startTime: '1.5', endTime: '9.25', cropZoom: '1.2', cropX: '0.4', cropY: '0.6', exportLabel: 'essai 1',
  videoCodec: 'vp9', videoFrame: 'kraken', videoSize: '640', videoQuality: 'high', videoTargetMiB: '40',
  videoAudio: 'off', speed: '1.5', brightness: '0.1', contrast: '1.1', saturation: '1.3', sharpen: '0.5',
  flipH: 'true', flipV: 'false', rotate: '90', barsCrop: '0:10:640:460', loopMode: 'pingpong',
  crossfade: '0.3', watermark: 'APISR', interpolation: 'rife'
};
const BATCH_FIELDS = {
  batchId: 'lot-1', batchName: 'File du soir', batchStartedAt: '2026-11-12T10:00:00.000Z', queueNumber: '3',
  queuePosition: '2', batchSize: '5', queueName: 'Frieren', lumaName: 'Frieren pluie'
};
const NAMES = [...Object.keys(STRING_FIELDS), ...Object.keys(BATCH_FIELDS), 'afterConvert'];
const mapNames = (value) => Object.fromEntries(NAMES.map((name) => [name, value(name)]));

const BODY_CASES = {
  'corps vide': {},
  'fields vide': { fields: {} },
  'réglages à plat': { ...STRING_FIELDS, ...BATCH_FIELDS, afterConvert: 'scene', url: 'https://x', other: 'y' },
  'réglages dans fields': {
    fields: { ...STRING_FIELDS, ...BATCH_FIELDS, afterConvert: 'add', other: 'y' },
    url: 'https://x', targetMiB: '250'
  },
  'fields null : le corps sert de réglages': { fields: null, targetMiB: '200', speed: '2' },
  'fields texte : le corps sert de réglages': { fields: 'texte', targetMiB: '32', outputFormat: 'video' },
  'fields tableau': { fields: ['a', 'b'] },
  'valeurs objets': { fields: mapNames(() => ({ a: 1 })) },
  'valeurs tableaux': { fields: mapNames(() => [1, 2]) },
  'valeurs null': { fields: mapNames(() => null) },
  'valeurs nombres': { fields: mapNames((name, index) => NAMES.indexOf(name) + 0.5) },
  'valeurs booléennes': { fields: mapNames((name) => NAMES.indexOf(name) % 2 === 0) },
  'textes vides': { fields: mapNames(() => '') },
  'texte très long': { fields: { aiModel: 'm'.repeat(300), exportLabel: 'e'.repeat(300), watermark: 'w'.repeat(300) } },
  'extrait seul': { fields: { startTime: '1', endTime: '2' } },
  'champs inconnus seuls': { fields: { evil: { a: 1 }, __proto__x: 'p', url: 'u' } }
};
for (const value of [undefined, null, '', '32', '60', '100', '200', '250', '300', 300, 33, '0', 'abc', 'unlimited', 'UNLIMITED', true]) {
  BODY_CASES[`targetMiB ${JSON.stringify(value)}`] = { fields: { targetMiB: value } };
}
for (const value of [undefined, null, '', 'gif', 'luma-mp4', 'video', 'mp4', 'webm', 'GIF', 1]) {
  BODY_CASES[`outputFormat ${JSON.stringify(value)}`] = { fields: { outputFormat: value } };
}
for (const value of [undefined, null, '', 'none', 'add', 'scene', 'Scene', 'x', 1]) {
  BODY_CASES[`afterConvert ${JSON.stringify(value)}`] = { fields: { afterConvert: value } };
}

// Entrées passées directement à buildEncodeOptions et toSavedFields.
const RAW_FIELD_CASES = {
  'aucun argument': undefined,
  'objet vide': {},
  'réglages en texte': { ...STRING_FIELDS, ...BATCH_FIELDS, afterConvert: 'scene', other: 'y' },
  'valeurs objets': mapNames(() => ({ a: 1 })),
  'valeurs null': mapNames(() => null),
  'valeurs nombres': mapNames((name) => NAMES.indexOf(name) + 0.5),
  'valeurs booléennes': mapNames((name) => NAMES.indexOf(name) % 2 === 1),
  'textes vides': mapNames(() => ''),
  'texte très long': { aiModel: 'm'.repeat(300), enhancement: 'é'.repeat(250) },
  'extrait et filigrane seuls': { startTime: '1', endTime: '2', barsCrop: 'c', watermark: 'w', exportLabel: 'e' },
  'afterConvert seul': { afterConvert: 'scene' },
  'afterConvert objet': { afterConvert: { mode: 'scene' } }
};
const NON_OBJECT_CASES = { null: null, texte: 'targetMiB', nombre: 5, booléen: true };

// Représentation qui garde l'ordre des clés, les clés à valeur undefined et les
// exceptions.
function describe(run) {
  let value;
  try {
    value = run();
  } catch (error) {
    return { throws: error.constructor.name };
  }
  if (value === null || typeof value !== 'object') return { value: value === undefined ? '$undefined' : value };
  return { entries: Object.entries(value).map(([key, item]) => [key, item === undefined ? '$undefined' : item]) };
}

function computeSnapshot() {
  const snapshot = { getFieldsFromJsonBody: {}, buildEncodeOptions: {}, toSavedFields: {} };
  for (const [name, body] of Object.entries(BODY_CASES)) {
    snapshot.getFieldsFromJsonBody[name] = describe(() => server.getFieldsFromJsonBody(body));
    // Chaîne réelle : corps JSON, puis encodeur et historique.
    snapshot.buildEncodeOptions[`corps JSON, ${name}`] = describe(() => server.buildEncodeOptions(server.getFieldsFromJsonBody(body)));
    snapshot.toSavedFields[`corps JSON, ${name}`] = describe(() => server.toSavedFields(server.getFieldsFromJsonBody(body)));
  }
  snapshot.getFieldsFromJsonBody['corps undefined'] = describe(() => server.getFieldsFromJsonBody(undefined));
  snapshot.getFieldsFromJsonBody['corps null'] = describe(() => server.getFieldsFromJsonBody(null));
  for (const [name, fields] of Object.entries(RAW_FIELD_CASES)) {
    snapshot.buildEncodeOptions[name] = describe(() => server.buildEncodeOptions(fields));
    snapshot.toSavedFields[name] = describe(() => server.toSavedFields(fields));
  }
  for (const [name, fields] of Object.entries(NON_OBJECT_CASES)) {
    snapshot.toSavedFields[`non objet : ${name}`] = describe(() => server.toSavedFields(fields));
  }
  return snapshot;
}

test('the conversion fields keep their frozen output', () => {
  const actual = JSON.parse(JSON.stringify(computeSnapshot()));
  if (process.env.KGO_WRITE_SNAPSHOT === '1') {
    fsSync.mkdirSync(path.dirname(SNAPSHOT_PATH), { recursive: true });
    // Un cas par ligne : l'instantané reste lisible dans un diff.
    const blocks = Object.entries(actual).map(([fn, cases]) => `  ${JSON.stringify(fn)}: {\n${
      Object.entries(cases).map(([name, value]) => `    ${JSON.stringify(name)}: ${JSON.stringify(value)}`).join(',\n')
    }\n  }`);
    fsSync.writeFileSync(SNAPSHOT_PATH, `{\n${blocks.join(',\n')}\n}\n`, 'utf8');
  }
  const expected = JSON.parse(fsSync.readFileSync(SNAPSHOT_PATH, 'utf8'));
  for (const fn of Object.keys(expected)) {
    for (const name of Object.keys(expected[fn])) {
      assert.deepStrictEqual(actual[fn][name], expected[fn][name], `${fn} — ${name}`);
    }
    assert.deepStrictEqual(Object.keys(actual[fn]), Object.keys(expected[fn]), fn);
  }
});

test('the excerpt, the black bars and the comparison watermark are never saved', () => {
  const fields = server.getFieldsFromJsonBody({ fields: { ...STRING_FIELDS, ...BATCH_FIELDS, afterConvert: 'scene' } });
  const saved = server.toSavedFields(fields);
  for (const name of ['startTime', 'endTime', 'barsCrop', 'watermark', 'exportLabel', 'batchId', 'queueName', 'lumaName']) {
    assert.equal(name in saved, false, name);
  }
  assert.equal(saved.afterConvert, 'scene');
  assert.equal(Object.keys(saved).at(-1), 'afterConvert');
  // Les bornes de l'extrait vont bien à l'encodeur.
  const options = server.buildEncodeOptions(fields);
  assert.equal(options.startTime, '1.5');
  assert.equal(options.endTime, '9.25');
  assert.equal('afterConvert' in options, false);
  assert.equal('batchId' in options, false);
});

test('the JSON body always carries the normalized and copied fields, even when absent', () => {
  const fields = server.getFieldsFromJsonBody({});
  assert.equal(fields.afterConvert, 'none');
  assert.equal(fields.targetMiB, 60);
  assert.equal(fields.outputFormat, 'gif');
  for (const name of ['maxFps', 'startTime', 'exportLabel', 'batchId', 'lumaName']) {
    assert.equal(name in fields, true, name);
    assert.equal(fields[name], undefined, name);
  }
  assert.equal('videoCodec' in fields, false);
  // Un objet passe pour un champ copié tel quel, pas pour un réglage du studio.
  const nested = server.getFieldsFromJsonBody({ fields: { maxFps: { a: 1 }, speed: { a: 1 } } });
  assert.deepEqual(nested.maxFps, { a: 1 });
  assert.equal('speed' in nested, false);
});
