/** MUTATIO MAGNA 0.9: capacity probe; fixture-only; no imposed quota in browser. */
import * as old from './baseline-0.7.mjs';
import * as compact from './restauracio-compacta.mjs';
import {fixture} from './assaigs.mjs';
const PADDING='mutatio09-fixture:padding';
const OWN=new Set([PADDING,...Object.values(old.KEYS),...Object.values(compact.KEYS)]);
export const CAP=8*1024*1024; // code units, not disk bytes; never exceed one padding value of this size.
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const assert=(ok,message)=>{if(!ok)throw Error(message)};
const isQuota=e=>e?.name==='QuotaExceededError'||e?.name==='NS_ERROR_DOM_QUOTA_REACHED';
const pair=(S,M)=>[S.getItem(M.KEYS.fragments),S.getItem(M.KEYS.arrangements),S.getItem(M.KEYS.journal)];
function clean(S){for(const k of OWN)S.removeItem(k)}
function units(S){let total=0;for(let i=0;i<S.length;i++){const k=S.key(i);const v=S.getItem(k);if(v!==null)total+=k.length+v.length}return total}
function probe(S){
 let lower=0,upper=CAP;
 const put=n=>{
  const before=S.getItem(PADDING);
  try{S.setItem(PADDING,'x'.repeat(n));return true}
  catch(e){if(!isQuota(e))throw e;assert(S.getItem(PADDING)===before,'Quota failure changed previous padding');return false}
 };
 try{
  if(!put(1))return {state:'quota-too-low',lower:0,upper:1};
  if(put(CAP))return {state:'cap-not-reached',lower:CAP,upper:null};
  lower=1;
  while(upper-lower>1024){const mid=Math.floor((lower+upper)/2);if(put(mid))lower=mid;else upper=mid}
  return {state:'bounded',lower,upper,granularityMax:1024};
 }finally{S.removeItem(PADDING)}
}
function payload(n){
 const bytes=new Uint8Array(n);for(let i=0;i<n;i++)bytes[i]=(17+31*i)&255;
 // Avoid large function argument lists; no protected music or real material.
 let raw='';for(let i=0;i<n;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return {name:'fixture.bin',type:'application/octet-stream',size:n,data:btoa(raw)};
}
const data=()=>{const f=fixture();f.localF[0].file=payload(131072);f.fragmentsExport.fragments[1].file=payload(524288);return f};
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
async function trial(S,M,f,pad){
 assert(S.length===0,'origin not empty before trial');
 let peak=0,errors=[],initial=null,before=null;
 const tracked={
  getItem:k=>S.getItem(k),
  setItem(k,v){
   assert(OWN.has(k),'Unexpected write key');
   const previous=S.getItem(k),n=String(v);
   try{S.setItem(k,n);peak=Math.max(peak,units(S))}
   catch(e){errors.push({key:k,error:e.name,quota:isQuota(e),attemptedUnits:units(S)+(previous===null?k.length: -previous.length)+n.length,previousPreserved:S.getItem(k)===previous});throw e}
  },
  removeItem(k){assert(OWN.has(k),'Unexpected removal');S.removeItem(k)}
 };
 try{
  if(pad)tracked.setItem(PADDING,'x'.repeat(pad));
  tracked.setItem(M.KEYS.fragments,JSON.stringify(f.localF,null,2));
  tracked.setItem(M.KEYS.arrangements,JSON.stringify(f.localA,null,2));
  before=pair(S,M);initial=units(S);
  const x=await M.restauraFixture(tracked,{fragmentsExport:f.fragmentsExport,arrangementsExport:f.arrangementsExport,syntheticApproval:true});
  const after=pair(S,M);
  let hash=null;
  if(x.state==='committed'){
   const p=M.readFixture(S),root=p.fragments.find(x=>x.title==='ImportRoot'),child=p.fragments.find(x=>x.title==='ImportChild');
   const a=p.arrangements.find(x=>x.title==='ImportScene'),d=p.arrangements.find(x=>x.title==='ImportVariant');
   assert(p.state==='readable'&&child.parentId===root.id&&d.parentId===a.id&&a.sourceFragment.id===child.id&&d.sourceFragment.id===root.id,'genealogy mismatch');
   assert(equal(root.file,f.fragmentsExport.fragments[1].file)&&equal(root.events,f.fragmentsExport.fragments[1].events)&&equal(a.variants,f.arrangementsExport.arrangements[1].variants),'attachment/history/variant mismatch');
   assert(equal(p.fragments.slice(0,1),f.localF)&&equal(p.arrangements.slice(0,1),f.localA),'local originals changed');
   assert(after[2]===null,'committed journal remains');
   hash=await digest(JSON.stringify(after));
  }else{
   assert(equal(after,before),'failure changed before-image or left a journal');
  }
  assert(errors.every(e=>e.quota&&e.previousPreserved),'non-quota error or non-atomic failed set');
  return {state:x.state,paddingUnits:pad,initialUnits:initial,peakUnits:peak,finalUnits:units(S),errors,sha256:hash};
 }catch(e){if(!before&&isQuota(e))return {state:'setup-quota',paddingUnits:pad,peakUnits:peak,errors};throw e}
 finally{clean(S);assert(S.length===0,'fixture cleanup incomplete or foreign edit')}
}
/** Do not call against a normal app origin. Requires an empty Storage and explicit isolated fixture acknowledgement. */
export async function runQuota(S,{isolated=false,label='unknown'}={}){
 if(!isolated)return {state:'quies-no-isolation',label};
 if(S.length!==0)return {state:'quies-nonempty-origin',label,existingKeys:S.length};
 try{
  const capacity=probe(S);
  if(capacity.state!=='bounded')return {state:'inconclusive',label,capacity,reason:'bounded-quota-not-observed',cleanup:S.length===0};
  const f=data(),A=await trial(S,old,f,0),B=await trial(S,compact,f,0);
  const baseline={full:A,compact:B};
  if(A.state!=='committed'||B.state!=='committed')return {state:'inconclusive',label,capacity,baseline,reason:'fixture-does-not-fit-empty-origin',cleanup:S.length===0};
  assert(A.sha256===B.sha256,'baseline results differ');
  assert(A.peakUnits>B.peakUnits,'compact peak did not improve');
  const gaps=[0.35,0.5,0.65],scenarios=[];
  for(const fraction of gaps){
   const headroom=Math.round(B.peakUnits+fraction*(A.peakUnits-B.peakUnits));
   const pad=Math.max(0,capacity.lower-headroom);
   const full=await trial(S,old,f,pad),reduced=await trial(S,compact,f,pad);
   for(const v of [full,reduced])if(v.state==='committed')assert(v.sha256===A.sha256,'pressure changed output');
   const differentiates=full.state!=='committed'&&full.state!=='setup-quota'&&full.errors.some(e=>e.quota)&&reduced.state==='committed';
   scenarios.push({fraction,paddingUnits:pad,full,compact:reduced,differentiates});
  }
  return {state:scenarios.some(x=>x.differentiates)?'demonstrated':'inconclusive',label,capacity,baseline,scenarios,cleanup:S.length===0};
 }catch(e){return {state:'failed',label,error:String(e.stack||e),cleanup:S.length===0}}
 finally{ // cleanup only the named fixture keys; do not touch unknown keys.
  clean(S);
 }
}
