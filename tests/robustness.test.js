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
