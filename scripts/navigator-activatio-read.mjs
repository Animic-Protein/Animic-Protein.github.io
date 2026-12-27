import {createHash} from 'node:crypto';
import {readFile,appendFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const REPO='Animic-Protein/Animic-Protein.github.io';
const REPO_ID='1327607978', OWNER='Animic-Protein', OWNER_ID='313819743';
const WORKFLOW='.github/workflows/navigator-activatio-read.yml';
const RESOURCE='.github/workflows/validate.yml';
const API='https://api.github.com/repos/'+REPO;
const MAX_AGE=15*60*1000;
const sha=/^[a-f0-9]{40}$/;
const id=x=>typeof x==='string'&&/^[1-9][0-9]{0,15}$/.test(x)&&Number.isSafeInteger(Number(x));
const denied=code=>({status:'quiet',execution:'not-executed',authority:'none',code,attempted:0,receipts:[]});
const hash=(algorithm,s)=>createHash(algorithm).update(s).digest('hex');
const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;

// Trust only the GitHub-hosted workflow context and the exact authenticated dispatch.
export function validateDispatch(env,event,now){
  if(!Number.isFinite(now)||!env||!event)return null;
  if(env.GITHUB_EVENT_NAME!=='workflow_dispatch'||env.GITHUB_REPOSITORY!==REPO||
    env.GITHUB_REPOSITORY_ID!==REPO_ID||env.GITHUB_REPOSITORY_OWNER_ID!==OWNER_ID||
    env.GITHUB_ACTOR!==OWNER||env.GITHUB_TRIGGERING_ACTOR!==OWNER||env.GITHUB_ACTOR_ID!==OWNER_ID||
    env.GITHUB_REF!=='refs/heads/main'||env.GITHUB_RUN_ATTEMPT!=='1'||
    env.GITHUB_WORKFLOW_REF!==REPO+'/'+WORKFLOW+'@refs/heads/main'||
    !sha.test(env.GITHUB_SHA||'')||env.GITHUB_WORKFLOW_SHA!==env.GITHUB_SHA||
    !id(env.GITHUB_RUN_ID))return null;
  if(String(event.repository?.id)!==REPO_ID||event.repository?.full_name!==REPO||
    event.repository?.private!==false||event.repository?.default_branch!=='main'||
    String(event.sender?.id)!==OWNER_ID||event.sender?.login!==OWNER||event.sender?.type!=='User'||
    !['main','refs/heads/main'].includes(event.ref))return null;
  const inputs=event.inputs;
  if(!inputs||!['true',true].includes(inputs.confirm)||!id(inputs.target_run_id)||!validDate(inputs.prepared_at))return null;
  const prepared=Date.parse(inputs.prepared_at),expires=prepared+MAX_AGE;
  if(prepared>now||expires<=now)return null;
  const mandate={schema:'navigator-activatio-mandate/0.1',issuer:'github-workflow-dispatch',
    actor:{login:OWNER,id:OWNER_ID},repository:REPO,repositoryId:REPO_ID,ref:'main',
    commit:env.GITHUB_SHA,executorRunId:env.GITHUB_RUN_ID,attempt:1,
    preparedAt:inputs.prepared_at,issuedAt:new Date(now).toISOString(),expiresAt:new Date(expires).toISOString(),
    allowed:[{operation:'repository.read',resource:RESOURCE},{operation:'workflow.status.read',resource:'actions/runs/'+inputs.target_run_id}],
    maxRequests:2,readOnly:true};
  return {...mandate,digest:hash('sha256',JSON.stringify(mandate))};
}

export async function executeReadPilot({env,event,token,clock=Date.now,fetchImpl=fetch,signal=new AbortController().signal}){
  const mandate=validateDispatch(env,event,clock());
  if(!mandate||typeof token!=='string'||!token||signal.aborted)return denied('dispatch-denied');
  const expires=Date.parse(mandate.expiresAt),receipts=[];
  let attempted=0;
  const guard=()=>{
    if(signal.aborted||clock()>=expires)throw new Error('expired-or-cancelled');
  };
  const get=async(url)=>{
    guard();
    if(attempted>=mandate.maxRequests)throw new Error('budget-exhausted');
    attempted++;
    const response=await fetchImpl(url,{method:'GET',redirect:'error',
      headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28'},
      signal:AbortSignal.any([signal,AbortSignal.timeout(Math.max(1,Math.min(30000,expires-clock())))])});
    guard();
    if(!response.ok)throw new Error('github-read-failed');
    const raw=await response.text();
    guard();
    if(raw.length>262144)throw new Error('response-too-large');
    return JSON.parse(raw);
  };
  const base={schema:'navigator-activatio-receipt/0.1',mandate,adapter:'github-actions-authenticated-read',
    authority:'none',writeOperations:0,correction:false,targetedReadBudget:2};
  try{
    // Pin the file to the main commit that actually triggered this dispatch.
    const file=await get(API+'/contents/'+RESOURCE+'?ref='+mandate.commit);
    if(file.path!==RESOURCE||file.type!=='file'||file.encoding!=='base64'||typeof file.content!=='string'||!sha.test(file.sha||'')){
      throw new Error('unexpected-file');
    }
    const content=Buffer.from(file.content.replace(/\s/g,''),'base64');
    if(content.length>65536||content.length!==file.size||hash('sha1',Buffer.concat([Buffer.from('blob '+content.length+'\0'),content]))!==file.sha)throw new Error('file-integrity-mismatch');
    receipts.push({operation:'repository.read',resource:RESOURCE,commit:mandate.commit,blobSha:file.sha,contentSha256:hash('sha256',content),bytes:content.length});
    const runId=mandate.allowed[1].resource.split('/').at(-1);
    const run=await get(API+'/actions/runs/'+runId);
    if(!Number.isSafeInteger(run.id)||String(run.id)!==runId||String(run.repository?.id)!==REPO_ID||run.repository?.full_name!==REPO)throw new Error('unexpected-run');
    const status=['queued','in_progress','completed','requested','waiting','pending'].includes(run.status)?run.status:'unknown';
    const conclusion=['success','failure','cancelled','skipped','timed_out','action_required','neutral','stale','startup_failure'].includes(run.conclusion)?run.conclusion:null;
    const workflowMatched=run.path===RESOURCE;
    receipts.push({operation:'workflow.status.read',resource:mandate.allowed[1].resource,runId,workflowMatched,
      status,conclusion,headSha:sha.test(run.head_sha||'')?run.head_sha:null,
      interpretation:workflowMatched?'run-metadata-only':'QUIES-unrecognized-workflow',
      url:'https://github.com/'+REPO+'/actions/runs/'+runId});
    guard();
    return {...base,status:'completed',execution:'executed',attempted,receipts,
      ciVerification:workflowMatched?'aggregate-run-only':'QUIES',completedAt:new Date(clock()).toISOString()};
  }catch{
    // A GET may have reached GitHub before an interrupted response; never retry implicitly.
    return {...base,status:'quiet',execution:attempted>receipts.length?'uncertain':receipts.length?'partial':'not-executed',
      attempted,receipts,code:'read-interrupted-or-invalid-response'};
  }
}

async function main(){
  const controller=new AbortController();
  process.once('SIGINT',()=>controller.abort());
  process.once('SIGTERM',()=>controller.abort());
  let event=null;
  try{event=JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH,'utf8'));}catch{}
  const result=await executeReadPilot({env:process.env,event,token:process.env.GITHUB_TOKEN,signal:controller.signal});
  const json=JSON.stringify(result,null,2);
  // Only fixed metadata and hashes enter the receipt; never the token or file contents.
  console.log(json);
  if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,'## EXECUTOR · ACTIVATIO 0.1\n\n```json\n'+json+'\n```\n');
  if(result.execution!=='executed')process.exitCode=1;
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)await main();
