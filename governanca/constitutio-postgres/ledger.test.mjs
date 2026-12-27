import {before,test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomUUID,createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {setTimeout as delay} from 'node:timers/promises';

const container=process.env.CONSTITUTIO_PG_CONTAINER;
const schema='constitutio_fixture',repo='Animic-Protein/Animic-Protein.github.io';
const actor='fixture:owner';
const q=x=>x===null?'NULL':"'"+String(x).replaceAll("'","''")+"'";
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const psql=(input,{worker=false,intruder=false,onOutput=()=>{},db='constitutio_fixture'}={})=>new Promise((resolve,reject)=>{
  assert.ok(['constitutio_fixture','constitutio_quarantine'].includes(db),'only the disposable fixture or its archive is permitted');
  assert.match(container??'',/^[0-9a-f]{12,64}$/,'only an isolated CI service container is permitted');
  const child=spawn('docker',['exec','-i',container,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','fixture','-d',db],{stdio:['pipe','pipe','pipe']});
  let out='',err='';
  child.stdout.on('data',x=>{out+=x;onOutput(out);});
  child.stderr.on('data',x=>err+=x);
  child.on('error',reject);child.on('close',code=>code===0?resolve(out.trim()):reject(new Error(err||'psql failed '+code)));
  const role=worker?'SET ROLE constitutio_fixture_worker;\n':intruder?'SET ROLE constitutio_fixture_intruder;\n':'';
  child.stdin.end(role+"SET statement_timeout='5s';\n"+input+'\n');
});
const worker=sql=>psql(sql,{worker:true});
const bool=async sql=>(await worker(sql))==='t';
const selectTransition=(fn,args)=>'SELECT '+schema+'.'+fn+'('+args.map(q).join(',')+');';
const newFixture=async({max=2,expired=false,future=false,one=false}={})=>{
  const mid=randomUUID(), issued=expired?"clock_timestamp()-interval '16 minutes'":future?"clock_timestamp()+interval '5 minutes'":"clock_timestamp()-interval '1 second'",
    expires=expired?"clock_timestamp()-interval '2 minutes'":"clock_timestamp()+interval '10 minutes'";
  const defs=[['repository.read','.github/workflows/validate.yml'],['workflow.status.read','actions/runs/52136523027']];
  const actions=defs.slice(0,one?1:2).map(([operation,resource])=>{
    const a={id:randomUUID(),operation,resource};
    return {...a,digest:digest({mid,actor,repo,...a})};
  });
  await psql('BEGIN; INSERT INTO '+schema+'.mandates(id,actor,repository,issued_at,expires_at,max_requests) VALUES('+[q(mid),q(actor),q(repo),issued,expires,max].join(',')+');\n'+
    actions.map(a=>'INSERT INTO '+schema+'.actions(id,mandate_id,operation,resource,digest) VALUES('+[a.id,mid,a.operation,a.resource,a.digest].map(q).join(',')+');').join('\n')+'\nCOMMIT;');
  return {mid,actions};
};
const reserveSQL=(f,a,request=randomUUID(),p={})=>selectTransition('reserve',[f.mid,a.id,request,p.actor??actor,p.operation??a.operation,p.resource??a.resource,p.digest??a.digest]);
const dispatchSQL=(f,a,request,p={})=>selectTransition('dispatch',[f.mid,a.id,request,p.actor??actor,p.digest??a.digest]);
const revokeSQL=(f,p=actor)=>selectTransition('revoke',[f.mid,p]);
const settleSQL=(f,a,request,outcome,result=null)=>selectTransition('settle',[f.mid,a.id,request,actor,a.digest,outcome,result]);
const state=async a=>psql('SELECT state FROM '+schema+'.actions WHERE id='+q(a.id)+';');
const consumed=async f=>Number(await psql('SELECT consumed FROM '+schema+'.mandates WHERE id='+q(f.mid)+';'));
const count=async(f,kind)=>Number(await psql('SELECT count(*) FROM '+schema+'.events WHERE mandate_id='+q(f.mid)+' AND kind='+q(kind)+';'));

before(async()=>{await psql(await readFile(new URL('./schema.sql',import.meta.url),'utf8'));});

test('PG17, distinct backend processes, no external executor',async()=>{
  const v=await psql("SELECT current_setting('server_version_num');");
  assert.match(v,/^17[0-9]{4}$/);
  const clients=await Promise.all([psql('SELECT pg_backend_pid(); SELECT pg_sleep(0.15);'),psql('SELECT pg_backend_pid(); SELECT pg_sleep(0.15);')]);
  assert.notEqual(clients[0],clients[1]);
});
test('eight independent clients race for one reservation, a single winner',async()=>{
  const f=await newFixture({one:true}),a=f.actions[0];
  const requests=Array.from({length:8},()=>randomUUID());
  const results=await Promise.all(requests.map(request=>worker('BEGIN; '+reserveSQL(f,a,request)+' SELECT pg_sleep(0.1); COMMIT;')));
  assert.equal(results.filter(x=>x==='t').length,1);assert.equal(results.filter(x=>x==='f').length,7);
  assert.equal(await consumed(f),1);assert.equal(await count(f,'reserved'),1);
  assert.equal(await state(a),'reserved');
});
test('two actions race for a single remaining budget',async()=>{
  const f=await newFixture({max:1});
  const result=await Promise.all(f.actions.map(a=>bool(reserveSQL(f,a))));
  assert.equal(result.filter(Boolean).length,1);assert.equal(await consumed(f),1);
});
test('two authorized, distinct actions exhaust the budget',async()=>{
  const f=await newFixture();
  assert.deepEqual(await Promise.all(f.actions.map(a=>bool(reserveSQL(f,a)))),[true,true]);
  assert.equal(await consumed(f),2);
  assert.equal(await bool(reserveSQL(f,f.actions[0])),false);
});
test('request ID globally unique across two mandates, loser consumes no budget',async()=>{
  const f=await newFixture({one:true}),g=await newFixture({one:true}),request=randomUUID();
  const got=await Promise.all([bool(reserveSQL(f,f.actions[0],request)),bool(reserveSQL(g,g.actions[0],request))]);
  assert.equal(got.filter(Boolean).length,1);
  assert.equal(await consumed(f)+await consumed(g),1);
  assert.equal(await count(f,'reserved')+await count(g,'reserved'),1);
});
test('actor, unknown action, operation, resource and digest denied with no consumption',async()=>{
  const f=await newFixture(),a=f.actions[0];
  for(const p of [{actor:'fixture:other'},{operation:'repository.write'},{resource:'.github/workflows/other.yml'},{digest:'1'.repeat(64)}]){
    assert.equal(await bool(reserveSQL(f,a,randomUUID(),p)),false);
  }
  assert.equal(await bool(reserveSQL(f,{...a,id:randomUUID()})),false);
  assert.equal(await consumed(f),0);
});
test('database rejects another repository or write operation even for fixture issuer',async()=>{
  await assert.rejects(psql("INSERT INTO "+schema+".mandates(id,actor,repository,issued_at,expires_at,max_requests) VALUES("+[q(randomUUID()),q(actor),q('other/repository'),'clock_timestamp()','clock_timestamp()+interval \'1 minute\'','1'].join(',')+");"),/check constraint/i);
  const f=await newFixture({one:true});
  await assert.rejects(psql('INSERT INTO '+schema+'.actions(id,mandate_id,operation,resource,digest) VALUES('+[randomUUID(),f.mid,'repository.write','file',digest('bad')].map(q).join(',')+');'),/check constraint/i);
});
test('expired mandate denied before reservation',async()=>{
  const f=await newFixture({expired:true});
  assert.equal(await bool(reserveSQL(f,f.actions[0])),false);assert.equal(await consumed(f),0);
});
test('revocation racing reservation is terminal before dispatch',async()=>{
  const f=await newFixture(),a=f.actions[0],r=randomUUID();
  const [,revoked]=await Promise.all([bool(reserveSQL(f,a,r)),bool(revokeSQL(f))]);
  assert.equal(revoked,true);assert.equal(await state(a),'revoked');
  assert.equal(await bool(dispatchSQL(f,a,r)),false);assert.equal(await count(f,'dispatched'),0);
});
test('revocation after committed reservation blocks dispatch and replay',async()=>{
  const f=await newFixture(),a=f.actions[0],r=randomUUID();
  assert.equal(await bool(reserveSQL(f,a,r)),true);
  assert.equal(await bool(revokeSQL(f)),true);
  assert.equal(await state(a),'revoked');assert.equal(await consumed(f),1);
  assert.equal(await bool(dispatchSQL(f,a,r)),false);
  assert.equal(await bool(reserveSQL(f,a)),false);
});
test('eight independent clients race for one dispatch, one committed transition',async()=>{
  const f=await newFixture(),a=f.actions[0],r=randomUUID();
  assert.equal(await bool(reserveSQL(f,a,r)),true);
  assert.equal(await bool(dispatchSQL(f,a,randomUUID())),false);
  const results=await Promise.all(Array.from({length:8},()=>worker('BEGIN; '+dispatchSQL(f,a,r)+' SELECT pg_sleep(0.1); COMMIT;')));
  assert.equal(results.filter(x=>x==='t').length,1);
  assert.equal(await count(f,'dispatched'),1);assert.equal(await state(a),'dispatched');
});
test('revocation racing dispatch linearized by the shared parent lock',async()=>{
  const f=await newFixture(),a=f.actions[0],r=randomUUID();
  assert.equal(await bool(reserveSQL(f,a,r)),true);
  const [dispatched,revoked]=await Promise.all([bool(dispatchSQL(f,a,r)),bool(revokeSQL(f))]);
  assert.equal(revoked,true);
  assert.equal(await state(a),dispatched?'dispatched':'revoked');
  assert.equal(await bool(dispatchSQL(f,a,r)),false);
  assert.equal(await count(f,'dispatched'),Number(dispatched));
});
test('expiration during lock wait is rechecked at dispatch',async()=>{
  const f=await newFixture(),a=f.actions[0],r=randomUUID();
  assert.equal(await bool(reserveSQL(f,a,r)),true);
  // The fixture admin shortens the expiry while holding the parent row.
  let unlockSignal;const acquired=new Promise(resolve=>{unlockSignal=resolve});
  const lock=psql('BEGIN; UPDATE '+schema+".mandates SET expires_at=clock_timestamp()+interval '1 second' WHERE id="+q(f.mid)+"; SELECT 'locked'; SELECT pg_sleep(2.5); COMMIT;",{onOutput:out=>{if(out.includes('locked'))unlockSignal();}});
  await Promise.race([acquired,lock]);
  const attempt=bool(dispatchSQL(f,a,r));
  await lock;
  assert.equal(await attempt,false);assert.equal(await state(a),'reserved');

});
test('pre-commit rollback leaves no authorization consumed',async()=>{
  const f=await newFixture(),a=f.actions[0],r=randomUUID();
  assert.equal(await worker('BEGIN; '+reserveSQL(f,a,r)+' ROLLBACK;'),'t');
  assert.equal(await state(a),'pending');assert.equal(await consumed(f),0);
  assert.equal(await count(f,'reserved'),0);
  assert.equal(await bool(reserveSQL(f,a,randomUUID())),true);
});
test('committed dispatch survives new clients; uncertain result is not retryable',async()=>{
  const f=await newFixture(),a=f.actions[0],r=randomUUID();
  assert.equal(await bool(reserveSQL(f,a,r)),true);
  assert.equal(await bool(dispatchSQL(f,a,r)),true); // client disconnects after commit
  assert.equal(await state(a),'dispatched');
  assert.equal(await bool(dispatchSQL(f,a,r)),false);
  assert.equal(await bool(settleSQL(f,a,r,'uncertain')),true);
  assert.equal(await state(a),'uncertain');
  assert.equal(await bool(dispatchSQL(f,a,r)),false);assert.equal(await bool(reserveSQL(f,a)),false);
  assert.equal(await bool(settleSQL(f,a,r,'settled',digest('late'))),false);
  assert.equal(await count(f,'uncertain'),1);
});
test('revoke after dispatch does not imply undo; separate settlement records result',async()=>{
  const f=await newFixture(),a=f.actions[0],r=randomUUID();
  assert.equal(await bool(reserveSQL(f,a,r)),true);assert.equal(await bool(dispatchSQL(f,a,r)),true);
  assert.equal(await bool(revokeSQL(f)),true);assert.equal(await state(a),'dispatched');
  assert.equal(await bool(settleSQL(f,a,r,'settled',digest('fixture-result'))),true);
  assert.equal(await state(a),'settled');assert.equal(await bool(dispatchSQL(f,a,r)),false);
  assert.equal(await count(f,'settled'),1);
});
test('worker cannot directly mutate or erase custody, intruder cannot use functions',async()=>{
  const f=await newFixture(),a=f.actions[0];
  await assert.rejects(worker('UPDATE '+schema+'.mandates SET consumed=0 WHERE id='+q(f.mid)+';'),/permission denied/i);
  await assert.rejects(worker('DELETE FROM '+schema+'.events;'),/permission denied/i);
  await assert.rejects(psql(reserveSQL(f,a),{intruder:true}),/permission denied/i);
  assert.equal(await consumed(f),0);
});

// 0.2: bounded faults and cold recovery; never connect to external databases.
const docker=(args)=>new Promise((resolve,reject)=>{
  assert.match(container??'',/^[0-9a-f]{12,64}$/,'only an isolated CI service container is permitted');
  const child=spawn('docker',args,{stdio:['ignore','pipe','pipe']});
  let out='',err='';
  child.stdout.on('data',x=>out+=x);child.stderr.on('data',x=>err+=x);
  child.on('error',reject);child.on('close',code=>code===0?resolve(out):reject(new Error(err||'docker failed '+code)));
});
const until=async(fn,label,maxMs=12000)=>{
  const deadline=Date.now()+maxMs;
  while(Date.now()<deadline){
    const value=await fn();if(value)return value;
    await delay(100);
  }
  throw new Error('timeout: '+label);
};
// Only terminate an identified, tagged fixture client while it sleeps.
const terminateSleeping=async tag=>{
  const pid=await until(async()=>{
    const result=await psql("SELECT pid FROM pg_stat_activity WHERE datname=current_database() AND application_name="+q(tag)+" AND wait_event='PgSleep';");
    return /^\d+$/.test(result)?result:null;
  },'fixture client sleeping');
  assert.equal(await psql('SELECT pg_terminate_backend('+pid+',5000);'),'t');
};
const interrupted=(sql,tag)=>psql(
  'SET application_name='+q(tag)+"; SET statement_timeout='30s';\n\\o /dev/null\n"+sql,
  {worker:true}
).then(()=>null,error=>error);
const assertInterrupted=error=>assert.match(error?.message??'',/terminating connection|server closed the connection|connection to server was lost/i);

test('future mandate cannot reserve or dispatch before its start',async()=>{
  const f=await newFixture({future:true,one:true}),a=f.actions[0];
  assert.equal(await bool(reserveSQL(f,a)),false);
  assert.equal(await state(a),'pending');assert.equal(await consumed(f),0);
  // Artificial fixture-admin clock boundary: previously reserved, now not yet valid.
  const g=await newFixture({one:true}),b=g.actions[0],r=randomUUID();
  assert.equal(await bool(reserveSQL(g,b,r)),true);
  await psql('UPDATE '+schema+".mandates SET issued_at=clock_timestamp()+interval '5 minutes' WHERE id="+q(g.mid)+";");
  assert.equal(await bool(dispatchSQL(g,b,r)),false);assert.equal(await state(b),'reserved');
  assert.equal(await count(g,'dispatched'),0);
});
test('client terminated before commit rolls back reservation and audit',async()=>{
  const f=await newFixture({one:true}),a=f.actions[0],r=randomUUID(),tag='fixture-precommit-'+randomUUID();
  const client=interrupted('BEGIN; '+reserveSQL(f,a,r)+' SELECT pg_sleep(30); COMMIT;',tag);
  await terminateSleeping(tag);
  assertInterrupted(await client);
  assert.equal(await state(a),'pending');assert.equal(await consumed(f),0);assert.equal(await count(f,'reserved'),0);
  assert.equal(await bool(reserveSQL(f,a,r)),true);
});
test('client terminated after commit with suppressed reply cannot redispatch',async()=>{
  const f=await newFixture({one:true}),a=f.actions[0],r=randomUUID(),tag='fixture-postcommit-'+randomUUID();
  assert.equal(await bool(reserveSQL(f,a,r)),true);
  const client=interrupted('BEGIN; '+dispatchSQL(f,a,r)+' COMMIT; SELECT pg_sleep(30);',tag);
  await terminateSleeping(tag);
  assertInterrupted(await client);
  assert.equal(await state(a),'dispatched');assert.equal(await consumed(f),1);
  assert.equal(await count(f,'dispatched'),1);assert.equal(await bool(dispatchSQL(f,a,r)),false);
  assert.equal(await bool(settleSQL(f,a,r,'uncertain')),true);
  assert.equal(await state(a),'uncertain');assert.equal(await bool(dispatchSQL(f,a,r)),false);
});
test('controlled service restart preserves consumed budget, revocation and terminal uncertainty',async()=>{
  const f=await newFixture(),a=f.actions[0],b=f.actions[1],r=randomUUID();
  assert.equal(await bool(reserveSQL(f,a,r)),true);
  assert.equal(await bool(dispatchSQL(f,a,r)),true);
  assert.equal(await bool(settleSQL(f,a,r,'uncertain')),true);
  assert.equal(await bool(revokeSQL(f)),true);
  const expected=await count(f,'revoked');
  await docker(['restart','--time','5',container]);
  await until(async()=>{
    try{return await psql('SELECT 1;')==='1';}catch{return false;}
  },'PG17 fixture restarted',30000);
  assert.equal(await state(a),'uncertain');assert.equal(await state(b),'revoked');
  assert.equal(await consumed(f),1);assert.equal(await count(f,'dispatched'),1);
  assert.equal(await count(f,'uncertain'),1);assert.equal(await count(f,'revoked'),expected);
  assert.equal(await bool(dispatchSQL(f,a,r)),false);assert.equal(await bool(reserveSQL(f,b)),false);
});
test('stale logical snapshot is evidence-only: quarantine forbids all transitions',async()=>{
  const f=await newFixture({one:true}),g=await newFixture({one:true}),h=await newFixture({one:true});
  const a=f.actions[0],b=g.actions[0],c=h.actions[0],r=randomUUID(),s=randomUUID(),t=randomUUID();
  assert.equal(await bool(reserveSQL(g,b,s)),true);
  assert.equal(await bool(reserveSQL(h,c,t)),true);assert.equal(await bool(dispatchSQL(h,c,t)),true);
  // Archive only the temporary fixture schema; no actual mandate or external service.
  const snapshot=await docker(['exec',container,'pg_dump','-U','fixture','-d','constitutio_fixture','--schema=constitutio_fixture','--format=plain']);
  assert.ok(snapshot.includes('CREATE SCHEMA constitutio_fixture'));
  // Simulate authority consumed or revoked after the historical backup was taken.
  assert.equal(await bool(reserveSQL(f,a,r)),true);assert.equal(await bool(dispatchSQL(f,a,r)),true);
  assert.equal(await bool(revokeSQL(g)),true);
  assert.equal(await bool(settleSQL(h,c,t,'uncertain')),true);
  // Restore ONLY into the exact quarantine name, never into the live name.
  await psql('CREATE DATABASE constitutio_quarantine;');
  const archive=sql=>psql(sql,{db:'constitutio_quarantine'});
  const archiveWorker=sql=>psql(sql,{db:'constitutio_quarantine',worker:true});
  await archive(snapshot);
  const archivedState=x=>archive('SELECT state FROM '+schema+'.actions WHERE id='+q(x.id)+';');
  assert.equal(await archivedState(a),'pending');assert.equal(await archivedState(b),'reserved');assert.equal(await archivedState(c),'dispatched');
  const events=await archive('SELECT count(*) FROM '+schema+'.events;');
  // Archived functions still exist (including old worker ACLs), but the DB-name fence denies use.
  for(const sql of [reserveSQL(f,a,r),dispatchSQL(g,b,s),revokeSQL(f),settleSQL(h,c,t,'settled',digest('stale'))]){
    assert.equal(await archiveWorker(sql),'f');
  }
  assert.equal(await archive('SELECT count(*) FROM '+schema+'.events;'),events);
  assert.equal(await archivedState(a),'pending');assert.equal(await archivedState(b),'reserved');assert.equal(await archivedState(c),'dispatched');
  // Additional quarantine defense after checking the fence itself.
  await psql('REVOKE CONNECT ON DATABASE constitutio_quarantine FROM PUBLIC; ALTER DATABASE constitutio_quarantine SET default_transaction_read_only=on;');
  assert.equal(await state(a),'dispatched');assert.equal(await state(b),'revoked');assert.equal(await state(c),'uncertain');
  assert.equal(await bool(dispatchSQL(f,a,r)),false);assert.equal(await bool(dispatchSQL(g,b,s)),false);
});
