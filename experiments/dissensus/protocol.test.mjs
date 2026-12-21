import test from 'node:test';
import assert from 'node:assert/strict';
import {authorizeTransformation,createSession,recordDecision} from './protocol.mjs';

test('a new session contains no invented human decision',()=>{
  const state=createSession();
  assert.equal(state.decision,null);
  assert.equal(state.authorizedDecision,null);
  assert.equal(state.mutation,null);
});

test('rejection remains in provenance when the person chooses another route',()=>{
  let state=recordDecision(createSession(),'reject');
  state=recordDecision(state,'other','Reobservar amb una font externa');
  assert.match(state.rejected,/rebutjada explícitament/);
  assert.match(state.authorizedDecision,/Reobservar amb una font externa/);
  assert.deepEqual(state.events.map(event=>event.choice),['reject','other']);
});

test('accepting an impulse never authorizes MUTATIO',()=>{
  const state=recordDecision(createSession(),'accept');
  assert.equal(state.mutation,null);
  assert.match(state.authorizedDecision,/cap transformació autoritzada/);
  assert.equal(authorizeTransformation(state,'Canvi concret'),state);
});

test('MUTATIO needs a transform choice and an exact non-empty action',()=>{
  let state=recordDecision(createSession(),'transform');
  assert.equal(authorizeTransformation(state,'   '),state);
  state=authorizeTransformation(state,'Canviar la frase per una pregunta oberta');
  assert.equal(state.mutation,'Canviar la frase per una pregunta oberta');
  assert.match(state.authorizedDecision,/Canviar la frase per una pregunta oberta/);
});

test('stopping closes the route and cannot authorize a later mutation',()=>{
  let state=recordDecision(createSession(),'stop');
  state=recordDecision(state,'transform');
  state=authorizeTransformation(state,'Canvi');
  assert.equal(state.decision,'stop');
  assert.equal(state.mutation,null);
  assert.equal(state.ended,true);
});


test('KREATOR pending is rejected and cannot create humanDecision',()=>{
  const state=createSession('human');
  const next=recordDecision(state,'pending');
  assert.equal(next,state);
  assert.equal(next.decision,null);
  assert.equal(next.events.length,0);
});

test('an artificial actor can leave a trace but cannot claim humanDecision',()=>{
  const state=createSession('artificial');
  const next=recordDecision(state,'transform');
  assert.equal(next,state);
  assert.equal(next.actorKind,'artificial');
  assert.equal(next.decision,null);
  assert.equal(next.events.length,0);
});

test('only an explicit route choice can commit text to the decision history',()=>{
  const rejected=recordDecision(createSession(),'reject');
  for(const choice of ['reject','quiet','stop','accept','transform']){
    const next=recordDecision(rejected,choice,'SIM-DRAFT');
    assert.equal(next.decision,choice);
    assert.equal(next.events.at(-1).otherRoute,null);
    assert.ok(!JSON.stringify(next).includes('SIM-DRAFT'));
  }
  assert.equal(recordDecision(rejected,'other','  '),rejected);
  const chosen=recordDecision(rejected,'other','  SIM-CHOICE  ');
  const stopped=recordDecision(chosen,'stop','SIM-DRAFT');
  assert.deepEqual(stopped.events.map(e=>e.otherRoute),[null,'SIM-CHOICE',null]);
  assert.ok(!JSON.stringify(stopped).includes('SIM-DRAFT'));
});
