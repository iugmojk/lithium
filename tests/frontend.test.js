// Contrôles statiques de l'interface : sans navigateur, ils attrapent un
// identifiant renommé dans index.html mais toujours cherché par app.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const publicDir = path.join(__dirname, '..', 'public');
const html = fs.readFileSync(path.join(publicDir, 'index.html'), 'utf8');
const app = fs.readFileSync(path.join(publicDir, 'app.js'), 'utf8');
const htmlIds = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]));

test('chaque élément cherché par app.js existe dans index.html', () => {
  const wanted = new Set([
    ...[...app.matchAll(/querySelector\("#([A-Za-z0-9_-]+)"\)/g)].map((match) => match[1]),
    ...[...app.matchAll(/getElementById\("([A-Za-z0-9_-]+)"\)/g)].map((match) => match[1])
  ]);
  assert.ok(wanted.size > 100);
  // Éléments créés par app.js lui-même : absents du HTML d'origine.
  const createdAtRuntime = [...app.matchAll(/\.id = "([A-Za-z0-9_-]+)"/g)].map((match) => match[1]);
  const missing = [...wanted].filter((id) => !htmlIds.has(id) && !createdAtRuntime.includes(id));
  assert.deepEqual(missing, []);
});

test('aucun identifiant en double dans index.html', () => {
  const all = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(all.length, htmlIds.size, all.filter((id, index) => all.indexOf(id) !== index).join(', '));
});

test('les suppressions passent par la boîte de confirmation de KGO', () => {
  assert.doesNotMatch(app, /window\.confirm\("/);
  for (const id of ['confirmDialog', 'confirmDialogMessage', 'confirmDialogOk', 'confirmDialogCancel']) {
    assert.ok(htmlIds.has(id), id);
  }
});

test('les aperçus ne partent jamais à plein volume', () => {
  assert.match(app, /const DEFAULT_PREVIEW_VOLUME = 0\.25;/);
  assert.doesNotMatch(app, /volume: Number\.isFinite\(volume\) \? clampNumber\(volume, 0, 1\) : 1/);
});
