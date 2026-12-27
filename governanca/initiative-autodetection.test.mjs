import test from 'node:test';
import assert from 'node:assert/strict';
import {armInitiative,observeInitiativeNeed} from './initiative-autodetection.mjs';
import {issueInitiative,INITIATIVE_COMMAND} from './initiative-autonoma.mjs';

const arm=(scope,target,clock)=>armInitiative({actorKind:'human',scope,target,clock}).session;
const observation=(target,context)=>({target,context,eligible:true});
test('IA 0.2: observation is read-only and distinguishes gap, uncertainty and external boundary',()=>{
  for(const [scope,target,status] of [
    ['navigator.explore','validation','need'],['navigator.explore','uncertainty','uncertain'],
    ['navigator.explore','boundary','boundary'],['executor.adapt','repair','need'],
    ['executor.adapt','uncertainty','uncertain'],['executor.adapt','boundary','boundary'],
    ['dissensus.contrast','human-reviewed','need'],['dissensus.contrast','requested','uncertain'],
    ['creature.compare','matrix-fictional-fragment','uncertain'],['github.write','main','uncertain']
  ])assert.equal(observeInitiativeNeed({scope,target}).status,status);
});
test('IA 0.2: artificial arm forbidden; manual and automatic capability distinct',()=>{
  assert.equal(armInitiative({actorKind:'artificial',scope:'navigator.explore',target:'validation'}).accepted,false);
  assert.equal(armInitiative({actorKind:'human',scope:'github.write',target:'main'}).accepted,false);
  const a=arm('navigator.explore','validation');
  assert.equal(a.run,undefined);
  assert.equal(a.snapshot().result,null);
  assert.equal(a.snapshot().autodetection.triggered,false);
  const m=issueInitiative({actorKind:'human',scope:'navigator.explore',target:'validation'}).session;
  assert.equal(m.snapshot().autodetection,undefined);
  assert.equal(typeof m.run,'function');
});
test('IA 0.2: observed fixture gap triggers exactly one existing local exploration',()=>{
  const a=arm('navigator.explore','validation');
  const r=a.observe(observation('validation'));
  assert.equal(r.status,'completed');
  assert.equal(r.autodetection.triggered,true);
  assert.ok(r.result.attempts>0);
  assert.equal(r.realExecutorEnabled,false);
  assert.equal(r.humanDecision,null);
  assert.equal(r.suggestedImpulseProduced,false);
  assert.equal(a.observe(observation('validation')).accepted,false);
  r.autodetection.observation.reason='forged';
  assert.equal(a.snapshot().autodetection.observation.reason,'synthetic-validation-gap');
});
test('IA 0.2: differentiated EXECUTOR repairs a private copy, then discards it',()=>{
  const a=arm('executor.adapt','repair'),r=a.observe(observation('repair'));
  assert.equal(r.status,'completed');
  assert.equal(r.result.trial.status,'resolved');
  assert.equal(r.result.restored.originalVerified,true);
  assert.equal(r.result.restored.actorKind,'artificial');
  assert.equal(r.realExecutorEnabled,false);
});
test('IA 0.2: uncertainty and external-only boundary close without executing',()=>{
  for(const [scope,target,reason] of [
    ['navigator.explore','uncertainty','observation-uncertain'],
    ['navigator.explore','boundary','observation-boundary'],
    ['executor.adapt','boundary','observation-boundary'],
    ['dissensus.contrast','received-unreviewed','observation-uncertain']
  ]){
    const a=arm(scope,target),r=a.observe(observation(target));
    assert.equal(r.status,'quiet');assert.equal(r.autodetection.status,reason);
    assert.equal(r.autodetection.triggered,false);assert.equal(r.result,null);
    assert.equal(r.events.filter(e=>e.type==='initiative-started').length,0);
    assert.equal(r.events.at(-1).actorKind,'artificial');
  }
});
test('IA 0.2: CREATURE waits for a new fictional fixture, deduplicates observations and compares alone',()=>{
  const target='matrix-fictional-fragment',a=arm('creature.compare',target);
  for(let i=0;i<100;i++)assert.equal(a.observe(observation(target,'no-fixture')).status,'active');
  assert.equal(a.snapshot().autodetection.events.filter(e=>e.type==='need-observed').length,1);
  const r=a.observe(observation(target,'fictional-fixture-ready'));
  assert.equal(r.status,'completed');
  assert.equal(r.result.validCount,3);
  assert.equal(r.result.committed,false);
  assert.equal(r.result.selected,null);
});
test('IA 0.2: DISSENSUS review category is not an independent verification or decision',()=>{
  const a=arm('dissensus.contrast','human-reviewed'),r=a.observe(observation('human-reviewed'));
  assert.equal(r.status,'completed');
  assert.equal(r.result.independentlyVerified,false);
  assert.equal(r.result.decisionChanged,false);
  assert.equal(r.humanDecision,null);
});
test('IA 0.2: target change, human veto, page hidden and expiration invalidate without invented decisions',()=>{
  for(const [scope,target,op,reason] of [
    ['navigator.explore','validation',a=>a.observe(observation('boundary')),'target-changed'],
    ['dissensus.contrast','human-reviewed',a=>a.observe({target:'human-reviewed',eligible:false}),'eligibility-lost'],
    ['creature.compare','matrix-fictional-fragment',a=>a.invalidate({actorKind:'artificial',reason:'page-hidden'}),'page-hidden']
  ]){
    const a=arm(scope,target),r=op(a);
    assert.equal(r.status,'quiet');assert.equal(r.autodetection.status,reason);
    assert.equal(r.result,null);assert.equal(r.humanDecision,null);
    assert.equal(r.events.at(-1).actorKind,'artificial');
    assert.equal(a.observe(observation(target)).accepted,false);
  }
  let now=1000;const a=arm('navigator.explore','validation',()=>now);now+=900000;
  assert.equal(a.observe(observation('validation')).autodetection.status,'mandate-expired');
});
test('IA 0.2: explicit human revocation, invalid clock and reentrant observation fail closed',()=>{
  const a=arm('navigator.explore','validation');
  assert.equal(a.revoke({actorKind:'artificial'}).accepted,false);
  assert.equal(a.revoke({actorKind:'human'}).status,'revoked');
  assert.equal(a.observe(observation('validation')).accepted,false);
  let t=1000;const b=arm('creature.compare','matrix-fictional-fragment',()=>t);t=999;
  assert.equal(b.observe(observation('matrix-fictional-fragment','fictional-fixture-ready')).autodetection.status,'invalid-clock');
  let session,nested,reads=0;
  session=arm('creature.compare','matrix-fictional-fragment',()=>{if(reads++===1&&session)nested=session.observe(observation('matrix-fictional-fragment','fictional-fixture-ready'));return 1000});
  assert.equal(session.observe(observation('matrix-fictional-fragment','fictional-fixture-ready')).status,'completed');
  assert.equal(nested.reason,'transition-in-progress');
});
