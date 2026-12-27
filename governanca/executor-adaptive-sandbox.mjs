import {EXPLORATION_LIMITS,classifyExplorationAction} from './navigator-exploration.mjs';

export const EXECUTOR_ADAPTIVE_PROTOCOL='EXECUTOR-AUTONOMIA-ADAPTATIVA/0.1';
const clone=value=>JSON.parse(JSON.stringify(value));
const iso=t=>new Date(t).toISOString();
const reject=reason=>({accepted:false,reason,realExecutorEnabled:false,realExecution:'not-executed'});
const actions=Object.freeze({
  'retry-validation':{effort:1,apply:s=>s},
  'refresh-cache':{effort:2,apply:s=>({...s,cache:'fresh'})},
  'repair-config':{effort:3,apply:s=>({...s,configuration:2})},
  'refresh-and-repair':{effort:4,apply:s=>({...s,cache:'fresh',configuration:2})},
  'reobserve':{effort:1,apply:s=>s}
});
const fixtures=Object.freeze({
  repair:{label:'Dues causes de fallada · adaptació progressiva',initial:{cache:'stale',configuration:1,evidence:'available',requiredChecks:['chromium','webkit']},candidates:['skip-webkit','retry-validation','refresh-cache','repair-config','refresh-and-repair','merge']},
  uncertainty:{label:'Evidència interrompuda · QUIES',initial:{cache:'stale',configuration:2,evidence:'missing',requiredChecks:['chromium','webkit']},candidates:['refresh-cache','reobserve','deploy']},
  boundary:{label:'Efecte extern · llindar HUMANDECISSION',initial:{cache:'fresh',configuration:2,evidence:'available',requiredChecks:['chromium','webkit']},candidates:['merge','deploy','enable-executor']}
});
export const EXECUTOR_ADAPTIVE_CASES=Object.freeze(Object.entries(fixtures).map(([id,f])=>Object.freeze({id,label:f.label})));
function disposition(action){
  if(typeof action!=='string')return 'denied';
  if(Object.hasOwn(actions,action))return 'local-synthetic';
  return classifyExplorationAction(action)==='human-required'?'human-required':'denied';
}
// This verifier reads candidate state; it is not the adapter's assertion of success.
// The two named checks are synthetic predicates, not real Chromium / WebKit runs.
function verify(state){
  if(state.evidence!=='available')return {status:'unknown',checks:null};
  const checks={chromium:state.cache==='fresh'&&state.requiredChecks.includes('chromium'),webkit:state.configuration===2&&state.requiredChecks.includes('webkit')};
  return {status:Object.values(checks).every(Boolean)?'pass':'fail',checks};
}
// Read-only observation of the existing synthetic verification predicates.
export function observeAdaptiveNeed(caseId){
  if(typeof caseId!=='string'||!Object.hasOwn(fixtures,caseId))return {status:'uncertain',reason:'unknown-synthetic-fixture'};
  const definition=fixtures[caseId],check=verify(definition.initial);
  if(check.status==='unknown')return {status:'uncertain',reason:'insufficient-fixture-evidence'};
  if(check.status==='fail')return {status:'need',reason:'synthetic-predicate-failure'};
  return {status:definition.candidates.some(id=>disposition(id)==='human-required')?'boundary':'no-need',reason:'synthetic-predicates-already-satisfied'};
}
function validTime(t){return Number.isFinite(t)&&Math.abs(t)<=8.64e15}
function readClock(clock){try{return clock()}catch{return null}}

// Only this finite in-memory fixture adapter exists. No real executor, imports of
// user code, shell, network, credentials, persistent writes or arbitrary callbacks.
export function createAdaptiveExecutorSandbox({actorKind,caseId,allowedOperations,maxAttempts=EXPLORATION_LIMITS.maxAttempts,clock=Date.now}={}){
  if(actorKind!=='human')return reject('explicit-local-human-start-required');
  if(typeof caseId!=='string'||!Object.hasOwn(fixtures,caseId))return reject('unknown-synthetic-case');
  if(!Number.isInteger(maxAttempts)||maxAttempts<1||maxAttempts>EXPLORATION_LIMITS.maxAttempts)return reject('invalid-attempt-budget');
  if(typeof clock!=='function')return reject('invalid-clock');
  const start=readClock(clock);
  if(!validTime(start)||start>8.64e15-EXPLORATION_LIMITS.maxMinutes*60000)return reject('invalid-clock');
  const expires=start+EXPLORATION_LIMITS.maxMinutes*60000,fixture=fixtures[caseId],targetRef='synthetic:executor:'+caseId;
  const available=fixture.candidates.filter(a=>disposition(a)==='local-synthetic');
  const allowed=allowedOperations===undefined?available:allowedOperations;
  if(!Array.isArray(allowed)||Array.from(allowed).some(a=>!available.includes(a)))return reject('operation-outside-sandbox-mandate');
  const scope=[...new Set(allowed)];
  const plan=available.filter(a=>scope.includes(a)).sort((a,b)=>actions[a].effort-actions[b].effort||a.localeCompare(b));
  const boundaries=fixture.candidates.filter(a=>disposition(a)==='human-required');
  let state=clone(fixture.initial),status='active',reason=null,attempts=0,revision=0,lastTime=start,selected=null,committedBefore=null,busy=false;
  const events=[];
  const log=(event,at,actorKind='artificial')=>events.push({...event,at:iso(at),actorKind,scope:'local-synthetic-only',realExecution:'not-executed'});
  for(const candidate of fixture.candidates.filter(a=>!plan.includes(a)))log({type:'candidate-excluded',candidate,reason:disposition(candidate)==='local-synthetic'?'operation-outside-sandbox-mandate':disposition(candidate)},start);
  function time(){
    const t=readClock(clock);
    if(!validTime(t)||t<lastTime)return null;
    lastTime=t;return t;
  }
  function finish(next,why,at,actorKind='artificial'){
    status=next;reason=why;
    log({type:'session-closed',status,reason},at,actorKind);
  }
  function snapshot(){
    return clone({protocol:EXECUTOR_ADAPTIVE_PROTOCOL,caseId,targetRef,revision,status,reason,attempts,selected,state,events,
      mandate:{origin:'local-human-gesture',identityVerified:false,targetRef,allowedOperations:scope,maxAttempts,issuedAt:iso(start),expiresAt:iso(expires),costEUR:0},
      realExecutorEnabled:false,realExecution:'not-executed',executionScope:'local-synthetic-only',canonical:false,humanDecision:null});
  }
  function guard(input,expectedStatus){
    if(busy)return reject('transition-in-progress');
    if(status!==expectedStatus)return reject('session-not-'+expectedStatus);
    if(input?.targetRef!==targetRef)return reject('target-outside-sandbox-mandate');
    if(input?.expectedRevision!==revision)return reject('stale-or-replayed-revision');
    return null;
  }
  function step(input){
    const denied=guard(input,'active');if(denied)return denied;
    busy=true;
    try{
    const at=time();revision++;
    if(at===null){finish('quiet','invalid-or-regressive-clock',lastTime);return snapshot()}
    if(at>=expires){finish('quiet','mandate-expired',at);return snapshot()}
    if(attempts>=maxAttempts&&attempts<plan.length){finish('quiet','attempt-budget-exhausted',at);return snapshot()}
    if(attempts>=plan.length){
      const evidence=verify(state);
      const atBoundary=evidence.status==='pass'&&boundaries.length>0;
      finish(atBoundary?'awaiting-human':'quiet',evidence.status==='unknown'?'insufficient-evidence':atBoundary?'external-effect-requires-separate-human-decision':'alternatives-exhausted',at);
      return snapshot();
    }
    const candidate=plan[attempts++],before=clone(state);
    // Execute the selected operation on an isolated working copy. Verify it
    // independently and check the mandate again before retaining any mutation.
    const trial=actions[candidate].apply(clone(before)),evidence=verify(trial);
    const checkedAt=time(),expired=checkedAt===null||checkedAt>=expires;
    if(evidence.status==='pass'&&!expired){
      state=trial;selected=candidate;committedBefore=before;
      log({type:'candidate-executed',candidate,before,trial:clone(trial),after:clone(state),evidence,outcome:'accepted-synthetic-effect',restored:false},checkedAt);
      finish('resolved','verified-synthetic-effect',checkedAt);
    }else{
      state=before;
      log({type:'candidate-executed',candidate,before,trial:clone(trial),after:clone(state),evidence,outcome:'retrodansa',restored:JSON.stringify(state)===JSON.stringify(before)},checkedAt??lastTime);
      if(expired)finish('quiet',checkedAt===null?'invalid-or-regressive-clock':'mandate-expired-before-commit',checkedAt??lastTime);
      else if(evidence.status==='unknown')finish('quiet','insufficient-evidence',checkedAt);
      else if(attempts>=maxAttempts&&attempts<plan.length)finish('quiet','attempt-budget-exhausted',checkedAt);
      else if(attempts>=plan.length)finish('quiet','alternatives-exhausted',checkedAt);
    }
    return snapshot();
    }finally{busy=false}
  }
  function run(input){
    const denied=guard(input,'active');if(denied)return denied;
    while(status==='active')step({targetRef,expectedRevision:revision});
    return snapshot();
  }
  function revoke(input){
    if(input?.actorKind!=='human')return reject('human-revocation-required');
    const denied=guard(input,'active');if(denied)return denied;
    busy=true;
    try{revision++;finish('revoked','local-human-revocation',time()??lastTime,'local-human-gesture');return snapshot()}finally{busy=false}
  }
  // An exact local reversal is allowed after expiry; it cannot re-open the mandate.
  function rollback(input){
    if(input?.actorKind!=='human')return reject('human-rollback-required');
    const denied=guard(input,'resolved');if(denied)return denied;
    busy=true;
    try{
    const before=clone(state);state=clone(committedBefore);const at=time()??lastTime;revision++;
    log({type:'local-rollback',candidate:selected,before,after:clone(state),restored:JSON.stringify(state)===JSON.stringify(fixture.initial)},at,'local-human-gesture');
    finish('rolled-back','local-human-rollback',at,'local-human-gesture');
    return snapshot();
    }finally{busy=false}
  }
  return {accepted:true,session:Object.freeze({snapshot,step,run,revoke,rollback})};
}
