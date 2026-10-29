const test = require('node:test');
const assert = require('node:assert/strict');
const {normalizeAiModel, progressParser} = require('../src/ai-worker');
const {prepareAnimeEnhancedSource} = require('../src/encoder');

test('historical AI jobs keep Real-ESRGAN; APISR and AniSD selection is explicit', () => {
  assert.equal(normalizeAiModel(undefined),'realesrgan');
  assert.equal(normalizeAiModel(''),'realesrgan');
  assert.equal(normalizeAiModel('apisr'),'apisr');
  assert.equal(normalizeAiModel('anisd'),'anisd');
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
test('AniSD progress names its engine and announces the one-time TensorRT build', () => {
  const events=[];const feed=progressParser(e=>events.push(e),'AniSD');
  feed('{"event":"build"}\n{"event":"progress","completed":1,"total":4}\n');
  assert.match(events[0].message,/TensorRT/);
  assert.match(events[1].message,/^AniSD : 1\/4/);
});
test('missing APISR fails before reading or deleting any job files', async () => {
  await assert.rejects(prepareAnimeEnhancedSource({apisr:false},'absent','absent',{aiModel:'apisr'},()=>{}),/APISR CUDA/);
  await assert.rejects(prepareAnimeEnhancedSource({anisd:false},'absent','absent',{aiModel:'anisd'},()=>{}),/AniSD TensorRT/);
  await assert.rejects(prepareAnimeEnhancedSource({},'absent','absent',{aiModel:'unknown'},()=>{}),/inconnu/);
});
