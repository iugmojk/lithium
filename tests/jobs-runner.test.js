const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const dataDir = path.join(os.tmpdir(), `kgo-runner-${process.pid}`);
process.env.KGO_DATA_DIR = dataDir;
process.env.KGO_INBOX_FILE = path.join(dataDir, 'inbox.json');
// Aucun Luma sur ce port : les envois éventuels échouent tout de suite.
process.env.KGO_LUMA_PORT = '9';

const server = require('../src/server');
const encoder = require('../src/encoder');
const jobContext = require('../src/job-context');

const bundledFfmpeg = path.resolve(__dirname, '../tools/ffmpeg/ffmpeg.exe');
const hasBundledFfmpeg = fsSync.existsSync(bundledFfmpeg);

let kgoServer;
let kgoPort;

test.before(async () => {
  await fs.mkdir(path.join(dataDir, 'jobs'), { recursive: true });
  kgoServer = await new Promise((resolve) => {
    const instance = http.createServer(server.requestHandler);
    instance.listen(0, '127.0.0.1', () => resolve(instance));
  });
  kgoPort = kgoServer.address().port;
});

test.after(async () => {
  server.folderWatcher.stop();
  server.setRevealLauncher(null);
  await new Promise((resolve) => kgoServer.close(resolve));
  await fs.rm(dataDir, { recursive: true, force: true });
});

function raw(method, pathName, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: kgoPort, method, path: pathName, headers }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
    });
    req.on('error', reject);
    req.end();
  });
}

async function api(method, pathName) {
  const response = await fetch(`http://127.0.0.1:${kgoPort}${pathName}`, { method });
  return { status: response.status, payload: await response.json() };
}

test('a cancelled tool is stopped at once and reports a cancellation', async () => {
  const controller = new AbortController();
  const started = Date.now();
  const running = jobContext.runWithSignal(controller.signal, () =>
    encoder.runTool(process.execPath, ['-e', 'setTimeout(() => {}, 30000)']));
  setTimeout(() => controller.abort(), 150);
  await assert.rejects(running, (error) => error.cancelled === true);
  assert.ok(Date.now() - started < 10000, 'le processus doit être arrêté, pas attendu');
  // Déjà annulé : rien n'est lancé.
  await assert.rejects(
    jobContext.runWithSignal(controller.signal, () => encoder.runTool(process.execPath, ['-e', ''])),
    (error) => error.cancelled === true
  );
  // Hors conversion, runTool reste inchangé.
  const { stdout } = await encoder.runTool(process.execPath, ['-e', 'process.stdout.write("ok")']);
  assert.equal(stdout, 'ok');
});

test('a gifski that stops early fails the attempt without crashing KGO', async () => {
  // « FFmpeg » écrit sans fin, « gifski » s'arrête aussitôt : le tube casse (EPIPE).
  const tools = { ffmpegPath: process.execPath, gifskiPath: process.execPath };
  const writer = ['-e', 'const b = Buffer.alloc(65536); (function w() { while (process.stdout.write(b)); process.stdout.once("drain", w); })(); setTimeout(() => process.exit(0), 3000);'];
  await assert.rejects(encoder.runFfmpegToGifski(tools, writer, ['-e', 'process.exit(1)'], () => {}));

  // Annulée en plein flux : les deux processus sont arrêtés.
  const controller = new AbortController();
  const running = jobContext.runWithSignal(controller.signal, () =>
    encoder.runFfmpegToGifski(tools, writer, ['-e', 'process.stdin.resume(); setTimeout(() => {}, 30000)'], () => {}));
  setTimeout(() => controller.abort(), 200);
  await assert.rejects(running, (error) => error.cancelled === true);
});

test('Range requests serve suffixes and reject impossible ranges', () => {
  assert.deepEqual(server.parseRangeHeader('bytes=0-99', 1000), { start: 0, end: 99 });
  assert.deepEqual(server.parseRangeHeader('bytes=900-', 1000), { start: 900, end: 999 });
  assert.deepEqual(server.parseRangeHeader('bytes=-100', 1000), { start: 900, end: 999 });
  assert.deepEqual(server.parseRangeHeader('bytes=-5000', 1000), { start: 0, end: 999 });
  assert.deepEqual(server.parseRangeHeader('bytes=990-5000', 1000), { start: 990, end: 999 });
  assert.equal(server.parseRangeHeader('bytes=-', 1000), null);
  assert.equal(server.parseRangeHeader('bytes=-0', 1000), null);
  assert.equal(server.parseRangeHeader('bytes=1000-', 1000), null);
  assert.equal(server.parseRangeHeader('bytes=50-10', 1000), null);
  assert.equal(server.parseRangeHeader('items=0-1', 1000), null);
});

test('static files stay inside public and malformed URLs are not server errors', async () => {
  assert.equal((await raw('GET', '/index.html')).status, 200);
  assert.equal((await raw('GET', '/%E0')).status, 403);
  assert.equal((await raw('GET', '/downloads/abc/%E0')).status, 403);
  assert.equal((await raw('GET', '/sources/abc/%E0')).status, 403);
  // Un dossier voisin dont le nom commence par « public » n'est pas servi.
  assert.equal((await raw('GET', '/..%5Cpublic-x%5Csecret.txt')).status, 403);
  assert.equal((await raw('GET', '/..%2F..%2Fpackage.json')).status, 403);
});

test('an oversized body is read to the end and refused with 413', async () => {
  const { Readable } = require('node:stream');
  const body = Readable.from([Buffer.alloc(600), Buffer.alloc(600), Buffer.alloc(600)]);
  await assert.rejects(server.readRequestBody(body, 1000), (error) => error.statusCode === 413 && /1000|MiB/.test(error.message));
  assert.equal(body.readableEnded, true);
  const small = Readable.from([Buffer.from('abc')]);
  assert.equal((await server.readRequestBody(small, 1000)).toString(), 'abc');
});

test('saved fields keep the encoding settings, never the clip bounds', () => {
  const saved = server.toSavedFields({
    outputFormat: 'luma-mp4', targetMiB: 'unlimited', maxFps: 60, enhancement: 'anime-ai',
    aiModel: 'anisd', startTime: '2', endTime: '8', watermark: 'APISR', exportLabel: 'x',
    afterConvert: 'scene', batchId: 'b1', queueName: 'Frieren', nested: { a: 1 }
  });
  assert.deepEqual(saved, {
    targetMiB: 'unlimited', outputFormat: 'luma-mp4', maxFps: '60', enhancement: 'anime-ai',
    aiModel: 'anisd', afterConvert: 'scene'
  });
  assert.equal(server.toSavedFields(null), null);
  assert.equal(server.toSavedFields({ startTime: '1' }), null);
});

test('a job left running by a closed KGO shows as interrupted and can be cleaned', async () => {
  const jobId = 'interrupted-job';
  const jobDir = path.join(dataDir, 'jobs', jobId);
  await fs.mkdir(jobDir, { recursive: true });
  await fs.writeFile(path.join(jobDir, 'job.json'), JSON.stringify({
    id: jobId, status: 'running', ok: false, inputName: 'clip.mp4',
    startedAt: '2026-11-01T10:00:00.000Z', updatedAt: '2026-11-01T10:05:00.000Z'
  }));
  const list = await api('GET', '/api/jobs');
  const entry = list.payload.jobs.find((job) => job.id === jobId);
  assert.equal(entry.status, 'error');
  assert.equal(entry.interrupted, true);
  assert.match(entry.error, /interrompue/);
  assert.equal(entry.completedAt, '2026-11-01T10:05:00.000Z');

  // job.json vidé par un arrêt en pleine écriture : pas de faux résultat tiré
  // des essais intermédiaires.
  const truncatedId = 'truncated-job';
  const truncatedDir = path.join(dataDir, 'jobs', truncatedId);
  await fs.mkdir(path.join(truncatedDir, 'output'), { recursive: true });
  await fs.writeFile(path.join(truncatedDir, 'job.json'), '');
  await fs.writeFile(path.join(truncatedDir, 'clip.mp4'), 'x');
  await fs.writeFile(path.join(truncatedDir, 'output', 'attempt-01.gif'), 'GIF89a');
  const again = await api('GET', '/api/jobs');
  const truncated = again.payload.jobs.find((job) => job.id === truncatedId);
  assert.equal(truncated.status, 'error');
  assert.equal(truncated.interrupted, true);
  assert.equal(truncated.downloadUrl, undefined);

  const cleanup = await api('DELETE', '/api/jobs');
  assert.ok(cleanup.payload.deleted >= 2);
  assert.equal(fsSync.existsSync(jobDir), false);
  assert.equal(fsSync.existsSync(truncatedDir), false);
});

test('cancelling an unknown or finished job is refused', async () => {
  assert.equal((await api('POST', '/api/jobs/nope/cancel')).status, 404);
  server.jobs.set('done-job', { id: 'done-job', status: 'complete' });
  try {
    const result = await api('POST', '/api/jobs/done-job/cancel');
    assert.equal(result.status, 409);
  } finally {
    server.jobs.delete('done-job');
  }
});

test('reveal opens only an existing result of the conversion', async () => {
  const opened = [];
  server.setRevealLauncher((filePath) => opened.push(filePath));
  const jobId = 'reveal-job';
  const outputDir = path.join(dataDir, 'jobs', jobId, 'output');
  await fs.mkdir(outputDir, { recursive: true });
  await fs.writeFile(path.join(outputDir, 'clip.gif'), 'GIF89a');
  await fs.writeFile(path.join(dataDir, 'jobs', jobId, 'job.json'), JSON.stringify({
    id: jobId, status: 'complete', ok: true, outputName: 'clip.gif'
  }));

  const result = await api('POST', `/api/jobs/${jobId}/reveal`);
  assert.equal(result.status, 200);
  assert.deepEqual(opened, [path.join(outputDir, 'clip.gif')]);

  await fs.rm(path.join(outputDir, 'clip.gif'));
  assert.equal((await api('POST', `/api/jobs/${jobId}/reveal`)).status, 404);
  assert.equal((await api('POST', '/api/jobs/unknown/reveal')).status, 404);
  assert.equal(opened.length, 1);

  // Une page web d'une autre origine ne peut pas ouvrir l'Explorateur.
  const foreign = await raw('POST', `/api/jobs/${jobId}/reveal`, { origin: 'https://evil.example' });
  assert.equal(foreign.status, 403);
});

test('conversions run one at a time and a waiting or running one can be cancelled', { skip: !hasBundledFfmpeg }, async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kgo-runner-src-'));
  try {
    const input = path.join(dir, 'clip.mp4');
    execFileSync(bundledFfmpeg, ['-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=320x320:rate=30:duration=6', '-c:v', 'libx264', input], { windowsHide: true });
    const fields = { outputFormat: 'gif', targetMiB: 'unlimited', maxFps: '30' };

    const first = server.createLocalFileJob(input, fields, { batchName: 'Essai' });
    const second = server.createLocalFileJob(input, fields, { batchName: 'Essai' });
    const third = server.createLocalFileJob(input, fields, { batchName: 'Essai' });
    const settled = [first, second, third].map((promise) => promise.then(
      (job) => ({ ok: true, job }),
      (error) => ({ ok: false, error })
    ));

    // Les fichiers sont copiés avant la mise en file : attendre les trois.
    let waiting = [];
    for (let i = 0; i < 100 && waiting.length < 3; i += 1) {
      waiting = [...server.jobs.values()].filter((job) => job.batchName === 'Essai');
      if (waiting.length < 3) await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.equal(waiting.length, 3);
    const running = waiting.filter((job) => job.status === 'running');
    const queued = waiting.filter((job) => job.status === 'queued');
    assert.equal(running.length, 1, 'une seule conversion à la fois');
    assert.equal(queued.length, 2);
    assert.deepEqual(queued.map((job) => job.message).sort(), [
      'En attente : 1 conversion avant celle-ci',
      'En attente : 2 conversions avant celle-ci'
    ]);

    // Annuler une conversion en attente : retirée sans jamais démarrer.
    const cancelWaiting = await api('POST', `/api/jobs/${queued[1].id}/cancel`);
    assert.equal(cancelWaiting.status, 200);
    assert.equal(cancelWaiting.payload.job.status, 'cancelled');

    // Annuler celle qui tourne : ses outils sont arrêtés, la suivante démarre.
    const cancelRunning = await api('POST', `/api/jobs/${running[0].id}/cancel`);
    assert.equal(cancelRunning.status, 202);

    const outcomes = await Promise.all(settled);
    const byId = new Map(outcomes.map((outcome) => [outcome.ok ? outcome.job.id : null, outcome]));
    assert.equal(outcomes.filter((outcome) => outcome.ok).length, 1);
    assert.equal(outcomes.filter((outcome) => !outcome.ok && outcome.error.cancelled).length, 2);
    assert.ok(byId.has(queued[0].id), 'la conversion restante va au bout');
    assert.equal(server.jobs.get(running[0].id).status, 'cancelled');
    assert.equal(server.jobs.get(queued[0].id).status, 'complete');
    // L'annulée ne garde que sa source et sa fiche.
    const cancelledDir = path.join(dataDir, 'jobs', running[0].id);
    assert.equal(fsSync.existsSync(path.join(cancelledDir, 'output')), false);
    assert.equal(fsSync.existsSync(path.join(cancelledDir, 'job.json')), true);
    assert.equal((await fs.readdir(cancelledDir)).some((name) => name.endsWith('.tmp')), false);

    const history = await api('GET', '/api/jobs');
    const cancelled = history.payload.jobs.filter((job) => job.status === 'cancelled');
    assert.equal(cancelled.length, 2);
    const done = history.payload.jobs.find((job) => job.id === queued[0].id);
    assert.equal(done.fields.outputFormat, 'gif');
    assert.equal(done.fields.targetMiB, 'unlimited');
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
