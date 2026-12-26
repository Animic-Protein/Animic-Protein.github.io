import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import {chromium,webkit} from 'playwright';
const html=fs.readFileSync(new URL('./index.html',import.meta.url));
const sonus=fs.readFileSync(new URL('../generatorium/sonus.js',import.meta.url));
function wav(seconds){
 const samples=seconds*8000,b=Buffer.alloc(44+samples*2);
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(samples*2,40);for(let i=0;i<samples;i++)b.writeInt16LE(i%8000<4000?4000:-4000,44+i*2);return b;
}
const engine=process.env.PLAYWRIGHT_BROWSER==='webkit'?webkit:chromium;
const server=http.createServer((req,res)=>{
 if(req.url==='/'){res.setHeader('content-type','text/html');res.end(html)}
 else if(req.url==='/generatorium/sonus.js'){res.setHeader('content-type','text/javascript');res.end(sonus)}
 else{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await engine.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 await page.goto('http://127.0.0.1:'+server.address().port);
 // Render actual sample output, rather than merely testing UI status.
 const values=await page.evaluate(async()=>{
  const sr=44100,C=window.OfflineAudioContext||window.webkitOfflineAudioContext,c=new C(1,sr*2,sr);
  const buffer=c.createBuffer(1,sr*4,sr),pcm=buffer.getChannelData(0);
  for(let i=0;i<pcm.length;i++)pcm[i]=(.1+Math.floor(i/(sr/2))*.1);
  const plan=polyPlan(buffer,[
   {range:{in:0,out:1},enabled:true,direction:'forward',rate:1,level:1},
   {range:{in:1,out:4},enabled:true,direction:'reverse',rate:2,level:1}
  ]);
  const voices=plan.map(lane=>polyVoice(c,buffer,lane,plan.length,c.destination));
  for(const voice of voices)voice.node.start(0,voice.node.loopStart);
  const result=await c.startRendering(),out=result.getChannelData(0);
  return [.125,.375,.625,1.125,1.625].map(t=>out[Math.floor(t*sr)]);
 });
 [ .36,.32,.32,.20,.40 ].forEach((expected,i)=>assert.ok(Math.abs(values[i]-expected)<.025,'rendered audio mix '+i+': '+values[i]+' expected '+expected));
 // Direct and inverse overlap are rendered, source is unmodified, and both seams are continuous.
 const fades=await page.evaluate(async()=>{
  const sr=44100,C=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  const results=[];
  for(const direction of ['forward','reverse']){
   const c=new C(1,sr,sr),buffer=c.createBuffer(1,sr,sr),pcm=buffer.getChannelData(0);
   for(let i=0;i<pcm.length;i++)pcm[i]=i/sr;
   const lane=polyPlan(buffer,[{range:{in:0,out:1},enabled:true,direction,rate:1,level:1,fadeMs:100}])[0];
   const v=polyVoice(c,buffer,lane,1,c.destination);v.node.start(0,v.node.loopStart);
   const output=(await c.startRendering()).getChannelData(0),seam=sr-lane.fadeSamples;
   results.push({period:lane.period,fade:lane.fadeMs,jump:Math.abs(output[seam]-output[seam-1]),raw:pcm[sr-1],len:v.node.buffer.length,first:output[0]});
  }
  return results;
 });
 for(const f of fades){assert.equal(f.period,.9);assert.equal(f.fade,100);assert.ok(f.jump<.005);assert.ok(f.raw>.99);assert.equal(f.len,39690)}
 assert.ok(Math.abs(fades[0].first-.08)<.005&&Math.abs(fades[1].first-.72)<.005);
 const file=page.locator('#file');await file.setInputFiles({name:'poly.wav',mimeType:'audio/wav',buffer:wav(4)});
 await page.waitForFunction(()=>!document.querySelector('#polyCapture1').disabled);
 const range=async(a,b)=>page.evaluate(([a,b])=>{
  setIn(0);setOut(b);setIn(a);
 },[a,b]);
 await range(0,1);await page.locator('#polyCapture1').click();
 await range(1,3);await page.locator('#polyCapture2').click();
 await page.locator('#polyRate2').selectOption('2');await page.locator('#polyDirection2').selectOption('reverse');
 await range(0,3);await page.locator('#polyCapture3').click();
 await page.locator('#polyRate3').selectOption('0.5');
 await page.locator('#polyPlay').click();
 await page.waitForFunction(()=>polyRun?.voices?.length===3);
 const run=await page.evaluate(()=>({voices:polyRun.voices.map(v=>({when:v.when,rate:v.node.playbackRate.value,loop:v.node.loop,period:v.lane.period})),controls:media.controls,paused:media.paused,record:JSON.parse(localStorage.getItem('animic.codex.last-generated-phenomenon')||'null')}));
 assert.ok(run.voices.every(v=>v.loop&&v.when===run.voices[0].when));
 assert.deepEqual(run.voices.map(v=>v.rate),[1,2,.5]);assert.deepEqual(run.voices.map(v=>v.period),[1,1,6]);
 assert.ok(!run.controls&&run.paused);
 assert.equal(run.record.operation,'polyloop');assert.equal(run.record.parameters.lanes.length,3);assert.equal(run.record.canonical,false);
 await page.locator('#polyStop').click();assert.ok(await page.evaluate(()=>polyRun===null&&media.controls));
 await page.locator('#polyFade2').selectOption('50');
 await page.locator('#polyDuration').selectOption('5');
 await page.evaluate(()=>{
  Object.defineProperty(navigator,'canShare',{configurable:true,value:({files})=>files?.[0]?.type==='audio/wav'});
  Object.defineProperty(navigator,'share',{configurable:true,value:async({files})=>{window.sharedPoly={name:files[0].name,size:files[0].size}}});
 });
 await page.locator('#polyExport').click();
 await page.locator('#polyDownload').waitFor({state:'visible'});
 const exported=await page.evaluate(async()=>{
  const a=document.querySelector('#polyDownload'),b=await (await fetch(a.href)).arrayBuffer(),d=new DataView(b);
  let peak=0;for(let i=44;i<b.byteLength;i+=2)peak=Math.max(peak,Math.abs(d.getInt16(i,true)));
  return {name:a.download,bytes:b.byteLength,rate:d.getUint32(24,true),channels:d.getUint16(22,true),bits:d.getUint16(34,true),peak,record:JSON.parse(localStorage.getItem('animic.codex.last-generated-phenomenon')||'null')};
 });
 assert.equal(exported.name,'POLYLOOP-5s.wav');assert.equal(exported.bytes,44+5*44100*4);
 assert.equal(exported.rate,44100);assert.equal(exported.channels,2);assert.equal(exported.bits,16);assert.ok(exported.peak>0&&exported.peak<32767);
 assert.equal(exported.record.operation,'polyloop-export');assert.equal(exported.record.parameters.seconds,5);
 assert.equal(exported.record.parameters.lanes[1].fadeMs,50);assert.equal(exported.record.parameters.lanes[1].period,.975);
 assert.equal(exported.record.canonical,false);
 const control=await page.evaluate(async()=>{
  const j=await (await fetch(document.querySelector('#polyControlJson').href)).json();
  const m=await (await fetch(document.querySelector('#polyControlMidi').href)).arrayBuffer(),d=new DataView(m);
  return {frames:j.frames.length,duration:j.durationMs,cc:j.cc.map(x=>x.cc),schema:j.schema,header:d.getUint32(0),division:d.getUint16(12),last:j.frames.at(-1).tMs,canonical:j.canonical};
 });
 assert.equal(control.frames,100);assert.equal(control.duration,5000);assert.deepEqual(control.cc,[20,21,22,23,24,25,26,27]);assert.equal(control.header,0x4d546864);assert.equal(control.division,500);assert.equal(control.last,4950);assert.equal(control.canonical,false);
 assert.ok(await page.locator('#polyMeters').isVisible());
 // The native player uses exactly the prepared WAV, never autoplays, and does not change provenance.
 const preview=page.locator('#polyBridgeAudio');await preview.waitFor({state:'visible'});
 assert.ok(await preview.evaluate(a=>a.paused&&a.loop&&a.src===document.querySelector('#polyDownload').href));
 await page.locator('#polyShare').click();await page.waitForFunction(()=>window.sharedPoly?.name==='POLYLOOP-5s.wav');
 assert.equal(await page.evaluate(()=>window.sharedPoly.size),44+5*44100*4);
 await preview.evaluate(a=>a.play());await page.waitForFunction(()=>!document.querySelector('#polyBridgeAudio').paused);
 await page.locator('#polyPlay').click();await page.waitForFunction(()=>polyRun?.voices?.length===3);
 assert.ok(await preview.evaluate(a=>a.paused));await page.locator('#polyStop').click();
 // A download must be requested by the user; changing arrangement invalidates the URL.
 const downloading=page.waitForEvent('download');await page.locator('#polyDownload').click();const download=await downloading;
 assert.equal(download.suggestedFilename(),'POLYLOOP-5s.wav');
 await page.locator('#polyFade2').selectOption('0');assert.ok(await page.locator('#polyDownload').isHidden());
 assert.ok(await preview.isHidden());assert.ok(await preview.evaluate(a=>a.paused&&!a.hasAttribute('src')));assert.ok(await page.locator('#polyShare').isDisabled());
 assert.ok(await page.locator('#polyControlJson').isHidden());assert.ok(await page.locator('#polyControlMidi').isHidden());assert.ok(await page.locator('#polyMeters').isHidden());
 // An invalidation while an asynchronous render is pending suppresses stale bytes and provenance.
 await page.evaluate(async()=>{
  const original=renderPolyMix;let release;
  renderPolyMix=(...args)=>new Promise(resolve=>{release=()=>resolve(original(...args))});
  const pending=preparePolyExport();invalidatePolyExport();release();await pending;renderPolyMix=original;
 });
 assert.ok(await page.locator('#polyDownload').isHidden());

 await page.locator('#polyPlay').click();await page.waitForFunction(()=>polyRun?.voices?.length===3);
 await page.locator('#play').click();await page.waitForFunction(()=>polyRun===null&&!media.paused&&media.controls);
 await page.locator('#polyPlay').click();await page.waitForFunction(()=>polyRun?.voices?.length===3);
 await file.setInputFiles({name:'second.wav',mimeType:'audio/wav',buffer:wav(1)});
 await page.waitForFunction(()=>!document.querySelector('#polyCapture1').disabled);
 assert.ok(await page.evaluate(()=>polyRun===null&&polySlots.every(s=>!s.enabled&&!s.range)));
 assert.ok(await page.locator('#polyPlay').isDisabled());
 console.log('POLYLOOP: rendered PCM, crossfade, WAV download, independent periods, synchronized start, provenance, stop and source reset OK ('+engine.name()+')');
}finally{await browser?.close();await new Promise(r=>server.close(r))}

