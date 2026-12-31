import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash,generateKeyPairSync,sign} from 'node:crypto';
import {integrate,witnessBytes} from './integratio.mjs';

const REPO='Animic-Protein/Animic-Protein.github.io', target='41', commit='a'.repeat(40);
const file='.github/workflows/validate.yml', hash=s=>createHash('sha256').update(s).digest('hex');
function receipt(){
  const m={schema:'navigator-activatio-mandate/0.1',issuer:'github-workflow-dispatch',actor:{login:'Animic-Protein',id:'313819743'},repository:REPO,repositoryId:'1327607978',ref:'main',commit,executorRunId:'42',attempt:1,preparedAt:'2026-12-27T16:00:00.000Z',issuedAt:'2026-12-27T16:01:00.000Z',expiresAt:'2026-12-27T16:15:00.000Z',allowed:[{operation:'repository.read',resource:file},{operation:'workflow.status.read',resource:'actions/runs/'+target}],maxRequests:2,readOnly:true};
  return {schema:'navigator-activatio-receipt/0.1',mandate:{...m,digest:hash(JSON.stringify(m))},adapter:'github-actions-authenticated-read',authority:'none',writeOperations:0,correction:false,targetedReadBudget:2,status:'completed',execution:'executed',attempted:2,receipts:[{operation:'repository.read',resource:file,commit,blobSha:'b'.repeat(40),contentSha256:'c'.repeat(64),bytes:4},{operation:'workflow.status.read',resource:'actions/runs/'+target,runId:target,workflowMatched:true,status:'completed',conclusion:'success',headSha:commit,interpretation:'run-metadata-only',url:'https://github.com/'+REPO+'/actions/runs/'+target}],ciVerification:'aggregate-run-only',completedAt:'2026-12-27T16:02:00.000Z'};
}
function fixture(r=receipt()){
  const data=integrate({receipt:r}).mirall, registry=[], make=(name,domain)=>{
    const {publicKey,privateKey}=generateKeyPairSync('ed25519');
    registry.push({witness:name,domain,publicKey:publicKey.export({format:'pem',type:'spki'}),revoked:false});
    return (digest=data.receiptDigest,subject=data.mandateDigest)=>{
      const w={schema:'testimonium-evidence/0.4-sandbox',witness:name,subject,digest};
      return {...w,signature:sign(null,witnessBytes(w),privateKey).toString('base64')};
    };
  };
  const a=make('a','fixture-a'),b=make('b','fixture-b'),c=make('c','fixture-a');
  return {r,registry,a,b,c,run:(witnesses)=>integrate({receipt:r,registry,witnesses})};
}
test('P6.1 historical receipt without witnesses stays QUIES; never authorizes or executes',()=>{
  const result=integrate({receipt:receipt()});
  assert.equal(result.oraculus.state,'QUIES');assert.equal(result.mirall.historicalExecution,'executed');
  assert.equal(result.mirall.origin,'unverified-by-adapter');assert.equal(result.execution,'not-executed');
  assert.equal(result.authority,'none');assert.equal(result.archivum.custodyState,'external_unverified');assert.equal(result.archivum.promotion,'pending-human-review');
});
test('P6.2 distinct fixture domains project evidence only; replay is idempotent',()=>{
  const f=fixture(),a=f.a(),b=f.b(),r=f.run([a,b]);
  assert.equal(r.oraculus.state,'CORROBORATED_FIXTURE_ONLY');assert.equal(r.authority,'none');assert.equal(r.execution,'not-executed');
  assert.equal(r.mirall.attestation.verifiedHistorical,2);assert.equal(r.mirall.attestation.proofs.length,2);
  assert.deepEqual(r,f.run([b,a,a]));assert.ok(r.oraculus.limitations.includes('aggregate-run-not-individual-browser-validation'));
});
test('P6.3 duplicates, shared domains and shared key do not manufacture independence',()=>{
  const f=fixture(),a=f.a(),b=f.b();
  assert.equal(f.run([a,a,f.c()]).oraculus.state,'QUIES');
  f.registry[1].publicKey=f.registry[0].publicKey;
  assert.equal(f.run([a,b]).oraculus.state,'QUIES');
});
test('P6.4 signature tamper, wrong subject, contradiction and malformed inputs fail closed',()=>{
  const f=fixture();
  for(const w of [{...f.a(),signature:'bad'},f.a('d'.repeat(64)),f.a(undefined,'e'.repeat(64)),null]){
    assert.equal(f.run([f.a(),f.b(),w]).oraculus.state,'QUIES');
  }
  for(const x of [null,{},[],{...f.r,token:'never-echo-me'},{...f.r,writeOperations:1},{...f.r,mandate:{...f.r.mandate,maxRequests:99}}]){
    const o=integrate({receipt:x});assert.equal(o.oraculus.state,'QUIES');assert.equal(o.archivum,null);assert.ok(!JSON.stringify(o).includes('never-echo-me'));
  }
  for(const x of [null,{},[null]])assert.equal(integrate({receipt:f.r,witnesses:x}).oraculus.state,'QUIES');
});
test('P6.5 revocation removes quorum but keeps historical signed evidence and creates a different candidate',()=>{
  const f=fixture(),w=[f.a(),f.b()],before=f.run(w);
  f.registry[1].revoked=true;const after=f.run(w);
  assert.equal(after.oraculus.state,'QUIES');assert.equal(after.mirall.attestation.verifiedHistorical,2);assert.equal(after.mirall.attestation.fixtureDomains,1);
  assert.notEqual(after.archivum.id,before.archivum.id);assert.equal(after.archivum.receiptDigest,before.archivum.receiptDigest);
  assert.equal(after.mirall.attestation.proofs.filter(p=>p.revoked).length,1);
});
test('P6.6 missing response, incorrect run and expired historical completion remain QUIES',()=>{
  const r=receipt();
  const {ciVerification,completedAt,...partial}=r;
  const f=fixture({...partial,status:'quiet',execution:'uncertain',attempted:2,receipts:[r.receipts[0]],code:'read-interrupted-or-invalid-response'});
  assert.equal(f.run([f.a(),f.b()]).oraculus.state,'QUIES');
  const g=fixture({...r,receipts:[r.receipts[0],{...r.receipts[1],status:'completed',conclusion:'failure'}]});
  assert.equal(g.run([g.a(),g.b()]).oraculus.state,'QUIES');
  assert.equal(integrate({receipt:{...r,completedAt:r.mandate.expiresAt}}).archivum,null);
  assert.equal(integrate({receipt:{...r,receipts:[r.receipts[0],{...r.receipts[1],resource:'actions/runs/99'}]}}).archivum,null);
});
test('P6.7 unexpected input, invalid registry and unknown sources never throw or authorize',()=>{
  for(const x of [null,42,[],{receipt:receipt(),extra:'forbidden'}])assert.equal(integrate(x).oraculus.state,'QUIES');
  assert.equal(integrate({receipt:receipt(),registry:[{}]}).oraculus.state,'QUIES');
  assert.equal(integrate({receipt:receipt(),witnesses:Array(129).fill(null)}).oraculus.state,'QUIES');
});
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
test('P6.8 CLI gives QUIES exit status without witnesses and rejects malformed JSON',()=>{
  const cli=fileURLToPath(new URL('./integratio-cli.mjs',import.meta.url));
  const result=spawnSync(process.execPath,[cli],{input:JSON.stringify({receipt:receipt()}),encoding:'utf8'});
  assert.equal(result.status,2);const out=JSON.parse(result.stdout);assert.equal(out.oraculus.state,'QUIES');assert.equal(out.archivum.evidence.mandate.digest,receipt().mandate.digest);
  const bad=spawnSync(process.execPath,[cli],{input:'{"token":"never-echo-me"}',encoding:'utf8'});
  assert.equal(bad.status,2);assert.ok(!bad.stdout.includes('never-echo-me'));assert.equal(JSON.parse(bad.stdout).archivum,null);
});
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
test('P6.9 CLI requires registry supplied separately; positive result remains fixture-only',()=>{
  const dir=mkdtempSync(join(tmpdir(),'integratio-fixture-'));
  try{
    const f=fixture(), registryPath=join(dir,'trusted-fixture.json'), cli=fileURLToPath(new URL('./integratio-cli.mjs',import.meta.url));
    writeFileSync(registryPath,JSON.stringify(f.registry));
    const input=JSON.stringify({receipt:f.r,witnesses:[f.a(),f.b()]});
    const result=spawnSync(process.execPath,[cli,registryPath],{input,encoding:'utf8',timeout:5000});
    assert.equal(result.status,0);const out=JSON.parse(result.stdout);assert.equal(out.oraculus.state,'CORROBORATED_FIXTURE_ONLY');assert.equal(out.execution,'not-executed');assert.equal(out.authority,'none');
    const self=spawnSync(process.execPath,[cli],{input:JSON.stringify({receipt:f.r,witnesses:[f.a(),f.b()],registry:f.registry}),encoding:'utf8'});
    assert.equal(self.status,2);assert.equal(JSON.parse(self.stdout).archivum,null);
  }finally{rmSync(dir,{recursive:true,force:true})}
});
