// INTEGRATIO 0.4 — historical evidence projection, not an EXECUTOR.
// No network, DB, credential, dispatch or production storage capability.
import {createHash, createPublicKey, verify} from 'node:crypto';

const REPO='Animic-Protein/Animic-Protein.github.io';
const RESOURCE='.github/workflows/validate.yml';
const sha40=/^[a-f0-9]{40}$/, sha64=/^[a-f0-9]{64}$/;
const ID=/^[1-9][0-9]{0,15}$/, LABEL=/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,63}$/;
const isId=x=>typeof x==='string'&&ID.test(x)&&Number.isSafeInteger(Number(x));
const isHash=(x,re)=>typeof x==='string'&&re.test(x);
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const digest=x=>createHash('sha256').update(x).digest('hex');
const keys=(x,expected)=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===expected.length&&expected.every(k=>Object.hasOwn(x,k));
const expect=(ok)=>{if(!ok)throw new Error('invalid-evidence')};
const OP1='repository.read', OP2='workflow.status.read';
const mandateFields=['schema','issuer','actor','repository','repositoryId','ref','commit','executorRunId','attempt','preparedAt','issuedAt','expiresAt','allowed','maxRequests','readOnly','digest'];
const common=['schema','mandate','adapter','authority','writeOperations','correction','targetedReadBudget','status','execution','attempted','receipts'];
const states=['queued','in_progress','completed','requested','waiting','pending','unknown'];
const conclusions=['success','failure','cancelled','skipped','timed_out','action_required','neutral','stale','startup_failure',null];
const runPath=id=>'actions/runs/'+id;

// Reconstruct the exact field order used by ACTIVATIO 0.1 before checking its digest.
// A correct digest alone does not authenticate provenance.
function normalise(receipt){
  const done=receipt?.status==='completed';
  expect(keys(receipt,[...common,...(done?['ciVerification','completedAt']:['code'])]));
  const m=receipt.mandate;
  expect(keys(m,mandateFields)&&keys(m.actor,['login','id'])&&m.schema==='navigator-activatio-mandate/0.1'&&m.issuer==='github-workflow-dispatch'&&m.actor.login==='Animic-Protein'&&m.actor.id==='313819743'&&m.repository===REPO&&m.repositoryId==='1327607978'&&m.ref==='main'&&isHash(m.commit,sha40)&&isId(m.executorRunId)&&m.attempt===1&&m.maxRequests===2&&m.readOnly===true);
  expect([m.preparedAt,m.issuedAt,m.expiresAt].every(date)&&Date.parse(m.expiresAt)-Date.parse(m.preparedAt)===900000&&Date.parse(m.issuedAt)>=Date.parse(m.preparedAt)&&Date.parse(m.issuedAt)<Date.parse(m.expiresAt));
  expect(Array.isArray(m.allowed)&&m.allowed.length===2&&m.allowed.every(x=>keys(x,['operation','resource']))&&m.allowed[0].operation===OP1&&m.allowed[0].resource===RESOURCE&&m.allowed[1].operation===OP2&&typeof m.allowed[1].resource==='string');
  const target=m.allowed[1].resource.split('/').at(-1);
  expect(isId(target)&&m.allowed[1].resource===runPath(target));
  const mandate={schema:m.schema,issuer:m.issuer,actor:{login:m.actor.login,id:m.actor.id},repository:m.repository,repositoryId:m.repositoryId,ref:m.ref,commit:m.commit,executorRunId:m.executorRunId,attempt:1,preparedAt:m.preparedAt,issuedAt:m.issuedAt,expiresAt:m.expiresAt,allowed:[{operation:OP1,resource:RESOURCE},{operation:OP2,resource:runPath(target)}],maxRequests:2,readOnly:true};
  expect(isHash(m.digest,sha64)&&digest(JSON.stringify(mandate))===m.digest);
  expect(receipt.schema==='navigator-activatio-receipt/0.1'&&receipt.adapter==='github-actions-authenticated-read'&&receipt.authority==='none'&&receipt.writeOperations===0&&receipt.correction===false&&receipt.targetedReadBudget===2&&Number.isInteger(receipt.attempted)&&receipt.attempted>=0&&receipt.attempted<=2&&Array.isArray(receipt.receipts)&&receipt.receipts.length<=receipt.attempted);
  const receipts=[];
  if(receipt.receipts.length>0){
    const r=receipt.receipts[0];
    expect(keys(r,['operation','resource','commit','blobSha','contentSha256','bytes'])&&r.operation===OP1&&r.resource===RESOURCE&&r.commit===m.commit&&isHash(r.blobSha,sha40)&&isHash(r.contentSha256,sha64)&&Number.isInteger(r.bytes)&&r.bytes>=0&&r.bytes<=65536);
    receipts.push({operation:OP1,resource:RESOURCE,commit:m.commit,blobSha:r.blobSha,contentSha256:r.contentSha256,bytes:r.bytes});
  }
  if(receipt.receipts.length>1){
    const r=receipt.receipts[1];
    expect(keys(r,['operation','resource','runId','workflowMatched','status','conclusion','headSha','interpretation','url'])&&r.operation===OP2&&r.resource===runPath(target)&&r.runId===target&&typeof r.workflowMatched==='boolean'&&states.includes(r.status)&&conclusions.includes(r.conclusion)&&(r.headSha===null||isHash(r.headSha,sha40))&&r.interpretation===(r.workflowMatched?'run-metadata-only':'QUIES-unrecognized-workflow')&&r.url==='https://github.com/'+REPO+'/'+runPath(target));
    receipts.push({operation:OP2,resource:runPath(target),runId:target,workflowMatched:r.workflowMatched,status:r.status,conclusion:r.conclusion,headSha:r.headSha,interpretation:r.interpretation,url:r.url});
  }
  const clean={schema:receipt.schema,mandate:{...mandate,digest:m.digest},adapter:receipt.adapter,authority:'none',writeOperations:0,correction:false,targetedReadBudget:2,status:receipt.status,execution:receipt.execution,attempted:receipt.attempted,receipts};
  if(done){
    expect(receipt.execution==='executed'&&receipt.attempted===2&&receipts.length===2&&receipt.ciVerification===(receipts[1].workflowMatched?'aggregate-run-only':'QUIES')&&date(receipt.completedAt)&&Date.parse(receipt.completedAt)>=Date.parse(m.issuedAt)&&Date.parse(receipt.completedAt)<Date.parse(m.expiresAt));
    return {...clean,ciVerification:receipt.ciVerification,completedAt:receipt.completedAt};
  }
  expect(receipt.status==='quiet'&&receipt.code==='read-interrupted-or-invalid-response'&&receipt.execution===(receipt.attempted>receipts.length?'uncertain':receipts.length?'partial':'not-executed'));
  return {...clean,code:receipt.code};
}
const witnessSchema='testimonium-evidence/0.4-sandbox';
export function witnessBytes(w){
  return Buffer.from(JSON.stringify([witnessSchema,w.witness,w.subject,w.digest]));
}
function assess(witnesses, registry, subject, expected){
  try{
    expect(Array.isArray(witnesses)&&witnesses.length<=128&&Array.isArray(registry)&&registry.length<=128);
    const entries=new Map(), fingerprints=new Set(), historical=new Map(), domains=new Set(), distinct=new Set();
    for(const entry of registry){
      expect(keys(entry,['witness','domain','publicKey','revoked'])&&typeof entry.witness==='string'&&LABEL.test(entry.witness)&&typeof entry.domain==='string'&&LABEL.test(entry.domain)&&typeof entry.publicKey==='string'&&entry.publicKey.length<=2048&&typeof entry.revoked==='boolean'&&!entries.has(entry.witness));
      expect(/^-----BEGIN PUBLIC KEY-----\r?\n/.test(entry.publicKey));
      const key=createPublicKey(entry.publicKey);
      expect(key.asymmetricKeyType==='ed25519');
      const fingerprint=digest(key.export({format:'der',type:'spki'}));
      expect(!fingerprints.has(fingerprint));
      fingerprints.add(fingerprint); entries.set(entry.witness,{key,fingerprint,domain:entry.domain,revoked:entry.revoked});
    }
    for(const w of witnesses){
      expect(keys(w,['schema','witness','subject','digest','signature'])&&w.schema===witnessSchema&&w.subject===subject&&isHash(w.digest,sha64)&&typeof w.witness==='string'&&entries.has(w.witness)&&typeof w.signature==='string'&&/^[A-Za-z0-9+/]{86}==$/.test(w.signature));
      const e=entries.get(w.witness), signature=Buffer.from(w.signature,'base64');
      expect(signature.length===64&&signature.toString('base64')===w.signature&&verify(null,witnessBytes(w),e.key,signature));
      historical.set(digest(witnessBytes(w)),{schema:w.schema,witness:w.witness,subject:w.subject,digest:w.digest,signature:w.signature,keyFingerprint:e.fingerprint,fixtureDomain:e.domain,revoked:e.revoked});
      if(e.revoked)continue;
      distinct.add(w.digest);
      if(w.digest===expected)domains.add(e.domain);
    }
    const reason=distinct.size>1||distinct.size===1&&!distinct.has(expected)?'contradictory-testimony':domains.size<2?'insufficient-fixture-domains':null;
    return {reason,verifiedHistorical:historical.size,fixtureDomains:domains.size,proofs:[...historical].sort(([a],[b])=>a.localeCompare(b)).map(([,p])=>p)};
  }catch{return {reason:'invalid-testimony-or-registry',verifiedHistorical:0,fixtureDomains:0,proofs:[]}}
}
const quiet=(reason)=>({schema:'constitutio-integratio/0.4-sandbox',mode:'offline-evidence-only',authority:'none',execution:'not-executed',mirall:null,oraculus:{state:'QUIES',reasons:[reason],authority:'none'},archivum:null});
// Evidence from an unverified origin and locally declared trust domains is never a real authorization.
// Only strictly shaped historical receipts and allowlisted metadata leave the adapter.
export function integrate(input={}){
  try{
    expect(input!==null&&typeof input==='object'&&!Array.isArray(input)&&Object.keys(input).every(k=>['receipt','witnesses','registry'].includes(k)));
    const {receipt,witnesses=[],registry=[]}=input;
    const clean=normalise(receipt);
    const receiptDigest=digest(JSON.stringify(clean)), subject=clean.mandate.digest;
    const attestation=assess(witnesses,registry,subject,receiptDigest);
    const run=clean.receipts[1];
    const reasons=[];
    if(clean.execution!=='executed')reasons.push('historical-'+clean.execution);
    if(run?.workflowMatched!==true||run?.status!=='completed'||run?.conclusion!=='success')reasons.push('ci-not-confirmed');
    if(attestation.reason)reasons.push(attestation.reason);
    const state=reasons.length?'QUIES':'CORROBORATED_FIXTURE_ONLY';
    const mirall={receiptDigest,mandateDigest:subject,source:'imported-activatio-receipt',origin:'unverified-by-adapter',executorRunId:clean.mandate.executorRunId,commit:clean.mandate.commit,received:clean.receipts.length,attempted:clean.attempted,historicalExecution:clean.execution,writeOperations:0,ciVerification:clean.ciVerification??'QUIES',attestation};
    const oraculus={state,reasons,limitations:['fixture-domain-labels-not-independence','aggregate-run-not-individual-browser-validation','historical-receipt-never-authority'],authority:'none'};
    // Each distinct assessment is a new candidate; never write, overwrite or promote an ARCHIVUM record.
    const archivum={id:'integratio:'+digest(JSON.stringify([receiptDigest,attestation,state,reasons])),receiptDigest,mandateDigest:subject,source:'imported historical receipt',localizer:null,custodyState:'external_unverified',verification:'digest-and-fixture-assessment-only',promotion:'pending-human-review',evidence:clean,testimony:attestation,assessment:oraculus};
    return {schema:'constitutio-integratio/0.4-sandbox',mode:'offline-evidence-only',authority:'none',execution:'not-executed',mirall,oraculus,archivum};
  }catch{return quiet('invalid-or-missing-receipt')}
}
