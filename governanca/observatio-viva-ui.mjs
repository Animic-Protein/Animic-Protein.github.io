import {observeHistoricalEvidence} from './observatio-viva.mjs';
import {observations} from './probatio-autonomiae/PA-03-observations.mjs';
const reasons={
 'browser-wait-timeout':'NECESSITAT DETECTADA · espera del test exhaurida',
 'browser-assertion-failed':'NECESSITAT DETECTADA · asserció del navegador fallida',
 'observed-step-passed':'NO-NEED · pas observat superat'
};
const checks={'inspect-wait-condition':'Examinar la condició d’espera al test històric (lectura local).','inspect-asserted-state':'Examinar l’estat esperat i el missatge de l’assercció (lectura local).'};
export function mountObservatio(root,{catalog=observations,onObservation=()=>{},onReset=()=>{}}={}){
 const select=root.querySelector('[data-observatio-case]'),status=root.querySelector('[data-observatio-status]'),detail=root.querySelector('[data-observatio-detail]'),trace=root.querySelector('[data-observatio-trace]'),sourceLink=root.querySelector('[data-observatio-link]'),clear=root.querySelector('[data-observatio-clear]');
 let generation=0;
 for(const [index,entry] of catalog.entries()){
  const e=entry.evidence;const option=document.createElement('option');option.value=String(index);
  option.textContent='GitHub Actions · '+e.runId+' · '+e.jobName;select.append(option);
 }
 const reset=()=>{
  generation++;status.textContent='Sense observació activa.';detail.textContent='';trace.textContent='{}';
  sourceLink.hidden=true;sourceLink.removeAttribute('href');clear.disabled=true;onReset();
 };
 async function observe(){
  const raw=select.value;reset();
  if(raw==='')return;
  const entry=catalog[Number(raw)];if(!entry)return;
  const token=generation;status.textContent='Verificant la integritat del fragment…';clear.disabled=false;
  const result=await observeHistoricalEvidence(entry);
  if(token!==generation)return;
  status.textContent=reasons[result.reason]||'QUIES · evidència insuficient o discrepant';
  detail.textContent=[result.hypothesis,checks[result.localCheck],result.status==='no-need'?'Només acredita el pas històric observat; no l’estat actual.':'No s’ha executat cap reparació.'].filter(Boolean).join(' ');
  trace.textContent=JSON.stringify(result,null,2);
  if(result.provenance){
   const {runId,jobId}=result.provenance;
   sourceLink.href='https://github.com/Animic-Protein/Animic-Protein.github.io/actions/runs/'+runId+'/job/'+jobId;sourceLink.hidden=false;
  }
  onObservation(result);
 }
 select.addEventListener('change',()=>void observe());
 clear.addEventListener('click',()=>{select.value='';reset()});
 window.addEventListener('pagehide',()=>{select.value='';reset()});
 reset();if(select.value!=='')select.value='';
}
