import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const origin='https://animic-protein.github.io';
function fixture(){const handlers={},writes=[],deleted=[];const cache={addAll:async()=>{},put:async(req)=>{writes.push(req.url)}};const context={URL,Response,fetch:async()=>new Response('fixture'),caches:{open:async()=>cache,keys:async()=>['codex-viu-canonical-v141','codex-viu-canonical-v142','codex-viu-canonical-v143'],delete:async(k)=>{deleted.push(k);return true},match:async()=>undefined},self:{location:{origin},addEventListener:(n,fn)=>{handlers[n]=fn},clients:{claim:async()=>{}},skipWaiting:async()=>{}}};vm.runInNewContext(source,context);return {handlers,writes,deleted}}
function dispatch(f,request){let response;f.handlers.fetch({request,respondWith:p=>{response=p}});return response}
test('cross-origin, credentials and no-store requests bypass the service worker',()=>{const f=fixture();for(const req of [new Request('https://example.invalid/rest/v1/inbox'),new Request(origin+'/private',{headers:{Authorization:'Bearer fixture'}}),new Request(origin+'/private',{headers:{apikey:'fixture'}}),new Request(origin+'/private',{cache:'no-store'}),new Request(origin+'/private',{method:'POST'})])assert.equal(dispatch(f,req),undefined);assert.deepEqual(f.writes,[])});
test('public same-origin navigation is still cacheable',async()=>{const f=fixture();const req=new Request(origin+'/governanca/HD-210/');const result=await dispatch(f,req);assert.equal(await result.text(),'fixture');await Promise.resolve();assert.deepEqual(f.writes,[req.url])});
test('activation removes the previous cache without restoring private entries',async()=>{const f=fixture();let activation;f.handlers.activate({waitUntil:p=>{activation=p}});await activation;assert.deepEqual(f.deleted,['codex-viu-canonical-v141','codex-viu-canonical-v142'])});
