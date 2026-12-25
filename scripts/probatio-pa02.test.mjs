import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {discover} from './probatio-discovery.mjs';
import {readFixture,replay,evaluate,observedFailures} from './probatio-pa02.mjs';

const synthetic=(refs,paths,version=73,assets=['index.html'])=>({
  homepage:refs.map(p=>'<a href="./'+p+'">link</a>').join(''),
  sw:"const CACHE = 'codex-viu-canonical-v"+version+"';\nconst ASSETS = ["+
    assets.map(p=>"'./"+p+"'").join(',')+"];\nself.addEventListener('install',()=>{});",
  publicIndex:paths.map(([path,type])=>({path,type}))
});
const accepted=input=>discover(input).candidates.filter(c=>evaluate(input,c).accepted);

test('PA-02: exact historical blob hashes, exact logged failure, candidates and unique reversible proposal',()=>{
  const f=readFixture(), result=replay(f);
  assert.deepEqual(result.historicalFailures,[f.incident.log]);
  assert.equal(result.discovery.candidates.length,6);
  assert.equal(result.evaluations.filter(x=>x.accepted).length,1);
  assert.deepEqual(result.selection.changes,{add:['governanca/HD-210/','governanca/HD-210/index.html'],version:141});
  assert.equal(result.selection.reversible,true);
  assert.equal(result.decision,'PROPOSE_FOR_HUMAN_REVIEW');
  assert.equal(result.realExecutorEnabled,false);
  assert.equal(result.productionChanges,0);
  assert.equal(result.costEUR,0);
  assert.deepEqual(replay(f),result);
  assert.deepEqual(result,JSON.parse(readFileSync(new URL('../governanca/probatio-autonomiae/PA-02-result.json',import.meta.url),'utf8')));
});
test('PA-02: held-out directory + file and unrelated cache version; no target names in generator',()=>{
  const e=synthetic(['laboratori/aurora/','assets/fragment-9.json'],
    [['laboratori/aurora','tree'],['laboratori/aurora/index.html','blob'],['assets/fragment-9.json','blob']],827);
  const c=accepted(e);
  assert.equal(discover(e).candidates.length,14);
  assert.equal(c.length,1);
  assert.deepEqual(c[0].add,['assets/fragment-9.json','laboratori/aurora/','laboratori/aurora/index.html']);
  assert.equal(c[0].version,828);
});
test('PA-02: already cached index alias is not duplicated',()=>{
  const e=synthetic(['notes/'],[['notes','tree'],['notes/index.html','blob']],5,['index.html','notes/index.html']);
  assert.deepEqual(accepted(e)[0].add,['notes/']);
});
test('PA-02: QUIES when no gap, no index proof, unsafe ref, unsupported grammar or exhausted budget',()=>{
  for(const e of [
    synthetic(['index.html'],[['index.html','blob']]),
    synthetic(['notes/'],[['notes','tree']]),
    synthetic(['../private.txt'],[['../private.txt','blob']]),
    {...synthetic(['note.txt'],[['note.txt','blob']]),sw:"const CACHE = 'unknown';"},
    synthetic(['a/','b/','c/'],['a','b','c'].flatMap(p=>[[p,'tree'],[p+'/index.html','blob']]))
  ]) {
    const d=discover(e);
    assert.equal(d.decision,'QUIES');
    assert.deepEqual(d.candidates,[]);
    assert.equal(d.realExecutorEnabled,false);
  }
});
test('PA-02: evaluator rejects forged routes, mutation operations, duplicate paths and version jumps',()=>{
  const e=synthetic(['notes/'],[['notes','tree'],['notes/index.html','blob'],['private.txt','blob']]);
  const c=accepted(e)[0];
  assert.ok(c);
  for(const forged of [
    {...c,add:[...c.add,'private.txt']},
    {...c,add:[...c.add,'../secrets']},
    {...c,add:[...c.add,c.add[0]]},
    {...c,operation:'rewrite-validator'},
    {...c,version:c.version+9},
    {...c,source:'untrusted code'},
    {...c,add:['notes/']},
  ]) assert.equal(evaluate(e,forged).accepted,false);
});
test('PA-02: literal fallback reference is not equivalent to an install manifest entry',()=>{
  const e=synthetic(['notes/'],[['notes','tree'],['notes/index.html','blob']]);
  e.sw+="\nself.addEventListener('fetch',()=>caches.match('./notes/'));";
  assert.deepEqual(observedFailures(e.homepage,e.sw),[]);
  assert.equal(accepted(e).length,1);
});
