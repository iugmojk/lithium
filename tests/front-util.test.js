// public/app/util.js : fonctions pures du front, importées sans navigateur.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const load = () => import(pathToFileURL(path.join(__dirname, '..', 'public', 'app', 'util.js')).href);

test('clampNumber borne dans les deux sens', async () => {
  const { clampNumber } = await load();
  assert.equal(clampNumber(5, 0, 10), 5);
  assert.equal(clampNumber(-1, 0, 10), 0);
  assert.equal(clampNumber(11, 0, 10), 10);
});

test('formatBytes donne des MiB à deux décimales', async () => {
  const { formatBytes } = await load();
  assert.equal(formatBytes(0), '0.00 MiB');
  assert.equal(formatBytes(1024 * 1024), '1.00 MiB');
  assert.equal(formatBytes(1.5 * 1024 * 1024), '1.50 MiB');
});

test('formatSeconds : auto, secondes seules, minutes', async () => {
  const { formatSeconds } = await load();
  assert.equal(formatSeconds(NaN), 'auto');
  assert.equal(formatSeconds(Infinity), 'auto');
  assert.equal(formatSeconds(4.25), '4.3s');
  assert.equal(formatSeconds(65), '1:05.0');
  assert.equal(formatSeconds(125.5), '2:05.5');
});

test('formatTimelineTime borne à 0 et tolère les valeurs invalides', async () => {
  const { formatTimelineTime } = await load();
  assert.equal(formatTimelineTime(-3), '0:00.0');
  assert.equal(formatTimelineTime('abc'), '0:00.0');
  assert.equal(formatTimelineTime(null), '0:00.0');
  assert.equal(formatTimelineTime(75.5), '1:15.5');
});

test('formatDateTime et formatBatchDate gèrent une date invalide', async () => {
  const { formatDateTime, formatBatchDate } = await load();
  assert.equal(formatDateTime('pas une date'), '');
  assert.equal(formatBatchDate('pas une date'), 'date inconnue');
  assert.match(formatDateTime('2026-11-19T10:30:00'), /^19\/11.*10:30$/);
  assert.match(formatBatchDate('2026-11-19T10:30:00'), /19\/11\/2026/);
});

test('makeId rend des identifiants distincts', async () => {
  const { makeId } = await load();
  const a = makeId();
  assert.equal(typeof a, 'string');
  assert.notEqual(a, makeId());
});
