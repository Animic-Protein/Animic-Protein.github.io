import test from 'node:test';
import assert from 'node:assert/strict';
import {INITIATIVE_COMMAND,issueInitiative} from './initiative-autonoma.mjs';
import {EXPLORATION_CASES} from './navigator-exploration.mjs';
import {createSession,recordDecision,canInitiateDissensus} from '../experiments/dissensus/protocol.mjs';
const request=(scope,target)=>({command:INITIATIVE_COMMAND,actorKind:'artificial',scope,target,expectedRevision:0});
test('INITIATIVA: a suggestion or artificial actor cannot issue a mandate; no external scope',()=>{
  assert.equal(issueInitiative({actorKind:'artificial',scope:'creature.compare',target:'matrix-fictional-fragment'}).accepted,false);
  assert.equal(issueInitiative({actorKind:'human',scope:'github.write',target:'main'}).accepted,false);
});
test('INITIATIVA: real local exploration, separate trace; no suggestion, decision, external executor',()=>{
  const scope='navigator.explore',target=EXPLORATION_CASES[0].id;
  const {session}=issueInitiative({actorKind:'human',scope,target});
  const result=session.run(request(scope,target));
  assert.ok(result.result.attempts>0);
  assert.equal(result.result.execution,'not-executed');
  assert.equal(result.suggestedImpulseProduced,false);
  assert.equal(result.humanDecision,null);
  assert.equal(result.realExecutorEnabled,false);
  assert.equal(session.run(request(scope,target)).accepted,false);
});
test('INITIATIVA: scope, target, command, revision and expiry cannot be bypassed',()=>{
  let t=1000;
  const scope='creature.compare',target='matrix-fictional-fragment';
  const {session}=issueInitiative({actorKind:'human',scope,target,clock:()=>t});
  for(const forged of [{target:'real-fragment'},{scope:'navigator.explore'},{command:'SUGGESTIMPULSE'},{expectedRevision:1},{actorKind:'human'}])
    assert.equal(session.run({...request(scope,target),...forged}).accepted,false);
  t+=900000;
  assert.equal(session.run(request(scope,target)).status,'quiet');
  assert.equal(session.snapshot().result,null);
});
test('INITIATIVA: Creature performs three reversible synthetic contrasts, no canonical selection',()=>{
  const scope='creature.compare',target='matrix-fictional-fragment';
  const {session}=issueInitiative({actorKind:'human',scope,target});
  const trace=session.run(request(scope,target));
  assert.equal(trace.result.validCount,3);
  assert.equal(trace.result.selected,null);
  assert.equal(trace.result.committed,false);
  trace.result.candidates[0].content='tamper';
  assert.notEqual(session.snapshot().result.candidates[0].content,'tamper');
});
test('INITIATIVA: DISSENSUS keeps QUIES, rejection, stop and artificial authority outside initiative',()=>{
  let s=createSession('human');
  assert.equal(canInitiateDissensus(s),true);
  for(const choice of ['reject','quiet','stop','accept','transform'])
    assert.equal(canInitiateDissensus(recordDecision(s,choice)),false);
  assert.equal(canInitiateDissensus(createSession('artificial')),false);
  const scope='dissensus.contrast',target='requested';
  const {session}=issueInitiative({actorKind:'human',scope,target});
  const r=session.run(request(scope,target));
  assert.equal(r.status,'quiet');
  assert.equal(r.result.independentlyVerified,false);
  assert.equal(r.result.decisionChanged,false);
});
test('INITIATIVA: revoke and clock reentry fail closed',()=>{
  const scope='creature.compare',target='matrix-fictional-fragment';
  let session,nested,reads=0;
  const r=issueInitiative({actorKind:'human',scope,target,clock:()=>{if(reads++===1&&session)nested=session.run(request(scope,target));return 1000}});
  session=r.session;
  assert.equal(session.run(request(scope,target)).status,'completed');
  assert.equal(nested.reason,'transition-in-progress');
  const fresh=issueInitiative({actorKind:'human',scope,target}).session;
  assert.equal(fresh.revoke({actorKind:'human'}).status,'revoked');
  assert.equal(fresh.run(request(scope,target)).accepted,false);
});

test('INITIATIVA: differentiated EXECUTOR mandate tests and restores only a synthetic copy',()=>{
  const scope='executor.adapt',target='repair';
  const {session}=issueInitiative({actorKind:'human',scope,target});
  const result=session.run(request(scope,target));
  assert.equal(result.status,'completed');
  assert.equal(result.result.trial.status,'resolved');
  assert.equal(result.result.trial.realExecutorEnabled,false);
  assert.equal(result.result.restored.status,'copy-discarded-original-preserved');
  assert.equal(result.result.restored.originalVerified,true);
  assert.equal(result.result.restored.actorKind,'artificial');
  assert.equal(result.realExecutorEnabled,false);
});
