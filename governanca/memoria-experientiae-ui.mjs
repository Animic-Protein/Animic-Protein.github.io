import {createExperienceMemory,MEMORY_KEY} from './memoria-experientiae.mjs';
const statusLabels={
 'armed':'Memòria armada durant aquesta pestanya. Les observacions vàlides noves es desaran localment.',
 'disarmed':'Memòria desarmada; els precedents conservats es poden consultar.',
 'remembered':'Experiència nova conservada.',
 'deduplicated':'Experiència ja conservada; no s’ha duplicat.',
 'not-armed':'Lectura sense desar: decideix si vols armar la memòria.',
 'cannot-arm':'No s’ha pogut armar: comprova la disponibilitat de la memòria.',
 'unknown-observation':'Observació no admesa; no s’ha desat.',
 'forgotten':'Experiència oblidada.',
 'cleared':'Memòria local dissolta i desarmada.',
 'restored':'Memòria substituïda amb referències validades i desarmada.',
 'invalid-import':'Importació refusada: fitxer malmès o referències desconegudes.',
 'write-failed':'No s’ha pogut confirmar l’escriptura; memòria desarmada.',
 'clear-failed':'No s’ha pogut confirmar la dissolució.',
 'unavailable':'Emmagatzematge no disponible; no s’ha desat res.',
 'invalid':'Memòria local invàlida; restaura un fitxer vàlid o dissol-la.',
 'capacity-reached':'Límit de memòria assolit; no s’ha perdut cap entrada.'
};
export function mountMemoria(root,catalog){
 const $=s=>root.querySelector('[data-memoria-'+s+']');
 const status=$('status'),count=$('count'),list=$('list'),recall=$('recall'),arm=$('arm'),disarm=$('disarm'),clear=$('clear'),forget=$('forget'),exportButton=$('export'),file=$('file'),restore=$('restore');
 const discern=$('discern'),comparisonList=$('comparisons'),comparisonCheck=$('check');
 const reflectionStatus=$('reflection-status'),reflectionAnchor=$('reflection-anchor'),reflectionReview=$('reflection-review'),reflectionRelease=$('reflection-release'),reflectionDetail=$('reflection-detail');
 const reflectionReady=!!(reflectionStatus&&reflectionAnchor&&reflectionReview&&reflectionRelease&&reflectionDetail);
 const relationLabels={'same-family':'Mateixa família diagnòstica','different-symptom':'Símptoma diferent','outcome-contrast':'Contrast èxit/fallada','different-context':'Context diferent; no comparable'};
 const checkLabels={'inspect-wait-condition':'Examinar la condició d’espera del test històric (lectura).','inspect-asserted-state':'Examinar l’estat esperat de l’assercció (lectura).','review-historical-context':'Comparar els fragments i les revisions dels tests històrics (lectura).'};
 let memory=null,selected=null,restoreEpoch=0;
 const setStatus=code=>{status.textContent=statusLabels[code]??code};
 const formatEntry=e=>'GitHub '+e.provenance.runId+' · '+e.reason+' · '+e.provenance.commit.slice(0,8);
 const describeReading=r=>r.comparableCount+' precedents comparables · '+(r.check?checkLabels[r.check]:'cap comprovació proposada');
 function renderReflection(action){
  if(!reflectionReady)return;
  reflectionDetail.textContent='';
  const supported=['reflectionState','anchorReflection','reviewReflection','releaseReflection'].every(key=>typeof memory[key]==='function');
  if(!supported){
   reflectionStatus.textContent='QUIES · versió no sincronitzada; recarrega quan tinguis connexió.';
   reflectionAnchor.disabled=reflectionReview.disabled=reflectionRelease.disabled=true;
   root.dataset.reflectionState='quiet';return;
  }
  const state=memory.reflectionState(selected);
  reflectionAnchor.disabled=!state.canAnchor;
  reflectionReview.disabled=!state.canReview;
  reflectionRelease.disabled=!state.canRelease;
  root.dataset.reflectionState=state.reason==='basis-withdrawn'?'withdrawn':['invalid','unavailable'].includes(state.reason)?'quiet':state.status;
  reflectionStatus.textContent=state.reason==='basis-withdrawn'?'QUIES · base retirada; lectura provisional caducada.':state.reason==='invalid'||state.reason==='unavailable'?'QUIES · memòria no verificable.':state.canReview?'Lectura provisional fixada. Pots revisar-la amb la memòria actual.':state.status==='anchored'?'Lectura fixada per a una altra observació; torna-hi per revisar-la.':'Sense lectura provisional fixada.';
  if(action==='anchor'&&state.canReview){
   reflectionStatus.textContent='Lectura provisional fixada només per a aquesta sessió.';
  }else if(action==='review'&&state.canReview){
   const result=memory.reviewReflection(selected);
   root.dataset.reflectionState=result.status;
   if(result.status==='quiet'){reflectionStatus.textContent='QUIES · lectura no revisable.';return}
   reflectionStatus.textContent=result.status==='revised'?'RECTIFICACIÓ PROPOSADA · la comprovació suggerida ha canviat.':result.status==='expanded'?'EVIDÈNCIA AMPLIADA · la proposta no canvia.':'ESTABLE · la base comparable no ha canviat.';
   reflectionDetail.textContent='Lectura anterior: '+describeReading(result.previous)+'. Lectura actual: '+describeReading(result.current)+'. No es demostra un error anterior ni una causa comuna; res executat.';
  }
 }
 function render(reflectionAction=null){
  if(!memory)return;
  const state=memory.snapshot(),valid=state.status==='valid';
  list.replaceChildren();
  count.textContent=valid?state.count+' experiències conservades · '+(state.armed?'ARMADA':'DESARMADA'):'Memòria no disponible o invàlida.';
  for(const entry of state.entries){const li=document.createElement('li');li.textContent=formatEntry(entry);list.append(li)}
  arm.disabled=!valid||state.armed;disarm.disabled=!state.armed;
  forget.disabled=!valid||!state.entries.some(e=>e.sha256===selected);
  clear.disabled=state.status==='unavailable';exportButton.disabled=!valid;
  file.disabled=state.status==='unavailable';restore.disabled=!file.files?.length||file.disabled;
  if(!valid)setStatus(state.status);
  const related=selected?memory.recall(selected):null;
  recall.textContent=!related?'Selecciona una observació per recuperar precedents.':related.status==='precedents'?'Precedents comparables: '+related.precedents.map(formatEntry).join(' | ')+'. Mateixa família diagnòstica, no prova d’una causa comuna.':related.status==='quiet'?'QUIES · no hi ha precedents verificables.':'Cap precedent comparable conservat; no s’infereix cap causa.';
  // A stale HTML/module pair must not break the existing 0.1 memory controls.
  if(discern&&comparisonList&&comparisonCheck){
   const supported=typeof memory.discern==='function';
   const comparison=selected&&supported?memory.discern(selected):null;
   comparisonList.replaceChildren();
   for(const item of comparison?.comparisons??[]){
    const li=document.createElement('li');
    li.textContent=relationLabels[item.relation]+': '+formatEntry(item.entry)+' · '+(item.sameCommit?'mateix commit':'commit diferent');
    comparisonList.append(li);
   }
   discern.textContent=!supported?'QUIES · versió no sincronitzada; recarrega quan tinguis connexió.':!comparison?'Selecciona una observació per contrastar-la amb la memòria.':comparison.status==='comparison'?'QUIES · contrast històric; ni causa ni contradicció demostrades.':'QUIES · evidència comparable insuficient.';
   comparisonCheck.textContent=comparison?.check?'Comprovació proposada, no executada: '+checkLabels[comparison.check]:'Cap comprovació proposada.';
   root.dataset.discernimentState=supported?comparison?.status??'idle':'quiet';
   root.dataset.discernimentCount=String(comparison?.comparisons.filter(item=>item.relation!=='different-context').length??0);
  }
  renderReflection(reflectionAction);
  root.dataset.memoryState=state.armed?'armed':'disarmed';root.dataset.memoryCount=String(state.count);root.dataset.memoryPrecedents=String(related?.precedents.length??0);
 }
 function perform(fn){if(!memory)return;setStatus(fn().status);render()}
 arm.addEventListener('click',()=>perform(()=>memory.arm()));
 disarm.addEventListener('click',()=>perform(()=>memory.disarm()));
 if(reflectionReady){
  reflectionAnchor.addEventListener('click',()=>{if(memory?.anchorReflection){memory.anchorReflection(selected);render('anchor')}});
  reflectionReview.addEventListener('click',()=>render('review'));
  reflectionRelease.addEventListener('click',()=>{memory?.releaseReflection?.();render()});
 }
 forget.addEventListener('click',()=>perform(()=>memory.forget(selected)));
 clear.addEventListener('click',()=>{restoreEpoch++;file.value='';perform(()=>memory.clear())});
 exportButton.addEventListener('click',()=>{
  const r=memory?.exportMemory();if(r?.status!=='exportable')return;
  const url=URL.createObjectURL(new Blob([r.json],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='memoria-experientiae-0.1.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),500);
 });
 file.addEventListener('change',()=>{restoreEpoch++;render()});
 restore.addEventListener('click',async()=>{
  const chosen=file.files?.[0];if(!memory||!chosen)return;
  const token=++restoreEpoch;memory.disarm();render();
  if(chosen.size>8192){setStatus('invalid-import');return}
  try{
   const text=await chosen.text();
   if(token!==restoreEpoch)return;
   file.value='';perform(()=>memory.restore(text));
  }catch{if(token===restoreEpoch)setStatus('invalid-import')}
 });
 window.addEventListener('storage',e=>{if(e.key===MEMORY_KEY||e.key===null){if(e.newValue===null)memory?.disarm();render()}});
 window.addEventListener('pagehide',()=>{restoreEpoch++;memory?.disarm();memory?.releaseReflection?.();selected=null;file.value='';render()});
 // Access to localStorage itself can throw. The observation panel remains usable.
 let storage;try{storage=window.localStorage}catch{}
 createExperienceMemory({catalog,storage}).then(instance=>{
  memory=instance;setStatus('disarmed');render();
 }).catch(()=>{status.textContent='QUIES · el catàleg no s’ha pogut verificar. Memòria desactivada.'});
 return{
  reset(){selected=null;render()},
  observe(result){
   const id=result.provenance?.sha256;
   if(!['need','no-need'].includes(result.status)||!id)return;
   selected=id;if(memory)perform(()=>memory.remember(id));
  }
 };
}
