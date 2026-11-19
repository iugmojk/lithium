// src/http-utils.js : contrôles d'hôte/origine, corps JSON, décodage d'URL.
const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const http = require('../src/http-utils');

function fakeRes() {
  return {
    status: null, headers: null, body: '',
    writeHead(status, headers) { this.status = status; this.headers = headers; },
    end(text = '') { this.body += text; }
  };
}
function fakeReq({ method = 'POST', url = '/api/jobs', host, origin, contentType, port = 4130 } = {}) {
  const headers = {};
  if (host !== undefined) headers.host = host;
  if (origin !== undefined) headers.origin = origin;
  if (contentType !== undefined) headers['content-type'] = contentType;
  return { method, url, headers, socket: { localPort: port } };
}
const EXT = `chrome-extension://${'a'.repeat(32)}`;

test('safeDecode rend null pour un encodage invalide', () => {
  assert.equal(http.safeDecode('a%20b'), 'a b');
  assert.equal(http.safeDecode('%E0'), null);
});

test('rejectUntrustedRequest refuse un hôte non local (rebinding DNS)', () => {
  const res = fakeRes();
  assert.equal(http.rejectUntrustedRequest(fakeReq({ method: 'GET', host: 'evil.example:4130' }), res), true);
  assert.equal(res.status, 403);
  assert.equal(http.rejectUntrustedRequest(fakeReq({ method: 'GET', host: 'localhost:9999' }), fakeRes()), true);
  assert.equal(http.rejectUntrustedRequest(fakeReq({ method: 'GET', host: 'localhost:4130' }), fakeRes()), false);
  assert.equal(http.rejectUntrustedRequest(fakeReq({ method: 'GET', host: '127.0.0.1:4130' }), fakeRes()), false);
  assert.equal(http.rejectUntrustedRequest(fakeReq({ method: 'GET', host: '[::1]:4130' }), fakeRes()), false);
});

test('rejectUntrustedRequest : origine étrangère refusée sur une écriture', () => {
  const res = fakeRes();
  assert.equal(http.rejectUntrustedRequest(fakeReq({ host: 'localhost:4130', origin: 'https://evil.example' }), res), true);
  assert.equal(res.status, 403);
  assert.equal(http.rejectUntrustedRequest(fakeReq({ host: 'localhost:4130', origin: 'http://localhost:4130' }), fakeRes()), false);
  assert.equal(http.rejectUntrustedRequest(fakeReq({ host: 'localhost:4130' }), fakeRes()), false);
});

test('rejectUntrustedRequest : une extension n\'a droit qu\'aux deux envois de Kuro', () => {
  assert.equal(http.rejectUntrustedRequest(fakeReq({ host: 'localhost:4130', origin: EXT, url: '/api/jobs' }), fakeRes()), false);
  assert.equal(http.rejectUntrustedRequest(fakeReq({ host: 'localhost:4130', origin: EXT, url: '/api/inbox/tiktok' }), fakeRes()), false);
  assert.equal(http.rejectUntrustedRequest(fakeReq({ host: 'localhost:4130', origin: EXT, url: '/api/watch' }), fakeRes()), true);
  assert.equal(http.rejectUntrustedRequest(fakeReq({ host: 'localhost:4130', origin: EXT, url: '/api/jobs/x/cancel' }), fakeRes()), true);
  assert.equal(http.rejectUntrustedRequest(fakeReq({ host: 'localhost:4130', origin: 'chrome-extension://short', url: '/api/jobs' }), fakeRes()), true);
});

test('rejectUntrustedRequest : les routes de réglage exigent l\'origine de KGO', () => {
  for (const url of ['/api/config', '/api/tools/ytdlp/update', '/api/watch']) {
    assert.equal(http.rejectUntrustedRequest(fakeReq({ host: 'localhost:4130', url }), fakeRes()), true, `${url} sans origine`);
    assert.equal(http.rejectUntrustedRequest(fakeReq({ host: 'localhost:4130', url, origin: 'http://localhost:4130' }), fakeRes()), false, url);
  }
});

test('rejectForeignRequest exige une origine propre et du JSON', () => {
  let res = fakeRes();
  assert.equal(http.rejectForeignRequest(fakeReq({ origin: 'https://evil.example', contentType: 'application/json' }), res), true);
  assert.equal(res.status, 403);
  res = fakeRes();
  assert.equal(http.rejectForeignRequest(fakeReq({ contentType: 'text/plain' }), res), true);
  assert.equal(res.status, 415);
  assert.equal(http.rejectForeignRequest(fakeReq({ contentType: 'Application/JSON; charset=utf-8' }), fakeRes()), false);
});

function bodyReq(chunks) {
  const req = new EventEmitter();
  req.destroyed = false;
  req.destroy = () => { req.destroyed = true; };
  setImmediate(() => {
    for (const chunk of chunks) req.emit('data', Buffer.from(chunk));
    req.emit('end');
  });
  return req;
}

test('readJsonBody : corps vide, JSON valide, JSON invalide, trop long', async () => {
  assert.deepEqual(await http.readJsonBody(bodyReq([])), {});
  assert.deepEqual(await http.readJsonBody(bodyReq(['{"a":', '1}'])), { a: 1 });
  await assert.rejects(http.readJsonBody(bodyReq(['{oups'])), (error) => error.statusCode === 400);
  const big = bodyReq(['x'.repeat(50)]);
  await assert.rejects(http.readJsonBody(big, 10), (error) => error.statusCode === 413);
  assert.equal(big.destroyed, true);
});

test('sendJson et sendText posent type et longueur', () => {
  const res = fakeRes();
  http.sendJson(res, 201, { ok: true, texte: 'é' });
  assert.equal(res.status, 201);
  assert.equal(res.headers['content-length'], Buffer.byteLength(res.body));
  assert.deepEqual(JSON.parse(res.body), { ok: true, texte: 'é' });
  const text = fakeRes();
  http.sendText(text, 404, 'Not found');
  assert.equal(text.status, 404);
  assert.match(text.headers['content-type'], /^text\/plain/);
});
