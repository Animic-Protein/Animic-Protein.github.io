import {KEYS,readFixture,recuperaFixture,restauraFixture} from './restauracio-compacta.mjs';
function ok(value,message='assertion failed'){if(!value)throw Error(message)}
function eq(a,b,message='values differ'){ok(JSON.stringify(a)===JSON.stringify(b),message+': '+JSON.stringify(a)+' != '+JSON.stringify(b))}
const clone=x=>JSON.parse(JSON.stringify(x));
const file=(s)=>({name:'fixture.nam',type:'application/json',size:s.length,data:btoa(s)});
const events=parentId=>parentId?[{type:'received-copy',decision:'human-approved',parentId}]:[{type:'created',decision:'human-supplied'}];
const fragment=(id,title,parentId=null)=>({id,version:1,title,origin:parentId?'melodia':'harmonia',content:'synthetic-'+title,author:'fixture',decision:'draft',...(parentId?{parentId}:{}),events:events(parentId),file:file(title)});
const arrangement=(id,title,f,parentId=null)=>({id,version:2,title,scope:'scene',localOnly:true,canonical:false,reversible:true,decision:'open',...(parentId?{parentId}:{}),
 sourceFragment:{id:f.id,title:f.title,origin:f.origin,version:f.version},departments:['harmonia','melodia'],variants:[{id:'V-'+id,title:'Variant ficticia',decision:'oberta',events:[{type:'human-decision',decision:'oberta'}]}],
 events:[{type:'arrangement-created'},{type:'variant-decision',variantId:'V-'+id,decision:'oberta'}]});
export function fixture(collide=true){
 const root=fragment('F-ROOT','ImportRoot'),child=fragment('F-CHILD','ImportChild',root.id),arr=arrangement('A-ROOT','ImportScene',child),desc=arrangement('A-CHILD','ImportVariant',root,arr.id);
 const localF=fragment(collide?'F-ROOT':'F-LOCAL','LocalRoot'),localA=arrangement(collide?'A-ROOT':'A-LOCAL','LocalScene',localF);
 // Children precede roots to prove graph mapping is independent of import order.
 return {localF:[localF],localA:[localA],fragmentsExport:{format:'codex-creature-fragments',version:1,fragments:[child,root]},arrangementsExport:{format:'codex-creature-arrangements',version:1,arrangements:[desc,arr]}};
}
export function clearFixture(storage){for(const k of Object.values(KEYS))storage.removeItem(k)}
export function seed(storage,f=fixture(),absent=false){
 clearFixture(storage);
 if(!absent){storage.setItem(KEYS.fragments,JSON.stringify(f.localF,null,2));storage.setItem(KEYS.arrangements,JSON.stringify(f.localA,null,2))}
 return f;
}
export function raw(storage){return [storage.getItem(KEYS.fragments),storage.getItem(KEYS.arrangements),storage.getItem(KEYS.journal)]}
function args(f,extra={}){return {fragmentsExport:f.fragmentsExport,arrangementsExport:f.arrangementsExport,syntheticApproval:true,...extra}}
function fault(storage,shouldFail){
 return {getItem:k=>storage.getItem(k),setItem(k,v){if(shouldFail('set',k,v))throw new DOMException('injected fixture write failure','QuotaExceededError');storage.setItem(k,v)},removeItem(k){if(shouldFail('remove',k,null))throw new DOMException('injected fixture cleanup failure','QuotaExceededError');storage.removeItem(k)}};
}
async function checkPair(storage,f,{absent=false,collide=true}={}){
 const r=readFixture(storage);eq(r.state,'readable');const fs=r.fragments,as=r.arrangements;
 const f0=absent?0:f.localF.length,a0=absent?0:f.localA.length;
 eq(fs.slice(0,f0),absent?[]:f.localF,'locals preserved');eq(as.slice(0,a0),absent?[]:f.localA,'local arrangements preserved');
 eq(fs.length,f0+2);eq(as.length,a0+2);
 ok(new Set(fs.map(x=>x.id)).size===fs.length);ok(new Set(as.map(x=>x.id)).size===as.length);
 const root=fs.find(x=>x.title==='ImportRoot'),child=fs.find(x=>x.title==='ImportChild');
 const arr=as.find(x=>x.title==='ImportScene'),desc=as.find(x=>x.title==='ImportVariant');
 eq(child.parentId,root.id,'fragment parent mapped');eq(desc.parentId,arr.id,'arrangement parent mapped');
 eq(arr.sourceFragment.id,child.id,'scene source mapped');eq(desc.sourceFragment.id,root.id,'variant source mapped');
 eq(child.events,f.fragmentsExport.fragments[0].events,'historic events preserved');
 eq(arr.events,f.arrangementsExport.arrangements[1].events,'arrangement history preserved');
 eq(arr.variants,f.arrangementsExport.arrangements[1].variants,'variants and decisions preserved');
 eq(root.file,f.fragmentsExport.fragments[1].file,'attachment bytes preserved');
 const expected=[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('ImportRoot')))].map(x=>x.toString(16).padStart(2,'0')).join('');
 eq(root.fixtureRestoreTrail.at(-1).attachment.sha256,expected,'attachment SHA256');
 eq(child.fixtureRestoreTrail.at(-1).historicalParentRefs,[{eventIndex:0,originalId:'F-ROOT',restoredId:root.id}],'history ID mapping');
 if(collide&&!absent){ok(root.id!=='F-ROOT');ok(arr.id!=='A-ROOT')}
 else{eq(root.id,'F-ROOT');eq(arr.id,'A-ROOT')}
 eq(storage.getItem(KEYS.journal),null);
}
export async function runSuite(storage){
 const report=[];
 const test=async(name,fn)=>{try{clearFixture(storage);await fn();report.push({name,pass:true})}catch(e){report.push({name,pass:false,error:String(e.stack||e)})}};
 await test('sense autorització sintètica no hi ha escriptures',async()=>{const f=seed(storage),b=raw(storage);eq((await restauraFixture(storage,args(f,{syntheticApproval:false}))).state,'quies-no-fixture-approval');eq(raw(storage),b)});
 await test('restauració amb col·lisió, genealogia, variants, decisions, adjunts i locals',async()=>{const f=seed(storage),input=clone(f);eq((await restauraFixture(storage,args(f))).state,'committed');await checkPair(storage,f);eq(f,input)});
 await test('restauració sense col·lisions',async()=>{const f=seed(storage,fixture(false));eq((await restauraFixture(storage,args(f))).state,'committed');await checkPair(storage,f,{collide:false})});
 await test('restauració en magatzems inicialment absents',async()=>{const f=seed(storage,fixture(),true);eq((await restauraFixture(storage,args(f))).state,'committed');await checkPair(storage,f,{absent:true})});
 for(const stage of ['journal','fragments','arrangements','commit']){
  await test('fallada d’escriptura: '+stage,async()=>{
   const f=seed(storage),before=raw(storage);let once=true;
   const bad=fault(storage,(op,key,value)=>{const hit=once&&op==='set'&&(
    stage==='journal'&&key===KEYS.journal&&JSON.parse(value).phase==='prepared'||
    stage==='fragments'&&key===KEYS.fragments||stage==='arrangements'&&key===KEYS.arrangements||
    stage==='commit'&&key===KEYS.journal&&JSON.parse(value).phase==='committed');if(hit)once=false;return hit});
   const result=await restauraFixture(bad,args(f));eq(result.state,stage==='journal'?'quies-journal-write-failed':'rolled-back');eq(raw(storage),before);
  });
 }
 await test('fallada de neteja del diari després de commit',async()=>{
  const f=seed(storage);let once=true;const bad=fault(storage,(op,key)=>{if(once&&op==='remove'&&key===KEYS.journal){once=false;return true}return false});
  eq((await restauraFixture(bad,args(f))).state,'committed');await checkPair(storage,f);
 });
 await test('fallada persistent del retorn: QUIES i recuperació posterior',async()=>{
  const f=seed(storage),before=raw(storage);let failed=false;
  const bad=fault(storage,(op,key)=>{if(op==='set'&&key===KEYS.arrangements){failed=true;return true}return failed&&op==='set'&&key===KEYS.fragments});
  eq((await restauraFixture(bad,args(f))).state,'quies-recovery-required');eq(readFixture(storage).state,'quies-journal');ok(storage.getItem(KEYS.journal)!==null);
  eq((await recuperaFixture(storage)).state,'rolled-back');eq(raw(storage),before);
 });
 await test('fallada amb claus inicialment absents: retorn byte a byte/absència',async()=>{
  const f=seed(storage,fixture(),true),before=raw(storage);let once=true;
  const bad=fault(storage,(op,key)=>{if(once&&op==='set'&&key===KEYS.arrangements){once=false;return true}return false});
  eq((await restauraFixture(bad,args(f))).state,'rolled-back');eq(raw(storage),before);
 });
 for(const stage of ['prepared','fragments','arrangements','committed']){
  await test('interrupció simulada i recuperació: '+stage,async()=>{
   const f=seed(storage),before=raw(storage);
   eq((await restauraFixture(storage,args(f,{interruptAt:stage}))).state,'interrupted');eq(readFixture(storage).state,'quies-journal');
   eq((await restauraFixture(storage,args(f))).state,'quies-journal');
   eq((await recuperaFixture(storage)).state,stage==='committed'?'committed-recovered':'rolled-back');
   if(stage==='committed')await checkPair(storage,f);else eq(raw(storage),before);
  });
 }
 await test('canvi aliè durant journal: QUIES sense sobreescriure',async()=>{
  const f=seed(storage);eq((await restauraFixture(storage,args(f,{interruptAt:'fragments'}))).state,'interrupted');
  storage.setItem(KEYS.fragments,JSON.stringify([{id:'OTHER',title:'Unrelated'}]));const before=raw(storage);
  eq((await recuperaFixture(storage)).state,'quies-conflict');eq(raw(storage),before);eq(readFixture(storage).state,'quies-journal');
 });
 await test('journal malmès: QUIES sense tocar la parella',async()=>{
  seed(storage);storage.setItem(KEYS.journal,'{malmès');const before=raw(storage);eq((await recuperaFixture(storage)).state,'quies-recovery-required');eq(raw(storage),before);
 });
 await test('diari compacte: abans alterat sense coincidir hash',async()=>{
  const f=seed(storage);eq((await restauraFixture(storage,args(f,{interruptAt:'prepared'}))).state,'interrupted');
  const j=JSON.parse(storage.getItem(KEYS.journal));
  const records=JSON.parse(j.before.fragments);records[0].title='Alterat';j.before.fragments=JSON.stringify(records);
  storage.setItem(KEYS.journal,JSON.stringify(j));const before=raw(storage);
  eq((await recuperaFixture(storage)).state,'quies-recovery-required');eq(raw(storage),before);
 });
 await test('diari compacte: canvi aliè durant verificació asíncrona',async()=>{
  const f=seed(storage);eq((await restauraFixture(storage,args(f,{interruptAt:'fragments'}))).state,'interrupted');
  const promise=recuperaFixture(storage);
  storage.setItem(KEYS.arrangements,JSON.stringify([{id:'OTHER',title:'Async edit'}]));const before=raw(storage);
  eq((await promise).state,'quies-conflict');eq(raw(storage),before);
 });
 await test('diari compacte: committed amb un després aliè',async()=>{
  const f=seed(storage);eq((await restauraFixture(storage,args(f,{interruptAt:'committed'}))).state,'interrupted');
  storage.setItem(KEYS.fragments,storage.getItem(KEYS.fragments)+' ');const before=raw(storage);
  eq((await recuperaFixture(storage)).state,'quies-conflict');eq(raw(storage),before);
 });
 await test('diari compacte: esquema anterior no s’interpreta com el nou',async()=>{
  const f=seed(storage);eq((await restauraFixture(storage,args(f,{interruptAt:'prepared'}))).state,'interrupted');
  const j=JSON.parse(storage.getItem(KEYS.journal));j.schema='mutatio-magna.creature-restore-journal/0.1';
  storage.setItem(KEYS.journal,JSON.stringify(j));const before=raw(storage);
  eq((await recuperaFixture(storage)).state,'quies-recovery-required');eq(raw(storage),before);
 });
 const invalid=[
  ['esquema desconegut',f=>f.fragmentsExport.version=2],
  ['duplicat ambigu al paquet',f=>f.fragmentsExport.fragments.push(clone(f.fragmentsExport.fragments[0]))],
  ['genealogia incompleta',f=>f.fragmentsExport.fragments[0].parentId='MISSING'],
  ['genealogia cíclica',f=>f.fragmentsExport.fragments[1].parentId='F-CHILD'],
  ['història amb parentId sense correspondència',f=>f.fragmentsExport.fragments[0].events[0].parentId='MISSING'],
  ['font de l’arranjament absent encara que existent localment',f=>{f.arrangementsExport.arrangements[0].sourceFragment.id='F-ROOT'; f.fragmentsExport.fragments[1].id='F-OTHER'; f.fragmentsExport.fragments[0].parentId='F-OTHER'; f.fragmentsExport.fragments[0].events[0].parentId='F-OTHER'}],
  ['fotografia de font diferent',f=>f.arrangementsExport.arrangements[0].sourceFragment.version=9],
  ['adjunt truncat',f=>f.fragmentsExport.fragments[0].file.size++],
  ['adjunt base64 invàlid',f=>f.fragmentsExport.fragments[0].file.data='?!'],
  ['variant històrica sense correspondència',f=>f.arrangementsExport.arrangements[0].events[1].variantId='MISSING']
 ];
 for(const [name,mutate] of invalid)await test(name,async()=>{const f=seed(storage);mutate(f);const before=raw(storage);eq((await restauraFixture(storage,args(f))).state,'quies-preparation');eq(raw(storage),before)});
 await test('reserva d’identificador generat: una segona col·lisió no sobreescriu',async()=>{
  const f=seed(storage);const result=await restauraFixture(storage,args(f));eq(result.state,'committed');const candidate=result.mapping.fragments.find(([id])=>id==='F-ROOT')[1];
  const second=fixture();second.localF.push(fragment(candidate,'ReservedGeneratedId'));seed(storage,second);const r=await restauraFixture(storage,args(second));eq(r.state,'committed');
  ok(r.mapping.fragments.find(([id])=>id==='F-ROOT')[1]!==candidate);ok(readFixture(storage).fragments.some(x=>x.id===candidate&&x.title==='ReservedGeneratedId'));
 });
 // Scope test: even on real browser Storage, production key names remain untouched.
 await test('claus canòniques no tocades',async()=>{
  const canonical=['codex-creature-fragments-v1','codex-creature-arrangements-v1'];
  const b=canonical.map(k=>storage.getItem(k));const f=seed(storage);
  eq((await restauraFixture(storage,args(f))).state,'committed');eq(canonical.map(k=>storage.getItem(k)),b);
 });
 clearFixture(storage);
 return report;
}
/** Browser driver calls these across a real reload in the same private context. */
export async function prepareReload(storage,stage){
 const f=seed(storage),before=raw(storage),res=await restauraFixture(storage,args(f,{interruptAt:stage}));
 eq(res.state,'interrupted');eq(readFixture(storage).state,'quies-journal');
 return {before,stage};
}
export async function afterReload(storage,token){
 eq(readFixture(storage).state,'quies-journal');
 eq((await recuperaFixture(storage)).state,token.stage==='committed'?'committed-recovered':'rolled-back');
 if(token.stage==='committed')await checkPair(storage,fixture());else eq(raw(storage),token.before);
 clearFixture(storage);return {stage:token.stage,pass:true};
}
