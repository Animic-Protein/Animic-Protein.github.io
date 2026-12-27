import {INITIATIVE_COMMAND,issueInitiative} from './initiative-autonoma.mjs';
import {armInitiative} from './initiative-autodetection.mjs';

// Each organism supplies an exact target and live eligibility. Auto mode only
// samples the foreground page after an explicit local arm gesture.
export function mountInitiative(root,{scope,readTarget,isAllowed=()=>true,readContext=()=>null,labels=()=>({}),onTrace=()=>{}}){
  let session=null,mode=null,timer=null;
  const $=s=>root.querySelector(s),doc=root.ownerDocument,win=doc.defaultView;
  const title=$('[data-initiative-title]'),info=$('[data-initiative-info]'),grant=$('[data-initiative-grant]'),
    run=$('[data-initiative-run]'),revoke=$('[data-initiative-revoke]'),output=$('[data-initiative-output]'),status=$('[data-initiative-status]');
  const auto=doc.createElement('button');auto.type='button';auto.className='secondary';auto.setAttribute('data-initiative-auto','');
  grant.after(auto);
  const automaticInfo=doc.createElement('p');automaticInfo.setAttribute('data-initiative-auto-info','');info.after(automaticInfo);
  const words=()=>({title:'INITIATIVA AUTÒNOMA',info:'Mandat local: 1 operació, 15 min, 0 €. No és SUGGESTIMPULSE ni HUMANDECISSION.',
    grant:'Autoritzar mandat local',run:'Invocar INITIATIVA_AUTONOMA',revoke:'Revocar i dissoldre',idle:'Sense mandat',
    auto:'Autoritzar autodetecció 0.2',autoInfo:'Opció separada: detecta una necessitat local i actua una sola vegada, només amb aquesta pàgina visible. Cap execució real.',...labels()});
  const stopTimer=()=>{if(timer!==null){win.clearInterval(timer);timer=null}};
  const invalidate=reason=>session?.invalidate({actorKind:'artificial',reason});
  function refresh(){
    const l=words();title.textContent=l.title;info.textContent=l.info;grant.textContent=l.grant;run.textContent=l.run;revoke.textContent=l.revoke;
    auto.textContent=l.auto;automaticInfo.textContent=l.autoInfo;
    let trace=session?.snapshot();
    if(trace?.status==='active'){
      const reason=mode==='auto'&&doc.visibilityState!=='visible'?'page-hidden':
        !isAllowed()?'eligibility-lost':trace.mandate.target!==readTarget()?'target-changed':
        Date.now()>=trace.mandate.expiresAt?'mandate-expired':null;
      if(reason){invalidate(reason);trace=session.snapshot()}
    }
    const active=trace?.status==='active';
    if(!active)stopTimer();
    grant.disabled=!isAllowed()||active;auto.disabled=!isAllowed()||active||doc.visibilityState!=='visible';
    run.disabled=!active||mode!=='manual'||!isAllowed();revoke.disabled=!session;
    status.textContent=trace?trace.status.toUpperCase()+(trace.autodetection?' · '+trace.autodetection.status:''):l.idle;
    output.textContent=trace?JSON.stringify(trace,null,2):l.idle;onTrace(trace??null);
  }
  grant.addEventListener('click',()=>{
    if(!isAllowed()||session?.snapshot().status==='active')return;
    const issued=issueInitiative({actorKind:'human',scope,target:readTarget()});
    if(issued.accepted){session=issued.session;mode='manual'}
    refresh();
  });
  auto.addEventListener('click',()=>{
    if(!isAllowed()||doc.visibilityState!=='visible'||session?.snapshot().status==='active')return;
    const issued=armInitiative({actorKind:'human',scope,target:readTarget()});
    if(issued.accepted){
      session=issued.session;mode='auto';stopTimer();
      // Never run as part of the grant gesture. The local observer examines
      // eligibility, scope and read-only state on its next foreground tick.
      timer=win.setInterval(()=>{
        if(doc.visibilityState!=='visible'){invalidate('page-hidden');return refresh()}
        try{session.observe({target:readTarget(),eligible:isAllowed(),context:readContext()})}
        catch{invalidate('observation-error')}
        refresh();
      },600);
    }
    refresh();
  });
  run.addEventListener('click',()=>{
    if(!session||mode!=='manual'||!isAllowed())return refresh();
    session.run({command:INITIATIVE_COMMAND,actorKind:'artificial',scope,target:readTarget(),expectedRevision:session.snapshot().revision});
    refresh();
  });
  function clear(){stopTimer();if(session?.snapshot().status==='active')session.revoke({actorKind:'human'});session=null;mode=null;refresh()}
  revoke.addEventListener('click',clear);
  doc.addEventListener('visibilitychange',refresh);
  win.addEventListener('pagehide',()=>{if(mode==='auto'&&session?.snapshot().status==='active')invalidate('page-hidden');stopTimer()});
  refresh();
  return Object.freeze({refresh,clear,snapshot:()=>session?.snapshot()??null});
}
