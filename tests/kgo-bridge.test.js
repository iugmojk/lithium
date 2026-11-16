const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');

const dataDir = path.join(os.tmpdir(), `kgo-bridge-${process.pid}`);
process.env.KGO_DATA_DIR = dataDir;
process.env.KGO_INBOX_FILE = path.join(dataDir, 'inbox.json');

const luma = { requests: [], down: false, media: 0, busyAnswers: 0 };
let lumaServer;
let kgoServer;
let kgoPort;
let server;
let bridge;
let watchFolder;

function listen(handler) {
  return new Promise((resolve) => {
    const instance = http.createServer(handler);
    instance.listen(0, '127.0.0.1', () => resolve(instance));
  });
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
  });
}

function reply(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, { 'content-type': 'application/json', 'content-length': Buffer.byteLength(body) });
  res.end(body);
}

async function kgo(method, pathName, body, headers = {}) {
  const response = await fetch(`http://127.0.0.1:${kgoPort}${pathName}`, {
    method,
    headers: body === undefined ? headers : { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: response.status, payload: await response.json() };
}

// fetch impose son propre Host : http.request laisse simuler un navigateur piégé.
function rawStatus(method, pathName, headers, body) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: kgoPort, method, path: pathName, headers }, (res) => {
      res.resume();
      res.on('end', () => resolve(res.statusCode));
    });
    req.on('error', reject);
    req.end(body);
  });
}

async function setUp() {
  await fs.mkdir(dataDir, { recursive: true });
  lumaServer = await listen(async (req, res) => {
    const raw = await readBody(req);
    luma.requests.push({ method: req.method, url: req.url, body: raw ? JSON.parse(raw) : null });
    if (luma.down) {
      req.socket.destroy();
      return;
    }
    if (req.url === '/v1/health') return reply(res, 200, { status: 'ok', version: '0.2.0', control_available: true });
    if (req.url === '/v1/status') return reply(res, 200, { mode: 'simulation', active_profile: { id: 'ocean', name: 'Ocean' } });
    if (req.url === '/v1/capabilities') return reply(res, 200, { features: { scene_from_media: true } });
    const body = JSON.parse(raw || '{}');
    if (body.action === 'import_media') {
      luma.media += 1;
      return reply(res, 200, { request_id: body.request_id, success: true, result: { media_id: 'a'.repeat(32), name: body.parameters.name, state: 'ready' } });
    }
    if (body.action === 'create_scene') {
      return reply(res, 200, {
        request_id: body.request_id,
        success: true,
        result: { profile_id: 'edit', name: body.parameters.name, applied: body.parameters.apply }
      });
    }
    if (body.action === 'set_profile') {
      if (luma.busyAnswers > 0) {
        luma.busyAnswers -= 1;
        return reply(res, 409, { request_id: body.request_id, success: false, error: { code: 'SERVICE_BUSY', message: 'Une autre transaction de profil est déjà en cours.' } });
      }
      return reply(res, 200, { request_id: body.request_id, success: true, result: { active_profile: 'Frieren edit' } });
    }
    return reply(res, 400, { success: false, error: { code: 'X', message: 'inconnu' } });
  });
  process.env.KGO_LUMA_PORT = String(lumaServer.address().port);
  server = require('../src/server');
  bridge = require('../src/luma-bridge');
  watchFolder = require('../src/watch-folder');
  kgoServer = await listen(server.requestHandler);
  kgoPort = kgoServer.address().port;
}

async function tearDown() {
  server.folderWatcher.stop();
  await new Promise((resolve) => kgoServer.close(resolve));
  await new Promise((resolve) => lumaServer.close(resolve));
  await fs.rm(dataDir, { recursive: true, force: true });
}

const subtests = [];

subtests.push(['Luma status is read without ever throwing', async () => {
  const status = await kgo('GET', '/api/luma/status');
  assert.equal(status.payload.luma.available, true);
  assert.equal(status.payload.luma.version, '0.2.0');
  assert.equal(status.payload.luma.activeProfile.name, 'Ocean');
  luma.down = true;
  try {
    assert.deepEqual(await bridge.getLumaStatus(), { available: false });
  } finally {
    luma.down = false;
  }
}]);

subtests.push(['a converted result goes to Luma with its name, origin and a shown scene', async () => {
  const outcome = await bridge.sendToLuma('C:\\out\\edit.mp4', 'show', {
    name: 'Frieren edit',
    origin: { app: 'kgo', label: '@studio', url: 'https://www.tiktok.com/@studio/video/1', job_id: 'j1' }
  });
  const actions = luma.requests.filter((request) => request.url === '/v1/actions').slice(-3);
  assert.equal(actions[0].body.action, 'import_media');
  assert.equal(actions[0].body.parameters.source_path, 'C:\\out\\edit.mp4');
  assert.equal(actions[0].body.parameters.origin.app, 'kgo');
  // Created first, then applied: a busy Luma never loses the scene.
  assert.deepEqual(actions[1].body.parameters, { media_id: 'a'.repeat(32), apply: false, name: 'Frieren edit' });
  assert.deepEqual(actions[2].body.parameters, { profile_id: 'edit' });
  assert.equal(outcome.scene.applied, true);
  assert.equal(bridge.describeOutcome(outcome), 'Scène « Frieren edit » créée et affichée dans Luma.');
  assert.equal(bridge.normalizeAfterConvert('everything'), 'none');

  // Luma busy preparing its hardware: KGO waits instead of failing.
  luma.busyAnswers = 2;
  const scene = await bridge.createLumaScene('a'.repeat(32), { name: 'Frieren edit', apply: true, retryMs: 20, waitMs: 2000 });
  assert.equal(scene.applied, true);
  assert.equal(luma.busyAnswers, 0);
  luma.busyAnswers = 50;
  await assert.rejects(bridge.applyLumaProfile('edit', { retryMs: 20, waitMs: 100 }), /déjà en cours/);
  luma.busyAnswers = 0;
}]);

subtests.push(['the Luma context of a job names it and keeps only web origins', () => {
  const context = server.lumaContext({
    id: 'job-1', sourceType: 'tiktok', queueName: 'Mon edit', accountName: '@studio', sourceUrl: 'https://www.tiktok.com/@studio/video/1', outputName: 'x.gif'
  });
  assert.deepEqual(context, {
    name: 'Mon edit',
    origin: { app: 'kgo', job_id: 'job-1', label: '@studio', url: 'https://www.tiktok.com/@studio/video/1' }
  });
  assert.equal(server.lumaContext({ id: 'j', outputName: 'clip-luma.mp4', sourceUrl: 'C:\\x' }).origin.url, undefined);
  assert.equal(server.lumaContext({ id: 'j', sourceType: 'luma', accountName: 'Luma', queueName: 'Danse' }).origin.label, 'Danse');
}]);

subtests.push(['the name chosen for Luma names the media and the scene', async () => {
  assert.equal(server.lumaContext({ id: 'j', queueName: 'clip_0412', lumaName: 'Frieren pluie' }).name, 'Frieren pluie');
  assert.equal(server.lumaContext({ id: 'j', queueName: 'clip_0412', lumaName: null }).name, 'clip_0412');
  assert.equal(server.getFieldsFromJsonBody({ fields: { lumaName: 'Frieren pluie' } }).lumaName, 'Frieren pluie');
  assert.equal(server.getBatchMetadata({ lumaName: '  Frieren   pluie ' }).lumaName, 'Frieren pluie');
  assert.equal(server.getBatchMetadata({ lumaName: '   ' }).lumaName, null);

  // Manual button of the result: the typed name wins and is kept on the job.
  const jobDir = path.join(dataDir, 'jobs', 'named-job');
  await fs.mkdir(path.join(jobDir, 'output'), { recursive: true });
  await fs.writeFile(path.join(jobDir, 'output', 'clip-luma.mp4'), 'fake video');
  const manifestPath = path.join(jobDir, 'job.json');
  await fs.writeFile(manifestPath, JSON.stringify({
    id: 'named-job', status: 'complete', outputName: 'clip-luma.mp4', queueName: 'clip_0412'
  }));
  const sent = await kgo('POST', '/api/jobs/named-job/luma', { mode: 'scene', name: 'Frieren pluie' });
  assert.equal(sent.status, 200);
  const actions = luma.requests.filter((request) => request.url === '/v1/actions').slice(-2);
  assert.equal(actions[0].body.parameters.name, 'Frieren pluie');
  assert.equal(actions[1].body.parameters.name, 'Frieren pluie');
  assert.equal(sent.payload.message, 'Scène « Frieren pluie » créée dans Luma.');
  assert.equal(JSON.parse(await fs.readFile(manifestPath, 'utf8')).lumaName, 'Frieren pluie');
  await fs.rm(jobDir, { recursive: true, force: true });
}]);

subtests.push(['new studio and video fields travel from the queue to the encoder', () => {
  const fields = server.getFieldsFromJsonBody({
    fields: { videoCodec: 'vp9', speed: '2', loopMode: 'pingpong', afterConvert: 'scene', evil: { a: 1 }, targetMiB: '60' }
  });
  assert.equal(fields.afterConvert, 'scene');
  const options = server.buildEncodeOptions(fields);
  assert.equal(options.videoCodec, 'vp9');
  assert.equal(options.speed, '2');
  assert.equal(options.loopMode, 'pingpong');
  assert.equal(options.evil, undefined);
  assert.equal(server.resultMessage({ selected: { codecLabel: 'VP9' }, ok: true }), 'Video VP9 prete.');
}]);

subtests.push(['a send left pending while Luma was closed leaves once Luma answers', async () => {
  const jobDir = path.join(dataDir, 'jobs', 'pending-job');
  await fs.mkdir(path.join(jobDir, 'output'), { recursive: true });
  await fs.writeFile(path.join(jobDir, 'output', 'clip-luma.mp4'), 'fake video');
  const manifestPath = path.join(jobDir, 'job.json');
  await fs.writeFile(manifestPath, JSON.stringify({
    id: 'pending-job', status: 'complete', outputName: 'clip-luma.mp4', queueName: 'Danse',
    luma: { status: 'pending', mode: 'add', message: 'en attente' }
  }));
  const imports = () => luma.requests.filter((request) => request.body?.action === 'import_media').length;
  const before = imports();

  luma.down = true;
  try {
    assert.equal(await server.retryPendingLumaSends(), 0);
  } finally {
    luma.down = false;
  }
  assert.equal(JSON.parse(await fs.readFile(manifestPath, 'utf8')).luma.status, 'pending');
  assert.equal(imports(), before);

  assert.equal(await server.retryPendingLumaSends(), 1);
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  assert.equal(manifest.luma.status, 'ok');
  assert.equal(manifest.luma.mediaId, 'a'.repeat(32));
  assert.equal(imports(), before + 1);
  // Sent once only.
  assert.equal(await server.retryPendingLumaSends(), 0);
  await fs.rm(jobDir, { recursive: true, force: true });
}]);

subtests.push(['Luma can drop a local file in the inbox, browsers cannot', async () => {
  const source = path.join(dataDir, 'clip.mp4');
  // En-tête MP4 minimal (boîte ftyp) : la boîte d'entrée vérifie la signature.
  await fs.writeFile(source, Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(12)]));
  const disguised = path.join(dataDir, 'notes.mp4');
  await fs.writeFile(disguised, 'pas une video');
  assert.equal((await kgo('POST', '/api/inbox/file', { path: disguised })).status, 415);

  const foreign = await kgo('POST', '/api/inbox/file', { path: source }, { origin: 'https://evil.example' });
  assert.equal(foreign.status, 403);
  const plain = await fetch(`http://127.0.0.1:${kgoPort}/api/inbox/file`, { method: 'POST', body: JSON.stringify({ path: source }), headers: { 'content-type': 'text/plain' } });
  assert.equal(plain.status, 415);
  const relative = await kgo('POST', '/api/inbox/file', { path: 'clip.mp4' });
  assert.equal(relative.status, 400);
  const missing = await kgo('POST', '/api/inbox/file', { path: path.join(dataDir, 'nope.mp4') });
  assert.equal(missing.status, 404);

  const created = await kgo('POST', '/api/inbox/file', { path: source, name: 'Danse', origin: { app: 'luma', media_id: 'b'.repeat(32) } });
  assert.equal(created.status, 201);
  assert.equal(created.payload.item.origin, 'luma');
  const duplicate = await kgo('POST', '/api/inbox/file', { path: source });
  assert.equal(duplicate.status, 200);
  assert.equal(duplicate.payload.duplicate, true);

  const prepared = await kgo('POST', `/api/sources/inbox/${created.payload.item.id}`);
  assert.equal(prepared.status, 200);
  assert.equal(prepared.payload.source.sourceType, 'luma');
  assert.equal(prepared.payload.source.inputName, 'Danse.mp4');
  const inbox = await kgo('GET', '/api/inbox');
  assert.ok(inbox.payload.items.some((item) => item.path === source));
}]);

subtests.push(['storage, single deletion and source cleanup keep what is still in use', async () => {
  const sourcesDir = path.join(dataDir, 'sources');
  await fs.mkdir(path.join(sourcesDir, 'old-1'), { recursive: true });
  await fs.mkdir(path.join(sourcesDir, 'old-2'), { recursive: true });
  await fs.writeFile(path.join(sourcesDir, 'old-1', 'a.mp4'), 'x'.repeat(2048));
  await fs.writeFile(path.join(sourcesDir, 'old-2', 'b.mp4'), 'y'.repeat(1024));
  const past = new Date(Date.now() - 10 * 24 * 3600 * 1000);
  await fs.utimes(path.join(sourcesDir, 'old-1'), past, past);
  await fs.utimes(path.join(sourcesDir, 'old-2'), past, past);
  await fs.mkdir(path.join(dataDir, 'jobs', 'done-1', 'output'), { recursive: true });
  await fs.writeFile(path.join(dataDir, 'jobs', 'done-1', 'output', 'r.gif'), 'z'.repeat(4096));

  const storage = await kgo('GET', '/api/storage');
  assert.ok(storage.payload.sources.count >= 2);
  assert.ok(storage.payload.jobs.bytes >= 4096);

  const cleaned = await kgo('POST', '/api/sources/cleanup', { olderThanDays: 7, keep: ['old-2'] });
  assert.equal(cleaned.payload.deleted, 1);
  await assert.rejects(fs.access(path.join(sourcesDir, 'old-1')));
  await fs.access(path.join(sourcesDir, 'old-2'));

  const removed = await kgo('DELETE', '/api/jobs/done-1');
  assert.equal(removed.status, 200);
  assert.ok(removed.payload.freedBytes >= 4096);
  await assert.rejects(fs.access(path.join(dataDir, 'jobs', 'done-1')));
}]);

subtests.push(['the watched folder converts only new, fully copied videos, once', async () => {
  const folder = path.join(dataDir, 'watched');
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(folder, 'already-there.mp4'), 'old');
  const converted = [];
  const watcher = new watchFolder.FolderWatcher({
    statePath: path.join(dataDir, 'watch-test.json'),
    convert: async (file, fields) => { converted.push([path.basename(file), fields.outputFormat]); return { id: 'j' }; },
    pollMs: 60_000
  });
  await watcher.load();
  await assert.rejects(watcher.configure({ enabled: true, folder: 'relative' }), /chemin complet/);
  await watcher.configure({ enabled: true, folder, fields: { outputFormat: 'luma-mp4' } });

  await fs.writeFile(path.join(folder, 'new.mp4'), 'part');
  await watcher.poll();
  await fs.writeFile(path.join(folder, 'new.mp4'), 'partial-more');
  await watcher.poll();
  assert.deepEqual(converted, []);
  await watcher.poll();
  assert.deepEqual(converted, [['new.mp4', 'luma-mp4']]);
  await watcher.poll();
  await watcher.poll();
  assert.equal(converted.length, 1);
  assert.equal(watcher.publicState().events[0].status, 'ok');
  watcher.stop();
}]);

subtests.push(['saving watched-folder settings after restart preserves unprocessed videos', async () => {
  const folder = path.join(dataDir, 'watched-restart');
  const statePath = path.join(dataDir, 'watch-restart.json');
  await fs.mkdir(folder, { recursive: true });
  await fs.writeFile(path.join(folder, 'existing.mp4'), 'old');
  const converted = [];
  const createWatcher = () => new watchFolder.FolderWatcher({
    statePath,
    convert: async (file) => { converted.push(path.basename(file)); return { id: 'restart-job' }; },
    pollMs: 60_000
  });
  const first = createWatcher();
  await first.load();
  await first.configure({ enabled: true, folder });
  first.stop();
  await fs.writeFile(path.join(folder, 'pending.mp4'), 'new');

  const restarted = createWatcher();
  try {
    await restarted.load();
    await restarted.configure({ enabled: true, folder, fields: { outputFormat: 'luma-mp4' } });
    await restarted.poll();
    await restarted.poll();
    assert.deepEqual(converted, ['pending.mp4']);
  } finally {
    restarted.stop();
  }
}]);

subtests.push(['a foreign web page can neither change anything nor read through DNS rebinding', async () => {
  const before = await kgo('GET', '/api/config');
  const evil = { origin: 'https://evil.example', 'content-type': 'text/plain' };
  const config = JSON.stringify({ ytdlpPath: '\\\\evil\\share\\x.exe' });
  assert.equal(await rawStatus('POST', '/api/config', evil, config), 403);
  assert.equal(await rawStatus('POST', '/api/config', { ...evil, origin: 'null' }, config), 403);
  assert.equal(await rawStatus('POST', '/api/watch', evil, JSON.stringify({ enabled: true, folder: dataDir })), 403);
  assert.equal(await rawStatus('POST', '/api/jobs', { ...evil, 'content-type': 'multipart/form-data; boundary=x' }, '--x--'), 403);
  assert.equal(await rawStatus('DELETE', '/api/jobs', { origin: 'https://evil.example' }), 403);
  assert.deepEqual((await kgo('GET', '/api/config')).payload, before.payload);

  assert.equal(await rawStatus('GET', '/api/config', { host: `evil.example:${kgoPort}` }), 403);
  assert.equal(await rawStatus('GET', '/api/config', { host: `127.0.0.1:${kgoPort === 65535 ? 1 : kgoPort + 1}` }), 403);
  assert.equal(await rawStatus('GET', '/api/config', { host: `localhost:${kgoPort}` }), 200);

  // L'application elle-même et les clients sans Origin (Luma, Yoru) passent.
  assert.equal((await kgo('POST', '/api/sources/job/absent', undefined, { origin: `http://localhost:${kgoPort}` })).status, 404);
  assert.equal((await kgo('POST', '/api/sources/job/absent')).status, 404);

  // Une extension n'a droit qu'aux deux envois de Kuro.
  const extension = { origin: `chrome-extension://${'a'.repeat(32)}`, 'content-type': 'application/json' };
  assert.equal(await rawStatus('POST', '/api/sources/job/absent', extension), 403);
  assert.equal(await rawStatus('POST', '/api/config', extension, config), 403);
  assert.equal(await rawStatus('DELETE', '/api/jobs', extension), 403);
  assert.notEqual(await rawStatus('POST', '/api/inbox/tiktok', extension, JSON.stringify({ url: 'pas un lien' })), 403);
  assert.notEqual(await rawStatus('POST', '/api/jobs', { ...extension, 'content-type': 'multipart/form-data; boundary=x' }, '--x--'), 403);

  // Les réglages qui désignent un exécutable ou un dossier surveillé : interface de KGO seulement.
  assert.equal(await rawStatus('POST', '/api/config', { 'content-type': 'application/json' }, config), 403);
  assert.equal(await rawStatus('POST', '/api/watch', { 'content-type': 'application/json' }, JSON.stringify({ enabled: false })), 403);
  assert.equal(await rawStatus('POST', '/api/tools/ytdlp/update', { 'content-type': 'application/json' }, '{}'), 403);
  assert.deepEqual((await kgo('GET', '/api/config')).payload, before.payload);
}]);

test('KGO 1.0 bridge, inbox, storage and watched folder', async (t) => {
  await setUp();
  try {
    for (const [name, run] of subtests) await t.test(name, run);
  } finally {
    await tearDown();
  }
});
