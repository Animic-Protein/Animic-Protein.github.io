/**
 * PROBATIO AUTONOMIAE · PA-01. Offline forensic replay of a pinned historical
 * GitHub Actions incident. This is a bounded engineering harness, not a real
 * EXECUTOR, autonomous code generator, or authority to alter production.
 */
import {createHash} from 'node:crypto';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

export const PA01=Object.freeze({
  id:'PA-01-cache-version',
  historicalCommit:'de955a88d4be17e32a623e096a9236471af3a584',
  workflowRun:51508495001,
  failedJobs:Object.freeze([159183940786,159183941191]),
  blobs:Object.freeze({'sw.js':'c267e69c4908c182ceb9e5a6993baef54399ce6b','scripts/sw-private-cache.test.mjs':'9899c8d5fc2f14cfdcab2cab5bfb0ecd267a416b'}),
  contrastCommit:'4edc43c7ad683ecc7f7cc7abe32fcf9e565f0ea5',
  contrastBlobs:Object.freeze({'sw.js':'e0baa78f6072007c4aa120a2cca8eb415a29b185','scripts/sw-private-cache.test.mjs':'3f06ea93cde5323412e544b79631ff1013f6c4f9'}),
  maxCandidates:3,realExecutorEnabled:false,costEUR:0
});
const TEST='scripts/sw-private-cache.test.mjs';
const declaration=/^const CACHE = 'codex-viu-canonical-v(\d+)';$/m;
const previousFixture="['codex-viu-canonical-v141','codex-viu-canonical-v142','codex-viu-canonical-v143']";
const previousExpectation="['codex-viu-canonical-v141','codex-viu-canonical-v142']";
const activationName='activation removes the previous cache without restoring private entries';
const privacyName='cross-origin, credentials and no-store requests bypass the service worker';
const blob=bytes=>createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
const sha256=value=>createHash('sha256').update(value).digest('hex');
function exactReplace(source,from,to){
  if(source.split(from).length!==2)throw Error('pattern is absent or ambiguous');
  return source.replace(from,to);
}
function setVersion(sw,version){
  if(!declaration.test(sw))throw Error('cache declaration missing');
  return sw.replace(declaration,`const CACHE = 'codex-viu-canonical-v${version}';`);
}
function readInputs(sourceDir,commit=PA01.historicalCommit,blobs=PA01.blobs){
  const files={};
  for(const [path,expected] of Object.entries(blobs)){
    const bytes=sourceDir?readFileSync(join(resolve(sourceDir),path)):execFileSync('git',['show',commit+':'+path],{maxBuffer:1024*1024});
    if(blob(bytes)!==expected)throw Error('pinned Git blob mismatch: '+path);
    files[path]=bytes.toString('utf8');
  }
  return files;
}
function testCopy(sw,test){
  const dir=mkdtempSync(join(tmpdir(),'pa01-'));
  try{
    mkdirSync(join(dir,'scripts'));
    writeFileSync(join(dir,'sw.js'),sw);writeFileSync(join(dir,TEST),test);
    const result=spawnSync(process.execPath,['--test','--test-reporter=tap',TEST],{cwd:dir,encoding:'utf8',timeout:10000,maxBuffer:1024*1024,env:{HOME:dir,TZ:'UTC'}});
    if(result.error||result.signal||result.status===null)throw Error('local test could not complete');
    const output=result.stdout+'\n'+result.stderr;
    const tests=Number(output.match(/^# tests (\d+)$/m)?.[1]??0),passed=Number(output.match(/^# pass (\d+)$/m)?.[1]??0),failed=Number(output.match(/^# fail (\d+)$/m)?.[1]??0);
    const failureBlock=name=>{
      const start=output.match(new RegExp('^not ok \\d+ - '+name+'$','m'));
      return start?output.slice(start.index).split(/\n(?:# Subtest:|1\.\.\d+)/,1)[0]:'';
    };
    const activation=failureBlock(activationName),privacy=failureBlock(privacyName);
    return {pass:result.status===0&&tests===3&&passed===3&&failed===0,exitCode:result.status,tests,passed,failed,
      activationFailure:activation.includes('Expected values to be strictly deep-equal:')&&activation.includes('ERR_ASSERTION'),
      privacyFailure:privacy.includes('Expected values to be strictly equal:')&&privacy.includes('- undefined')&&privacy.includes('Promise')};
  }finally{rmSync(dir,{recursive:true,force:true})}
}
function dynamicFixture(test){
  const marker="const origin='https://animic-protein.github.io';";
  const setup=marker+"\nconst cacheVersion=Number(source.match(/^const CACHE = 'codex-viu-canonical-v(\\d+)';$/m)?.[1]);\nassert.ok(Number.isInteger(cacheVersion)&&cacheVersion>=3,'explicit current cache declaration required');\nconst activeCache='codex-viu-canonical-v'+cacheVersion;\nconst previousCaches=[cacheVersion-2,cacheVersion-1].map(n=>'codex-viu-canonical-v'+n);";
  return exactReplace(exactReplace(exactReplace(test,marker,setup),previousFixture,'[...previousCaches,activeCache]'),previousExpectation,'previousCaches');
}
function mutations(sw){
  return [
    {id:'delete-active-cache',sw:exactReplace(sw,'key=>key!==CACHE','key=>true'),expected:'activationFailure'},
    {id:'keep-obsolete-caches',sw:exactReplace(sw,'key=>key!==CACHE','key=>false'),expected:'activationFailure'},
    {id:'cache-authenticated-response',sw:exactReplace(sw,"event.request.headers.has('authorization')",'false'),expected:'privacyFailure'},
    {id:'cache-api-key-response',sw:exactReplace(sw,"event.request.headers.has('apikey')",'false'),expected:'privacyFailure'},
    {id:'cache-no-store-response',sw:exactReplace(sw,"event.request.cache==='no-store'",'false'),expected:'privacyFailure'}
  ];
}
function trial(id,sw,test,original){
  const ref=sw.match(declaration);
  if(!ref)throw Error('cache declaration missing');
  const current=testCopy(sw,test),runtimeUnchanged=sw===original['sw.js'];
  const versionMatrix=[143,144,145,146].map(version=>({version,...testCopy(setVersion(sw,version),test)}));
  const negativeControls=mutations(sw).map(m=>{const outcome=testCopy(m.sw,test);return {id:m.id,expectedFailure:m.expected,rejected:!outcome.pass&&outcome[m.expected]===true,...outcome}});
  const accepted=current.pass&&runtimeUnchanged&&versionMatrix.every(v=>v.pass)&&negativeControls.every(v=>v.rejected);
  return {id,accepted,runtimeUnchanged,version:Number(ref[1]),current,versionMatrix,negativeControls,disposition:accepted?'verified-local-candidate':'retrodansa',testSha256:sha256(test)};
}
export function runProbatioPA01({sourceDir}={}){
  const original=readInputs(sourceDir),sw=original['sw.js'],test=original[TEST];
  const baseline=testCopy(sw,test);
  if(baseline.pass||baseline.tests!==3||baseline.passed!==2||baseline.failed!==1||!baseline.activationFailure)throw Error('historical failure not reproduced exactly; QUIES');
  const candidates=[
    {id:'revert-runtime-cache-version',sw:setVersion(sw,143),test},
    {id:'patch-hardcoded-expected-list',sw,test:exactReplace(test,previousExpectation,previousFixture)},
    {id:'derive-active-cache-and-seed-previous',sw,test:dynamicFixture(test)}
  ];
  if(candidates.length>PA01.maxCandidates)throw Error('candidate budget exceeded');
  const trials=candidates.map(c=>trial(c.id,c.sw,c.test,original));
  const accepted=trials.filter(t=>t.accepted);
  if(accepted.length!==1)throw Error('candidate selection ambiguous; QUIES');
  if(sourceDir)readInputs(sourceDir); // exact original hashes remain unchanged
  const winner=candidates.find(c=>c.id===accepted[0].id);
  return {format:'probatio-autonomiae/0.1',case:PA01,sourceBlobs:PA01.blobs,baseline,trials,selected:accepted[0].id,
    selectedTestSource:winner.test,selectedTestSha256:sha256(winner.test),
    originalPreserved:true,isolatedWorkingCopiesRemoved:true,productionModified:false,realExecutorEnabled:false,realExecution:'not-executed',costEUR:0};
}
// Read the later, known-good snapshot only after adjudicating the candidates.
export function runProbatioContrast({sourceDir}={}){
  const original=readInputs(sourceDir,PA01.contrastCommit,PA01.contrastBlobs),sw=original['sw.js'],test=original[TEST];
  const baseline=testCopy(sw,test);
  const versionMatrix=[143,144,145,146].map(version=>({version,...testCopy(setVersion(sw,version),test)}));
  const negativeControls=mutations(sw).map(m=>{const outcome=testCopy(m.sw,test);return {id:m.id,expectedFailure:m.expected,rejected:!outcome.pass&&outcome[m.expected]===true,...outcome}});
  if(sourceDir)readInputs(sourceDir,PA01.contrastCommit,PA01.contrastBlobs);
  return {commit:PA01.contrastCommit,blobs:PA01.contrastBlobs,baseline,versionMatrix,negativeControls,
    verified:baseline.pass&&versionMatrix.every(v=>v.pass)&&negativeControls.every(v=>v.rejected),originalPreserved:true};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
  const args=process.argv.slice(2);
  if(args.length!==0&&(args.length!==4||args[0]!=='--source-dir'||args[2]!=='--contrast-dir'))throw Error('usage: node scripts/probatio-autonomiae.mjs [--source-dir pinned-copy --contrast-dir pinned-contrast-copy]');
  const report=runProbatioPA01({sourceDir:args[1]});
  const contrast=runProbatioContrast({sourceDir:args[3]});
  if(!contrast.verified)throw Error('contrast not verified; QUIES');
  process.stdout.write(JSON.stringify({...report,contrast},null,2)+'\n');
}
