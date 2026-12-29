/**
 * MUTATIO MAGNA · CREATURE · 0.7-restauracio.1
 * 2026-12-29 · sandbox exclusivament sintètic.
 * Aquest mòdul no usa les claus canòniques: les seves claus tenen un prefix de fixture.
 */
export const KEYS=Object.freeze({
  fragments:'mutatio07-fixture:codex-creature-fragments-v1',
  arrangements:'mutatio07-fixture:codex-creature-arrangements-v1',
  journal:'mutatio07-fixture:restore-journal-v1'
});
const schema='mutatio-magna.creature-restore-journal/0.1';
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const validId=x=>typeof x==='string'&&x.trim().length>0;
const unique=x=>Array.isArray(x)&&x.every(r=>obj(r)&&validId(r.id))&&new Set(x.map(r=>r.id)).size===x.length;
const clone=x=>JSON.parse(JSON.stringify(x));
const response=(state,extra={})=>({state,synthetic:true,authority:'none',realExecutorEnabled:false,productionModified:false,...extra});
const depts=new Set(['harmonia','melodia','ritme','lyrics','audiovideo','misce']);
const hash=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',typeof b==='string'?new TextEncoder().encode(b):b))].map(x=>x.toString(16).padStart(2,'0')).join('');
const rawPair=storage=>({fragments:storage.getItem(KEYS.fragments),arrangements:storage.getItem(KEYS.arrangements)});
const equalPair=(a,b)=>a.fragments===b.fragments&&a.arrangements===b.arrangements;
const shapePair=p=>obj(p)&&['fragments','arrangements'].every(k=>p[k]===null||typeof p[k]==='string');
const parseRaw=raw=>raw===null?[]:JSON.parse(raw);
function validHistory(r){return Array.isArray(r.events)&&r.events.every(obj)&&
  (r.fixtureRestoreTrail===undefined||Array.isArray(r.fixtureRestoreTrail));}
function validateParents(items){
 const byId=new Map(items.map(x=>[x.id,x]));
 for(const r of items){
  let at=r,seen=new Set();
  while(at?.parentId!=null){
   if(!validId(at.parentId)||seen.has(at.id)||!byId.has(at.parentId))return false;
   seen.add(at.id);at=byId.get(at.parentId);
  }
 }
 return true;
}
async function allocate(items,local,prefix){
 const localIds=new Set(local.map(x=>x.id)),reserved=new Set([...localIds,...items.map(x=>x.id)]),map=new Map();
 for(const x of items){
  if(!localIds.has(x.id)){map.set(x.id,x.id);continue;}
  const stem=prefix+(await hash(JSON.stringify(x))).slice(0,20);
  let id=stem,i=0;while(reserved.has(id))id=stem+'-'+(++i);
  reserved.add(id);map.set(x.id,id);
 }
 return map;
}
async function attachment(file){
 if(file==null)return null;
 if(!obj(file)||typeof file.data!=='string'||!Number.isSafeInteger(file.size)||file.size<0)throw Error('adjunt-incomplet');
 let raw;try{raw=atob(file.data)}catch{throw Error('adjunt-base64-invalid')}
 if(raw.length!==file.size||btoa(raw)!==file.data)throw Error('adjunt-incoherent');
 return {size:raw.length,sha256:await hash(Uint8Array.from(raw,c=>c.charCodeAt(0)))};
}
async function prepare(before,fragmentsExport,arrangementsExport){
 if(!shapePair(before)||fragmentsExport?.format!=='codex-creature-fragments'||fragmentsExport.version!==1||
    arrangementsExport?.format!=='codex-creature-arrangements'||arrangementsExport.version!==1)throw Error('parella-v1-requerida');
 const localF=parseRaw(before.fragments),localA=parseRaw(before.arrangements);
 const f=fragmentsExport.fragments,a=arrangementsExport.arrangements;
 if(![localF,localA,f,a].every(unique))throw Error('identificadors-ambigus');
 if(!f.every(x=>depts.has(x.origin)&&validHistory(x)))throw Error('fragment-invalid');
 if(!a.every(x=>typeof x.title==='string'&&x.title.trim()&&validHistory(x)&&unique(x.variants)))throw Error('arranjament-invalid');
 if(!validateParents(f)||!validateParents(a))throw Error('genealogia-incompleta-o-ciclica');
 const fm=await allocate(f,localF,'CC-RESTORE-'),am=await allocate(a,localA,'CCA-RESTORE-');
 const fb=new Map(f.map(x=>[x.id,x])),newF=[],newA=[];
 for(const x of f){
  const copy=clone(x),oldId=x.id;
  copy.id=fm.get(oldId);
  if(x.parentId!=null)copy.parentId=fm.get(x.parentId);
  const historical=[];
  for(const [index,event] of x.events.entries())if(event.parentId!=null){
   if(!fm.has(event.parentId))throw Error('referencia-historica-ambigua');
   historical.push({eventIndex:index,originalId:event.parentId,restoredId:fm.get(event.parentId)});
  }
  copy.fixtureRestoreTrail=[...(copy.fixtureRestoreTrail??[]),{
   originalId:oldId,restoredId:copy.id,originalParentId:x.parentId??null,
   restoredParentId:copy.parentId??null,sourceSha256:await hash(JSON.stringify(x)),
   historicalParentRefs:historical,attachment:await attachment(x.file)
  }];
  newF.push(copy);
 }
 for(const x of a){
  const copy=clone(x),oldId=x.id,ref=x.sourceFragment;
  copy.id=am.get(oldId);
  if(x.parentId!=null)copy.parentId=am.get(x.parentId);
  if(ref!=null){
   const source=fb.get(ref?.id);
   if(!obj(ref)||!source||['title','origin','version'].some(k=>!Object.hasOwn(ref,k)||ref[k]!==source[k]))
    throw Error('font-absent-o-fotografia-diferent');
   copy.sourceFragment.id=fm.get(ref.id);
  }
  const variants=new Set(x.variants.map(v=>v.id));
  const historical=[];
  for(const [index,event] of x.events.entries()){
   if(event.variantId!=null&&!variants.has(event.variantId))throw Error('variant-historica-ambigua');
   if(event.parentId!=null){
    if(!am.has(event.parentId))throw Error('referencia-historica-ambigua');
    historical.push({eventIndex:index,originalId:event.parentId,restoredId:am.get(event.parentId)});
   }
  }
  copy.fixtureRestoreTrail=[...(copy.fixtureRestoreTrail??[]),{
   originalId:oldId,restoredId:copy.id,originalParentId:x.parentId??null,
   restoredParentId:copy.parentId??null,originalSourceId:ref?.id??null,
   restoredSourceId:copy.sourceFragment?.id??null,sourceSha256:await hash(JSON.stringify(x)),
   historicalParentRefs:historical
  }];
  newA.push(copy);
 }
 return {
  after:{fragments:JSON.stringify([...localF,...newF]),arrangements:JSON.stringify([...localA,...newA])},
  mapping:{fragments:[...fm],arrangements:[...am]}
 };
}
function setRaw(storage,key,value){if(value===null)storage.removeItem(key);else storage.setItem(key,value);}
function readJournal(storage){
 const raw=storage.getItem(KEYS.journal);
 if(raw===null)return null;
 const j=JSON.parse(raw);
 if(!obj(j)||j.schema!==schema||!['prepared','committed'].includes(j.phase)||!shapePair(j.before)||!shapePair(j.after))throw Error('journal-invalid');
 // Never restore data that cannot be parsed into record arrays.
 if(![j.before.fragments,j.before.arrangements,j.after.fragments,j.after.arrangements].map(parseRaw).every(unique))
  throw Error('journal-invalid');
 return j;
}
/** Read gate for the fixture only. An unresolved journal forbids presenting a mixed pair. */
export function readFixture(storage){
 try{
  if(readJournal(storage)!==null)return response('quies-journal');
  const raw=rawPair(storage),fragments=parseRaw(raw.fragments),arrangements=parseRaw(raw.arrangements);
  if(![fragments,arrangements].every(unique))return response('quies-invalid');
  return response('readable',{fragments,arrangements});
 }catch{return response('quies-unreadable')}
}
/** Deterministic recovery. Does not overwrite an unexpected external edit. */
export function recuperaFixture(storage){
 try{
  const j=readJournal(storage);
  if(j===null)return response('no-journal');
  const now=rawPair(storage);
  if(j.phase==='committed'){
   if(!equalPair(now,j.after))return response('quies-conflict');
   storage.removeItem(KEYS.journal);
   return response('committed-recovered');
  }
  if(!['fragments','arrangements'].every(k=>now[k]===j.before[k]||now[k]===j.after[k]))return response('quies-conflict');
  // Return old arrangements first, then fragments. Exact bytes or exact key absence.
  if(now.arrangements!==j.before.arrangements)setRaw(storage,KEYS.arrangements,j.before.arrangements);
  if(now.fragments!==j.before.fragments)setRaw(storage,KEYS.fragments,j.before.fragments);
  if(!equalPair(rawPair(storage),j.before))return response('quies-return-incomplete');
  storage.removeItem(KEYS.journal);
  return response('rolled-back');
 }catch{return response('quies-recovery-required')}
}
/**
 * One writer assumption. All reads during a fixture transaction must use readFixture().
 * interruptAt simulates interruption after a durable localStorage operation; it is not an OS crash.
 */
export async function restauraFixture(storage,{fragmentsExport,arrangementsExport,syntheticApproval=false,interruptAt=null}={}){
 if(syntheticApproval!==true)return response('quies-no-fixture-approval');
 let before,plan;
 try{
  if(readJournal(storage)!==null)return response('quies-journal');
  before=rawPair(storage);
  plan=await prepare(before,fragmentsExport,arrangementsExport);
  if(readJournal(storage)!==null||!equalPair(rawPair(storage),before))return response('quies-state-changed');
 }catch(e){return response('quies-preparation',{reason:String(e.message||e)})}
 const prepared={schema,phase:'prepared',before,after:plan.after};
 let started=false;
 try{
  storage.setItem(KEYS.journal,JSON.stringify(prepared));started=true;
  if(interruptAt==='prepared')return response('interrupted');
  setRaw(storage,KEYS.fragments,plan.after.fragments);
  if(interruptAt==='fragments')return response('interrupted');
  setRaw(storage,KEYS.arrangements,plan.after.arrangements);
  if(interruptAt==='arrangements')return response('interrupted');
  if(!equalPair(rawPair(storage),plan.after))throw Error('write-verification-failed');
  storage.setItem(KEYS.journal,JSON.stringify({...prepared,phase:'committed'}));
  if(interruptAt==='committed')return response('interrupted');
  storage.removeItem(KEYS.journal);
  return response('committed',{mapping:plan.mapping});
 }catch(e){
  if(!started)return response('quies-journal-write-failed',{reason:String(e.message||e)});
  const recovery=recuperaFixture(storage);
  if(recovery.state==='rolled-back')return response('rolled-back',{reason:String(e.message||e)});
  if(recovery.state==='committed-recovered')return response('committed',{mapping:plan.mapping});
  return response('quies-recovery-required',{reason:String(e.message||e),recovery:recovery.state});
 }
}
