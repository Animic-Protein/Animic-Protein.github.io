import {observeVerifiedEvidence} from './observatio-viva-04.mjs';
import {memoryCatalog} from './probatio-autonomiae/PA-03-memory-catalog.mjs';

const REPOSITORY='Animic-Protein/Animic-Protein.github.io';
const statusLabels={need:'NECESSITAT DETECTADA', 'no-need':'NO-NEED', quiet:'QUIES'};
const checkLabels={'inspect-wait-condition':'Examinar la condició d’espera al test històric.', 'inspect-asserted-state':'Examinar l’estat esperat i el missatge de l’assercció.'};
const validRunId=id=>typeof id==='string'&&/^[1-9][0-9]{0,15}$/.test(id)&&Number.isSafeInteger(Number(id));

// This describes a proposed future mandate, not one issued by an authenticated server.
export function prepareReadPilot(runId,now=Date.now()){
  if(!validRunId(runId)||!Number.isFinite(now))return null;
  return {
    schema:'navigator-total-read-pilot-proposal/0.1',
    status:'prepared-not-authorized', repository:REPOSITORY, ref:'main',
    preparedAt:new Date(now).toISOString(), expiresAt:new Date(now+15*60*1000).toISOString(),
    requests:[
      {operation:'repository.read',resource:'.github/workflows/validate.yml'},
      {operation:'workflow.status.read',resource:'actions/runs/'+runId}
    ],
    scope:{readOnly:true,maxRequests:2,lifetimeMinutes:15,resourceBound:true},
    requirements:['authenticated-human','server-issued-mandate','atomic-single-use-ledger','server-side-revocation','authenticated-result'],
    authority:'none',realExecutorEnabled:false,execution:'not-executed',costEUR:0
  };
}

async function loadCases(){
  const collections=await Promise.all(['PA-04-corpus.json','PA-04-holdout.json'].map(async file=>{
    const response=await fetch(new URL('./probatio-autonomiae/'+file,import.meta.url));
    if(!response.ok)throw new Error('catalog unavailable');
    const entries=await response.json();
    if(!Array.isArray(entries))throw new Error('catalog invalid');
    return entries;
  }));
  const cases=[
    ...collections[0].map(c=>({id:'PA04-'+c.id,record:c.record})),
    ...collections[1].map(c=>({id:'RESERVA-'+c.id,record:c.record})),
    ...memoryCatalog.map((record,i)=>({id:'PA03-'+(i+1),record}))
  ];
  if(cases.length!==20||new Set(cases.map(c=>c.id)).size!==20)throw new Error('catalog invalid');
  return cases;
}

export async function mountNavigatorTotal(root){
  const $=s=>root.querySelector(s);
  const select=$('[data-total-case]'),status=$('[data-total-status]'),detail=$('[data-total-detail]'),trace=$('[data-total-trace]'),link=$('[data-total-link]'),clear=$('[data-total-clear]');
  const transfer=$('[data-total-activatio-transfer]'),dispatch=$('[data-total-activatio-link]'),preparedAt=$('[data-total-prepared-at]'),target=$('[data-total-activation-run]');
  const run=$('[data-total-run]'),prepare=$('[data-total-prepare]'),revoke=$('[data-total-revoke]'),pilotStatus=$('[data-total-pilot-status]'),pilotTrace=$('[data-total-pilot-trace]'),download=$('[data-total-export]');
  let generation=0,cases=[],proposal=null;
  const reset=()=>{
    generation++;
    status.textContent='Sense observació activa.';detail.textContent='';trace.textContent='{}';
    link.hidden=true;link.removeAttribute('href');clear.disabled=true;
  };
  select.addEventListener('change',async()=>{
    reset();
    const entry=cases.find(c=>c.id===select.value);
    if(!entry)return;
    const token=generation;
    status.textContent='Verificant l’evidència històrica…';clear.disabled=false;
    const result=await observeVerifiedEvidence(entry.record);
    if(token!==generation)return;
    status.textContent=(statusLabels[result.status]||'QUIES')+' · '+result.reason;
    detail.textContent=[result.hypothesis,checkLabels[result.localCheck],result.status==='no-need'?'Només acredita el pas històric observat; no l’estat actual.':'No s’ha executat cap reparació.','No concedeix autoritat ni modifica MEMORIA EXPERIENTIAE.'].filter(Boolean).join(' ');
    trace.textContent=JSON.stringify(result,null,2);
    if(result.provenance){
      const {runId,jobId}=result.provenance;
      link.href='https://github.com/'+REPOSITORY+'/actions/runs/'+runId+'/job/'+jobId;
      link.hidden=false;
    }
  });
  clear.addEventListener('click',()=>{select.value='';reset();});
  const revokeDraft=(message='Proposta dissolta. No hi ha cap mandat real actiu.')=>{
    proposal=null;pilotTrace.textContent='{}';pilotStatus.textContent=message;
    revoke.disabled=true;download.disabled=true;transfer.hidden=true;preparedAt.value='';target.value='';
  };
  run.addEventListener('input',()=>{
    if(proposal)revokeDraft('La selecció ha canviat: proposta anterior dissolta.');
    prepare.disabled=!validRunId(run.value.trim());
  });
  prepare.addEventListener('click',()=>{
    proposal=prepareReadPilot(run.value.trim());
    if(!proposal){revokeDraft('QUIES · identificador de run no vàlid.');return;}
    pilotTrace.textContent=JSON.stringify(proposal,null,2);
    pilotStatus.textContent='Proposta preparada · sense autorització autenticada ni execució. Caduca: '+proposal.expiresAt;
    target.value=run.value.trim();preparedAt.value=proposal.preparedAt;transfer.hidden=false;
    revoke.disabled=false;download.disabled=false;
  });
  revoke.addEventListener('click',()=>revokeDraft());
  dispatch.addEventListener('click',event=>{
    if(!proposal||Date.now()>=Date.parse(proposal.expiresAt)){event.preventDefault();revokeDraft('QUIES · proposta caducada.');}
  });
  download.addEventListener('click',()=>{
    if(!proposal)return;
    const url=URL.createObjectURL(new Blob([JSON.stringify(proposal,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='navigator-total-mandat-proposat.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  try{
    cases=await loadCases();
    for(const entry of cases){
      const e=entry.record?.evidence;
      if(!e)throw new Error('missing record');
      const option=document.createElement('option');
      option.value=entry.id;option.textContent=entry.id+' · '+e.runId+' · '+e.stepName;
      select.append(option);
    }
    select.disabled=false;reset();
  }catch{
    select.disabled=true;status.textContent='QUIES · catàleg no disponible. No s’ha processat cap evidència.';
  }
}
