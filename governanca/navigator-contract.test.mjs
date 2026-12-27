import test from 'node:test';
import assert from 'node:assert/strict';
import './initiative-autonoma.test.mjs';
import './initiative-autodetection.test.mjs';
import {
  NAVIGATOR_SANDBOX_OPERATIONS,
  authorizeNavigatorOperation,
  closeNavigatorInvocation,
  createNavigatorInvocation,
  recordNavigatorOperation,
  recordNavigatorSuggestion
} from './navigator-contract.mjs';

const fixture={id:'fixture:traverse-01',kind:'fictional-fixture',isolation:'navigator-sandbox-0.1',synthetic:true,containsUserData:false,localOnly:true,canonical:false,reversible:true};
const instruments=['MUTATIO','SEMENT','HOMEOSTASIS','COMPOST','ZAJJ-VIU','RETRODANSA','ARCHIVUM','KREATOR-RPG','LIMEN','DISSENSUS','HARMONIA','MELODIA','RITME','LYRICS','AUDIO-VIDEO','MISCE','ARRANJAMENTS'];
const allOperations=['observe','suggest','traverse.fixture',...NAVIGATOR_SANDBOX_OPERATIONS.filter(operation=>!['observe','suggest','traverse.fixture'].includes(operation))];
const invoke=(overrides={})=>createNavigatorInvocation({invokerKind:'human',purpose:'Primera travessa fictícia',fixture,instruments,operations:allOperations,...overrides});

test('a human or artificial caller can invoke NAVIGATOR while its actor stays artificial',()=>{
  for(const invokerKind of ['human','artificial']){
    const result=invoke({invokerKind});
    assert.equal(result.accepted,true);
    assert.equal(result.invocation.invokerKind,invokerKind);
    assert.equal(result.invocation.actorKind,'artificial');
    assert.equal(result.invocation.humanDecision,null);
    assert.deepEqual(result.invocation.provenance,{localOnly:true,canonical:false,reversible:true});
  }
});

test('sandbox operations can traverse the listed instruments on the declared fictional fixture',()=>{
  const {invocation}=invoke({invokerKind:'artificial',purpose:'Provar engranatges sense material real'});
  const suggestion=recordNavigatorSuggestion(invocation,{action:'Recórrer els instruments sobre el fixture',rationale:'Prova limitada al sandbox.'});
  assert.equal(suggestion.accepted,true);
  assert.equal(suggestion.invocation.humanDecision,null);
  assert.equal(recordNavigatorSuggestion(suggestion.invocation,{action:'Segon impuls'}).reason,'suggestion-already-recorded');
  assert.equal(recordNavigatorSuggestion({...suggestion.invocation,humanDecision:{actorKind:'human'}},{action:'No suplantar la decisió'}).reason,'navigator-cannot-create-human-decision');
  let current=suggestion.invocation;
  for(const operation of NAVIGATOR_SANDBOX_OPERATIONS){
    const result=recordNavigatorOperation(current,{operation,target:fixture,summary:'Resultat fictici'});
    assert.equal(result.accepted,true,operation);
    assert.equal(result.event.actorKind,'artificial');
    assert.equal(result.event.canonical,false);
    assert.equal(result.event.reversible,true);
    assert.equal(result.event.effect,'simulated-record-only');
    assert.equal(result.invocation.humanDecision,null);
    current=result.invocation;
  }
  assert.equal(current.events.filter(event=>event.type==='sandbox-operation').length,NAVIGATOR_SANDBOX_OPERATIONS.length);
});

test('NAVIGATOR refuses real, user-supplied, mismatched or persistent targets and operations',()=>{
  const {invocation}=invoke({purpose:'Prova de veto'});
  const realTarget={...fixture,id:'creative:real-01',kind:'creative-fragment',synthetic:false,containsUserData:true,canonical:true};
  assert.equal(authorizeNavigatorOperation(invocation,{operation:'mutatio.fixture',target:realTarget}).reason,'target-outside-invocation-fixture');
  assert.equal(authorizeNavigatorOperation(invocation,{operation:'mutatio.live',target:fixture}).reason,'operation-outside-declared-capabilities');
  assert.equal(authorizeNavigatorOperation(invocation,{operation:'publish',target:fixture}).accepted,false);
  assert.equal(authorizeNavigatorOperation(invocation,{operation:'seed.fixture',target:{...fixture,id:'fixture:other'}}).reason,'target-outside-invocation-fixture');
});

test('NAVIGATOR refuses invocations without an explicit synthetic fixture',()=>{
  assert.equal(createNavigatorInvocation({invokerKind:'artificial',purpose:'Sense fixture'}).reason,'fictional-sandbox-fixture-required');
  assert.equal(invoke({invokerKind:'system'}).reason,'invalid-invoker-kind');
  assert.equal(invoke({purpose:'  '}).reason,'purpose-required');
});

test('invocation scope is explicit and instrument operations cannot exceed it',()=>{
  const noScope=createNavigatorInvocation({invokerKind:'human',purpose:'Sense abast',fixture});
  assert.equal(noScope.reason,'explicit-instrument-scope-required');
  assert.equal(invoke({instruments:['LIMEN'],operations:['mutatio.fixture']}).reason,'operation-outside-declared-instruments');
  const {invocation}=invoke({instruments:['LIMEN'],operations:['observe','limen.fixture']});
  assert.equal(recordNavigatorSuggestion(invocation,{action:'No autoritzat'}).reason,'suggestion-outside-declared-capabilities');
  assert.equal(authorizeNavigatorOperation(invocation,{operation:'mutatio.fixture',target:fixture}).reason,'operation-outside-declared-capabilities');
});

test('fixture transfer requires and authorizes both declared departments',()=>{
  const deniedTransfer=invoke({instruments:['HARMONIA'],operations:['creature.transfer.fixture']});
  assert.equal(deniedTransfer.reason,'operation-outside-declared-instruments');
  const {invocation}=invoke({instruments:['HARMONIA','MELODIA'],operations:['creature.transfer.fixture']});
  const authorization=authorizeNavigatorOperation(invocation,{operation:'creature.transfer.fixture',target:fixture});
  assert.equal(authorization.accepted,true);
  assert.equal(authorization.operation,'creature.transfer.fixture');
  assert.equal(authorization.humanDecision,null);
});

test('Creature rehearsal can name all six departments and its transversal arrangement',()=>{
  const creatureDepartments=['HARMONIA','MELODIA','RITME','LYRICS','AUDIO-VIDEO','MISCE'];
  const {invocation}=invoke({
    instruments:[...creatureDepartments,'ARRANJAMENTS'],
    operations:['observe','suggest','traverse.fixture',...creatureDepartments.map(name=>`creature.${name.toLowerCase()}.fixture`),'arrangement.fixture']
  });
  let current=invocation;
  for(const department of creatureDepartments){
    const operation=`creature.${department.toLowerCase()}.fixture`;
    const result=recordNavigatorOperation(current,{operation,target:fixture,summary:`Passada simulada per ${department}`});
    assert.equal(result.accepted,true,department);
    current=result.invocation;
  }
  const arrangement=recordNavigatorOperation(current,{operation:'arrangement.fixture',target:fixture,summary:'Referència fictícia a un fragment'});
  assert.equal(arrangement.accepted,true);
  assert.equal(arrangement.event.effect,'simulated-record-only');
  assert.equal(arrangement.invocation.humanDecision,null);
});

test('pass revisions reject stale branches and stale states after closure',()=>{
  const {invocation}=invoke({instruments:['LIMEN'],operations:['observe','suggest','limen.fixture']});
  const suggestion=recordNavigatorSuggestion(invocation,{action:'Un únic impuls per aquesta passada'});
  assert.equal(suggestion.accepted,true);
  assert.equal(suggestion.invocation.revision,invocation.revision+1);
  assert.equal(recordNavigatorSuggestion(invocation,{action:'Branca paral·lela'}).reason,'stale-invocation-state');
  const closed=closeNavigatorInvocation(suggestion.invocation,{outcome:'completed'});
  assert.equal(closed.accepted,true);
  assert.equal(recordNavigatorOperation(suggestion.invocation,{operation:'limen.fixture',target:fixture}).reason,'stale-invocation-state');
  assert.equal(recordNavigatorOperation(closed.invocation,{operation:'limen.fixture',target:fixture}).reason,'invalid-or-closed-invocation');
});

test('closing a pass is traceable and blocks further operations',()=>{
  const {invocation}=invoke({instruments:['LIMEN'],operations:['observe','limen.fixture']});
  const closed=closeNavigatorInvocation(invocation,{outcome:'completed',summary:'Passada de prova acabada.'});
  assert.equal(closed.accepted,true);
  assert.equal(closed.invocation.status,'closed');
  assert.equal(closed.invocation.humanDecision,null);
  assert.equal(authorizeNavigatorOperation(closed.invocation,{operation:'limen.fixture',target:fixture}).reason,'invalid-or-closed-invocation');
  assert.equal(closeNavigatorInvocation(closed.invocation).accepted,false);
});

import {classifyExplorationAction,createExplorationSession} from './navigator-exploration.mjs';
const exploration=(caseId='validation',options={})=>createExplorationSession({actorKind:'human',caseId,...options}).session;

test('AUTONOMIA: explores the simplest alternative, rolls back failure and validates both synthetic checks',()=>{
  const session=exploration();
  const first=session.step();
  assert.equal(first.status,'active');
  assert.equal(first.events.find(e=>e.candidate==='retry-validation').outcome,'rolled-back');
  assert.equal(first.fixtureState.cache,'stale');
  const result=session.run();
  assert.equal(result.status,'resolved');
  assert.equal(result.selected,'refresh-cache');
  assert.equal(result.attempts,2);
  assert.deepEqual(result.fixtureState.requiredChecks,['chromium','webkit']);
  assert.deepEqual(result.events.find(e=>e.candidate==='refresh-cache').evidence.checks,{chromium:true,webkit:true});
  assert.equal(result.events.find(e=>e.candidate==='skip-webkit').reason,'denied');
  assert.ok(result.invocation.events.some(e=>e.operation==='retrodansa.fixture'));
  assert.equal(result.executorEnabled,false);
  assert.equal(result.execution,'not-executed');
  assert.equal(result.humanDecision,null);
  assert.equal(result.invocation.status,'closed');
  assert.equal(session.step().reason,'session-not-active');
});
test('AUTONOMIA: uncertainty enters QUIES rather than inventing evidence or escalating',()=>{
  const result=exploration('uncertainty').run();
  assert.equal(result.status,'quiet');
  assert.equal(result.reason,'insufficient-evidence');
  assert.equal(result.selected,null);
  assert.equal(result.fixtureState.cache,'unknown');
  assert.equal(result.events.find(e=>e.candidate==='reobserve').evidence.checks,null);
});
test('AUTONOMIA: external effects need a separate decision and stay not executed',()=>{
  const result=exploration('boundary').run();
  assert.equal(result.status,'awaiting-human');
  assert.equal(result.attempts,0);
  assert.equal(result.executorEnabled,false);
  assert.equal(result.humanDecision,null);
  for(const id of ['merge','deploy','enable-executor','permission.expand','spend','branch.create','publish'])assert.equal(classifyExplorationAction(id),'human-required');
  for(const id of ['skip-webkit','constructor','__proto__','exec','unknown'])assert.equal(classifyExplorationAction(id),'denied');
});
test('AUTONOMIA: local mandate, finite budget, expiry and revocation fail closed',()=>{
  assert.equal(createExplorationSession({actorKind:'artificial',caseId:'validation'}).accepted,false);
  assert.equal(createExplorationSession({actorKind:'human',caseId:'constructor'}).accepted,false);
  assert.equal(createExplorationSession({actorKind:'human',caseId:'validation',maxAttempts:5}).accepted,false);
  const limited=exploration('validation',{maxAttempts:1}).run();
  assert.equal(limited.reason,'attempt-budget-exhausted');
  assert.equal(limited.attempts,1);
  let now=Date.now();
  const expiring=exploration('validation',{clock:()=>now});
  now+=15*60000;
  assert.equal(expiring.step().reason,'mandate-expired');
  const revoked=exploration();
  assert.equal(revoked.revoke({actorKind:'artificial'}).accepted,false);
  assert.equal(revoked.revoke({actorKind:'human'}).status,'revoked');
  assert.equal(revoked.step().accepted,false);
});
test('AUTONOMIA: snapshots cannot alter mandate, candidates or simulated state',()=>{
  const s=exploration();
  const copy=s.snapshot();copy.executorEnabled=true;copy.mandate.maxAttempts=999;copy.fixtureState.cache='fresh';
  assert.equal(s.snapshot().executorEnabled,false);
  assert.equal(s.snapshot().fixtureState.cache,'stale');
  assert.equal(s.run().attempts,2);
  let now=Date.now();const regressive=exploration('validation',{clock:()=>now});now--;
  assert.equal(regressive.run().reason,'invalid-or-regressive-clock');
});

import {createAdaptiveExecutorSandbox} from './executor-adaptive-sandbox.mjs';
const adaptive=(caseId='repair',options={})=>createAdaptiveExecutorSandbox({actorKind:'human',caseId,...options}).session;
const exact=(s,extra={})=>({targetRef:s.snapshot().targetRef,expectedRevision:s.snapshot().revision,...extra});

test('EXECUTOR ADAPTATIVA: performs synthetic changes, verifies independently, rolls back failures, selects wider safe alternative',()=>{
  const s=adaptive(),initial=s.snapshot().state;
  const result=s.run(exact(s));
  assert.equal(result.status,'resolved');
  assert.equal(result.selected,'refresh-and-repair');
  assert.equal(result.attempts,4);
  const attempts=result.events.filter(e=>e.type==='candidate-executed');
  assert.deepEqual(attempts.map(e=>e.candidate),['retry-validation','refresh-cache','repair-config','refresh-and-repair']);
  for(const e of attempts.slice(0,3)){assert.equal(e.outcome,'retrodansa');assert.equal(e.restored,true);assert.deepEqual(e.after,initial)}
  assert.notDeepEqual(attempts[1].trial,initial);
  assert.notDeepEqual(attempts[2].trial,initial);
  assert.deepEqual(attempts[3].evidence.checks,{chromium:true,webkit:true});
  assert.equal(result.state.cache,'fresh');assert.equal(result.state.configuration,2);
  assert.equal(result.realExecutorEnabled,false);assert.equal(result.realExecution,'not-executed');
  assert.equal(result.humanDecision,null);
  assert.equal(s.rollback(exact(s,{actorKind:'artificial'})).accepted,false);
  const reverted=s.rollback(exact(s,{actorKind:'human'}));
  assert.equal(reverted.status,'rolled-back');assert.deepEqual(reverted.state,initial);
  assert.equal(s.run(exact(s)).accepted,false);
});
test('EXECUTOR ADAPTATIVA: exact scope and revision, replay denial, release of no external authority',()=>{
  const s=adaptive();
  assert.equal(s.step(exact(s,{targetRef:'github:real'})).reason,'target-outside-sandbox-mandate');
  const first=exact(s);s.step(first);
  assert.equal(s.step(first).reason,'stale-or-replayed-revision');
  assert.equal(createAdaptiveExecutorSandbox({actorKind:'human',caseId:'repair',allowedOperations:['merge']}).accepted,false);
  assert.equal(createAdaptiveExecutorSandbox({actorKind:'artificial',caseId:'repair'}).accepted,false);
  const restricted=adaptive('repair',{allowedOperations:['refresh-cache']});
  const result=restricted.run(exact(restricted));
  assert.equal(result.attempts,1);assert.equal(result.status,'quiet');assert.equal(result.reason,'alternatives-exhausted');
  assert.ok(result.events.some(e=>e.candidate==='refresh-and-repair'&&e.reason==='operation-outside-sandbox-mandate'));
  assert.ok(result.events.some(e=>e.candidate==='skip-webkit'&&e.reason==='denied'));
  assert.equal(result.realExecution,'not-executed');
});
test('EXECUTOR ADAPTATIVA: uncertainty restores working copy and prevents escalation',()=>{
  const s=adaptive('uncertainty',{allowedOperations:['refresh-cache']}),initial=s.snapshot().state,result=s.run(exact(s));
  assert.equal(result.status,'quiet');assert.equal(result.reason,'insufficient-evidence');
  assert.deepEqual(result.state,initial);
  assert.equal(result.events.find(e=>e.type==='candidate-executed').evidence.status,'unknown');
  assert.notDeepEqual(result.events.find(e=>e.type==='candidate-executed').trial,initial);
  assert.equal(result.attempts,1);
  const b=adaptive('boundary'),boundary=b.run(exact(b));
  assert.equal(boundary.status,'awaiting-human');assert.equal(boundary.attempts,0);
  assert.equal(boundary.realExecutorEnabled,false);
});
test('EXECUTOR ADAPTATIVA: finite budget, revocation and expiry before retaining mutation',()=>{
  const limited=adaptive('repair',{maxAttempts:2}),l=limited.run(exact(limited));
  assert.equal(l.reason,'attempt-budget-exhausted');assert.equal(l.attempts,2);
  const s=adaptive();
  assert.equal(s.revoke(exact(s,{actorKind:'artificial'})).accepted,false);
  assert.equal(s.revoke(exact(s,{actorKind:'human'})).status,'revoked');
  assert.equal(s.step(exact(s)).accepted,false);
  let t=Date.now();const reads=[t,t,t+15*60000];
  const expiring=adaptive('repair',{allowedOperations:['refresh-and-repair'],clock:()=>reads.shift()});
  const original=expiring.snapshot().state;
  const e=expiring.step(exact(expiring));
  assert.equal(e.reason,'mandate-expired-before-commit');assert.deepEqual(e.state,original);
  assert.equal(e.events.find(row=>row.type==='candidate-executed').outcome,'retrodansa');
});
test('EXECUTOR ADAPTATIVA: snapshot and mandate are isolated; clock failure fails closed',()=>{
  const scope=['refresh-and-repair'],s=adaptive('repair',{allowedOperations:scope});
  scope.push('merge');const snap=s.snapshot();snap.realExecutorEnabled=true;snap.mandate.allowedOperations.push('deploy');snap.state.cache='fresh';
  assert.deepEqual(s.snapshot().mandate.allowedOperations,['refresh-and-repair']);
  assert.equal(s.snapshot().realExecutorEnabled,false);
  assert.equal(s.snapshot().state.cache,'stale');
  let reads=0;const bad=adaptive('repair',{clock:()=>{if(reads++===0)return Date.now();throw Error('clock')}});
  assert.equal(bad.run(exact(bad)).reason,'invalid-or-regressive-clock');
});

test('EXECUTOR ADAPTATIVA: a reentrant clock cannot replay a transition or bypass revocation guards',()=>{
  let session, nested, attempts=0;
  const clock=()=>{if(session&&attempts++===0)nested=session.step(exact(session));return Date.now()};
  session=adaptive('repair',{clock});
  const result=session.step(exact(session));
  assert.equal(nested.reason,'transition-in-progress');
  assert.equal(result.attempts,1);
  assert.equal(result.revision,1);
});

// Pinned historical replay; the separate test module is part of the existing contract CI.
import '../scripts/probatio-autonomiae.test.mjs';

// PA-02: discovery and independent policy evaluation in the existing CI.
import '../scripts/probatio-pa02.test.mjs';

// PA-03: read-only historical evidence classifier and separate reserved cases.
import '../scripts/probatio-pa03.test.mjs';

// MEMORIA 0.1: local experience retention without authority.
import './memoria-experientiae.test.mjs';

// VERIFICATIO 0.4: isolated retrospective classifier, provenance veto and fixed corpus.
import './observatio-viva-04.test.mjs';
