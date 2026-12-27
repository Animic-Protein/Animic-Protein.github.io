export const REPO = 'Animic-Protein/Animic-Protein.github.io';
export const SCHEMA = 'observatorium-ap/v1';
export const API = 'https://api.github.com';
export const DAY = 86400000;
export const AREAS = Object.freeze([
  ['navigator','NAVIGATOR'],['creature','Còdex Creature'],['dissensus','DISSENSUS'],
  ['looperum','LOOPERUM'],['t08','T08 · recerca'],['limen','LIMEN'],
  ['kreator','KREATOR RPG'],['harmonia','Harmonia Viva'],['inter-nos','INTER NOS'],
  ['cambra','Cambra Nua'],['cartographia','Cartographia Mutabilis'],['portal','Portal multimèdia'],
  ['archivum','ARCHIVUM'],['compost','COMPOST'],['recordare','RECORDARE / STRATUM'],
  ['frictiones','FRICTIONES'],['ci','Infraestructura CI'],['other','Altres / sense atribució']
].map(([id,label])=>Object.freeze({id,label})));
const prefixRules = [
  ['experiments/dissensus/','dissensus'],['experiments/limen/','limen'],
  ['experiments/kreator-rpg/','kreator'],['kreator1/','kreator'],
  ['experiments/interface-vivum/','navigator'],['looperum/','looperum'],
  ['t08/','t08'],['harmonia-viva/','harmonia'],['inter-nos-creative/','inter-nos'],
  ['cambra-nua-2/','cambra'],['cartographia-mutabilis/','cartographia'],
  ['portal-multimedia/','portal'],['archivum/','archivum'],['compost/','compost'],
  ['recordare/','recordare'],['stratum/','recordare'],['frictiones/','frictiones']
];
export function classify(files) {
  const ids=new Set();
  for(const file of files) {
    const f=file.toLowerCase();
    for(const [prefix,id] of prefixRules) if(f.startsWith(prefix)) ids.add(id);
    if(f.startsWith('codex-creature/navigator-')) {
      ids.add('navigator');
      if(f.startsWith('codex-creature/navigator-matrix')) ids.add('creature');
    } else if(f.startsWith('codex-creature/')) ids.add('creature');
    if(/^governanca\/(navigator|hd-210|executor|probatio-autonomiae|observatio-viva|memoria-experientiae|initiative|initiativa_autonoma|memoria_experientiae|observatio_viva)/.test(f) ||
       /^scripts\/(navigator-|probatio-)/.test(f)) ids.add('navigator');
  }
  if(!ids.size) ids.add(files.some(f=>f.startsWith('.github/workflows/'))?'ci':'other');
  return AREAS.filter(a=>ids.has(a.id)).map(a=>a.id);
}
export function monday(value) {
  const d=new Date(value);
  if(!Number.isFinite(d.getTime())) throw new Error('Data invàlida');
  d.setUTCHours(0,0,0,0);
  d.setUTCDate(d.getUTCDate()-((d.getUTCDay()+6)%7));
  return d.toISOString().slice(0,10);
}
const isoDay = ms=>new Date(ms).toISOString().slice(0,10);
export const windowStart = value=>isoDay(Date.parse(monday(value))-21*DAY);
const validTime = value=>typeof value==='string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(value) && Number.isFinite(Date.parse(value));
const finite = (value,min,max)=>Number.isInteger(value)&&value>=min&&value<=max;
export function validate(snapshot) {
  if(!snapshot || snapshot.schema!==SCHEMA || snapshot.repository!==REPO || !validTime(snapshot.retrievedAt) ||
    snapshot.windowStart!==windowStart(snapshot.retrievedAt) || !Array.isArray(snapshot.records) || snapshot.records.length>100) throw new Error('Fotografia invàlida');
  const ids=new Set();
  for(const r of snapshot.records) {
    if(!r || !finite(r.number,1,1e9) || ids.has(r.number) || !validTime(r.mergedAt) ||
      r.mergedAt.slice(0,10)<snapshot.windowStart || Date.parse(r.mergedAt)>Date.parse(snapshot.retrievedAt) ||
      typeof r.title!=='string' || r.title.length===0 || r.title.length>512 ||
      !Array.isArray(r.files) || r.files.length===0 || r.files.length>99 ||
      r.files.some(f=>typeof f!=='string'||f.length===0||f.length>1024||f.startsWith('/')||f.includes('\u0000')) ||
      new Set(r.files).size!==r.files.length) throw new Error('Registre invàlid o duplicat');
    ids.add(r.number);
  }
  // Whitelist only public evidence fields, not account/profile data.
  return {schema:SCHEMA,repository:REPO,retrievedAt:snapshot.retrievedAt,windowStart:snapshot.windowStart,
    records:snapshot.records.map(({number,mergedAt,title,files})=>({number,mergedAt,title,files:[...files]}))};
}
export function due(snapshot,now) {
  // Avoid Date.parse(Date), which coerces the instance to a locale-dependent string.
  const instant=new Date(now).getTime();
  return Number.isFinite(instant)&&instant>=Date.parse(snapshot.retrievedAt)&&monday(snapshot.retrievedAt)!==monday(instant);
}
export function summarize(snapshot,period=4,area='all') {
  const s=validate(snapshot);
  if(![1,2,4].includes(period)||!(area==='all'||AREAS.some(a=>a.id===area))) throw new Error('Filtre invàlid');
  const start=Date.parse(s.windowStart);
  const weeks=Array.from({length:4},(_,i)=>isoDay(start+i*7*DAY)).slice(-period);
  const windowRows=s.records.filter(r=>r.mergedAt.slice(0,10)>=weeks[0]).map(r=>({...r,areas:classify(r.files)}));
  const rows=windowRows.filter(r=>area==='all'||r.areas.includes(area));
  const count=rows.length;
  const weekly=weeks.map(start=>({start,count:rows.filter(r=>monday(r.mergedAt)===start).length}));
  const comparison=AREAS.map(a=>({...a,count:windowRows.filter(r=>r.areas.includes(a.id)).length})).sort((a,b)=>b.count-a.count);
  return {count,transversal:rows.filter(r=>r.areas.length>1).length,latest:weekly.at(-1).count,
    weekly,comparison,rows:rows.sort((a,b)=>b.mergedAt.localeCompare(a.mergedAt)||b.number-a.number)};
}
export async function refresh(previous,{fetcher=globalThis.fetch,now=new Date(),signal}={}) {
  const prior=validate(previous);
  const date=new Date(now).toISOString();
  if(Date.parse(date)<Date.parse(prior.retrievedAt))throw new Error('Rellotge anterior a la fotografia');
  const start=windowStart(date);
  const query=new URLSearchParams({q:'repo:'+REPO+' is:pr is:merged merged:'+start+'..'+date.slice(0,10),per_page:'100'});
  async function get(url) {
    const res=await fetcher(url,{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal,headers:{Accept:'application/vnd.github+json'}});
    if(!res.ok) throw new Error('GitHub no disponible ('+res.status+')');
    return await res.json();
  }
  const found=await get(API+'/search/issues?'+query);
  if(!found || found.incomplete_results!==false || !Array.isArray(found.items) ||
    found.total_count!==found.items.length || found.items.length>100) throw new Error('Cobertura incompleta');
  const known=new Map(prior.records.map(r=>[r.number,r]));
  const rows=[];
  let newCalls=0;
  // Sequential requests and hard cap: respect the unauthenticated API budget.
  for(const item of found.items) {
    const number=item?.number,mergedAt=item?.pull_request?.merged_at;
    if(!finite(number,1,1e9)||!validTime(mergedAt)||typeof item.title!=='string' ||
      item.repository_url!==API+'/repos/'+REPO) throw new Error('Font inconsistent');
    // A merge racing the query cutoff cannot enter this observation.
    if(Date.parse(mergedAt)>Date.parse(date)) continue;
    if(mergedAt.slice(0,10)<start) throw new Error('Data fora del període');
    let files=known.get(number)?.mergedAt===mergedAt?known.get(number).files:null;
    if(!files) {
      if(++newCalls>45) throw new Error('Límit preventiu de consultes');
      const list=await get(API+'/repos/'+REPO+'/pulls/'+number+'/files?per_page=100');
      if(!Array.isArray(list)||!list.length||list.length>=100) throw new Error('Llista de fitxers incompleta');
      files=list.map(f=>f.filename);
    }
    rows.push({number,mergedAt,title:item.title,files});
  }
  return validate({schema:SCHEMA,repository:REPO,retrievedAt:date,windowStart:start,records:rows});
}
