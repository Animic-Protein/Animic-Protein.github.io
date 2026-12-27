import {before,test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {randomUUID,createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';

const container=process.env.CONSTITUTIO_PG_CONTAINER;
const schema='constitutio_fixture',repo='Animic-Protein/Animic-Protein.github.io';
const actor='fixture:owner';
const q=x=>x===null?'NULL':"'"+String(x).replaceAll("'","''")+"'";
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const psql=(input,{worker=false,intruder=false,onOutput=()=>{}}={})=>new Promise((resolve,reject)=>{
  assert.match(container??'',/^[0-9a-f]{12,64}$/,'only an isolated CI service container is permitted');
  const child=spawn('docker',['exec','-i',container,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-U','fixture','-d','constitutio_fixture'],{stdio:['pipe','pipe','pipe']});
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
const newFixture=async({max=2,expired=false,one=false}={})=>{
  const mid=randomUUID(), issued=expired?"clock_timestamp()-interval '16 minutes'":"clock_timestamp()-interval '1 second'",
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
