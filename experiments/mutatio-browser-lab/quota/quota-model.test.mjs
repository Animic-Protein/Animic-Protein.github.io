import assert from 'node:assert/strict';
import {runQuota,CAP} from './quota-real.mjs';
function model(limit,scale=1){
 const m=new Map();return {
  get length(){return m.size},key:i=>Array.from(m.keys())[i]??null,getItem:k=>m.get(k)??null,
  setItem(k,v){const n=new Map(m);n.set(k,String(v));const used=Array.from(n,([a,b])=>(a.length+b.length)*scale).reduce((a,b)=>a+b,0);if(used>limit)throw new DOMException('model quota','QuotaExceededError');m.set(k,String(v))},
  removeItem:k=>m.delete(k)
 };
}
for(const [limit,scale] of [[2_500_000,1],[5_242_880,2]]){
 const S=model(limit,scale),v=await runQuota(S,{isolated:true,label:'synthetic-model'});
 assert.equal(v.state,'demonstrated');assert.equal(v.cleanup,true);assert.equal(S.length,0);
 console.log(JSON.stringify({test:'synthetic quota '+limit+' scale '+scale,state:v.state,capacity:v.capacity,scenarios:v.scenarios.map(x=>({full:x.full.state,compact:x.compact.state,differentiates:x.differentiates})),cleanup:v.cleanup}));
}
{
 const S=model(Infinity);const v=await runQuota(S,{isolated:true,label:'synthetic-unbounded'});
 assert.equal(v.state,'inconclusive');assert.equal(v.capacity.lower,CAP);assert.equal(S.length,0);
 console.log('OK probe cap reached without falsely claiming a known quota');
}
{
 const S=model(1000);S.setItem('user-like-key','preserve');
 assert.equal((await runQuota(S,{isolated:true})).state,'quies-nonempty-origin');assert.equal(S.getItem('user-like-key'),'preserve');
 assert.equal((await runQuota(S)).state,'quies-no-isolation');
 console.log('OK foreign data left untouched and isolation required');
}
{
 const S=model(1000);const v=await runQuota(S,{isolated:true});assert.equal(v.state,'inconclusive');assert.equal(S.length,0);
 console.log('OK small capacity: fixture rejected safely, cleanup complete');
}
