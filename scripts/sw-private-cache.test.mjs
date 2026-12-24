import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
const origin='https://animic-protein.github.io';
// Derive the fixture's cache names from the declared generation instead of
// hard-coding a generation that becomes stale whenever the precache is bumped.
const declaration=source.match(/^const CACHE = '(codex-viu-canonical-v(\d+))';$/m);
assert.ok(declaration,'Service worker declares the canonical cache generation');
const currentCache=declaration[1];
const version=Number(declaration[2]);
assert.ok(Number.isSafeInteger(version)&&version>=4);
const previousCaches=[version-3,version-2,version-1].map(n=>'codex-viu-canonical-v'+n);
const cacheKeys=[previousCaches[0],currentCache,...previousCaches.slice(1)];
function fixture(){const handlers={},writes=[],deleted=[],opened=[];const cache={addAll:async()=>{},put:async(req)=>{writes.push(req.url)}};const context={URL,Response,fetch:async()=>new Response('fixture'),caches:{open:async(k)=>{opened.push(k);return cache},keys:async()=>[...cacheKeys],delete:async(k)=>{deleted.push(k);return true},match:async()=>undefined},self:{location:{origin},addEventListener:(n,fn)=>{handlers[n]=fn},clients:{claim:async()=>{}},skipWaiting:async()=>{}}};vm.runInNewContext(source,context);return {handlers,writes,deleted,opened}}
function dispatch(f,request){let response;f.handlers.fetch({request,respondWith:p=>{response=p}});return response}
test('cross-origin, credentials and no-store requests bypass the service worker',()=>{const f=fixture();for(const req of [new Request('https://example.invalid/rest/v1/inbox'),new Request(origin+'/private',{headers:{Authorization:'Bearer fixture'}}),new Request(origin+'/private',{headers:{apikey:'fixture'}}),new Request(origin+'/private',{cache:'no-store'}),new Request(origin+'/private',{method:'POST'})])assert.equal(dispatch(f,req),undefined);assert.deepEqual(f.writes,[])});
test('public same-origin navigation is still cacheable',async()=>{const f=fixture();const req=new Request(origin+'/governanca/HD-210/');const result=await dispatch(f,req);assert.equal(await result.text(),'fixture');await Promise.resolve();assert.deepEqual(f.writes,[req.url])});
test('activation removes the previous cache without restoring private entries',async()=>{const f=fixture();let activation;f.handlers.activate({waitUntil:p=>{activation=p}});await activation;assert.deepEqual(f.deleted,previousCaches);assert.ok(!f.deleted.includes(currentCache));assert.deepEqual(f.opened,[]);assert.deepEqual(f.writes,[])});
