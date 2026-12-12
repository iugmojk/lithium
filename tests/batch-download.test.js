const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { Readable } = require("node:stream");
const test = require("node:test");

const testRoot = path.join(os.tmpdir(), `kgo-batch-download-${process.pid}`);
const downloadsRoot = path.join(testRoot, "downloads");
process.env.KGO_DATA_DIR = testRoot;
process.env.KGO_DOWNLOADS_DIR = downloadsRoot;

const jobStore = require("../src/job-store");
const { requestHandler } = require("../src/routes");

test.after(async () => {
  await fs.rm(testRoot, { recursive: true, force: true });
});

async function writeFakeJob(id, manifest, outputContent) {
  const jobDir = path.join(testRoot, "jobs", id);
  const outputDir = path.join(jobDir, "output");
  await fs.mkdir(outputDir, { recursive: true });
  await fs.writeFile(path.join(jobDir, jobStore.JOB_MANIFEST), JSON.stringify(manifest, null, 2));
  if (manifest.outputName && outputContent !== undefined) {
    await fs.writeFile(path.join(outputDir, manifest.outputName), outputContent);
  }
}

function callBatchDownload(batchId) {
  return new Promise((resolve) => {
    const req = Readable.from([]);
    req.method = "POST";
    req.url = `/api/batches/${batchId}/download`;
    req.headers = { host: "localhost:4130" };
    req.socket = { localPort: 4130 };

    const res = {
      statusCode: 0,
      headers: {},
      chunks: [],
      writeHead(statusCode, headers) {
        this.statusCode = statusCode;
        this.headers = headers || {};
      },
      end(value) {
        if (value) this.chunks.push(Buffer.from(value));
        const text = Buffer.concat(this.chunks).toString("utf8");
        resolve({ statusCode: this.statusCode, body: JSON.parse(text) });
      }
    };

    requestHandler(req, res);
  });
}

test("formatBatchFolderName formate la date sans caractère interdit Windows", () => {
  const local = new Date(2026, 11, 5, 19, 17, 0);
  const name = jobStore.formatBatchFolderName(local.toISOString());
  assert.equal(name, "File du 05-12 - 19h17");
  assert.doesNotMatch(name, /[\\/:*?"<>|]/);
});

test("POST /api/batches/:id/download copie les résultats prêts et gère les doublons", async () => {
  const batchDate = new Date(2026, 11, 5, 19, 17, 0).toISOString();
  await writeFakeJob("job-1", {
    id: "job-1",
    status: "complete",
    ok: true,
    batchId: "batch-ok",
    batchStartedAt: batchDate,
    queuePosition: 1,
    outputName: "clip.mp4",
    downloadUrl: "/downloads/job-1/clip.mp4"
  }, "video-1");

  await writeFakeJob("job-2", {
    id: "job-2",
    status: "complete",
    ok: true,
    batchId: "batch-ok",
    batchStartedAt: batchDate,
    queuePosition: 2,
    outputName: "clip.mp4",
    downloadUrl: "/downloads/job-2/clip.mp4"
  }, "video-2");

  await writeFakeJob("job-3", {
    id: "job-3",
    status: "error",
    ok: false,
    batchId: "batch-ok",
    batchStartedAt: batchDate,
    queuePosition: 3,
    error: "Échec"
  });

  const first = await callBatchDownload("batch-ok");
  assert.equal(first.statusCode, 200);
  assert.equal(first.body.ok, true);
  assert.equal(first.body.folderName, "File du 05-12 - 19h17");
  assert.equal(first.body.count, 2);
  assert.deepEqual(first.body.files, ["clip.mp4", "clip (2).mp4"]);

  const dir1 = path.join(downloadsRoot, "File du 05-12 - 19h17");
  assert.equal(await fs.readFile(path.join(dir1, "clip.mp4"), "utf8"), "video-1");
  assert.equal(await fs.readFile(path.join(dir1, "clip (2).mp4"), "utf8"), "video-2");

  const second = await callBatchDownload("batch-ok");
  assert.equal(second.statusCode, 200);
  assert.equal(second.body.folderName, "File du 05-12 - 19h17 (2)");
});

test("POST /api/batches/:id/download renvoie 404 pour une file inconnue", async () => {
  const missing = await callBatchDownload("batch-inexistant");
  assert.equal(missing.statusCode, 404);
  assert.equal(missing.body.ok, false);
});
