import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createExperienceMemory,MEMORY_KEY,MEMORY_SCHEMA} from './memoria-experientiae.mjs';
import {memoryCatalog} from './probatio-autonomiae/PA-03-memory-catalog.mjs';
import {reservedObservations} from './probatio-autonomiae/PA-03-reserved.mjs';
const ids=memoryCatalog.map(e=>e.sha256);
const json=entries=>JSON.stringify({schema:MEMORY_SCHEMA,entries});
function storage(){
 const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};
}
const create=storage=>createExperienceMemory({catalog:memoryCatalog,storage});
function boundary(result){assert.equal(result.authority,'none');assert.equal(result.realExecutorEnabled,false);assert.equal(result.execution,'not-executed');assert.equal(result.costEUR,0);}
test('MEMORIA: former PA-03 reserve is intact; full catalog has five verified distinct evidence references',async()=>{
 assert.deepEqual(reservedObservations,JSON.parse(readFileSync(new URL('./probatio-autonomiae/PA-03-reserved.json',import.meta.url))));
 assert.equal(new Set(ids).size,5);
 const m=await create(storage());assert.equal(m.snapshot().count,0);
 const mutant=structuredClone(memoryCatalog);mutant[0].evidence.excerpt[0].text+=' altered';
 await assert.rejects(createExperienceMemory({catalog:mutant,storage:storage()}),/catalog-invalid/);
 await assert.rejects(createExperienceMemory({catalog:[memoryCatalog[0],memoryCatalog[0]],storage:storage()}),/duplicate/);
});
test('MEMORIA: opt-in, no implicit recording, deduplication, disarm on reload and stable storage schema',async()=>{
 const s=storage(),m=await create(s);
 assert.equal(m.remember(ids[0]).status,'not-armed');assert.equal(s.getItem(MEMORY_KEY),null);
 assert.equal(m.arm().status,'armed');assert.equal(m.remember(ids[0]).status,'remembered');
 assert.equal(m.remember(ids[0]).status,'deduplicated');assert.equal(m.remember('x').status,'unknown-observation');
 assert.equal(m.remember(ids[2]).status,'remembered');assert.equal(m.snapshot().count,2);
 assert.deepEqual(JSON.parse(s.getItem(MEMORY_KEY)),{schema:MEMORY_SCHEMA,entries:[ids[0],ids[2]]});
 const reload=await create(s);assert.equal(reload.snapshot().armed,false);assert.equal(reload.snapshot().count,2);
 assert.equal(reload.remember(ids[3]).status,'not-armed');assert.equal(reload.snapshot().count,2);
 boundary(reload.snapshot());m.disarm();assert.equal(m.remember(ids[3]).status,'not-armed');
});
test('MEMORIA: compare separate historical observations, exclude self and unrelated control, no causality or authority',async()=>{
 const m=await create(storage());m.arm();m.remember(ids[0]);m.remember(ids[1]);m.remember(ids[2]);
 const a=m.recall(ids[3]);assert.equal(a.status,'precedents');assert.equal(a.precedents.length,1);assert.equal(a.precedents[0].sha256,ids[0]);assert.equal(a.causality,'not-established');boundary(a);
 const b=m.recall(ids[4]);assert.deepEqual(b.precedents.map(e=>e.sha256),[ids[1]]);
 assert.equal(m.recall(ids[0]).status,'no-precedent');assert.equal(m.recall(ids[2]).status,'no-precedent');
 m.remember(ids[3]);assert.deepEqual(m.recall(ids[0]).precedents.map(e=>e.sha256),[ids[3]]);
 assert.equal(m.recall('not-a-catalog-digest').status,'quiet');
 a.precedents[0].provenance.commit='tampered';assert.notEqual(m.recall(ids[3]).precedents[0].provenance.commit,'tampered');
});
test('MEMORIA: forget, export, clear, restore references only; importing never restores arming',async()=>{
 const s=storage(),m=await create(s);m.arm();m.remember(ids[0]);m.remember(ids[1]);const exported=m.exportMemory();
 assert.equal(m.forget(ids[0]).status,'forgotten');assert.equal(m.snapshot().count,1);
 assert.equal(m.clear().status,'cleared');assert.equal(s.getItem(MEMORY_KEY),null);assert.equal(m.snapshot().armed,false);
 assert.equal(m.restore(exported.json).status,'restored');assert.equal(m.snapshot().count,2);assert.equal(m.snapshot().armed,false);
 assert.equal(m.remember(ids[2]).status,'not-armed');
 for(const bad of ['{','x'.repeat(8193),json([ids[0],ids[0]]),json(['0'.repeat(64)]),JSON.stringify({schema:MEMORY_SCHEMA,entries:[ids[0]],authority:'merge'}),JSON.stringify({schema:MEMORY_SCHEMA,entries:[{sha256:ids[0],status:'need'}]})]){
  const before=s.getItem(MEMORY_KEY);assert.equal(m.restore(bad).status,'invalid-import');assert.equal(s.getItem(MEMORY_KEY),before);
 }
 boundary(m.exportMemory());boundary(m.clear());
});
test('MEMORIA: corrupt storage is QUIES; never silently overwrites or treats a forged permission as evidence',async()=>{
 const s=storage();const m=await create(s);m.arm();m.remember(ids[0]);
 const forged=JSON.stringify({schema:MEMORY_SCHEMA,entries:[ids[0]],realExecutorEnabled:true});
 s.setItem(MEMORY_KEY,forged);assert.equal(m.snapshot().status,'invalid');assert.equal(m.snapshot().armed,false);
 assert.equal(m.recall(ids[3]).status,'quiet');assert.equal(m.arm().status,'cannot-arm');assert.equal(m.remember(ids[3]).status,'not-armed');
 assert.equal(s.getItem(MEMORY_KEY),forged);assert.equal(m.exportMemory().status,'invalid');assert.equal(m.restore(json([ids[0]])).status,'restored');assert.equal(m.snapshot().armed,false);
});
test('MEMORIA: denied storage or unconfirmed write never becomes saved experience',async()=>{
 const denied={getItem(){throw Error('denied')},setItem(){throw Error('denied')},removeItem(){throw Error('denied')}};
 const m=await create(denied);assert.equal(m.snapshot().status,'unavailable');assert.equal(m.arm().status,'cannot-arm');assert.equal(m.clear().status,'clear-failed');
 const silent={getItem:()=>null,setItem:()=>{},removeItem:()=>{}};
 const s=await create(silent);s.arm();assert.equal(s.remember(ids[0]).status,'write-failed');assert.equal(s.snapshot().armed,false);assert.equal(s.snapshot().count,0);
});
