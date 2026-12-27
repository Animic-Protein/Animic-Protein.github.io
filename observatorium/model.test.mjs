import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {AREAS,REPO,API,validate,classify,monday,windowStart,due,summarize,refresh} from './model.mjs';
const seed=JSON.parse(readFileSync(new URL('./seed.json',import.meta.url),'utf8'));
const now='2027-01-05T12:00:00Z';
const old=seed.records.find(r=>r.number===231);
const fresh={number:232,mergedAt:'2027-01-04T10:00:00Z',title:'Fixture sintètic',files:['experiments/limen/app.mjs','codex-creature/navigator-0.7-zones.html']};
function issue(r) {return {number:r.number,title:r.title,repository_url:API+'/repos/'+REPO,pull_request:{merged_at:r.mergedAt}};}
const response=(body,ok=true,status=200)=>({ok,status,json:async()=>body});
function fixture(records=[old,fresh]) {
  const calls=[];
  const fetcher=async(url,options)=>{
    calls.push({url,options});
    if(url.includes('/search/issues?'))return response({total_count:records.length,incomplete_results:false,items:records.map(issue)});
    if(url.endsWith('/232/files?per_page=100'))return response(fresh.files.map(filename=>({filename})));
    throw Error('unexpected URL '+url);
  };
  return {calls,fetcher};
}
test('real seed: deduplication, period and cross-instrument evidence',()=>{
  const s=summarize(seed);
  assert.equal(s.count,33);assert.equal(s.transversal,9);
  assert.deepEqual(s.weekly.map(w=>w.count),[6,0,4,23]);
  for(const [id,count] of [['navigator',19],['creature',9],['dissensus',8],['looperum',6],['t08',4],['ci',1]]) assert.equal(summarize(seed,4,id).count,count);
  assert.equal(summarize(seed,2).count,27);
  assert.equal(summarize(seed,1).count,23);
  assert.equal(summarize(seed,1,'limen').count,0);
  assert.equal(new Set(s.rows.map(r=>r.number)).size,s.count);
  assert.throws(()=>summarize(seed,3));assert.throws(()=>summarize(seed,4,'unknown'));
});
test('deterministic attribution based on touched paths; shared infra not double counted',()=>{
  assert.deepEqual(classify(['codex-creature/navigator-matrix-iphone.mjs','experiments/dissensus/protocol.mjs']),['navigator','creature','dissensus']);
  assert.deepEqual(classify(['.github/workflows/validate.yml','looperum/index.html']),['looperum']);
  assert.deepEqual(classify(['.github/workflows/validate.yml']),['ci']);
  assert.deepEqual(classify(['some-unknown/file']),['other']);
  assert.equal(new Set(AREAS.map(a=>a.id)).size,AREAS.length);
});
test('weekly boundaries are UTC and no future weeks are inferred from old snapshots',()=>{
  assert.equal(monday('2026-12-27T23:59:59Z'),'2026-12-21');
  assert.equal(monday('2026-12-28T00:00:00Z'),'2026-12-28');
  assert.equal(windowStart(now),'2026-12-14');assert.ok(due(seed,now));
  assert.ok(due(seed,new Date(now)));
  assert.equal(due(seed,new Date(NaN)),false);
  assert.equal(due(seed,'2026-12-27T22:00:00Z'),false);
  assert.equal(due(seed,'2026-12-01T22:00:00Z'),false);
});
test('reject invalid, incomplete or duplicate snapshot, keep only approved evidence fields',()=>{
  assert.throws(()=>validate({...seed,records:[seed.records[0],seed.records[0]]}));
  assert.throws(()=>validate({...seed,windowStart:'2026-01-01'}));
  assert.throws(()=>validate({...seed,records:[{...old,files:[]}]}));
  assert.throws(()=>validate({...seed,records:[{...old,files:['/absolute'] }]}));
  assert.throws(()=>validate({...seed,records:[{...old,mergedAt:'2027-01-01T00:00:00Z'}]}));
  const result=validate({...seed,profile:'never stored',records:[{...old,identity:'never stored'}]});
  assert.equal(Object.hasOwn(result,'profile'),false);assert.equal(Object.hasOwn(result.records[0],'identity'),false);
});
test('refresh reads search and only unknown files, no credentials or write, exact deduplicated output',async()=>{
  const f=fixture();const s=await refresh(seed,{now,fetcher:f.fetcher});
  assert.equal(s.records.length,2);assert.equal(s.windowStart,'2026-12-14');assert.equal(f.calls.length,2);
  assert.equal(summarize(s,1,'limen').count,1);
  for(const {url,options} of f.calls){assert.ok(url.startsWith(API+'/'));assert.equal(options.method,'GET');assert.equal(options.credentials,'omit');assert.equal(options.cache,'no-store');assert.equal(options.referrerPolicy,'no-referrer');assert.equal(Object.hasOwn(options.headers,'Authorization'),false);}
  assert.deepEqual(seed.records.find(r=>r.number===231),old);
});
test('QUIES: reject rate limit, incomplete result, invalid repo, duplicated PR, partial files without mutating seed',async()=>{
  const initial=JSON.stringify(seed);
  await assert.rejects(refresh(seed,{now:'2026-12-01T00:00:00Z',fetcher:async()=>{throw Error('must not fetch');}}),/Rellotge anterior/);
  await assert.rejects(refresh(seed,{now,fetcher:async()=>response({},false,403)}));
  await assert.rejects(refresh(seed,{now,fetcher:async()=>response({total_count:99,incomplete_results:true,items:[issue(old)]})}));
  await assert.rejects(refresh(seed,{now,fetcher:async()=>response({total_count:1,incomplete_results:false,items:[{...issue(old),repository_url:'https://example.invalid'}]})}));
  await assert.rejects(refresh(seed,{now,fetcher:fixture([old,old]).fetcher}));
  await assert.rejects(refresh(seed,{now,fetcher:async(url)=>url.includes('/search/')?response({total_count:1,incomplete_results:false,items:[issue(fresh)]}):response(Array.from({length:100},(_,i)=>({filename:'file'+i})))}));
  assert.equal(JSON.stringify(seed),initial);
});
test('prevent unauthenticated API request budget overrun',async()=>{
  const unknown=Array.from({length:46},(_,i)=>({...fresh,number:1000+i}));
  let calls=0;
  await assert.rejects(refresh(seed,{now,fetcher:async url=>{
    calls++;
    return url.includes('/search/')?response({total_count:unknown.length,incomplete_results:false,items:unknown.map(issue)}):response([{filename:'looperum/index.html'}]);
  }}),/Límit preventiu/);
  assert.equal(calls,46);
});
