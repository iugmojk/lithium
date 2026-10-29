const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const { Readable } = require("node:stream");

const testRoot = path.join(os.tmpdir(), `kgo-inbox-${process.pid}`);
process.env.KGO_INBOX_FILE = path.join(testRoot, "inbox.json");
const server = require("../src/server");

test.after(async () => {
  await fs.rm(testRoot, { recursive: true, force: true });
});

test("target size accepts every option exposed by the interface", () => {
  for (const targetMiB of [32, 60, 100, 200, 250, 300]) {
    assert.equal(server.normalizeTargetMiB(String(targetMiB)), targetMiB);
  }
  assert.equal(server.normalizeTargetMiB("199"), 60);
  assert.equal(server.normalizeTargetMiB("unlimited"), "unlimited");
});

test("batch metadata keeps stable queue identity and bounds untrusted labels", () => {
  const metadata = server.getBatchMetadata({
    batchId: "batch-42",
    batchName: "  File   du 12/09/2026 14:41 ",
    batchStartedAt: "2026-09-12T12:41:00.000Z",
    queueNumber: "7",
    queuePosition: "2",
    batchSize: "5",
    queueName: "  second clip  "
  });

  assert.equal(metadata.batchId, "batch-42");
  assert.equal(metadata.batchName, "File du 12/09/2026 14:41");
  assert.equal(metadata.queueNumber, 7);
  assert.equal(metadata.queuePosition, 2);
  assert.equal(metadata.batchSize, 5);
  assert.equal(metadata.queueName, "second clip");

  const fallback = server.getBatchMetadata({ batchId: "bad id", queueNumber: "-1" });
  assert.match(fallback.batchId, /^[\w-]{36}$/);
  assert.equal(fallback.queueNumber, null);
});

test("Kuro inbox accepts only TikTok URLs with bounded context", () => {
  const entry = server.normalizeInboxEntry({
    url: "https://www.tiktok.com/@studio/video/123456?lang=fr#clip",
    contextTitle: " Frieren   saison 2 ",
    candidateTitle: "Un edit public"
  });
  assert.equal(entry.origin, "kuro");
  assert.equal(entry.contextTitle, "Frieren saison 2");
  assert.equal(entry.url, "https://www.tiktok.com/@studio/video/123456?lang=fr");
  assert.throws(
    () => server.normalizeInboxEntry({ url: "https://example.com/video/1", contextTitle: "Frieren" }),
    /TikTok/
  );
});

test("Kuro inbox rejects entries without an anime title", () => {
  assert.throws(
    () => server.normalizeInboxEntry({ url: "https://tiktok.com/@studio/video/123", contextTitle: " " }),
    /titre Kuro/
  );
});

function responseCapture() {
  return {
    statusCode: 0,
    body: "",
    writeHead(statusCode) { this.statusCode = statusCode; },
    end(value) { this.body = String(value || ""); }
  };
}

test("Kuro inbox persists and deduplicates the same TikTok URL", async () => {
  const payload = JSON.stringify({
    url: "https://www.tiktok.com/@animeedits/video/999",
    contextTitle: "Frieren",
    candidateTitle: "Aura edit",
    candidateId: "candidate-1"
  });
  const firstResponse = responseCapture();
  await server.handleAddTikTokToInbox(Readable.from([Buffer.from(payload)]), firstResponse);
  assert.equal(firstResponse.statusCode, 201);
  assert.equal(JSON.parse(firstResponse.body).duplicate, false);

  const duplicateResponse = responseCapture();
  await server.handleAddTikTokToInbox(Readable.from([Buffer.from(payload)]), duplicateResponse);
  assert.equal(duplicateResponse.statusCode, 200);
  assert.equal(JSON.parse(duplicateResponse.body).duplicate, true);
  assert.equal((await server.readInbox()).length, 1);
});

test("isolated TikTok search parser keeps only direct video links", () => {
  const html = `
    <a href="https://www.tiktok.com/@animeedits/video/7412345678901234567">
      <strong>Frieren aura edit</strong>
    </a>
    <a href="https://www.tiktok.com/@animeedits">Profile</a>
    <a href="https://outside.test/@bad/video/123">Outside</a>
  `;
  const results = server.parseTikTokSearchResults(html, 6);
  assert.equal(results.length, 1);
  assert.equal(results[0].creator, "@animeedits");
  assert.equal(results[0].title, "Frieren aura edit");
  assert.equal(results[0].videoId, "7412345678901234567");
});
