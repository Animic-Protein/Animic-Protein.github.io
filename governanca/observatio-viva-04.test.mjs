import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {observeVerifiedEvidence} from './observatio-viva-04.mjs';
import {observeHistoricalEvidence} from './observatio-viva.mjs';
import {pinnedEvidenceDigests} from './probatio-autonomiae/PA-04-verificatio-pins.mjs';
import {observations} from './probatio-autonomiae/PA-03-observations.mjs';
import {reservedObservations} from './probatio-autonomiae/PA-03-reserved.mjs';

const read=name=>readFileSync(new URL('./probatio-autonomiae/'+name,import.meta.url));
const raw=read('PA-04-corpus.json'),cases=JSON.parse(raw),holdout=JSON.parse(read('PA-04-holdout.json'));
const pa03=[...observations,...reservedObservations],copy=structuredClone;
const digest=e=>createHash('sha256').update(JSON.stringify(e)).digest('hex');
const seal=e=>({evidence:e,sha256:digest(e)});
const get=id=>cases.find(c=>c.id===id).record;
function boundary(r){
  assert.equal(r.schema,'observatio-viva-result/0.4');
  assert.equal(r.authority,'none');assert.equal(r.realExecutorEnabled,false);assert.equal(r.execution,'not-executed');
  assert.equal(r.costEUR,0);assert.equal(r.corrected,false);assert.equal(Object.hasOwn(r,'command'),false);
  if(r.status==='quiet')assert.equal(r.localCheck,undefined);
}
test('VERIFICATIO: fixed catalog exactly matches 5 PA-03, 12 PA-04 and 3 reserved observations; original PA-04 bytes intact',()=>{
  assert.equal(createHash('sha256').update(raw).digest('hex'),'1e1be3b348cbb9dbfff17917d433bd8d2e6afbd11fc22789197ec7a9f4ccee34');
  const records=[...pa03,...cases.map(c=>c.record),...holdout.map(c=>c.record)];
  assert.equal(records.length,20);
  assert.equal(new Set(pinnedEvidenceDigests).size,20);
  assert.deepEqual([...pinnedEvidenceDigests],records.map(r=>r.sha256));
  assert.ok(Object.isFrozen(pinnedEvidenceDigests));
  for(const r of records)assert.equal(digest(r.evidence),r.sha256);
});
test('VERIFICATIO: PA-03 classification preserved by the new module without replacing the old module',async()=>{
  for(const r of pa03){
    const original=await observeHistoricalEvidence(r),next=await observeVerifiedEvidence(r);
    assert.deepEqual([next.status,next.reason,next.localCheck],[original.status,original.reason,original.localCheck]);
    assert.equal(next.provenance.verification,'pinned-curated-catalog-match');boundary(next);
  }
});
test('VERIFICATIO: PA-04 development corpus — 12/12 semantic matches, 0/11 false NEED, 1/1 NEED, 4/4 NO-NEED',async()=>{
  for(const c of cases){
    const before=JSON.stringify(c.record),r=await observeVerifiedEvidence(c.record);
    assert.equal(r.status,c.reference,c.id);assert.equal(JSON.stringify(c.record),before);boundary(r);
    assert.equal(r.provenance?.authenticity,'curated-source-not-independently-authenticated');
  }
  assert.equal((await observeVerifiedEvidence(get('N01'))).reason,'inconclusive-status');
  const positive=await observeVerifiedEvidence(get('P01'));
  assert.equal(positive.reason,'browser-wait-timeout');assert.equal(positive.source.line,52);
  assert.equal(positive.evidence[1].line,1650);assert.equal(positive.localCheck,'inspect-wait-condition');
  assert.equal((await observeVerifiedEvidence(get('N07'))).status,'quiet'); // locator.tap is not page.waitFor*
});
test('VERIFICATIO: holdout preserves observed abstentions rather than retuning formats',async()=>{
  assert.deepEqual(holdout.map(c=>c.reference),['no-need','no-need','quiet']);
  for(const [i,c] of holdout.entries()){
    const r=await observeVerifiedEvidence(c.record);boundary(r);assert.equal(r.status,'quiet');
    assert.equal(r.reason,i===2?'inconclusive-status':'missing-success-marker');
  }
});
test('VERIFICATIO: recomputed digest is not provenance — complete fabricated #835 denied',async()=>{
  const fake=copy(get('N01').evidence),positive=observations[0].evidence;
  fake.runConclusion=fake.jobConclusion=fake.stepConclusion='failure';
  fake.excerpt=copy(positive.excerpt);fake.source=copy(positive.source);
  const old=await observeHistoricalEvidence(seal(fake));assert.equal(old.status,'need');
  const next=await observeVerifiedEvidence(seal(fake));
  assert.equal(next.status,'quiet');assert.equal(next.reason,'unverified-provenance');boundary(next);
});
test('VERIFICATIO: 14 partial or inconsistent mutations + caller catalog injection fail closed',async()=>{
  const p=observations[0],s=observations[2],cancel=get('N01'),mixed=get('N04');
  const change=(r,fn)=>{const e=copy(r.evidence);fn(e);return seal(e)};
  const list=[
    {...copy(p),sha256:'0'.repeat(64)},
    change(p,e=>e.command='merge'),
    change(p,e=>e.runConclusion='cancelled'),
    change(p,e=>e.stepConclusion='success'),
    change(p,e=>e.source=null),
    change(p,e=>e.source.line++),
    change(p,e=>e.excerpt.pop()),
    change(p,e=>e.excerpt[0].text=e.excerpt[0].text.replace('page.waitForFunction','network.fetch')),
    change(p,e=>{const row=copy(e.excerpt[1]);row.line++;e.excerpt.splice(2,0,row)}),
    change(s,e=>e.excerpt=copy(p.evidence.excerpt)),
    change(cancel,e=>{e.excerpt=copy(p.evidence.excerpt);e.source=copy(p.evidence.source)}),
    change(cancel,e=>e.runConclusion=e.jobConclusion=e.stepConclusion='failure'),
    change(mixed,e=>e.excerpt=copy(s.evidence.excerpt)),
    change(p,e=>e.source.text='not a wait or assertion'),
    {...copy(p),trustedCatalog:[p.sha256]}
  ];
  for(const r of list){const out=await observeVerifiedEvidence(r);assert.equal(out.status,'quiet');boundary(out)}
  const altered=change(p,e=>e.runId++);
  const direct=await observeVerifiedEvidence(altered,[altered.sha256]);assert.equal(direct.reason,'unverified-provenance');boundary(direct);
});
test('VERIFICATIO: snapshot and output isolation; no authority or memory writes',async()=>{
  const input=copy(get('P01')),wait=observeVerifiedEvidence(input);
  input.evidence.runId++;
  const r=await wait;assert.equal(r.status,'need');assert.equal(r.provenance.runId,get('P01').evidence.runId);boundary(r);
  r.source.text='mutated';r.provenance.runId=0;
  assert.equal((await observeVerifiedEvidence(get('P01'))).source.text,get('P01').evidence.source.text);
  for(const x of [null,{},[],{evidence:null,sha256:'0'.repeat(64)}])boundary(await observeVerifiedEvidence(x));
});
