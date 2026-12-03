const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { EventEmitter } = require('node:events');

const dataDir = path.join(os.tmpdir(), `kgo-robustness-${process.pid}`);
process.env.KGO_DATA_DIR = dataDir;
process.env.KGO_INBOX_FILE = path.join(dataDir, 'inbox.json');
process.env.KGO_LUMA_PORT = '9';

const server = require('../src/server');
const encoder = require('../src/encoder');
const jobContext = require('../src/job-context');

function isAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
}

async function waitFor(check, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await check()) return true;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return false;
}

test.after(async () => {
  await fs.rm(dataDir, { recursive: true, force: true });
});

test('runTool arrête un outil qui ne produit plus rien', async () => {
  const started = Date.now();
  await assert.rejects(
    encoder.runTool(process.execPath, ['-e', 'setTimeout(() => {}, 30000)'], { idleTimeoutMs: 300 }),
    (error) => error.timedOut === true && /ne répond plus/.test(error.message)
  );
  assert.ok(Date.now() - started < 5000);
});

test('runTool laisse finir un outil qui écrit régulièrement', async () => {
  const script = 'let n = 0; const t = setInterval(() => { process.stderr.write("frame=" + n + "\\n"); if (++n === 8) { clearInterval(t); } }, 100);';
  const result = await encoder.runTool(process.execPath, ['-e', script], { idleTimeoutMs: 400 });
  assert.match(result.stderr, /frame=7/);
});

test('runTool donne le code de sortie de l\'outil', async () => {
  await assert.rejects(
    encoder.runTool(process.execPath, ['-e', 'process.exit(3)'], { idleTimeoutMs: 0 }),
    (error) => error.exitCode === 3
  );
});

test('l\'annulation arrête aussi les processus lancés par l\'outil', { skip: process.platform !== 'win32' }, async () => {
  const pidFile = path.join(os.tmpdir(), `kgo-grandchild-${process.pid}.txt`);
  await fs.rm(pidFile, { force: true });
  // Le processus lancé démarre lui-même un petit-enfant, comme yt-dlp lance FFmpeg.
  const parentScript = [
    "const { spawn } = require('child_process');",
    "spawn(process.execPath, ['-e', 'require(\"fs\").writeFileSync(process.env.KGO_TEST_PID_FILE, String(process.pid)); setTimeout(() => {}, 30000)'], { stdio: 'ignore' });",
    'setTimeout(() => {}, 30000);'
  ].join('\n');
  const controller = new AbortController();
  const run = jobContext.runWithSignal(controller.signal, () =>
    encoder.runTool(process.execPath, ['-e', parentScript], {
      idleTimeoutMs: 0,
      env: { ...process.env, KGO_TEST_PID_FILE: pidFile }
    })
  );
  run.catch(() => {});
  assert.ok(await waitFor(async () => (await fs.readFile(pidFile, 'utf8').catch(() => '')).length > 0));
  const grandchildPid = Number(await fs.readFile(pidFile, 'utf8'));
  assert.ok(isAlive(grandchildPid));

  controller.abort();
  await assert.rejects(run, (error) => error.cancelled === true);
  assert.ok(await waitFor(() => !isAlive(grandchildPid)), 'le petit-enfant tourne encore');
  await fs.rm(pidFile, { force: true });
});

test('killProcessTree retombe sur child.kill si taskkill échoue', () => {
  let killed = false;
  const child = { pid: 1234, exitCode: null, signalCode: null, kill() { killed = true; } };
  const spawnImpl = () => {
    const fake = new EventEmitter();
    process.nextTick(() => fake.emit('error', new Error('ENOENT')));
    return fake;
  };
  jobContext.killProcessTree(child, { spawnImpl, platform: 'win32' });
  return new Promise((resolve) => setImmediate(() => {
    assert.equal(killed, true);
    resolve();
  }));
});

test('killProcessTree ne touche pas un processus déjà terminé', () => {
  let called = false;
  const child = { pid: 1234, exitCode: 0, signalCode: null, kill() { called = true; } };
  jobContext.killProcessTree(child, { spawnImpl: () => { called = true; }, platform: 'win32' });
  assert.equal(called, false);
});

test('le démarrage supprime les fichiers temporaires orphelins seulement', async () => {
  const jobDir = path.join(dataDir, 'jobs', 'job-test');
  await fs.mkdir(jobDir, { recursive: true });
  const deadPid = 2147480000;
  const orphanJob = path.join(jobDir, `job.json.${deadPid}.0b4ad3f1-1f7c-4a3b-9a3e-2b5c1d6e7f80.tmp`);
  const orphanInbox = path.join(dataDir, `inbox.json.${deadPid}.tmp`);
  const liveTemp = path.join(jobDir, `job.json.${process.pid}.0b4ad3f1-1f7c-4a3b-9a3e-2b5c1d6e7f81.tmp`);
  const unrelated = path.join(jobDir, 'notes.tmp');
  for (const file of [orphanJob, orphanInbox, liveTemp, unrelated]) await fs.writeFile(file, '{}');

  const removed = await server.removeStaleTempFiles();

  assert.equal(removed, 2);
  await assert.rejects(fs.access(orphanJob));
  await assert.rejects(fs.access(orphanInbox));
  await fs.access(liveTemp);
  await fs.access(unrelated);
});

test('l\'arrêt sans conversion en cours se termine tout de suite', async () => {
  const started = Date.now();
  await server.stopForShutdown();
  assert.ok(Date.now() - started < 500);
});

test('les anciennes conversions récupèrent leur lien TikTok par correspondance exacte', async () => {
  const { handleListJobs, writeJobManifest } = require('../src/job-store');
  const url = 'https://www.tiktok.com/@studio/video/123';
  const sourceDir = path.join(dataDir, 'sources', 'source-history');
  await fs.mkdir(sourceDir, { recursive: true });
  await fs.writeFile(path.join(sourceDir, 'clip.mp4'), 'source');
  await fs.writeFile(path.join(sourceDir, 'source.json'), JSON.stringify({
    inputName: 'clip.mp4', sizeBytes: 6, sourceUrl: url
  }));
  for (const [id, input] of [['old-match', 'source'], ['old-other', 'second']]) {
    const dir = path.join(dataDir, 'jobs', id);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, 'clip.mp4'), input);
    await fs.writeFile(path.join(dir, 'job.json'), JSON.stringify({
      id, status: 'complete', sourceType: 'tiktok', inputName: 'clip.mp4'
    }));
  }
  const id = 'new-tiktok';
  await writeJobManifest({ id, jobDir: path.join(dataDir, 'jobs', id), status: 'complete', sourceUrl: url });
  let history;
  await handleListJobs({}, {
    writeHead(status) { assert.equal(status, 200); },
    end(body) { history = JSON.parse(body).jobs; }
  });
  assert.equal(history.find((job) => job.id === 'old-match').sourceUrl, url);
  assert.equal(history.find((job) => job.id === 'old-other').sourceUrl, undefined);
  assert.equal(history.find((job) => job.id === id).sourceUrl, url);
});

test('la vignette statique contient la première image du résultat', async (t) => {
  const ffmpeg = await encoder.findExecutable('ffmpeg');
  if (!ffmpeg) return t.skip('FFmpeg indisponible');
  const { handleJobThumbnail } = require('../src/job-store');
  const id = 'thumbnail-test';
  const jobDir = path.join(dataDir, 'jobs', id);
  await fs.mkdir(path.join(jobDir, 'output'), { recursive: true });
  for (const outputName of ['clip.gif', 'clip.mp4']) {
    await encoder.runTool(ffmpeg, [
      '-v', 'error', '-f', 'lavfi', '-i', 'color=red:s=64x32:r=2:d=1',
      '-f', 'lavfi', '-i', 'color=blue:s=64x32:r=2:d=1', '-filter_complex', 'concat',
      '-threads', '1', path.join(jobDir, 'output', outputName)
    ]);
    await fs.writeFile(path.join(jobDir, 'job.json'), JSON.stringify({ id, status: 'complete', outputName }));
    let image;
    await handleJobThumbnail({}, {
      writeHead(status, headers) {
        assert.equal(status, 200);
        assert.equal(headers['content-type'], 'image/png');
      },
      end(body) { image = body; }
    }, id);
    const png = path.join(jobDir, `${outputName}.png`);
    const rgb = path.join(jobDir, `${outputName}.rgb`);
    await fs.writeFile(png, image);
    await encoder.runTool(ffmpeg, [
      '-v', 'error', '-i', png, '-vf', 'scale=1:1', '-pix_fmt', 'rgb24', '-threads', '1', '-f', 'rawvideo', rgb
    ]);
    const [red, green, blue] = await fs.readFile(rgb);
    assert.ok(red > 220 && green < 30 && blue < 30, `${outputName}: ${red},${green},${blue}`);
  }
});

test('la route /api/convert n\'existe plus', async () => {
  const http = require('node:http');
  const instance = await new Promise((resolve) => {
    const s = http.createServer(server.requestHandler);
    s.listen(0, '127.0.0.1', () => resolve(s));
  });
  try {
    const { port } = instance.address();
    const status = await new Promise((resolve, reject) => {
      const request = http.request({
        host: '127.0.0.1',
        port,
        method: 'POST',
        path: '/api/convert',
        headers: { Host: `127.0.0.1:${port}`, Origin: `http://127.0.0.1:${port}`, 'Content-Type': 'application/json' }
      }, (response) => {
        response.resume();
        resolve(response.statusCode);
      });
      request.on('error', reject);
      request.end('{}');
    });
    assert.notEqual(status, 200);
    assert.ok(status === 404 || status === 405, `statut ${status}`);
  } finally {
    await new Promise((resolve) => instance.close(resolve));
  }
});

test('un envoi multipart est écrit sur disque, champs compris, et refusé au-delà de la limite', async () => {
  const { Readable } = require('node:stream');
  const { receiveMultipart } = require('../src/multipart');
  const boundary = 'kgoTestBoundary';
  const content = Buffer.alloc(200000, 7);
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="maxFps"\r\n\r\n60\r\n`),
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="clip.mp4"\r\nContent-Type: video/mp4\r\n\r\n`),
    content,
    Buffer.from(`\r\n--${boundary}--\r\n`)
  ]);
  const chunks = [];
  for (let i = 0; i < body.length; i += 777) chunks.push(body.subarray(i, i + 777));
  const tempDir = path.join(dataDir, 'upload-test');
  const req = Object.assign(Readable.from(chunks), { headers: { 'content-type': `multipart/form-data; boundary=${boundary}` } });
  const { fields, file } = await receiveMultipart(req, { tempDir, maxBytes: 10 * 1024 * 1024 });
  assert.equal(fields.maxFps, '60');
  assert.equal(file.filename, 'clip.mp4');
  assert.equal(file.size, content.length);
  assert.ok((await fs.readFile(file.path)).equals(content));

  const big = Object.assign(Readable.from(chunks), { headers: { 'content-type': `multipart/form-data; boundary=${boundary}` } });
  await assert.rejects(receiveMultipart(big, { tempDir, maxBytes: 1000 }), (error) => error.statusCode === 413);
  assert.equal(big.readableEnded, true);
  const left = (await fs.readdir(tempDir)).filter((name) => name.endsWith('.part'));
  assert.equal(left.length, 1, 'seul le premier envoi réussi reste');
});

test('signatures vidéo reconnues par la boîte d\'entrée', () => {
  const mp4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypisom'), Buffer.alloc(4)]);
  assert.equal(server.isKnownVideoHeader(mp4), true);
  assert.equal(server.isKnownVideoHeader(Buffer.from('GIF89a......')), true);
  assert.equal(server.isKnownVideoHeader(Buffer.from([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0])), true);
  assert.equal(server.isKnownVideoHeader(Buffer.from('MZ\x90\x00 executable')), false);
});

test('un JSON illisible ou qui n\'est pas un objet est mis de côté, jamais écrasé', async () => {
  const { readJsonPreservingCorrupt, writeJsonAtomic } = require('../src/json-file');
  const dir = path.join(dataDir, 'json-test');
  await fs.mkdir(dir, { recursive: true });
  const warn = console.warn;
  console.warn = () => {};
  try {
    for (const [name, content] of [['broken.json', '{"items": ['], ['array.json', '[1, 2]'], ['number.json', '42']]) {
      const file = path.join(dir, name);
      await fs.writeFile(file, content);
      assert.equal(await readJsonPreservingCorrupt(file), null);
      const kept = (await fs.readdir(dir)).filter((entry) => entry.startsWith(`${name}.corrupt-`));
      assert.equal(kept.length, 1, name);
      assert.equal(await fs.readFile(path.join(dir, kept[0]), 'utf8'), content);
    }
  } finally {
    console.warn = warn;
  }
  assert.equal(await readJsonPreservingCorrupt(path.join(dir, 'absent.json')), null);
  await writeJsonAtomic(path.join(dir, 'ok.json'), { a: 1 });
  assert.deepEqual(await readJsonPreservingCorrupt(path.join(dir, 'ok.json')), { a: 1 });
  assert.deepEqual((await fs.readdir(dir)).filter((entry) => entry.endsWith('.tmp')), []);
});

test('un envoi en erreur est lu jusqu\'au bout, et un champ fichier vide n\'efface pas le vrai fichier', async () => {
  const { Readable } = require('node:stream');
  const { receiveMultipart } = require('../src/multipart');
  const boundary = 'b0und';
  const headers = { 'content-type': `multipart/form-data; boundary=${boundary}` };
  const tempDir = path.join(dataDir, 'upload-test-2');

  const longField = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="note"\r\n\r\n`),
    Buffer.alloc(300 * 1024, 97),
    Buffer.from(`\r\n--${boundary}--\r\n`)
  ]);
  const chunks = [];
  for (let i = 0; i < longField.length; i += 4096) chunks.push(longField.subarray(i, i + 4096));
  const req = Object.assign(Readable.from(chunks), { headers });
  await assert.rejects(receiveMultipart(req, { tempDir, maxBytes: 10 * 1024 * 1024 }), (error) => error.statusCode === 413);
  assert.equal(req.readableEnded, true, 'la requête est lue jusqu\'au bout');
  assert.equal(req.destroyed && !req.readableEnded, false);

  const twoFiles = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="empty"; filename=""\r\n\r\n\r\n`),
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="clip.mp4"\r\n\r\nDATA\r\n`),
    Buffer.from(`--${boundary}--\r\n`)
  ]);
  const { file } = await receiveMultipart(Object.assign(Readable.from([twoFiles]), { headers }), { tempDir, maxBytes: 1024 * 1024 });
  assert.equal(file.filename, 'clip.mp4');
  assert.equal(await fs.readFile(file.path, 'utf8'), 'DATA');
});
