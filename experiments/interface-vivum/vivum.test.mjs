import test from 'node:test';
import assert from 'node:assert/strict';
import {cases,record,load,trace} from './vivum.mjs';
test('six synthetic cases preserve provenance',()=>{assert.equal(cases.length,6);assert.equal(cases.find(c=>c.id.endsWith('-E')).evidenceSeq,7);assert.equal(cases.find(c=>c.id.endsWith('-C')).evidenceSeq,null)});
test('silence creates no decision',()=>{assert.throws(()=>record([],cases[0].id,''));assert.equal(trace([]).humanDecision,null)});
test('all four responses stay non-authoritative',()=>{for(const choice of ['acknowledge','reject','defer','request-evidence']){const t=trace(record([],cases[0].id,choice));assert.equal(t.authorization_granted,false);assert.equal(t.execution_requested,false);assert.equal(t.humanDecision,null);assert.equal(t.history[0].actorKind,'local-rehearsal-unverified')}});
test('history retains prior responses',()=>{let h=record([],cases[0].id,'reject');h=record(h,cases[0].id,'defer');assert.deepEqual(load(JSON.stringify(h)),h);assert.equal(h.length,2)});
test('invalid local storage fails closed',()=>{assert.deepEqual(load('{'),[]);assert.deepEqual(load('[{"id":"unknown","choice":"defer"}]'),[])});
test('local data cannot supply authority',()=>{const h=load(JSON.stringify([{id:cases[0].id,choice:'defer',at:'2026-12-22T03:00:00Z',authorization_granted:true,humanDecision:'fake'}]));assert.equal(h.length,1);assert.equal(h[0].authorization_granted,undefined);assert.equal(trace(h).authorization_granted,false)});
