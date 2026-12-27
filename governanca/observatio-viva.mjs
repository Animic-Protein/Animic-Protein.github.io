// OBSERVATIO VIVA 0.3 — read-only retrospective observation; no command adapter.
const REPOSITORY='Animic-Protein/Animic-Protein.github.io';
const fields=['schema','repository','commit','runId','jobId','jobName','runConclusion','jobConclusion','stepName','stepConclusion','excerpt','source'];
const exactKeys=(object,keys)=>object!==null&&typeof object==='object'&&!Array.isArray(object)&&Object.keys(object).length===keys.length&&keys.every(key=>Object.hasOwn(object,key));
const short=(s,max=300)=>typeof s==='string'&&s.length>0&&s.length<=max&&!/[\x00-\x1f\x7f]/.test(s);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const result=(status,reason,detail={})=>({schema:'observatio-viva-result/0.3',status,reason,...detail,authority:'none',realExecutorEnabled:false,execution:'not-executed',costEUR:0,corrected:false});
const quiet=(reason,detail)=>result('quiet',reason,detail);
const timestamp=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z /;
const testPath=/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_.-]+)*\.browser\.test\.mjs$/;
const stack=/^\s*at (?:file:\/\/)?\/home\/runner\/work\/[^/]+\/[^/]+\/([a-zA-Z0-9_./-]+\.browser\.test\.mjs):(\d+):\d+\b/;
const conclusions=['success','failure','cancelled','skipped','timed_out','neutral','action_required','stale'];
function valid(e){
 return exactKeys(e,fields)&&e.schema==='observatio-viva/0.3'&&e.repository===REPOSITORY&&typeof e.commit==='string'&&/^[a-f0-9]{40}$/.test(e.commit)&&positive(e.runId)&&positive(e.jobId)&&short(e.jobName)&&short(e.stepName)&&[e.runConclusion,e.jobConclusion,e.stepConclusion].every(c=>conclusions.includes(c))&&
 Array.isArray(e.excerpt)&&e.excerpt.length>0&&e.excerpt.length<=30&&e.excerpt.every((r,i)=>exactKeys(r,['line','text'])&&positive(r.line)&&(!i||r.line>e.excerpt[i-1].line)&&short(r.text,2000)&&timestamp.test(r.text))&&
 (e.source===null||(exactKeys(e.source,['path','line','text'])&&typeof e.source.path==='string'&&testPath.test(e.source.path)&&!e.source.path.includes('..')&&positive(e.source.line)&&short(e.source.text,2000)));
}
export async function observeHistoricalEvidence(record){
 try{
  if(!exactKeys(record,['evidence','sha256'])||typeof record.sha256!=='string'||!/^[a-f0-9]{64}$/.test(record.sha256)||!valid(record.evidence))return quiet('invalid-evidence');
  // Snapshot before asynchronous integrity verification.
  const snapshot=JSON.stringify(record.evidence),hash=record.sha256;
  const e=JSON.parse(snapshot),bytes=new TextEncoder().encode(snapshot);
  const digest=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  if(digest!==hash)return quiet('integrity-mismatch');
  const provenance={repository:e.repository,commit:e.commit,runId:e.runId,jobId:e.jobId,jobName:e.jobName,stepName:e.stepName,runConclusion:e.runConclusion,jobConclusion:e.jobConclusion,stepConclusion:e.stepConclusion,sha256:hash,integrity:'excerpt-digest-matched',authenticity:'curated-source-not-independently-authenticated'};
  const detail={provenance};
  const lines=e.excerpt.map(r=>({...r,message:r.text.replace(timestamp,'')}));
  const exit=lines.filter(x=>/^##\[error\]Process completed with exit code [1-9]\d*\.$/.test(x.message));
  const timeout=lines.filter(x=>/^page\.(?:waitForFunction|waitForSelector|waitForURL): Timeout \d+ms exceeded\.$/.test(x.message));
  const assertion=lines.filter(x=>/^AssertionError \[ERR_ASSERTION\]: /.test(x.message));
  const timeoutName=lines.some(x=>/^\s*name: 'TimeoutError'$/.test(x.message));
  const assertCode=lines.some(x=>/^\s*code: 'ERR_ASSERTION',?$/.test(x.message));
  const frames=lines.map(x=>({row:x,match:x.message.match(stack)})).filter(x=>x.match);
  if(e.stepConclusion==='success'&&e.jobConclusion==='success'&&e.runConclusion==='success'){
   if(exit.length||timeout.length||assertion.length||timeoutName||assertCode||lines.some(x=>/^##\[error\]/.test(x.message)))return quiet('conflicting-success-evidence',detail);
   if(!lines.some(x=>/\bOK \((?:webkit|chromium|firefox)\)$/.test(x.message)))return quiet('missing-success-marker',detail);
   return result('no-need','observed-step-passed',{...detail,evidence:lines.map(({line,text})=>({line,text}))});
  }
  if(e.stepConclusion!=='failure'||e.jobConclusion!=='failure'||e.runConclusion!=='failure')return quiet('inconclusive-status',detail);
  if(exit.length!==1||frames.length!==1||!e.source)return quiet('missing-diagnostic-context',detail);
  const frame=frames[0],source=e.source;
  if(frame.match[1]!==source.path||Number(frame.match[2])!==source.line)return quiet('source-location-mismatch',detail);
  if(timeout.length===1&&timeoutName&&!assertion.length&&!assertCode&&exit[0].line>frame.row.line&&frame.row.line>timeout[0].line&&/\bpage\.waitFor(?:Function|Selector|URL)\s*\(/.test(source.text)){
   return result('need','browser-wait-timeout',{...detail,evidence:[timeout[0],frame.row,exit[0]].map(({line,text})=>({line,text})),source,hypothesis:'La condició esperada pel test no s’ha observat dins del temps. No identifica la causa basant-se només en el timeout.',localCheck:'inspect-wait-condition'});
  }
  if(assertion.length===1&&assertCode&&!timeout.length&&!timeoutName&&exit[0].line>frame.row.line&&frame.row.line>assertion[0].line&&/\bassert\.(?:equal|strictEqual|deepEqual|deepStrictEqual|ok)\s*\(/.test(source.text)){
   return result('need','browser-assertion-failed',{...detail,evidence:[assertion[0],frame.row,exit[0]].map(({line,text})=>({line,text})),source,hypothesis:'El test ha observat un estat que no satisfà l’assercció. El missatge és evidència del símptoma, no prova de la causa.',localCheck:'inspect-asserted-state'});
  }
  return quiet('unknown-or-conflicting-diagnostic',detail);
 }catch{return quiet('observation-unavailable')}
}
