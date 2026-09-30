const test = require('node:test');
const assert = require('node:assert/strict');
const {normalizeAiModel, progressParser} = require('../src/ai-worker');
const {prepareAnimeEnhancedSource} = require('../src/encoder');

test('historical AI jobs keep Real-ESRGAN; APISR selection is explicit', () => {
  assert.equal(normalizeAiModel(undefined),'realesrgan');
  assert.equal(normalizeAiModel(''),'realesrgan');
  assert.equal(normalizeAiModel('apisr'),'apisr');
  assert.throws(()=>normalizeAiModel('../../other.exe'),/inconnu/);
});
test('progress tolerates partial UTF8 JSON events and diagnostic output', () => {
  const events=[];const feed=progressParser(e=>events.push(e));
  feed('diagnostic\n{"event":"pro');
  feed('gress","completed":4,"total":8}\n{"event":"result"}\n');
  assert.equal(events.length,1);
  assert.match(events[0].message,/50%/);
  assert.ok(events[0].progress<=30);
});
test('missing APISR fails before reading or deleting any job files', async () => {
  await assert.rejects(prepareAnimeEnhancedSource({apisr:false},'absent','absent',{aiModel:'apisr'},()=>{}),/APISR CUDA/);
  await assert.rejects(prepareAnimeEnhancedSource({},'absent','absent',{aiModel:'unknown'},()=>{}),/inconnu/);
});
