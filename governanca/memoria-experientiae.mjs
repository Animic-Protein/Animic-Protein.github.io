import {observeHistoricalEvidence} from './observatio-viva.mjs';
export const MEMORY_KEY='codex-navigator-memoria-experientiae-v1';
export const MEMORY_SCHEMA='memoria-experientiae/0.1';
const MAX=20,MAX_TEXT=8192;
const exact=(object,keys)=>object!==null&&typeof object==='object'&&!Array.isArray(object)&&Object.keys(object).length===keys.length&&keys.every(k=>Object.hasOwn(object,k));
const frame=(status,details={})=>({status,...details,authority:'none',realExecutorEnabled:false,execution:'not-executed',costEUR:0});
const empty=()=>({schema:MEMORY_SCHEMA,entries:[]});
const clone=x=>JSON.parse(JSON.stringify(x));

// Only reference IDs from a bounded, independently reclassified corpus may be retained.
// The persisted document is never a source of diagnoses, commands, or permissions.
export async function createExperienceMemory({catalog,storage}){
 const verified=new Map();
 if(!Array.isArray(catalog)||!catalog.length||catalog.length>MAX)throw Error('catalog-invalid');
 const captured=clone(catalog);
 for(const entry of captured){
  const result=await observeHistoricalEvidence(entry);
  if(!['need','no-need'].includes(result.status)||result.provenance?.sha256!==entry.sha256||verified.has(entry.sha256))throw Error('catalog-invalid-or-duplicate');
  verified.set(entry.sha256,result);
 }
 let armed=false;
 // A deliberately fixed provisional reading lives only in this instance, never in storage.
 let reflection=null,reflectionWithdrawn=false;
 function invalidateReflection(){
  if(reflection){reflection=null;reflectionWithdrawn=true}
 }
 function checkReflection(doc){
  if(reflection&&reflection.references.some(id=>!doc.entries.includes(id)))invalidateReflection();
 }
 function parse(text){
  if(typeof text!=='string'||text.length>MAX_TEXT)throw Error('invalid-memory');
  const obj=JSON.parse(text);
  if(!exact(obj,['schema','entries'])||obj.schema!==MEMORY_SCHEMA||!Array.isArray(obj.entries)||obj.entries.length>MAX||new Set(obj.entries).size!==obj.entries.length||!obj.entries.every(x=>typeof x==='string'&&verified.has(x)))throw Error('invalid-memory');
  return obj;
 }
 function read(){
  let raw;
  try{raw=storage.getItem(MEMORY_KEY)}catch{armed=false;invalidateReflection();return{status:'unavailable'}}
  try{
   const doc=raw===null?empty():parse(raw);
   checkReflection(doc);
   return{status:'valid',doc};
  }catch{armed=false;invalidateReflection();return{status:'invalid'}}
 }
 function write(doc){
  try{
   const value=JSON.stringify(doc);storage.setItem(MEMORY_KEY,value);
   if(storage.getItem(MEMORY_KEY)!==value)throw Error('write-not-confirmed');
   checkReflection(doc);
   return true;
  }catch{armed=false;invalidateReflection();return false}
 }
 function publicEntry(id){
  const r=verified.get(id);
  return{sha256:id,status:r.status,reason:r.reason,provenance:clone(r.provenance),localCheck:r.localCheck??null};
 }
 function snapshot(){
  const state=read();
  if(state.status!=='valid')return frame(state.status,{armed:false,entries:[],count:0});
  return frame('valid',{armed,entries:state.doc.entries.map(publicEntry),count:state.doc.entries.length});
 }
 function arm(){
  if(read().status!=='valid')return frame('cannot-arm');
  armed=true;return frame('armed');
 }
 function disarm(){armed=false;return frame('disarmed')}
 function remember(id){
  if(!armed)return frame('not-armed');
  if(!verified.has(id))return frame('unknown-observation');
  const state=read();if(state.status!=='valid')return frame(state.status);
  if(state.doc.entries.includes(id))return frame('deduplicated');
  if(state.doc.entries.length>=MAX){armed=false;return frame('capacity-reached')}
  const next={schema:MEMORY_SCHEMA,entries:[...state.doc.entries,id]};
  return frame(write(next)?'remembered':'write-failed');
 }
 function recall(id){
  const current=verified.get(id),state=read();
  if(!current||state.status!=='valid')return frame('quiet',{reason:!current?'unknown-observation':state.status,precedents:[]});
  // Exclude the current run. Shared rule ≠ shared cause; no statistical confidence.
  const peers=state.doc.entries.filter(key=>key!==id&&verified.get(key).status===current.status&&verified.get(key).reason===current.reason);
  return frame(peers.length?'precedents':'no-precedent',{reason:current.reason,precedents:peers.map(publicEntry),localCheck:current.localCheck??null,causality:'not-established',scope:'same-diagnostic-family-only'});
 }
 // Read-only, recomputed from verified historical records on every invocation.
 // A named test context is not an identical experiment (commits may differ).
 function interpret(id,state){
  const current=verified.get(id);
  const context='repository-job-step';
  const base={disposition:'quiet',causality:'not-established',contradiction:'not-established',context,check:null,comparisons:[]};
  if(!current||state.status!=='valid')return frame('quiet',{...base,reason:!current?'unknown-observation':state.status});
  const comparisons=[];
  for(const key of state.doc.entries){
   const other=verified.get(key),a=current.provenance,b=other.provenance;
   if(key===id||a.runId===b.runId)continue;
   const sameContext=a.repository===b.repository&&a.jobName===b.jobName&&a.stepName===b.stepName;
   const relation=!sameContext?'different-context':current.status!==other.status?'outcome-contrast':current.reason===other.reason?'same-family':'different-symptom';
   comparisons.push({relation,sameCommit:a.commit===b.commit,entry:publicEntry(key)});
  }
  const comparable=comparisons.filter(item=>item.relation!=='different-context');
  const check=comparable.some(item=>item.relation==='outcome-contrast'||item.relation==='different-symptom')
   ?'review-historical-context':comparable.length?current.localCheck??'review-historical-context':null;
  return frame(comparable.length?'comparison':'quiet',{...base,reason:comparable.length?'historical-comparison':'insufficient-precedents',current:publicEntry(id),comparisons,check});
 }
 function discern(id){return interpret(id,read())}
 // REFLEXIO compares two readings of the same selected observation. A change of
 // suggestion is a revision of a proposal, not proof the old reading was false.
 const basis=result=>JSON.stringify(result.comparisons.filter(c=>c.relation!=='different-context').map(c=>[c.entry.sha256,c.relation]).sort((a,b)=>a[0].localeCompare(b[0])));
 const summary=result=>({status:result.status,check:result.check,comparableCount:result.comparisons.filter(c=>c.relation!=='different-context').length});
 const reflectionFrame=(status,details={})=>frame(status,{...details,disposition:'quiet',causality:'not-established',contradiction:'not-established',judgmentError:'not-established'});
 function reflectionState(id){
  const state=read(),valid=state.status==='valid',known=verified.has(id);
  const same=valid&&!!reflection&&reflection.id===id;
  return reflectionFrame(reflection?'anchored':'idle',{
   reason:!valid?state.status:reflection? (same?'same-observation':'different-observation'):reflectionWithdrawn?'basis-withdrawn':'no-anchor',
   canAnchor:valid&&known,canReview:!!same,canRelease:!!reflection||reflectionWithdrawn
  });
 }
 function anchorReflection(id){
  const state=read();
  if(state.status!=='valid'||!verified.has(id))return reflectionFrame('quiet',{reason:state.status!=='valid'?state.status:'unknown-observation'});
  const result=interpret(id,state);
  reflection={id,references:[...state.doc.entries],basis:basis(result),summary:summary(result)};
  reflectionWithdrawn=false;
  return reflectionFrame('anchored',{current:clone(reflection.summary)});
 }
 function reviewReflection(id){
  const state=read();
  if(state.status!=='valid'||!reflection||reflection.id!==id)return reflectionFrame('quiet',{reason:state.status!=='valid'?state.status:!reflection?(reflectionWithdrawn?'basis-withdrawn':'no-anchor'):'different-observation'});
  const result=interpret(id,state),current=summary(result),previous=clone(reflection.summary);
  const changed=basis(result)!==reflection.basis;
  const status=previous.check!==current.check?'revised':changed?'expanded':'stable';
  return reflectionFrame(status,{reason:status==='revised'?'proposal-revised':status==='expanded'?'comparable-evidence-expanded':'same-comparable-basis',previous,current});
 }
 function releaseReflection(){
  reflection=null;reflectionWithdrawn=false;
  return reflectionFrame('released');
 }
 function forget(id){
  const state=read();if(state.status!=='valid')return frame(state.status);
  if(!state.doc.entries.includes(id))return frame('not-found');
  const saved=write({schema:MEMORY_SCHEMA,entries:state.doc.entries.filter(key=>key!==id)});
  if(saved)invalidateReflection();
  return frame(saved?'forgotten':'write-failed');
 }
 function clear(){
  armed=false;invalidateReflection();
  try{storage.removeItem(MEMORY_KEY);if(storage.getItem(MEMORY_KEY)!==null)throw Error('clear-not-confirmed');return frame('cleared')}
  catch{return frame('clear-failed')}
 }
 function exportMemory(){
  const state=read();
  return state.status==='valid'?frame('exportable',{json:JSON.stringify(state.doc,null,2)}):frame(state.status);
 }
 function restore(text){
  armed=false;
  let next;try{next=parse(text)}catch{return frame('invalid-import')}
  return frame(write(next)?'restored':'write-failed');
 }
 return Object.freeze({snapshot,arm,disarm,remember,recall,discern,reflectionState,anchorReflection,reviewReflection,releaseReflection,forget,clear,exportMemory,restore});
}
