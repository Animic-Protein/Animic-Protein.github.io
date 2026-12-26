import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const html=fs.readFileSync(new URL('./index.html',import.meta.url),'utf8');
const code=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return {promise,resolve,reject}};
function setup(){
 const elements=new Map(),timers=new Map();let tid=0,reads=0,playCalls=0,decodes=[];
 const element=()=>({value:0,textContent:'',disabled:false,dataset:{},classList:{add(){},remove(){},toggle(){}},addEventListener(){},replaceChildren(){},setAttribute(){},removeAttribute(){},load(){},pause(){},play(){playCalls++;return Promise.resolve()},currentTime:0});
 const get=s=>{if(!elements.has(s))elements.set(s,element());return elements.get(s)};
 class AudioContext{constructor(){this.state='suspended'}resume(){this.state='running';return Promise.resolve()}decodeAudioData(){const d=deferred();decodes.push(d);return d.promise}}
 const c=vm.createContext({document:{querySelector:get,querySelectorAll:()=>[],createElement:element},window:{AudioContext,addEventListener(){}},URL:{createObjectURL:()=> 'blob:local',revokeObjectURL(){}},DOMException,requestAnimationFrame:()=>1,cancelAnimationFrame(){},setTimeout:f=>{timers.set(++tid,f);return tid},clearTimeout:id=>timers.delete(id)});
 vm.runInContext(code,c);const run=s=>vm.runInContext(s,c);
 const file=(name='test.wav',type='audio/wav',size=100)=>({name,type,size,arrayBuffer:async()=>{reads++;return new ArrayBuffer(8)}});
 const load=f=>{c.f=f;return run('loadFile(f)')};
 const metadata=duration=>{c.duration=duration;run('media.duration=duration;media.onloadedmetadata()')};
 return {run,get,file,load,metadata,decodes,timers,reads:()=>reads,plays:()=>playCalls};
}
const flush=()=>new Promise(r=>setImmediate(r));
test('new source resets markers and stale decode cannot replace current buffer',async()=>{
 const x=setup(),a=x.load(x.file('a.wav'));await flush();x.metadata(4);x.run('setIn(3)');
 const b=x.load(x.file('b.wav'));await flush();x.metadata(1);
 assert.equal(x.run('IN'),0);assert.equal(x.run('OUT'),1);
 x.decodes[1].resolve({id:'B'});await b;x.decodes[0].resolve({id:'A'});await a;
 assert.equal(x.run('buf.id'),'B');assert.equal(x.get('#reverse').disabled,false);
});
test('large audio and video skip full decode, preserve native capabilities',async()=>{
 for(const [name,type] of [['large.wav','audio/wav'],['large.MOV','']]){
  const x=setup();await x.load(x.file(name,type,49*1024*1024));x.metadata(5);
  assert.equal(x.reads(),0);assert.equal(x.get('#play').disabled,false);assert.equal(x.get('#loop').disabled,false);
  assert.equal(x.get('#reverse').disabled,true);assert.equal(x.get('#versarium').disabled,true);
  assert.match(x.get('#status').textContent,/Reproducció normal disponible/);
 }
});
test('decode rejection before metadata is retained and never enables inversion',async()=>{
 const x=setup(),p=x.load(x.file());await flush();x.decodes[0].reject(new Error('unsupported'));await p;x.metadata(2);
 assert.equal(x.get('#reverse').disabled,true);assert.match(x.get('#status').textContent,/inversió d’àudio no està disponible/);
});
test('denied play cancels loop and prevents autonomous retry',async()=>{
 const x=setup(),p=x.load(x.file());await flush();x.metadata(2);x.decodes[0].resolve({});await p;
 x.run("media.play=()=>Promise.reject(new DOMException('blocked','NotAllowedError'));startMode('loop')");await flush();
 assert.equal(x.run('mode'),'forward');assert.equal(x.timers.size,0);assert.match(x.get('#status').textContent,/autoritzar/);
});
test('media error cannot be overwritten by successful stale decode status',async()=>{
 const x=setup(),p=x.load(x.file());await flush();x.run('media.onerror()');x.decodes[0].resolve({});await p;
 assert.equal(x.get('#play').disabled,true);assert.match(x.get('#status').textContent,/no pot reproduir/);
});
test('audio MIME takes precedence over ambiguous MP4 extension',()=>{
 const x=setup();assert.equal(x.run("looksVideo({name:'audio.mp4',type:'audio/mp4'})"),false);assert.equal(x.run("looksVideo({name:'clip.MOV',type:''})"),true);
});
test('visual sampling is bounded, chronological and preserves aspect ratio',()=>{
 const x=setup(),p=x.run('visualPlan(1,5,3840,2160)');
 assert.equal(p.times.length,48);assert.equal(p.width,480);assert.equal(p.height,270);
 assert.ok(p.times[0]>1&&p.times.at(-1)<5);
 assert.ok(p.width*p.height*p.times.length*4<=480*270*48*4);
 assert.equal(x.run('visualPlan(0,4.01,640,480)'),null);
 assert.equal(x.run('visualPlan(1,1,640,480)'),null);
 const portrait=x.run('visualPlan(0,1,1080,1920)');
 assert.ok(portrait.height===480&&portrait.width===270);
});
test('POLYLOOP plans bounded independent periods and rejects invalid layers',()=>{
 const x=setup();
 const p=x.run("polyPlan({sampleRate:1000,length:10000,numberOfChannels:1},[{range:{in:0,out:2},enabled:true,direction:'forward',rate:1,level:.8},{range:{in:1,out:4},enabled:true,direction:'reverse',rate:2,level:.5}])");
 assert.equal(p.length,2);assert.equal(p[0].period,2);assert.equal(p[1].period,1.5);
 assert.equal(x.run("polySpec({sampleRate:1000,length:10000},0,8.1)"),null);
 assert.equal(x.run("polySpec({sampleRate:1000,length:10000},0,.01)"),null);
 assert.equal(x.run("polyPlan({sampleRate:192000,length:1920000,numberOfChannels:8},[{range:{in:0,out:8},enabled:true,direction:'reverse',rate:1,level:.8}])"),null);
});
test('POLYLOOP captures independent marks and cancels slots on source change',async()=>{
 const x=setup(),p=x.load(x.file());await flush();x.metadata(4);x.decodes[0].resolve({sampleRate:1000,length:4000,numberOfChannels:1});await p;
 x.run('setOut(2);capturePoly(0);setIn(1);setOut(3);capturePoly(1)');
 assert.equal(x.run('polySlots[0].range.in'),0);assert.equal(x.run('polySlots[1].range.in'),1);
 assert.equal(x.run('polySlots[0].range.out'),2);assert.equal(x.run('polySlots[1].range.out'),3);
 assert.equal(x.get('#polyPlay').disabled,false);
 const next=x.load(x.file('new.wav'));await flush();x.metadata(1);x.decodes[1].resolve({sampleRate:1000,length:1000,numberOfChannels:1});await next;
 assert.equal(x.run('polySlots.every(s=>!s.enabled&&!s.range)'),true);assert.equal(x.get('#polyPlay').disabled,true);
});

test('POLYLOOP crossfade clips to a quarter of the fragment and accounts for effective period',()=>{
 const x=setup();
 const lane=x.run("polyPlan({sampleRate:1000,length:10000,numberOfChannels:1},[{range:{in:0,out:.08},enabled:true,direction:'forward',rate:2,level:1,fadeMs:100}])[0]");
 assert.equal(lane.fadeSamples,20);assert.equal(lane.fadeMs,20);assert.equal(lane.requestedFadeMs,100);assert.equal(lane.period,.03);
 assert.equal(x.run("polyPlan({sampleRate:192000,length:1920000,numberOfChannels:8},[{range:{in:0,out:8},enabled:true,direction:'forward',rate:1,level:1,fadeMs:100}])"),null);
 assert.equal(x.run("polyPlan({sampleRate:1000,length:10000,numberOfChannels:1},[{range:{in:0,out:1},enabled:true,direction:'reverse',rate:1,level:1,fadeMs:999}])"),null);
});
test('POLYLOOP WAV is interleaved little endian PCM16 with bounded format and finite samples',()=>{
 const x=setup();
 const bytes=x.run("polyWav({length:3,numberOfChannels:2,sampleRate:44100,getChannelData:c=>c?[1,.5,NaN]:[-1,-.5,2]})");
 const b=Buffer.from(bytes);
 assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.toString('ascii',8,12),'WAVE');
 assert.equal(b.readUInt32LE(4),48);assert.equal(b.readUInt16LE(20),1);
 assert.equal(b.readUInt16LE(22),2);assert.equal(b.readUInt32LE(24),44100);assert.equal(b.readUInt16LE(34),16);
 assert.equal(b.readUInt32LE(40),12);assert.deepEqual(Array.from({length:6},(_,i)=>b.readInt16LE(44+2*i)),[-32768,32767,-16384,16384,32767,0]);
 assert.throws(()=>x.run("polyWav({length:44100*31,numberOfChannels:2,sampleRate:44100})"),/límits/);
});

test('SYNCHRONIA measures stereo energy and time, including opposite-phase channels',()=>{
 const x=setup();
 const d=x.run(`(()=>{const n=44100*5,b=new ArrayBuffer(44+n*4),v=new DataView(b);for(let i=0;i<n;i++){const a=i<44100?0:Math.round(10000*Math.sin(i*2*Math.PI*100/44100));v.setInt16(44+i*4,a,true);v.setInt16(46+i*4,-a,true)}return polyControlTimeline(b,[{id:1,period:.4}],5)})()`);
 assert.equal(d.frames.length,100);assert.equal(d.frames[99].tMs,4950);assert.equal(d.durationMs,5000);
 assert.equal(d.frames[0].values[0],0);assert.ok(d.frames[20].values[4]>0);
 assert.ok(d.frames[30].values[0]>.2&&d.frames[30].values[1]>d.frames[30].values[3]);
 assert.ok(Math.abs(d.frames[3].values[5]-.375)<.001);assert.equal(d.frames[3].values[6],0);
 assert.ok(d.frames.every(f=>f.values.every(v=>Number.isFinite(v)&&v>=0&&v<=1)));
});
test('INTERAPP emits standard MIDI CC only, on channel 1, ending at duration with reset',()=>{
 const x=setup();const bytes=x.run("polyControlMidi({frames:[{tMs:0,values:[0,.5,1,0,0,0,0,0]},{tMs:50,values:[1,0,0,0,0,0,0,0]}],durationMs:500})");
 const b=Buffer.from(bytes);assert.equal(b.toString('ascii',0,4),'MThd');assert.equal(b.readUInt16BE(8),0);assert.equal(b.readUInt16BE(10),1);assert.equal(b.readUInt16BE(12),500);
 assert.equal(b.toString('ascii',14,18),'MTrk');assert.equal(b.readUInt32BE(18),b.length-22);
 let p=22,t=0;const controls=[];let tempo,ended;
 while(p<b.length){let delta=0,byte;do{byte=b[p++];delta=(delta<<7)|(byte&127)}while(byte&128);t+=delta;const status=b[p++];
  if(status===255){const type=b[p++],len=b[p++];if(type===81)tempo=b.readUIntBE(p,3);if(type===47)ended=t;p+=len}
  else {assert.equal(status,176);controls.push({t,cc:b[p++],v:b[p++]})}
 }
 assert.equal(tempo,500000);assert.equal(ended,500);assert.equal(controls.length,24);
 assert.deepEqual(controls[1],{t:0,cc:21,v:64});assert.deepEqual(controls[8],{t:50,cc:20,v:127});
 assert.ok(controls.slice(-8).every(c=>c.t===500&&c.v===0));
});
