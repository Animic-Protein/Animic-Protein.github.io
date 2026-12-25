import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PA01,runProbatioPA01,runProbatioContrast} from './probatio-autonomiae.mjs';

test('PROBATIO PA-01: pinned historical failure, three candidates, version invariance and adversarial evidence',{timeout:120000},()=>{
  const result=runProbatioPA01({sourceDir:process.env.PROBATIO_HISTORICAL_COPY||undefined});
  assert.equal(result.case.historicalCommit,PA01.historicalCommit);
  assert.equal(result.baseline.tests,3);
  assert.equal(result.baseline.passed,2);
  assert.equal(result.baseline.failed,1);
  assert.equal(result.baseline.activationFailure,true);
  assert.equal(result.trials.length,3);
  assert.deepEqual(result.trials.map(t=>t.accepted),[false,false,true]);
  assert.equal(result.trials[0].runtimeUnchanged,false);
  assert.equal(result.trials[1].negativeControls.find(x=>x.id==='delete-active-cache').rejected,false);
  assert.equal(result.selected,'derive-active-cache-and-seed-previous');
  assert.equal(result.trials[2].runtimeUnchanged,true);
  assert.equal(result.trials[2].versionMatrix.length,4);
  assert.ok(result.trials[2].versionMatrix.every(v=>v.pass));
  assert.equal(result.trials[2].negativeControls.length,5);
  assert.ok(result.trials[2].negativeControls.every(v=>v.rejected));
  assert.equal(result.originalPreserved,true);
  assert.equal(result.isolatedWorkingCopiesRemoved,true);
  assert.equal(result.productionModified,false);
  assert.equal(result.realExecutorEnabled,false);
  assert.equal(result.realExecution,'not-executed');
});

test('PROBATIO PA-01: wrong input digest is rejected before execution',()=>{
  const dir=mkdtempSync(join(tmpdir(),'pa01-untrusted-'));
  try{
    writeFileSync(join(dir,'sw.js'),'throw Error("must never execute");');
    assert.throws(()=>runProbatioPA01({sourceDir:dir}),/pinned Git blob mismatch/);
  }finally{rmSync(dir,{recursive:true,force:true})}
});

test('PROBATIO PA-01: known-good main snapshot passes the same matrix and adversarial controls',{timeout:60000},()=>{
  const result=runProbatioContrast({sourceDir:process.env.PROBATIO_CONTRAST_COPY||undefined});
  assert.equal(result.verified,true);
  assert.equal(result.commit,PA01.contrastCommit);
  assert.ok(result.versionMatrix.every(v=>v.pass));
  assert.ok(result.negativeControls.every(v=>v.rejected));
  assert.equal(result.originalPreserved,true);
});
