// 0.2: observe locally, admit one already-authorised action, then close.
// No network, durable capability, generated commands or background service.
import {INITIATIVE_COMMAND,issueInitiative} from './initiative-autonoma.mjs';
import {observeExplorationNeed} from './navigator-exploration.mjs';
import {observeAdaptiveNeed} from './executor-adaptive-sandbox.mjs';

export const AUTODETECTION_PROTOCOL='CODEX-INITIATIVA-AUTODETECTION/0.2';
const clone=x=>JSON.parse(JSON.stringify(x));
const denied=reason=>({accepted:false,reason,realExecutorEnabled:false,humanDecision:null});
const seen=(status,reason)=>({status,reason,localOnly:true,suggestedImpulseProduced:false});
export function observeInitiativeNeed({scope,target,context}={}){
  if(scope==='navigator.explore'){
    const o=observeExplorationNeed(target);return seen(o.status,o.reason);
  }
  if(scope==='executor.adapt'){
    const o=observeAdaptiveNeed(target);return seen(o.status,o.reason);
  }
  if(scope==='creature.compare'&&target==='matrix-fictional-fragment'){
    // The adapter passes only an enum, never source text or real fragments.
    if(context==='fictional-fixture-ready')return seen('need','synthetic-comparison-available');
    if(context==='no-fixture')return seen('waiting','awaiting-fictional-fixture');
    if(context==='fictional-fixture-not-ready')return seen('no-need','fixture-not-ready-for-comparison');
    return seen('uncertain','fixture-evidence-not-established');
  }
  if(scope==='dissensus.contrast'){
    if(target==='human-reviewed')return seen('need','human-reported-evidence-review-available');
    if(['not-requested','requested','received-unreviewed'].includes(target))return seen('uncertain','evidence-not-yet-reviewed-by-human');
  }
  return seen('uncertain','scope-or-evidence-not-established');
}

export function armInitiative({actorKind,scope,target,clock=Date.now}={}){
  if(actorKind!=='human')return denied('local-human-mandate-required');
  const issued=issueInitiative({actorKind,scope,target,clock});
  if(!issued.accepted)return issued;
  const child=issued.session,mandate=child.snapshot().mandate;
  let last=mandate.issuedAt,busy=false,observation=null,triggered=false,terminal=null;
  const events=[{type:'autodetection-armed',actorKind:'human',scope,target,at:last}];
  const snapshot=()=>clone({...child.snapshot(),autodetection:{protocol:AUTODETECTION_PROTOCOL,
    status:terminal??'armed',observation,triggered,events,background:false,realExecutorEnabled:false}});
  const stop=(reason,at=last)=>{
    terminal=reason;
    child.invalidate({actorKind:'artificial',reason});
    events.push({type:'autodetection-closed',actorKind:'artificial',reason,at});
    return snapshot();
  };
  function observe(input={}){
    if(busy)return denied('transition-in-progress');
    if(terminal||child.snapshot().status!=='active')return denied('mandate-not-active');
    busy=true;
    try{
      let now;
      try{now=clock()}catch{return stop('invalid-clock')}
      if(!Number.isSafeInteger(now)||now<last||now>8.64e15-900000)return stop('invalid-clock');
      last=now;
      if(now>=mandate.expiresAt)return stop('mandate-expired',now);
      if(input.target!==target)return stop('target-changed',now);
      if(input.eligible!==true)return stop('eligibility-lost',now);
      const next=observeInitiativeNeed({scope,target,context:input.context});
      // At most a waiting observation and a terminal observation are retained.
      if(next.reason!==observation?.reason){
        observation=next;
        events.push({type:'need-observed',actorKind:'artificial',at:now,observation:next});
      }
      if(next.status==='waiting')return snapshot();
      if(next.status!=='need')return stop('observation-'+next.status,now);
      // The exact one-use capability was issued at the human arm gesture.
      // No new mandate or human decision is manufactured here.
      triggered=true;
      const result=child.run({command:INITIATIVE_COMMAND,actorKind:'artificial',scope,target,expectedRevision:0});
      terminal=result.status??'quiet';
      if(!result.status){triggered=false;return stop('observation-error',now)}
      events.push({type:'autodetection-finished',actorKind:'artificial',at:now,outcome:terminal});
      return snapshot();
    }catch{return stop('observation-error')}
    finally{busy=false}
  }
  function invalidate({actorKind,reason}={}){
    if(busy)return denied('transition-in-progress');
    if(actorKind!=='artificial'||terminal||child.snapshot().status!=='active'||
      !['page-hidden','target-changed','eligibility-lost','observation-error','mandate-expired'].includes(reason))
      return denied('invalid-invalidation');
    busy=true;try{return stop(reason)}finally{busy=false}
  }
  function revoke({actorKind}={}){
    if(busy)return denied('transition-in-progress');
    if(actorKind!=='human'||terminal||child.snapshot().status!=='active')return denied('human-active-revocation-required');
    busy=true;
    try{
      const r=child.revoke({actorKind});
      if(r.status!=='revoked')return denied('revocation-failed');
      terminal='revoked';events.push({type:'autodetection-revoked',actorKind:'human',at:last});return snapshot();
    }finally{busy=false}
  }
  // No direct run capability is exposed: only the detector can start the child.
  return {accepted:true,session:Object.freeze({snapshot,observe,revoke,invalidate})};
}
