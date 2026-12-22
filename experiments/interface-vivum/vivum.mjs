// INTERFACE VIVUM: local rehearsal only, no network or authority.
export const cases=Object.freeze([
['A','REOBSERVE',1,'observe-only','defer'],
['B','CLOSED',2,'preserve-terminal-record','acknowledge'],
['C','CLOSED',null,'preserve-expired-record',null],
['D','CLOSED',4,'preserve-terminal-record','acknowledge'],
['E','QUIES',7,'reconcile-outcome-with-independent-evidence','request-evidence'],
['F','CLOSED',10,'preserve-terminal-record','acknowledge']
].map(([id,interpretation,evidenceSeq,suggestedImpulse,priorSyntheticResponse])=>Object.freeze({id:'SIM-HD210-'+id,interpretation,evidenceSeq,suggestedImpulse,priorSyntheticResponse})));
export const snapshotAt='2026-12-22T02:57:03.11805Z';
export const key='interface-vivum-0.1-local';
const choices=new Set(['acknowledge','reject','defer','request-evidence']);
export function record(history,id,choice,at=new Date().toISOString()){
 if(!cases.some(c=>c.id===id)||!choices.has(choice)||!Number.isFinite(Date.parse(at)))throw Error('Resposta no vàlida');
 return [...history,{id,choice,at,actorKind:'local-rehearsal-unverified'}];
}
export function load(raw){
 try{const a=JSON.parse(raw);if(!Array.isArray(a))return [];return a.reduce((h,e)=>record(h,e.id,e.choice,e.at),[])}catch{return []}
}
export function trace(history){
 return {format:'interface-vivum/0.1',scope:'local-rehearsal-only',snapshotAt,observations:cases,history:load(JSON.stringify(history)),authorization_granted:false,execution_requested:false,humanDecision:null};
}
if(typeof document!=='undefined'){
 const $=id=>document.getElementById(id);
 let history=[];try{history=load(localStorage.getItem(key))}catch{}
 for(const c of cases){const o=document.createElement('option');o.value=c.id;o.textContent=c.id;$('case').append(o)}
 const render=()=>{
 const c=cases.find(x=>x.id===$('case').value);
 const last=history.filter(e=>e.id===c.id).at(-1);
 $('evidence').textContent=c.interpretation+' · '+(c.evidenceSeq===null?'Sense esdeveniment associat':'Esdeveniment #'+c.evidenceSeq)+' · Instantània '+snapshotAt;
 $('proposal').textContent=c.suggestedImpulse+' · Resposta sintètica anterior: '+(c.priorSyntheticResponse??'cap');
 $('choice').value=last?.choice??'';
 $('status').textContent=last?'Resposta local: '+last.choice:'Cap resposta local. El silenci no autoritza.';
 $('record').disabled=!$('choice').value;
 };
 $('case').addEventListener('change',render);
 $('choice').addEventListener('change',()=>{$('record').disabled=!$('choice').value});
 $('record').addEventListener('click',()=>{try{const next=record(history,$('case').value,$('choice').value);localStorage.setItem(key,JSON.stringify(next));history=next;render();$('status').textContent='Resposta local conservada; cap autorització.'}catch{$('status').textContent='QUIES: no s’ha pogut conservar la resposta.'}});
 $('export').addEventListener('click',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(trace(history),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='interface-vivum-trace.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
 render();
}
