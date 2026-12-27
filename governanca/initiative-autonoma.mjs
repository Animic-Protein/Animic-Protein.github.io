// INITIATIVA AUTONOMA is a command, not a suggestion or a grant of authority.
import {createExplorationSession,EXPLORATION_CASES} from './navigator-exploration.mjs';

import {createAdaptiveExecutorSandbox,EXECUTOR_ADAPTIVE_CASES} from './executor-adaptive-sandbox.mjs';

export const INITIATIVE_COMMAND='INITIATIVA_AUTONOMA';
export const INITIATIVE_PROTOCOL='CODEX-INITIATIVA-AUTONOMA/0.1';
export const INITIATIVE_SCOPES=Object.freeze(['navigator.explore','executor.adapt','creature.compare','dissensus.contrast']);
const evidenceStates=['not-requested','requested','received-unreviewed','human-reviewed'];
const clone=x=>JSON.parse(JSON.stringify(x));
const denied=reason=>({accepted:false,reason,realExecutorEnabled:false,humanDecision:null});
const validTarget=(scope,target)=>scope==='navigator.explore'?EXPLORATION_CASES.some(x=>x.id===target):
  scope==='executor.adapt'?EXECUTOR_ADAPTIVE_CASES.some(x=>x.id===target):
  scope==='creature.compare'?target==='matrix-fictional-fragment':
  scope==='dissensus.contrast'?evidenceStates.includes(target):false;
const nowValid=x=>Number.isSafeInteger(x)&&x>=0&&x<=8.64e15-900000;

// Explicitly local, non-authenticated, non-transferable one-shot capability.
// The operation catalogue is closed; callers cannot supply handlers or code.
export function issueInitiative({actorKind,scope,target,clock=Date.now}={}) {
  if(actorKind!=='human')return denied('local-human-mandate-required');
  if(!INITIATIVE_SCOPES.includes(scope)||!validTarget(scope,target))return denied('outside-scope');
  if(typeof clock!=='function')return denied('invalid-clock');
  let start;
  try{start=clock()}catch{return denied('invalid-clock')}
  if(!nowValid(start))return denied('invalid-clock');
  const expires=start+900000;
  let engine=null;
  if(scope==='navigator.explore'||scope==='executor.adapt'){
    // Issue the specific existing local mandate now, not when command runs.
    try{
      let initial=true;
      const options={actorKind:'human',caseId:target,clock:()=>{if(initial){initial=false;return start}try{return clock()}catch{return NaN}}};
      const e=scope==='navigator.explore'?createExplorationSession(options):createAdaptiveExecutorSandbox(options);
      if(!e.accepted)return denied(e.reason);
      engine=e.session;
    }catch{return denied('local-engine-unavailable')}
  }
  let status='active',revision=0,result=null,busy=false,last=start;
  const events=[{type:'initiative-mandate-issued',actorKind:'human',at:start,scope,target}];
  const snapshot=()=>clone({protocol:INITIATIVE_PROTOCOL,command:INITIATIVE_COMMAND,
    mandate:{scope,target,issuedAt:start,expiresAt:expires,maxInvocations:1,costEUR:0,identityVerified:false},
    status,revision,result,events,suggestedImpulseProduced:false,humanDecision:null,
    localOnly:true,canonical:false,reversible:true,realExecutorEnabled:false});
  const time=()=>{try{const t=clock();if(!nowValid(t)||t<last)return null;last=t;return t}catch{return null}};
  const close=(next,reason,at)=>{status=next;revision++;events.push({type:'initiative-closed',reason,at,actorKind:'artificial'});};
  function run(request={}) {
    if(busy)return denied('transition-in-progress');
    if(status!=='active')return denied('mandate-not-active');
    if(request.command!==INITIATIVE_COMMAND||request.actorKind!=='artificial')return denied('invalid-command-or-actor');
    if(request.scope!==scope||request.target!==target||request.expectedRevision!==revision)return denied('scope-target-or-revision-mismatch');
    busy=true;
    try{
      const at=time();
      if(at===null||at>=expires){close('quiet',at===null?'invalid-clock':'expired',last);return snapshot()}
      events.push({type:'initiative-started',actorKind:'artificial',at,scope,target});
      let output;
      if(scope==='navigator.explore'){
        output=engine.run();
      }else if(scope==='executor.adapt'){
        const before=engine.snapshot();
        const trial=engine.run({targetRef:before.targetRef,expectedRevision:before.revision});
        // The child API reserves rollback for an actual human gesture.
        // Never manufacture one. The private child is discarded, and the
        // original snapshot is kept unchanged; no mutable child survives.
        const original=JSON.stringify(before.state);
        const restored=clone(before.state);
        const originalVerified=JSON.stringify(restored)===original;
        engine=null;
        if(!originalVerified)throw Error('synthetic-return-not-verified');
        output={status:trial.status,trial,restored:{status:'copy-discarded-original-preserved',
          state:restored,originalVerified,actorKind:'artificial'},realExecution:'not-executed'};
      }else if(scope==='creature.compare'){
        // A bounded actual comparison of generated synthetic textual fragments.
        const original='Pols cobalt A';
        const candidates=['B','C','D'].map(suffix=>{
          const content=original.slice(0,-1)+suffix;
          return {content,changedCharacters:[...original].filter((x,i)=>x!==content[i]).length,
            sameLength:content.length===original.length,reversible:content.slice(0,-1)+'A'===original};
        });
        output={original,candidates,validCount:candidates.filter(x=>x.changedCharacters===1&&x.sameLength&&x.reversible).length,
          status:'comparison-completed',committed:false,selected:null};
      }else{
        output={evidenceStatus:target,independentlyVerified:false,decisionChanged:false,
          humanRejectionOverridden:false,status:target==='human-reviewed'?'contrast-recorded':'quiet'};
      }
      const end=time();
      if(end===null||end>=expires){close('quiet','expired-or-invalid-before-retention',last);return snapshot()}
      result=output;
      const next=output.status==='awaiting-human'?'awaiting-human':
        output.status==='quiet'||output.status==='revoked'?'quiet':'completed';
      close(next,'local-operation-finished',end);
      return snapshot();
    }catch{close('quiet','operation-failed',last);return snapshot()}
    finally{busy=false}
  }
  // Automatic invalidation is deliberately NOT a human revocation.
  // An isolated child is discarded without invoking its human-only rollback API.
  function invalidate({actorKind,reason}={}){
    if(busy)return denied('transition-in-progress');
    if(actorKind!=='artificial'||status!=='active'||![
      'mandate-expired','invalid-clock','target-changed','eligibility-lost','page-hidden',
      'observation-no-need','observation-uncertain','observation-boundary','observation-error'
    ].includes(reason))return denied('invalid-invalidation');
    busy=true;
    try{engine=null;close('quiet',reason,time()??last);return snapshot()}
    finally{busy=false}
  }
  function revoke({actorKind}={}){
    if(busy)return denied('transition-in-progress');
    if(actorKind!=='human'||status!=='active')return denied('human-active-revocation-required');
    busy=true;
    try{if(engine){const e=engine.snapshot();engine.revoke({actorKind:'human',targetRef:e.targetRef,expectedRevision:e.revision})}close('revoked','local-human-revocation',time()??last);return snapshot()}
    finally{busy=false}
  }
  return {accepted:true,session:Object.freeze({snapshot,run,revoke,invalidate})};
}
