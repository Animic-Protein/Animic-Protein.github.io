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

test('DISCERNIMENTUM: contrasts three relationships without confusing historical outcomes, causation or authority',async()=>{
 const s=storage(),m=await create(s);
 // Restore an existing 0.1 document exactly; comparison must make no writes.
 const original=JSON.stringify({schema:MEMORY_SCHEMA,entries:[ids[0],ids[1],ids[2],ids[4]]},null,2);
 s.setItem(MEMORY_KEY,original);
 const r=m.discern(ids[3]);boundary(r);
 assert.equal(r.status,'comparison');assert.equal(r.disposition,'quiet');
 assert.equal(r.causality,'not-established');assert.equal(r.contradiction,'not-established');
 assert.equal(r.context,'repository-job-step');
 assert.deepEqual(r.comparisons.map(c=>[c.entry.provenance.runId,c.relation,c.sameCommit]),[
  [51978756788,'same-family',false],[51978983688,'different-symptom',false],
  [51979397420,'outcome-contrast',false],[51979182663,'different-symptom',false]
 ]);
 assert.equal(r.check,'review-historical-context');
 assert.equal(s.getItem(MEMORY_KEY),original);assert.equal(m.snapshot().armed,false);
 r.comparisons[0].entry.provenance.runId=0;
 assert.equal(m.discern(ids[3]).comparisons[0].entry.provenance.runId,51978756788);
 assert.equal(s.getItem(MEMORY_KEY),original);
});
test('DISCERNIMENTUM: insufficient evidence is QUIES; own case is excluded and no capture is implied',async()=>{
 const s=storage(),m=await create(s);
 const a=m.discern(ids[0]);boundary(a);
 assert.equal(a.status,'quiet');assert.equal(a.reason,'insufficient-precedents');assert.equal(a.check,null);
 assert.equal(s.getItem(MEMORY_KEY),null);
 s.setItem(MEMORY_KEY,json([ids[0]]));
 const raw=s.getItem(MEMORY_KEY);
 assert.deepEqual(m.discern(ids[0]).comparisons,[]);
 const r=m.discern(ids[3]);assert.equal(r.check,'inspect-wait-condition');
 assert.deepEqual(r.comparisons.map(x=>x.relation),['same-family']);
 assert.equal(s.getItem(MEMORY_KEY),raw);assert.equal(m.discern('unknown').status,'quiet');
});
test('DISCERNIMENTUM: reinterpretation tracks current references; invalid storage fails closed',async()=>{
 const s=storage(),m=await create(s);
 // Test fixture only; no real stored data is touched.
 assert.equal(m.restore(json([ids[0],ids[2]])).status,'restored');
 assert.equal(m.discern(ids[3]).check,'review-historical-context');
 assert.equal(m.restore(json([ids[0]])).status,'restored');
 assert.equal(m.discern(ids[3]).check,'inspect-wait-condition');
 assert.equal(m.discern(ids[3]).comparisons.length,1);
 const corrupt=JSON.stringify({schema:MEMORY_SCHEMA,entries:[ids[0]],authority:'merge'});
 s.setItem(MEMORY_KEY,corrupt);
 const r=m.discern(ids[3]);boundary(r);
 assert.equal(r.status,'quiet');assert.equal(r.reason,'invalid');assert.deepEqual(r.comparisons,[]);
 assert.equal(r.check,null);assert.equal(s.getItem(MEMORY_KEY),corrupt);
});
test('DISCERNIMENTUM: different job/step contexts and duplicate run identity cannot count as precedents',async()=>{
 const hash=async e=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(e)))),b=>b.toString(16).padStart(2,'0')).join('');
 const a=structuredClone(memoryCatalog[0].evidence);
 const other={...a,runId:a.runId+100000,stepName:'Context sintètic diferent'};
 const sameRun={...a,commit:'a'.repeat(40)};
 const extra=[{evidence:other,sha256:await hash(other)},{evidence:sameRun,sha256:await hash(sameRun)}];
 const s=storage(),m=await createExperienceMemory({catalog:[...memoryCatalog,...extra],storage:s});
 assert.equal(m.restore(json(extra.map(e=>e.sha256))).status,'restored');
 const before=s.getItem(MEMORY_KEY),r=m.discern(ids[0]);boundary(r);
 assert.equal(r.status,'quiet');assert.equal(r.check,null);
 assert.deepEqual(r.comparisons.map(c=>c.relation),['different-context']);
 assert.equal(s.getItem(MEMORY_KEY),before);
});

function reflectionBoundary(r){
 boundary(r);
 assert.equal(r.disposition,'quiet');
 assert.equal(r.causality,'not-established');
 assert.equal(r.contradiction,'not-established');
 assert.equal(r.judgmentError,'not-established');
}
test('REFLEXIO: explicit anchor and review are read-only, scoped to the same observation and non-persistent',async()=>{
 const s=storage(),m=await create(s);
 const original=JSON.stringify({schema:MEMORY_SCHEMA,entries:[ids[0]]},null,2);
 s.setItem(MEMORY_KEY,original);
 assert.equal(m.reflectionState(undefined).canReview,false);
 assert.equal(m.reviewReflection(ids[3]).reason,'no-anchor');
 assert.equal(m.anchorReflection('unknown').reason,'unknown-observation');
 const a=m.anchorReflection(ids[3]);reflectionBoundary(a);
 assert.equal(a.status,'anchored');
 assert.deepEqual(a.current,{status:'comparison',check:'inspect-wait-condition',comparableCount:1});
 assert.equal(m.reflectionState(ids[3]).canReview,true);
 assert.equal(m.reflectionState(ids[0]).canReview,false);
 const wrong=m.reviewReflection(ids[0]);reflectionBoundary(wrong);
 assert.equal(wrong.reason,'different-observation');assert.equal(Object.hasOwn(wrong,'previous'),false);
 const r=m.reviewReflection(ids[3]);reflectionBoundary(r);
 assert.equal(r.status,'stable');assert.deepEqual(r.previous,r.current);
 a.current.check='tampered';r.previous.check='tampered';
 assert.equal(m.reviewReflection(ids[3]).previous.check,'inspect-wait-condition');
 assert.equal(s.getItem(MEMORY_KEY),original);assert.equal(m.snapshot().armed,false);
 const reloaded=await create(s);assert.equal(reloaded.reviewReflection(ids[3]).reason,'no-anchor');
 assert.equal(m.releaseReflection().status,'released');
 assert.equal(m.reviewReflection(ids[3]).reason,'no-anchor');
 assert.equal(s.getItem(MEMORY_KEY),original);
});
test('REFLEXIO: newly retained contrasting evidence revises a suggestion, not a judgment of fault',async()=>{
 const s=storage(),m=await create(s);
 assert.equal(m.anchorReflection(ids[3]).current.check,null);
 assert.equal(m.reviewReflection(ids[3]).status,'stable');
 m.arm();assert.equal(m.remember(ids[0]).status,'remembered');m.disarm();
 const raw1=s.getItem(MEMORY_KEY),first=m.reviewReflection(ids[3]);reflectionBoundary(first);
 assert.equal(first.status,'revised');assert.equal(first.previous.check,null);
 assert.equal(first.current.check,'inspect-wait-condition');
 assert.equal(s.getItem(MEMORY_KEY),raw1);
 m.anchorReflection(ids[3]);m.arm();m.remember(ids[2]);m.disarm();
 const raw2=s.getItem(MEMORY_KEY),r=m.reviewReflection(ids[3]);reflectionBoundary(r);
 assert.equal(r.status,'revised');assert.equal(r.previous.check,'inspect-wait-condition');
 assert.equal(r.current.check,'review-historical-context');
 assert.equal(r.previous.comparableCount,1);assert.equal(r.current.comparableCount,2);
 assert.equal(m.reviewReflection(ids[3]).previous.check,'inspect-wait-condition','review never silently replaces the anchor');
 assert.equal(s.getItem(MEMORY_KEY),raw2);assert.equal(m.snapshot().armed,false);
});
test('REFLEXIO: comparable evidence can expand without changing a suggestion; order and own observation do not revise',async()=>{
 const s=storage(),m=await create(s);
 assert.equal(m.restore(json([ids[0],ids[2]])).status,'restored');
 m.anchorReflection(ids[3]);
 assert.equal(m.restore(json([ids[2],ids[0],ids[3]])).status,'restored');
 assert.equal(m.reviewReflection(ids[3]).status,'stable');
 m.arm();m.remember(ids[1]);m.disarm();
 const before=s.getItem(MEMORY_KEY),r=m.reviewReflection(ids[3]);reflectionBoundary(r);
 assert.equal(r.status,'expanded');
 assert.equal(r.previous.check,r.current.check);
 assert.equal(r.previous.comparableCount,2);assert.equal(r.current.comparableCount,3);
 assert.equal(s.getItem(MEMORY_KEY),before);
});
test('REFLEXIO: forgetting, external removal and restoring a smaller fixture invalidate and release the prior reading',async()=>{
 const s=storage(),m=await create(s);
 m.restore(json([ids[0],ids[2]]));m.anchorReflection(ids[3]);
 assert.equal(m.forget(ids[0]).status,'forgotten');
 let r=m.reviewReflection(ids[3]);reflectionBoundary(r);
 assert.equal(r.reason,'basis-withdrawn');assert.equal(Object.hasOwn(r,'previous'),false);
 m.anchorReflection(ids[3]);s.setItem(MEMORY_KEY,json([]));
 assert.equal(m.reflectionState(ids[3]).reason,'basis-withdrawn');
 r=m.reviewReflection(ids[3]);assert.equal(r.reason,'basis-withdrawn');assert.equal(Object.hasOwn(r,'previous'),false);
 m.restore(json([ids[0],ids[2]]));m.anchorReflection(ids[3]);
 m.restore(json([ids[0]]));assert.equal(m.reviewReflection(ids[3]).reason,'basis-withdrawn');
 m.anchorReflection(ids[3]);m.clear();
 assert.equal(m.reviewReflection(ids[3]).reason,'basis-withdrawn');
 assert.equal(s.getItem(MEMORY_KEY),null);
});
test('REFLEXIO: invalid or unavailable state fails closed without retaining a prior summary or repairing data',async()=>{
 const s=storage(),m=await create(s);
 m.restore(json([ids[0]]));m.anchorReflection(ids[3]);
 const corrupt=JSON.stringify({schema:MEMORY_SCHEMA,entries:[ids[0]],authority:'merge'});
 s.setItem(MEMORY_KEY,corrupt);
 const r=m.reviewReflection(ids[3]);reflectionBoundary(r);
 assert.equal(r.status,'quiet');assert.equal(r.reason,'invalid');assert.equal(Object.hasOwn(r,'previous'),false);
 assert.equal(s.getItem(MEMORY_KEY),corrupt);
 assert.equal(m.reflectionState(ids[3]).canAnchor,false);
 s.setItem(MEMORY_KEY,json([ids[0]]));assert.equal(m.reviewReflection(ids[3]).reason,'basis-withdrawn');
 let available=true;const source=storage();
 const wrapped={getItem:k=>{if(!available)throw Error('denied');return source.getItem(k)},setItem:source.setItem,removeItem:source.removeItem};
 const x=await create(wrapped);x.anchorReflection(ids[3]);available=false;
 assert.equal(x.reviewReflection(ids[3]).reason,'unavailable');
 available=true;assert.equal(x.reviewReflection(ids[3]).reason,'basis-withdrawn');
});
