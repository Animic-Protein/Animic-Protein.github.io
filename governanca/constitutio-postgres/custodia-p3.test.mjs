import {before,test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {integrate} from './integratio.mjs';

const container=process.env.CONSTITUTIO_PG_CONTAINER;
const db='custodia_p3_fixture', schema='custodia_p3';
const q=x=>"'"+String(x).replaceAll("'","''")+"'";
function psql(sql,{role=null,database=db}={}){
  assert.match(container??'',/^[0-9a-f]{12,64}$/,'disposable CI service only');
  assert.ok([db,'constitutio_fixture'].includes(database),'isolated fixture only');
  assert.ok([null,'custodia_p3_ingest','custodia_p3_reader'].includes(role));
  return new Promise((resolve,reject)=>{
    const child=spawn('docker',['exec','-i',container,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','fixture','-d',database],{stdio:['pipe','pipe','pipe']});
    let out='',err='';
    child.stdout.on('data',x=>out+=x);
    child.stderr.on('data',x=>err+=x);
    child.on('error',reject);
    child.on('close',code=>code===0?resolve(out.trim()):reject(Error(err||'psql failed '+code)));
    child.stdin.on('error',reject);
    child.stdin.end("SET statement_timeout='5s';\n"+(role?'SET ROLE '+role+';\n':'')+sql+'\n');
  });
}
const write=sql=>psql(sql,{role:'custodia_p3_ingest'});
const read=sql=>psql(sql,{role:'custodia_p3_reader'});
// Synthetic P6 receipt; never fetched from GitHub or an external service.
const REPO='Animic-Protein/Animic-Protein.github.io', target='41', commit='a'.repeat(40);
const file='.github/workflows/validate.yml', hash=s=>createHash('sha256').update(s).digest('hex');
function receipt(){
  const m={schema:'navigator-activatio-mandate/0.1',issuer:'github-workflow-dispatch',actor:{login:'Animic-Protein',id:'313819743'},repository:REPO,repositoryId:'1327607978',ref:'main',commit,executorRunId:'42',attempt:1,preparedAt:'2026-12-27T16:00:00.000Z',issuedAt:'2026-12-27T16:01:00.000Z',expiresAt:'2026-12-27T16:15:00.000Z',allowed:[{operation:'repository.read',resource:file},{operation:'workflow.status.read',resource:'actions/runs/'+target}],maxRequests:2,readOnly:true};
  return {schema:'navigator-activatio-receipt/0.1',mandate:{...m,digest:hash(JSON.stringify(m))},adapter:'github-actions-authenticated-read',authority:'none',writeOperations:0,correction:false,targetedReadBudget:2,status:'completed',execution:'executed',attempted:2,receipts:[{operation:'repository.read',resource:file,commit,blobSha:'b'.repeat(40),contentSha256:'c'.repeat(64),bytes:4},{operation:'workflow.status.read',resource:'actions/runs/'+target,runId:target,workflowMatched:true,status:'completed',conclusion:'success',headSha:commit,interpretation:'run-metadata-only',url:'https://github.com/'+REPO+'/actions/runs/'+target}],ciVerification:'aggregate-run-only',completedAt:'2026-12-27T16:02:00.000Z'};
}

const result=integrate({receipt:receipt()});
const a=result.archivum;
const params=[a.id,a.receiptDigest,a.mandateDigest,result.oraculus.state];
const insert=(values=params)=>'SELECT '+schema+'.append_fixture('+values.map(q).join(',')+');';
const count=()=>read('SELECT count(*) FROM '+schema+'.evidence;');
before(async()=>{
  await psql('CREATE DATABASE '+db+';', {database:'constitutio_fixture'});
  await psql(await readFile(new URL('./custodia-p3.sql',import.meta.url),'utf8'));
});

test('P3.1: P6 synthetic candidate persists exactly across independent disconnected clients',async()=>{
  assert.equal(result.authority,'none');
  assert.equal(result.execution,'not-executed');
  assert.equal(result.oraculus.state,'QUIES');
  const writer=await write('SELECT pg_backend_pid(); '+insert());
  const reader=await read('SELECT pg_backend_pid(); SELECT row_to_json(e) FROM '+schema+'.evidence e;');
  const [writerPid,stored]=writer.split('\n'),[readerPid,json]=reader.split('\n');
  assert.notEqual(writerPid,readerPid);
  assert.equal(stored,'stored-fixture');
  const row=JSON.parse(json);
  assert.deepEqual([row.candidate_id,row.receipt_digest,row.mandate_digest,row.assessment],params);
  assert.equal(row.source,'synthetic-fixture-only');
  assert.equal(row.authority,'none');assert.equal(row.execution,'not-executed');
  assert.equal(row.promotion,'pending-human-review');
  assert.equal(await read('SELECT row_to_json(e) FROM '+schema+'.evidence e;'),json);
});
test('replay exact metadata is idempotent and conflicting replay is denied',async()=>{
  const results=await Promise.all(Array.from({length:6},()=>write(insert())));
  assert.deepEqual(results,Array(6).fill('already-present'));
  await assert.rejects(write(insert([params[0],'d'.repeat(64),params[2],params[3]])),/candidate conflict/);
  assert.equal(await count(),'1');
});
test('roles cannot edit evidence or grant authority',async()=>{
  await assert.rejects(read(insert()),/permission denied/);
  await assert.rejects(read("UPDATE "+schema+".evidence SET authority='yes';"),/permission denied/);
  await assert.rejects(write('DELETE FROM '+schema+'.candidates;'),/permission denied/);
  await assert.rejects(write('SELECT * FROM '+schema+'.candidates;'),/permission denied/);
  assert.equal(await read("SELECT authority FROM "+schema+".evidence;"),'none');
});
test('only fixed projection allowed; no arbitrary payload or extra authority',async()=>{
  await assert.rejects(write(insert([params[0],params[1],params[2],'AUTHORIZED'])),/invalid fixture projection/);
  await assert.rejects(write(insert(['invalid',params[1],params[2],params[3]])),/invalid fixture projection/);
  assert.equal(await count(),'1');
});
test('100 record cap, racing independent clients cannot exceed it',async()=>{
  const synthetic=i=>['integratio:'+hash('p3-candidate-'+i),hash('p3-receipt-'+i),hash('p3-mandate-'+i),'QUIES'];
  const statements=Array.from({length:98},(_,i)=>insert(synthetic(i))).join('\n');
  await write('BEGIN;\n'+statements+'\nCOMMIT;');
  const offers=await Promise.allSettled([98,99,100].map(i=>write(insert(synthetic(i)))));
  assert.equal(offers.filter(x=>x.status==='fulfilled').length,1);
  assert.equal(offers.filter(x=>x.status==='rejected'&&/fixture quota reached/.test(x.reason.message)).length,2);
  assert.equal(await count(),'100');
  assert.equal(await write(insert()),'already-present');
});
