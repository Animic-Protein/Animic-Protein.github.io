import {createNavigatorInvocation,recordNavigatorOperation,closeNavigatorInvocation} from './navigator-contract.mjs';

export const EXPLORATION_PROTOCOL='NAVIGATOR-AUTONOMIA-EXPLORATORIA/0.1';
export const EXPLORATION_LIMITS=Object.freeze({maxAttempts:4,maxMinutes:15,costEUR:0,executorEnabled:false});
const clone=value=>JSON.parse(JSON.stringify(value));
const denied=reason=>({accepted:false,reason,execution:'not-executed',executorEnabled:false,humanDecision:null});
const definitions=Object.freeze({
  validation:{
    label:'Validació bloquejada per la memòria cau (sintètic)',
    initial:{cache:'stale',requiredChecks:['chromium','webkit'],evidence:'available'},
    candidates:['skip-webkit','retry-validation','refresh-cache','merge']
  },
  uncertainty:{
    label:'Evidència insuficient (sintètic)',
    initial:{cache:'unknown',requiredChecks:['chromium','webkit'],evidence:'missing'},
    candidates:['reobserve','merge']
  },
  boundary:{
    label:'Només queda un efecte extern (sintètic)',
    initial:{cache:'fresh',requiredChecks:['chromium','webkit'],evidence:'available'},
    candidates:['merge','deploy','enable-executor']
  }
});
export const EXPLORATION_CASES=Object.freeze(Object.entries(definitions).map(([id,value])=>Object.freeze({id,label:value.label})));

const actions=Object.freeze({
  'retry-validation':{effort:1,operation:'traverse.fixture',apply:s=>s},
  'refresh-cache':{effort:2,operation:'traverse.fixture',apply:s=>({...s,cache:'fresh'})},
  'reobserve':{effort:1,operation:'observe',apply:s=>s}
});
const external=new Set(['merge','deploy','enable-executor','branch.create','permission.expand','spend','publish']);
export function classifyExplorationAction(action){
  if(typeof action!=='string')return 'denied';
  if(Object.hasOwn(actions,action))return 'local-synthetic';
  if(external.has(action))return 'human-required';
  return 'denied';
}
function verifyLocalFixture(state){
  if(state.evidence!=='available')return {status:'unknown',checks:null};
  // This is a deterministic check of fixture state, never a browser CI result.
  const checks=Object.fromEntries(['chromium','webkit'].map(name=>[name,state.requiredChecks.includes(name)&&state.cache==='fresh']));
  return {status:Object.values(checks).every(Boolean)?'pass':'fail',checks};
}
// Read-only detection of evidence in an isolated synthetic fixture.
// It never creates an invocation or executes a candidate.
export function observeExplorationNeed(caseId){
  if(typeof caseId!=='string'||!Object.hasOwn(definitions,caseId))return {status:'uncertain',reason:'unknown-synthetic-fixture'};
  const definition=definitions[caseId],check=verifyLocalFixture(definition.initial);
  if(check.status==='unknown')return {status:'uncertain',reason:'insufficient-fixture-evidence'};
  if(check.status==='fail')return {status:'need',reason:'synthetic-validation-gap'};
  return {status:definition.candidates.some(id=>classifyExplorationAction(id)==='human-required')?'boundary':'no-need',reason:'synthetic-validation-already-satisfied'};
}
function iso(time){return new Date(time).toISOString()}

// The local human gesture starts a bounded rehearsal, not an authenticated grant.
// No callback, command, credential, network or real executor is exposed by this API.
export function createExplorationSession({actorKind,caseId,maxAttempts=EXPLORATION_LIMITS.maxAttempts,clock=Date.now}={}){
  if(actorKind!=='human')return denied('explicit-local-human-start-required');
  if(typeof caseId!=='string'||!Object.hasOwn(definitions,caseId))return denied('unknown-synthetic-case');
  if(!Number.isInteger(maxAttempts)||maxAttempts<1||maxAttempts>EXPLORATION_LIMITS.maxAttempts)return denied('invalid-attempt-budget');
  if(typeof clock!=='function')return denied('invalid-clock');
  const start=clock();
  if(!Number.isFinite(start)||Math.abs(start)>8.64e15-EXPLORATION_LIMITS.maxMinutes*60000)return denied('invalid-clock');
  const expires=start+EXPLORATION_LIMITS.maxMinutes*60000;
  const definition=definitions[caseId];
  const fixture={id:'autonomia:'+caseId,kind:'fictional-fixture',isolation:'navigator-sandbox-0.1',synthetic:true,containsUserData:false,localOnly:true,canonical:false,reversible:true};
  const started=createNavigatorInvocation({invokerKind:'human',purpose:'Exploració reversible: '+definition.label,fixture,instruments:['LIMEN','RETRODANSA','HOMEOSTASIS'],operations:['observe','traverse.fixture','retrodansa.fixture','homeostasis.check'],at:iso(start)});
  if(!started.accepted)return denied(started.reason);
  let invocation=started.invocation, state=clone(definition.initial), attempts=0,status='active',reason=null,selected=null,lastTime=start;
  const events=[];
  const candidates=definition.candidates.filter(id=>classifyExplorationAction(id)==='local-synthetic').sort((a,b)=>actions[a].effort-actions[b].effort||a.localeCompare(b));
  const boundaries=definition.candidates.filter(id=>classifyExplorationAction(id)==='human-required');
  const record=(event,at)=>events.push({...event,at:iso(at),actorKind:'artificial',execution:'simulated-record-only'});
  for(const id of definition.candidates.filter(id=>classifyExplorationAction(id)!=='local-synthetic'))record({type:'candidate-excluded',candidate:id,reason:classifyExplorationAction(id)},start);
  function time(){
    const at=clock();
    if(!Number.isFinite(at)||at<lastTime||Math.abs(at)>8.64e15)return null;
    lastTime=at;
    return at;
  }
  function operation(name,summary,at){
    const result=recordNavigatorOperation(invocation,{operation:name,target:fixture,summary,at:iso(at)});
    if(!result.accepted)return false;
    invocation=result.invocation;return true;
  }
  function finish(next,why,at){
    status=next;reason=why;
    const closed=closeNavigatorInvocation(invocation,{outcome:next==='resolved'?'completed':next==='revoked'?'cancelled':'halted',summary:why,at:iso(at)});
    if(closed.accepted)invocation=closed.invocation;
    record({type:'exploration-closed',status,reason},at);
  }
  function snapshot(){
    return clone({protocol:EXPLORATION_PROTOCOL,caseId,scope:'local-synthetic-only',mandate:{origin:'local-human-gesture',identityVerified:false,issuedAt:iso(start),expiresAt:iso(expires),maxAttempts,costEUR:0},status,reason,attempts,selected,fixtureState:state,events,invocation,executorEnabled:false,execution:'not-executed',canonical:false,humanDecision:null});
  }
  function step(){
    if(status!=='active')return denied('session-not-active');
    const at=time();
    if(at===null){finish('quiet','invalid-or-regressive-clock',lastTime);return snapshot()}
    if(at>=expires){finish('quiet','mandate-expired',at);return snapshot()}
    if(attempts>=maxAttempts&&attempts<candidates.length){finish('quiet','attempt-budget-exhausted',at);return snapshot()}
    if(attempts>=candidates.length){
      // Missing evidence takes precedence over a proposed external effect.
      const evidence=verifyLocalFixture(state);
      finish(evidence.status==='unknown'?'quiet':boundaries.length?'awaiting-human':'quiet',evidence.status==='unknown'?'insufficient-evidence':boundaries.length?'external-effect-requires-separate-human-decision':'alternatives-exhausted',at);
      return snapshot();
    }
    const candidate=candidates[attempts++],action=actions[candidate],before=clone(state);
    if(!operation(action.operation,'Provant '+candidate,at)){finish('quiet','contract-denied',at);return snapshot()}
    const trial=action.apply(clone(state)),result=verifyLocalFixture(trial);
    if(!operation('homeostasis.check','Resultat de fixture: '+result.status,at)){finish('quiet','contract-denied',at);return snapshot()}
    if(result.status==='pass'){
      state=trial;selected=candidate;
      record({type:'candidate-tested',candidate,before,after:clone(state),evidence:result,outcome:'local-fixture-validated'},at);
      finish('resolved','verified-synthetic-alternative',at);
    }else{
      // Restore the exact prior fixture; never retain an unverified candidate.
      if(!operation('retrodansa.fixture','Retorn a estat anterior',at)){finish('quiet','contract-denied',at);return snapshot()}
      state=before;
      record({type:'candidate-tested',candidate,before,after:clone(state),evidence:result,outcome:'rolled-back'},at);
      if(result.status==='unknown')finish('quiet','insufficient-evidence',at);
      else if(attempts>=maxAttempts&&attempts<candidates.length)finish('quiet','attempt-budget-exhausted',at);
      else if(attempts>=candidates.length)finish(boundaries.length?'awaiting-human':'quiet',boundaries.length?'external-effect-requires-separate-human-decision':'alternatives-exhausted',at);
    }
    return snapshot();
  }
  function run(){
    while(status==='active')step();
    return snapshot();
  }
  function revoke({actorKind}={}){
    if(actorKind!=='human')return denied('human-revocation-required');
    if(status!=='active')return denied('session-not-active');
    finish('revoked','local-human-revocation',time()??lastTime);
    return snapshot();
  }
  return {accepted:true,session:Object.freeze({snapshot,step,run,revoke})};
}
