// Identifiants et lecture de dossiers : src/names.js et src/fs-utils.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const names = require('../src/names');
const fsUtils = require('../src/fs-utils');

test('sanitizeFileName remplace les caractères douteux et borne la longueur', () => {
  assert.equal(names.sanitizeFileName('mon clip (1).mp4'), 'mon_clip_1_.mp4');
  assert.equal(names.sanitizeFileName('..\\..\\secret.mp4'), '.._.._secret.mp4');
  assert.equal(names.sanitizeFileName('___.mp4'), '.mp4');
  assert.equal(names.sanitizeFileName(''), 'input.mp4');
  assert.equal(names.sanitizeFileName(null), 'input.mp4');
  assert.equal(names.sanitizeFileName('___'), 'input.mp4');
  assert.equal(names.sanitizeFileName('a'.repeat(300)).length, 100);
  assert.equal(names.sanitizeFileName('a/b\\c.mp4'), 'a_b_c.mp4');
});

test('sanitizeNamePart retire @, tirets bas de bord et borne à 64 caractères', () => {
  assert.equal(names.sanitizeNamePart('@@Nom Prénom'), 'Nom_Pr_nom');
  assert.equal(names.sanitizeNamePart('  _a_  '), 'a');
  assert.equal(names.sanitizeNamePart(''), 'tiktok');
  assert.equal(names.sanitizeNamePart('@@@', 'x'), 'x');
  assert.equal(names.sanitizeNamePart('b'.repeat(200)).length, 64);
});

test('displayAccountName préfixe @ ou retombe sur TikTok', () => {
  assert.equal(names.displayAccountName('@alice'), '@alice');
  assert.equal(names.displayAccountName('bob smith'), '@bob_smith');
  assert.equal(names.displayAccountName(''), 'TikTok');
  assert.equal(names.displayAccountName(undefined), 'TikTok');
});

test('isSafeJobId accepte lettres, chiffres, _ et - seulement', () => {
  assert.equal(names.isSafeJobId('abc-123_DEF'), true);
  for (const bad of ['', null, undefined, '../x', 'a/b', 'a\\b','a b', 'a.b', 'a\n']) {
    assert.equal(names.isSafeJobId(bad), false, JSON.stringify(bad));
  }
});

test('normalizeInboxText compacte les espaces et tronque', () => {
  assert.equal(names.normalizeInboxText('  a \n\t b  ', 50), 'a b');
  assert.equal(names.normalizeInboxText('abcdef', 3), 'abc');
  assert.equal(names.normalizeInboxText(null, 5), '');
});

test('readJsonFile rend null pour un fichier absent ou illisible', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kgo-fsu-'));
  try {
    const good = path.join(dir, 'a.json');
    fs.writeFileSync(good, '{"x":1}');
    fs.writeFileSync(path.join(dir, 'bad.json'), '{oups');
    assert.deepEqual(await fsUtils.readJsonFile(good), { x: 1 });
    assert.equal(await fsUtils.readJsonFile(path.join(dir, 'bad.json')), null);
    assert.equal(await fsUtils.readJsonFile(path.join(dir, 'absent.json')), null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('getDirectorySize additionne récursivement, 0 si le dossier manque', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kgo-fsu-'));
  try {
    fs.writeFileSync(path.join(dir, 'a.bin'), Buffer.alloc(10));
    fs.mkdirSync(path.join(dir, 'sub', 'deep'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'sub', 'b.bin'), Buffer.alloc(5));
    fs.writeFileSync(path.join(dir, 'sub', 'deep', 'c.bin'), Buffer.alloc(7));
    assert.equal(await fsUtils.getDirectorySize(dir), 22);
    assert.equal(await fsUtils.getDirectorySize(path.join(dir, 'absent')), 0);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('listDirectoryEntries ne garde que les dossiers à identifiant sûr', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kgo-fsu-'));
  try {
    fs.mkdirSync(path.join(dir, 'job-1'));
    fs.mkdirSync(path.join(dir, 'job_2'));
    fs.mkdirSync(path.join(dir, 'a b'));
    fs.writeFileSync(path.join(dir, 'fichier'), 'x');
    const found = (await fsUtils.listDirectoryEntries(dir)).map((entry) => entry.name).sort();
    assert.deepEqual(found, ['job-1', 'job_2']);
    assert.deepEqual(await fsUtils.listDirectoryEntries(path.join(dir, 'absent')), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
