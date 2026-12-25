import {INITIATIVE_COMMAND,issueInitiative} from './initiative-autonoma.mjs';

// Each organism supplies an exact local target and a live eligibility guard.
// No data is sent anywhere and no command state is restored from storage.
export function mountInitiative(root,{scope,readTarget,isAllowed=()=>true,labels=()=>({}),onTrace=()=>{}}){
  let session=null;
  const $=s=>root.querySelector(s);
  const title=$('[data-initiative-title]'),info=$('[data-initiative-info]'),grant=$('[data-initiative-grant]'),
    run=$('[data-initiative-run]'),revoke=$('[data-initiative-revoke]'),output=$('[data-initiative-output]'),status=$('[data-initiative-status]');
  const words=()=>({title:'INITIATIVA AUTÒNOMA',info:'Mandat local: 1 operació, 15 min, 0 €. No és SUGGESTIMPULSE ni HUMANDECISSION.',
    grant:'Autoritzar mandat local',run:'Invocar INITIATIVA_AUTONOMA',revoke:'Revocar i dissoldre',idle:'Sense mandat',...labels()});
  function refresh(){
    const l=words();title.textContent=l.title;info.textContent=l.info;grant.textContent=l.grant;run.textContent=l.run;revoke.textContent=l.revoke;
    let trace=session?.snapshot();
    if(trace?.status==='active'&&(!isAllowed()||trace.mandate.target!==readTarget()||Date.now()>=trace.mandate.expiresAt)){
      session.revoke({actorKind:'human'});trace=session.snapshot();
    }
    const active=trace?.status==='active';
    grant.disabled=!isAllowed()||active;run.disabled=!active||!isAllowed();revoke.disabled=!session;
    status.textContent=trace?trace.status.toUpperCase():l.idle;
    output.textContent=trace?JSON.stringify(trace,null,2):l.idle;onTrace(trace??null);
  }
  grant.addEventListener('click',()=>{
    if(!isAllowed()||session?.snapshot().status==='active')return;
    const issued=issueInitiative({actorKind:'human',scope,target:readTarget()});
    if(issued.accepted)session=issued.session;
    refresh();
  });
  run.addEventListener('click',()=>{
    if(!session||!isAllowed())return refresh();
    session.run({command:INITIATIVE_COMMAND,actorKind:'artificial',scope,target:readTarget(),expectedRevision:session.snapshot().revision});
    refresh();
  });
  function clear(){if(session?.snapshot().status==='active')session.revoke({actorKind:'human'});session=null;refresh()}
  revoke.addEventListener('click',clear);
  refresh();
  return Object.freeze({refresh,clear,snapshot:()=>session?.snapshot()??null});
}
