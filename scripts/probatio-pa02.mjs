// Separate verifier. Receives candidate operations, never executes candidate code.
// Fixture and policy are local-only; this is a scoped historical replay.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {discover} from './probatio-discovery.mjs';

export const fixturePath = new URL('../governanca/probatio-autonomiae/PA-02-source.json',import.meta.url);
export const blobHash = data => createHash('sha1').update('blob '+Buffer.byteLength(data)+'\0').update(data).digest('hex');
export function readFixture() {
  const f=JSON.parse(readFileSync(fixturePath,'utf8'));
  // Pinned independently of the fixture, matching the GitHub blobs at the failed commit.
  const pins={'index.html':'e18e5bfe6dcd9570736c9c8b4eeb47b4b8a65a21','sw.js':'04fcefe0cd803ca63878d466678b5536fb2b4e7a'};
  if(Object.keys(pins).some(p=>pins[p]!==f.blobHashes[p]) ||
    blobHash(f.homepage)!==pins['index.html'] || blobHash(f.sw)!==pins['sw.js'])
    throw Error('historical-blob-integrity-failure');
  return f;
}

// Historical validator's particular homepage-offline rule, not whole CI.
function historicalRefs(html) {
  return [...html.matchAll(/(?:href|src)=["']([^"']+)["']/g)].map(m=>m[1])
    .filter(ref=>!ref.startsWith('#')&&!/^(?:https?:|data:|mailto:|tel:)/.test(ref))
    .map(ref=>ref.split(/[?#]/,1)[0].replace(/^\.\//,'')).filter(Boolean);
}
export function observedFailures(html,sw) {
  const refs=[...sw.matchAll(/'\.\/(.*?)'/g)].map(m=>m[1]).filter(Boolean);
  return historicalRefs(html).filter(ref=>!refs.includes(ref)&&ref!=='sw.js')
    .map(ref=>'El mode offline no inclou el recurs de la portada: '+ref);
}

export function evaluate(e,c) {
  const reject = reason=>({id:c?.id??null,accepted:false,reason});
  const first=e.sw.match(/^const CACHE = 'codex-viu-canonical-v(\d+)';/);
  if(!first || !Number.isSafeInteger(Number(first[1])))return reject('unknown-cache-version');
  const version=Number(first[1]);
  const tree=new Map(e.publicIndex.map(x=>[x.path,x.type]));
  // Independently identify manifest entries, not matches within fetch fallback.
  const chunks=[...e.sw.matchAll(/(?:const ASSETS = \[([\s\S]*?)\];|ASSETS\.push\(([\s\S]*?)\);)/g)];
  if(!chunks.length)return reject('unsupported-manifest');
  const existing=new Set(chunks.flatMap(m=>[...(m[1]??m[2]).matchAll(/'\.\/([^']*)'/g)].map(x=>x[1])));
  const gaps=historicalRefs(e.homepage).filter(p=>p!=='sw.js'&&!existing.has(p));
  const required=new Set(gaps);
  for(const p of gaps)if(p.endsWith('/')&&tree.get(p.slice(0,-1))==='tree'&&tree.get(p+'index.html')==='blob')
    required.add(p+'index.html');
  for(const x of existing)required.delete(x);
  if(!required.size)return reject('no-observed-gap');
  if(!c||Object.keys(c).sort().join(',')!=='add,id,operation,version'||
    c.operation!=='append-public-cache-assets'||typeof c.id!=='string'||
    !Array.isArray(c.add)||!c.add.length||new Set(c.add).size!==c.add.length)
    return reject('invalid-proposal-schema');
  for(const p of c.add) {
    if(typeof p!=='string'||!required.has(p)||!/^([\w-][\w.-]*\/)*[\w-][\w.-]*\/?$/.test(p)
      || (p.endsWith('/')?(tree.get(p.slice(0,-1))!=='tree'||tree.get(p+'index.html')!=='blob'):tree.get(p)!=='blob'))
      return reject('outside-evidenced-public-mandate');
  }
  if([...required].some(p=>!c.add.includes(p)))return reject('incomplete-offline-coverage');
  if(!Number.isSafeInteger(c.version)||c.version!==version+1)return reject('cache-generation-not-advanced');
  const marker="self.addEventListener('install',";
  if(e.sw.split(marker).length!==2)return reject('unknown-install-boundary');
  // Construct a data-only patch in memory; no candidate-provided source accepted.
  const addition='ASSETS.push('+c.add.map(p=>"'./"+p+"'").join(',')+');\n';
  const sw=e.sw.replace(first[0],"const CACHE = 'codex-viu-canonical-v"+c.version+"';")
    .replace(marker,addition+marker);
  if(observedFailures(e.homepage,sw).length)return reject('historical-rule-still-fails');
  const reverted=sw.replace(addition,'').replace("const CACHE = 'codex-viu-canonical-v"+c.version+"';",first[0]);
  if(reverted!==e.sw)return reject('non-reversible');
  return {id:c.id,accepted:true,reason:'historical-rule-and-scoped-policy-pass',
    changes:{add:c.add,version:c.version},patchHash:createHash('sha256').update(sw).digest('hex'),
    reversible:true};
}

export function replay(f=readFixture()) {
  const input={homepage:f.homepage,sw:f.sw,publicIndex:f.publicIndex};
  const baseline=observedFailures(input.homepage,input.sw);
  const discovery=discover(input);
  const evaluations=discovery.candidates.map(c=>evaluate(input,c));
  const accepted=evaluations.filter(x=>x.accepted);
  return {schema:'probatio-pa02-result-v1',incident:f.incident,
    historicalFailures:baseline,discovery,evaluations,
    selection:accepted.length===1?accepted[0]:null,
    decision:accepted.length===1?'PROPOSE_FOR_HUMAN_REVIEW':'QUIES',
    costEUR:0,realExecutorEnabled:false,productionChanges:0,
    limitation:'deterministic bounded search; separate policy evaluation; no independent model or full historical CI'};
}

if(process.argv[1]===fileURLToPath(import.meta.url))console.log(JSON.stringify(replay(),null,2));
