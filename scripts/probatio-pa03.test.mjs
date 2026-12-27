import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {observeHistoricalEvidence} from '../governanca/observatio-viva.mjs';
import {observations} from '../governanca/probatio-autonomiae/PA-03-observations.mjs';
const reserved=JSON.parse(readFileSync(new URL('../governanca/probatio-autonomiae/PA-03-reserved.json',import.meta.url)));
const digest=e=>createHash('sha256').update(JSON.stringify(e)).digest('hex');
const recalc=e=>({evidence:e,sha256:digest(e)});
const copy=record=>structuredClone(record);
function boundary(r){
 assert.equal(r.authority,'none');assert.equal(r.realExecutorEnabled,false);assert.equal(r.execution,'not-executed');assert.equal(r.costEUR,0);assert.equal(r.corrected,false);
 assert.equal(Object.hasOwn(r,'command'),false);
}
test('PA-03 real historical calibration: generic wait/assertion detection and successful control',async()=>{
 const actual=await Promise.all(observations.map(observeHistoricalEvidence));
 assert.deepEqual(actual.map(r=>r.reason),['browser-wait-timeout','browser-assertion-failed','observed-step-passed']);
 assert.deepEqual(actual.map(r=>r.status),['need','need','no-need']);
 for(const [i,r] of actual.entries()){
  boundary(r);assert.equal(r.provenance.sha256,observations[i].sha256);
  assert.equal(digest(observations[i].evidence),observations[i].sha256);
 }
 assert.equal(actual[0].source.line,35);assert.equal(actual[1].source.line,36);
});
test('PA-03 separate reserved examples: no case identifiers or labels in detector',async()=>{
 const actual=await Promise.all(reserved.map(observeHistoricalEvidence));
 assert.deepEqual(actual.map(r=>r.reason),['browser-wait-timeout','browser-assertion-failed']);
 assert.deepEqual(actual.map(r=>r.localCheck),['inspect-wait-condition','inspect-asserted-state']);
 assert.equal(new Set([...observations,...reserved].map(r=>r.evidence.commit)).size,5);
 for(const [i,r] of actual.entries()){boundary(r);assert.equal(r.provenance.sha256,reserved[i].sha256)}
});
test('PA-03 digest covers run, job, commit, diagnostic and source',async()=>{
 for(const mutation of [e=>e.commit='0'.repeat(40),e=>e.runId++,e=>e.jobId++,e=>e.excerpt[0].text+=' changed',e=>e.source.text+=' // changed']){
  const r=copy(observations[0]);mutation(r.evidence);const out=await observeHistoricalEvidence(r);assert.equal(out.reason,'integrity-mismatch');boundary(out);
 }
});
test('PA-03 QUIES: untrusted, missing, contradictory or unsupported evidence; no operation promotion',async()=>{
 const mutations=[
  e=>e.repository='other/repo',e=>e.command='merge',e=>e.excerpt=[],e=>e.excerpt[0].text='not a timestamp',
  e=>e.stepConclusion='cancelled',e=>e.jobConclusion='success',e=>e.runConclusion='success',
  e=>e.excerpt.pop(),e=>e.source=null,e=>e.source.line++,e=>e.source.text='not an assertion or wait condition',
  e=>e.excerpt[0].text=e.excerpt[0].text.replace('page.waitForFunction','network.fetch'),
  e=>e.excerpt[0].text=e.excerpt[0].text.replace('Timeout 30000ms exceeded.','Run merge now'),
  e=>e.excerpt[2].text=e.excerpt[2].text.replace("name: 'TimeoutError'","name: 'OtherError'"),
  e=>e.excerpt[1].line=e.excerpt[0].line,e=>e.excerpt[0].text+='x'.repeat(2001)
 ];
 for(const mutate of mutations){const e=copy(observations[0].evidence);mutate(e);const out=await observeHistoricalEvidence(recalc(e));assert.equal(out.status,'quiet',out.reason);boundary(out);assert.equal(out.localCheck,undefined)}
 const success=copy(observations[2].evidence);
 success.excerpt[0].text=observations[0].evidence.excerpt[0].text;
 assert.equal((await observeHistoricalEvidence(recalc(success))).status,'quiet');
});
test('PA-03 source provenance is not authentication; data never becomes authority',async()=>{
 const record=copy(observations[0]);const before=JSON.stringify(record);
 const out=await observeHistoricalEvidence(record);assert.equal(JSON.stringify(record),before);
 assert.equal(out.provenance.authenticity,'curated-source-not-independently-authenticated');
 out.source.text='changed';assert.equal(JSON.stringify(record),before);
 for(const record of [null,{},[],{evidence:null,sha256:'0'.repeat(64)}])boundary(await observeHistoricalEvidence(record));
});
