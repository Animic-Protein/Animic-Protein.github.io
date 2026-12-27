import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {validateDispatch,executeReadPilot} from './navigator-activatio-read.mjs';

const REPO='Animic-Protein/Animic-Protein.github.io';
const commit='a'.repeat(40), now=Date.parse('2026-12-27T16:00:00.000Z');
const env={GITHUB_EVENT_NAME:'workflow_dispatch',GITHUB_REPOSITORY:REPO,GITHUB_REPOSITORY_ID:'1327607978',
  GITHUB_REPOSITORY_OWNER_ID:'313819743',GITHUB_ACTOR:'Animic-Protein',GITHUB_TRIGGERING_ACTOR:'Animic-Protein',GITHUB_ACTOR_ID:'313819743',
  GITHUB_REF:'refs/heads/main',GITHUB_RUN_ATTEMPT:'1',GITHUB_RUN_ID:'52135598806',GITHUB_SHA:commit,GITHUB_WORKFLOW_SHA:commit,
  GITHUB_WORKFLOW_REF:REPO+'/.github/workflows/navigator-activatio-read.yml@refs/heads/main'};
const event={ref:'main',repository:{id:1327607978,full_name:REPO,private:false,default_branch:'main'},
  sender:{id:313819743,login:'Animic-Protein',type:'User'},inputs:{confirm:'true',target_run_id:'52135080526',prepared_at:new Date(now-1000).toISOString()}};
const resource='.github/workflows/validate.yml',bytes=Buffer.from('name: test\n');
const file={path:resource,type:'file',encoding:'base64',content:bytes.toString('base64'),size:bytes.length,
  sha:createHash('sha1').update(Buffer.concat([Buffer.from('blob '+bytes.length+'\0'),bytes])).digest('hex')};
const run={id:52135080526,repository:{id:1327607978,full_name:REPO},path:resource,status:'completed',conclusion:'success',head_sha:commit};
const json=x=>new Response(JSON.stringify(x));
const fakes=()=>{const calls=[];return {calls,fetchImpl:async(url,options)=>{
  calls.push({url,method:options.method,redirect:options.redirect,auth:options.headers.Authorization});
  return json(calls.length===1?file:run);
}}};
const execute=(params={})=>executeReadPilot({env,event,token:'unit-test-secret',clock:()=>now,...params});
test('exact authenticated dispatch, two GET reads, bounded receipt and no secret',async()=>{
  const {calls,fetchImpl}=fakes();
  const result=await execute({fetchImpl});
  assert.equal(result.execution,'executed');assert.equal(result.ciVerification,'aggregate-run-only');
  assert.equal(result.attempted,2);assert.equal(result.receipts.length,2);
  assert.deepEqual(calls.map(x=>x.url),['https://api.github.com/repos/'+REPO+'/contents/'+resource+'?ref='+commit,'https://api.github.com/repos/'+REPO+'/actions/runs/52135080526']);
  assert.ok(calls.every(x=>x.method==='GET'&&x.redirect==='error'&&x.auth==='Bearer unit-test-secret'));
  assert.equal(result.writeOperations,0);assert.equal(result.authority,'none');
  assert.equal(result.mandate.attempt,1);assert.equal(result.mandate.maxRequests,2);
  assert.ok(!JSON.stringify(result).includes('unit-test-secret'));assert.ok(!JSON.stringify(result).includes(file.content));
  assert.equal(result.receipts[0].blobSha,file.sha);
});
const denyCases=[
 ['wrong repository',{GITHUB_REPOSITORY:'other/repo'}],['wrong repository id',{GITHUB_REPOSITORY_ID:'1'}],
 ['different actor ID',{GITHUB_ACTOR_ID:'1'}],['different triggering actor',{GITHUB_TRIGGERING_ACTOR:'other'}],
 ['replay attempt',{GITHUB_RUN_ATTEMPT:'2'}],['other ref',{GITHUB_REF:'refs/heads/feature'}],['non-dispatch',{GITHUB_EVENT_NAME:'push'}],
 ['wrong workflow',{GITHUB_WORKFLOW_REF:'other'}],['wrong workflow SHA',{GITHUB_WORKFLOW_SHA:'b'.repeat(40)}]
];
for(const [name,patch] of denyCases)test(name+' fails closed, no fetch',async()=>{
  const {calls,fetchImpl}=fakes();const result=await execute({env:{...env,...patch},fetchImpl});
  assert.equal(result.execution,'not-executed');assert.equal(calls.length,0);
});
for(const [name,patch] of [
 ['missing approval',{confirm:'false'}],['invalid resource/run',{target_run_id:'../workflows'}],['unsafe integer',{target_run_id:'9999999999999999'}],
 ['expired proposal',{prepared_at:new Date(now-15*60*1000).toISOString()}],['future proposal',{prepared_at:new Date(now+1000).toISOString()}]
])test(name+' fails closed, no fetch',async()=>{
 const {calls,fetchImpl}=fakes();const result=await execute({event:{...event,inputs:{...event.inputs,...patch}},fetchImpl});
 assert.equal(result.execution,'not-executed');assert.equal(calls.length,0);
});
test('forged sender and nonpublic repository denied',async()=>{
 for(const bad of [{...event,sender:{...event.sender,id:5}},{...event,sender:{...event.sender,type:'Bot'}},{...event,repository:{...event.repository,private:true}}]){
   const {calls,fetchImpl}=fakes();assert.equal((await execute({event:bad,fetchImpl})).execution,'not-executed');assert.equal(calls.length,0);
 }
});
test('revocation before first read means no fetch',async()=>{
 const c=new AbortController();c.abort();const {calls,fetchImpl}=fakes();
 assert.equal((await execute({signal:c.signal,fetchImpl})).execution,'not-executed');assert.equal(calls.length,0);
});
test('cancel after first dispatch, no second read or retry',async()=>{
 const c=new AbortController();let calls=0;
 const result=await execute({signal:c.signal,fetchImpl:async()=>{calls++;c.abort();return json(file)}});
 assert.equal(calls,1);assert.equal(result.execution,'uncertain');assert.equal(result.attempted,1);
});
test('expiry between reads, never second dispatch',async()=>{
 let t=now,calls=0;
 const result=await execute({clock:()=>t,fetchImpl:async()=>{calls++;t=now+15*60*1000;return json(file)}});
 assert.equal(calls,1);assert.equal(result.execution,'uncertain');
});
test('tampered blob, no second read',async()=>{
 let calls=0;const result=await execute({fetchImpl:async()=>{calls++;return json({...file,sha:'0'.repeat(40)})}});
 assert.equal(calls,1);assert.equal(result.execution,'uncertain');
});
test('wrong run id or repository fails closed, no retry',async()=>{
 for(const bad of [{...run,id:1},{...run,repository:{...run.repository,id:1}}]){
   let calls=0;const result=await execute({fetchImpl:async()=>json(++calls===1?file:bad)});
   assert.equal(calls,2);assert.equal(result.execution,'uncertain');assert.equal(result.receipts.length,1);
 }
});
test('non-validation workflow is not verification; cancellation is only metadata',async()=>{
 for(const [data,expected] of [[{...run,path:'.github/workflows/other.yml'},'QUIES'],[{...run,conclusion:'cancelled'},'aggregate-run-only']]){
   let calls=0;const result=await execute({fetchImpl:async()=>json(++calls===1?file:data)});
   assert.equal(result.execution,'executed');assert.equal(result.ciVerification,expected);
   assert.equal(result.receipts[1].conclusion,data.conclusion);
 }
});
test('HTTP error never retries or sends response body to receipt',async()=>{
 let calls=0;const result=await execute({fetchImpl:async()=>{calls++;return new Response('unit-test-secret',{status:403})}});
 assert.equal(calls,1);assert.equal(result.execution,'uncertain');assert.ok(!JSON.stringify(result).includes('unit-test-secret'));
});
test('digest binds actor, target and expiry',()=>{
 const first=validateDispatch(env,event,now);
 assert.ok(first);assert.notEqual(first.digest,validateDispatch(env,{...event,inputs:{...event.inputs,target_run_id:'42'}},now).digest);
 assert.notEqual(first.digest,validateDispatch({...env,GITHUB_RUN_ID:'42'},event,now).digest);
});
test('expiry after a valid first receipt, before second GET: partial',async()=>{
 let clockCalls=0,requests=0;
 const result=await execute({clock:()=>++clockCalls>=6?now+15*60*1000:now,fetchImpl:async()=>{requests++;return json(file)}});
 assert.equal(requests,1);assert.equal(result.execution,'partial');assert.equal(result.receipts.length,1);
});
