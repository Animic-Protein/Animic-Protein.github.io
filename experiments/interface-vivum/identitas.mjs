const choices=new Set(['acknowledge','reject','defer','request-evidence']);
export function observation(v){
 if(!v||v.scope!=='synthetic-staging-only'||!/^SIM-HD210-[A-Z]$/.test(v.mandate_id)||!['QUIES','CLOSED','REOBSERVE'].includes(v.interpretation)||typeof v.suggested_impulse!=='string'||!Number.isFinite(Date.parse(v.observed_at))||v.authorization_granted!==false||v.execution_requested!==false||v.human_decision!==null)throw Error('QUIES: invalid evidence');
 return Object.freeze({mandateId:v.mandate_id,interpretation:v.interpretation,observedAt:v.observed_at,evidenceSeq:v.last_event_seq??null,suggestedImpulse:v.suggested_impulse,authorizationGranted:false,executionRequested:false,humanDecision:null});
}
export function responseDraft(obs,choice){
 if(!obs||!choices.has(choice)||obs.authorizationGranted!==false||obs.executionRequested!==false||obs.humanDecision!==null)throw Error('QUIES: invalid response');
 return {mandateId:obs.mandateId,observedAt:obs.observedAt,evidenceSeq:obs.evidenceSeq,choice,scope:'synthetic-staging-only',authorizationGranted:false,executionRequested:false,humanDecision:null};
}
// Local readiness only; never proof of identity.
export function gate(session,now=Date.now()){
 return session?.verifiedByServer===true&&typeof session.subject==='string'&&session.subject.length>0&&session.scope==='synthetic-staging-only'&&Number.isFinite(session.expiresAt)&&session.expiresAt>now?'SERVER_RECHECK_REQUIRED':'QUIES';
}
