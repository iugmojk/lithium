const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const fsSync = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const {execFileSync} = require('node:child_process');
const data = fsSync.mkdtempSync(path.join(os.tmpdir(),'kgo-ai-test-'));
process.env.KGO_DATA_DIR = data;
const {requestHandler} = require('../src/server');
let server, base;
test('isolated source API', async (t) => {
  server=http.createServer(requestHandler);
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  base=`http://127.0.0.1:${server.address().port}`;
try {
await t.test('importing an invalid URL never purges a source still in a persisted queue', async () => {
  const dir=path.join(data,'sources','keep'); await fs.mkdir(dir,{recursive:true});
  const media=path.join(dir,'keep.mp4'); await fs.writeFile(media,'preserve');
  const old=new Date(Date.now()-86400000);await fs.utimes(dir,old,old);
  const response=await fetch(base+'/api/sources/tiktok',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:'https://invalid.example/video'})});
  assert.ok(response.status>=400);
  assert.equal(await fs.readFile(media,'utf8'),'preserve');
});
await t.test('a history job becomes a fresh source for the AI comparison', async () => {
  const id='history-compare';const dir=path.join(data,'jobs',id);await fs.mkdir(dir,{recursive:true});
  await fs.writeFile(path.join(dir,'sample.mp4'),'video');
  await fs.writeFile(path.join(dir,'job.json'),JSON.stringify({id,status:'complete',inputName:'sample.mp4',sourceType:'tiktok',accountName:'Compte'}));
  const response=await fetch(base+'/api/sources/job/'+id,{method:'POST'});
  const payload=await response.json();assert.ok(response.ok,JSON.stringify(payload));
  assert.equal(payload.source.sourceType,'tiktok');assert.equal(payload.source.accountName,'Compte');
  assert.equal(await fs.readFile(path.join(data,'sources',payload.source.id,'sample.mp4'),'utf8'),'video');
  assert.equal((await fetch(base+'/api/sources/job/absent',{method:'POST'})).status,404);
});
for (const aiModel of ['apisr','anisd']) {
await t.test(`GPU: JSON source job keeps ${aiModel} through encoding, download and history`, {skip:process.env.KGO_GPU_TEST!=='1'}, async () => {
  const dir=path.join(data,'sources','gpu');await fs.mkdir(dir,{recursive:true});
  const input=path.join(dir,'sample.mp4');
  const ff=path.resolve(__dirname,'../tools/ffmpeg/ffmpeg.exe');
  execFileSync(ff,['-v','error','-y','-f','lavfi','-i','testsrc2=size=96x64:rate=12:duration=0.5','-c:v','libx264',input],{windowsHide:true});
  const response=await fetch(base+'/api/jobs/source',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({sourceId:'gpu',fields:{enhancement:'anime-ai',aiModel,maxFps:'12',targetMiB:'32',engine:'ffmpeg',fitMode:'contain'}})});
  const payload=await response.json();assert.ok(response.ok,JSON.stringify(payload));
  let job=payload.job;
  for(let i=0;i<90 && !['complete','error','warning'].includes(job.status);i++) {
    await new Promise(r=>setTimeout(r,1000));
    job=(await (await fetch(base+`/api/jobs/${job.id}`)).json()).job;
  }
  assert.equal(job.status,'complete',job.error);
  assert.equal(job.selected.aiModel,aiModel);assert.equal(job.selected.size,640);
  const gif=await fetch(base+job.downloadUrl);assert.ok(gif.ok);
  assert.equal(Buffer.from(await gif.arrayBuffer()).subarray(0,3).toString(),'GIF');
  const manifest=JSON.parse(await fs.readFile(path.join(data,'jobs',job.id,'job.json'),'utf8'));
  assert.equal(manifest.aiModel,aiModel);assert.equal(manifest.selected.aiModel,aiModel);
});
}

} finally {
 server.closeAllConnections();
 await new Promise(r=>server.close(r));
 await fs.rm(data,{recursive:true,force:true});
}
});

