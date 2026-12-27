// OBSERVATIO VIVA 0.4 · VERIFICATIO — isolated, read-only retrospective experiment.
// Existing 0.3 and MEMORIA retain their original semantics. No dynamic catalog, adapter or storage.
import {pinnedEvidenceDigests} from './probatio-autonomiae/PA-04-verificatio-pins.mjs';

const REPOSITORY='Animic-Protein/Animic-Protein.github.io';
const fields=['schema','repository','commit','runId','jobId','jobName','runConclusion','jobConclusion','stepName','stepConclusion','excerpt','source'];
const exactKeys=(object,keys)=>object!==null&&typeof object==='object'&&!Array.isArray(object)&&Object.keys(object).length===keys.length&&keys.every(key=>Object.hasOwn(object,key));
const short=(s,max=300)=>typeof s==='string'&&s.length>0&&s.length<=max&&!/[\x00-\x1f\x7f]/.test(s);
const positive=n=>Number.isSafeInteger(n)&&n>0;
const result=(status,reason,detail={})=>({schema:'observatio-viva-result/0.4',status,reason,...detail,authority:'none',realExecutorEnabled:false,execution:'not-executed',costEUR:0,corrected:false});
const quiet=(reason,detail)=>result('quiet',reason,detail);
const timestamp=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d+Z /;
const testPath=/^(?:[a-zA-Z0-9_-]+\/)*(?:[a-zA-Z0-9_-]+\.)?browser\.test\.mjs$/;
const stack=/^\s*at (?:(?<helper>[a-zA-Z_$][\w$]*) \()?(?:file:\/\/)?\/home\/runner\/work\/Animic-Protein\.github\.io\/Animic-Protein\.github\.io\/(?<path>[a-zA-Z0-9_./-]+\.mjs):(?<line>\d+):(?<column>\d+)(?<close>\))?(?: \{)?$/;
const conclusions=['success','failure','cancelled','skipped','timed_out','neutral','action_required','stale'];
const catalog=new Set(pinnedEvidenceDigests);

function valid(e){
  return exactKeys(e,fields)&&e.schema==='observatio-viva/0.3'&&e.repository===REPOSITORY&&typeof e.commit==='string'&&/^[a-f0-9]{40}$/.test(e.commit)&&positive(e.runId)&&positive(e.jobId)&&short(e.jobName)&&short(e.stepName)&&[e.runConclusion,e.jobConclusion,e.stepConclusion].every(c=>conclusions.includes(c))&&
    Array.isArray(e.excerpt)&&e.excerpt.length>0&&e.excerpt.length<=30&&e.excerpt.every((r,i)=>exactKeys(r,['line','text'])&&positive(r.line)&&(!i||r.line>e.excerpt[i-1].line)&&short(r.text,2000)&&timestamp.test(r.text))&&
    (e.source===null||(exactKeys(e.source,['path','line','text'])&&typeof e.source.path==='string'&&testPath.test(e.source.path)&&positive(e.source.line)&&short(e.source.text,2000)));
}

// Success markers are scoped to a recognized job/step and expected engine.
// No generic bare "OK"; do not add formats for held-out cases after inspecting them.
function successMarker(e,msg){
  const webkit=e.jobName==='validate-webkit', chromium=e.jobName==='validate';
  if(!webkit&&!chromium)return false;
  if(e.stepName===`Looperum · regressions multimèdia ${webkit?'WebKit':'Chromium'}`)
    return new RegExp(`^(?:Looperum|MOVIOLA VISUAL|POLYLOOP): .+ OK \\(${webkit?'webkit':'chromium'}\\)$`).test(msg);
  if(e.stepName===(webkit?'OBSERVATORIUM AP · WebKit':'OBSERVATORIUM AP · contracte i Chromium'))
    return /^OBSERVATORIUM AP · filtres, captura inicial, actualització simulada, QUIES, oblit, offline i viewport: OK(?: · fixture fetch sense xarxa externa)?$/.test(msg);
  if(webkit&&e.stepName==='Travessa completa Còdex Creature · WebKit')
    return /^Còdex Creature \(WebKit\): .+?: OK$/.test(msg);
  if(webkit&&e.stepName==='DISSENSUS offline · WebKit')
    return /^DISSENSUS: four languages, preserved edits\/decisions, RTL, visible Fugu, reduced motion and direct offline access: OK$/.test(msg);
  if(chromium&&e.stepName==='Proves de rastre i vista mòbil de Cambra Nua')
    return /^Cambra Nua · proves Chromium mòbil: OK$/.test(msg);
  return false;
}
function matchedFrame(lines,source,diagnosticLine,exitLine){
  // The curated excerpt may carry a helper frame plus its caller, but not an ambiguous source.
  const stackRows=lines.filter(x=>/^\s*at\s/.test(x.message));
  const frames=stackRows.map(row=>({row,match:row.message.match(stack)?.groups}));
  if(frames.length<1||frames.length>2||frames.some(({row,match:m})=>!m||!testPath.test(m.path)||m.path!==source.path||!positive(Number(m.line))||!positive(Number(m.column))||Boolean(m.helper)!==Boolean(m.close)||row.line<=diagnosticLine||row.line>=exitLine))return null;
  const exact=frames.filter(({match:m})=>Number(m.line)===source.line);
  if(exact.length!==1||exact[0]!==frames[0])return null;
  if(frames.length===2){
    const helper=exact[0].match.helper;
    if(!helper||frames[1].match.helper||Number(frames[1].match.line)===source.line)return null;
    // The function name in the first frame must agree with the verified declaration.
    const declaration=source.text.match(/^\s*(?:const|let|var|function)\s+([a-zA-Z_$][\w$]*)\b/);
    if(declaration?.[1]!==helper)return null;
  }
  return exact[0].row;
}

export async function observeVerifiedEvidence(record){
  try{
    if(!exactKeys(record,['evidence','sha256'])||typeof record.sha256!=='string'||!/^[a-f0-9]{64}$/.test(record.sha256)||!valid(record.evidence))return quiet('invalid-evidence');
    // Snapshot once; revalidate before trusting the bytes. No caller-supplied catalog or proof.
    const snapshot=JSON.stringify(record.evidence),hash=record.sha256;
    const e=JSON.parse(snapshot);
    if(!valid(e))return quiet('invalid-evidence');
    const digest=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',new TextEncoder().encode(snapshot))),b=>b.toString(16).padStart(2,'0')).join('');
    if(digest!==hash)return quiet('integrity-mismatch');
    if(!catalog.has(digest))return quiet('unverified-provenance');
    const provenance={repository:e.repository,commit:e.commit,runId:e.runId,jobId:e.jobId,jobName:e.jobName,stepName:e.stepName,runConclusion:e.runConclusion,jobConclusion:e.jobConclusion,stepConclusion:e.stepConclusion,sha256:hash,integrity:'excerpt-digest-matched',verification:'pinned-curated-catalog-match',authenticity:'curated-source-not-independently-authenticated'};
    const detail={provenance};
    const lines=e.excerpt.map(r=>({...r,message:r.text.replace(timestamp,'')}));
    const exit=lines.filter(x=>/^##\[error\]Process completed with exit code [1-9]\d*\.$/.test(x.message));
    const timeout=lines.filter(x=>/^page\.(?:waitForFunction|waitForSelector|waitForURL): Timeout \d+ms exceeded\.$/.test(x.message));
    const assertion=lines.filter(x=>/^AssertionError \[ERR_ASSERTION\]: /.test(x.message));
    const timeoutName=lines.filter(x=>/^\s*name: 'TimeoutError',?$/.test(x.message));
    const assertCode=lines.filter(x=>/^\s*code: 'ERR_ASSERTION',?$/.test(x.message));
    const errors=lines.filter(x=>/^##\[error\]/.test(x.message));
    const diagnostic=lines.filter(x=>/^(?:page\.|locator\.|AssertionError\b|Error:)/.test(x.message));
    if(e.runConclusion==='success'&&e.jobConclusion==='success'&&e.stepConclusion==='success'){
      if(errors.length||diagnostic.length||timeoutName.length||assertCode.length||lines.some(x=>/^\s*name: 'Error',?$/.test(x.message)))return quiet('conflicting-success-evidence',detail);
      const markers=lines.filter(x=>successMarker(e,x.message));
      if(!markers.length)return quiet('missing-success-marker',detail);
      return result('no-need','observed-step-passed',{...detail,evidence:markers.map(({line,text})=>({line,text}))});
    }
    if(e.runConclusion!=='failure'||e.jobConclusion!=='failure'||e.stepConclusion!=='failure')return quiet('inconclusive-status',detail);
    if(exit.length!==1||errors.length!==1||!e.source)return quiet('missing-diagnostic-context',detail);
    if(diagnostic.length!==1)return quiet('unknown-or-conflicting-diagnostic',detail);
    const source=e.source;
    const wait=/\bpage\.waitFor(?:Function|Selector|URL)\s*\(/;
    const assert=/\bassert\.(?:equal|strictEqual|deepEqual|deepStrictEqual|ok)\s*\(/;
    if(timeout.length===1&&timeoutName.length===1&&!assertion.length&&!assertCode.length&&wait.test(source.text)&&timeoutName[0].line>timeout[0].line&&timeoutName[0].line<exit[0].line){
      const frame=matchedFrame(lines,source,timeout[0].line,exit[0].line);
      if(!frame)return quiet('source-location-mismatch',detail);
      return result('need','browser-wait-timeout',{...detail,evidence:[timeout[0],frame,exit[0]].map(({line,text})=>({line,text})),source,hypothesis:'La condició esperada pel test no s’ha observat dins del temps. No identifica la causa basant-se només en el timeout.',localCheck:'inspect-wait-condition'});
    }
    if(assertion.length===1&&assertCode.length===1&&!timeout.length&&!timeoutName.length&&assert.test(source.text)&&assertCode[0].line>assertion[0].line&&assertCode[0].line<exit[0].line){
      const frame=matchedFrame(lines,source,assertion[0].line,exit[0].line);
      if(!frame)return quiet('source-location-mismatch',detail);
      return result('need','browser-assertion-failed',{...detail,evidence:[assertion[0],frame,exit[0]].map(({line,text})=>({line,text})),source,hypothesis:'El test ha observat un estat que no satisfà l’assercció. Evidència del símptoma, no prova de causa.',localCheck:'inspect-asserted-state'});
    }
    return quiet('unknown-or-conflicting-diagnostic',detail);
  }catch{return quiet('observation-unavailable')}
}
