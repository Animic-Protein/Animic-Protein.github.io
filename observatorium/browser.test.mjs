import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium,webkit} from 'playwright';
const root=process.cwd(),prefix='/codex/';
let networkUnavailable=false,refusedOfflineRequests=0;
const [home,sw,seedRaw]=await Promise.all(['index.html','sw.js','observatorium/seed.json'].map(f=>readFile(path.join(root,f),'utf8')));
assert.match(home,/href="\.\/observatorium\/"/);
for(const file of ['','index.html','observatorium.css','app.mjs','model.mjs','seed.json'])assert.ok(sw.includes("'./observatorium/"+file+"'"));
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(!pathname.startsWith(prefix))throw Error('outside');
    if(networkUnavailable){refusedOfflineRequests++;req.socket.destroy();return;}
    const file=path.resolve(root,pathname.slice(prefix.length),pathname.endsWith('/')?'index.html':'');
    if(!file.startsWith(root+path.sep))throw Error('outside');
    const body=await readFile(file);res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(body);
  }catch{res.writeHead(404);res.end('not found');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
  const type=process.env.PLAYWRIGHT_BROWSER==='webkit'?webkit:chromium;
  browser=await type.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  // A deterministic clock tests weekly rollover independently of the real CI date.
  await context.addInitScript(()=>{
    const RealDate=Date;const now=RealDate.parse('2027-01-05T12:00:00Z');
    window.Date=class extends RealDate {constructor(...args){super(...(args.length?args:[now]));}static now(){return now;}};
  });
  const seed=JSON.parse(seedRaw),old=seed.records.find(r=>r.number===231);
  const api='https://api.github.com',repo='Animic-Protein/Animic-Protein.github.io';
  const isWebKit=type===webkit;
  const issue=(number,title,merged_at)=>({number,title,repository_url:api+'/repos/'+repo,pull_request:{merged_at}});
  const fixture={
    search:{total_count:2,incomplete_results:false,items:[issue(old.number,old.title,old.mergedAt),issue(232,'Fixture test (no real)','2027-01-04T10:00:00Z')]},
    files:[{filename:'experiments/limen/app.mjs'}]
  };
  let apiCalls=0,fail=false,unexpectedExternal=0;
  // Chromium passed with route.fulfill. WebKit timed out at the simulated
  // cross-origin request (not a demonstrated failure of the production API).
  // Exercise the same application logic in WebKit through a deterministic,
  // test-only fetch fixture. Real same-origin fetching and SW offline remain
  // unmocked; unexpected external requests are blocked.
  if(isWebKit)await context.addInitScript(({api,repo,fixture})=>{
    const nativeFetch=window.fetch.bind(window);
    const state={calls:[],fail:false};window.__obsTestTransport=state;
    window.fetch=async (input,init={})=>{
      const url=new URL(typeof input==='string'?input:input.url,location.href);
      if(url.origin!==api)return nativeFetch(input,init);
      const headers=new Headers(init.headers);
      const call={path:url.pathname,method:init.method,credentials:init.credentials,cache:init.cache,redirect:init.redirect,referrerPolicy:init.referrerPolicy,authorization:headers.has('authorization'),cookie:headers.has('cookie')};
      state.calls.push(call);
      if(state.fail)return new Response('{}',{status:403,headers:{'content-type':'application/json'}});
      let body;
      if(url.pathname==='/search/issues')body=fixture.search;
      else if(url.pathname==='/repos/'+repo+'/pulls/232/files')body=fixture.files;
      else throw Error('unexpected fixture URL '+url.pathname);
      return new Response(JSON.stringify(body),{status:200,headers:{'content-type':'application/json'}});
    };
  },{api,repo,fixture});
  await context.route(api+'/**',async route=>{
    if(isWebKit){unexpectedExternal++;await route.abort();return;}
    apiCalls++;
    const req=route.request();assert.equal(req.method(),'GET');
    assert.equal(req.headers().authorization,undefined);
    assert.equal(req.headers().cookie,undefined);
    const headers={'access-control-allow-origin':'*','content-type':'application/json'};
    if(fail){await route.fulfill({status:403,headers,body:'{}'});return;}
    const url=new URL(req.url());
    let data;
    if(url.pathname==='/search/issues')data=fixture.search;
    else if(url.pathname.endsWith('/232/files'))data=fixture.files;
    else throw Error('unexpected route '+url);
    await route.fulfill({headers,body:JSON.stringify(data)});
  });
  const page=await context.newPage(),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  const base='http://127.0.0.1:'+server.address().port+prefix;
  const waitText=(id,value)=>page.waitForFunction(([selector,expected])=>document.querySelector(selector)?.textContent===expected,[id,String(value)]);
  const calls=()=>isWebKit?page.evaluate(()=>window.__obsTestTransport.calls.length):Promise.resolve(apiCalls);
  const checkTransport=async(expected)=>{
    if(!isWebKit)return;
    const observed=await page.evaluate(()=>window.__obsTestTransport.calls);
    assert.equal(observed.length,expected);
    for(const c of observed){assert.equal(c.method,'GET');assert.equal(c.credentials,'omit');assert.equal(c.cache,'no-store');assert.equal(c.redirect,'error');assert.equal(c.referrerPolicy,'no-referrer');assert.equal(c.authorization,false);assert.equal(c.cookie,false);}
  };
  await page.goto(base+'observatorium/');
  await waitText('#total',33);
  assert.equal(await calls(),0,'Default mode must not contact GitHub');
  assert.equal(await page.locator('#weekly').isChecked(),false);
  assert.equal(await page.evaluate(()=>localStorage.length),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No mobile horizontal overflow');
  await page.selectOption('#area','looperum');await waitText('#total',6);
  await page.selectOption('#period','1');await waitText('#total',6);
  await page.selectOption('#area','all');await waitText('#total',23);
  await page.selectOption('#period','4');await waitText('#total',33);
  await page.locator('#weekly').check();
  await page.waitForFunction(()=>!document.querySelector('#refresh').disabled,null,{timeout:50000});
  assert.equal(await page.locator('#total').textContent(),'2', 'Weekly update: '+await page.locator('#freshness').textContent());
  assert.equal(await calls(),2);await checkTransport(2);
  assert.equal(await page.evaluate(()=>localStorage.length),1);
  await page.reload();await waitText('#total',2);
  assert.equal(await calls(),isWebKit?0:2,'Same week must reuse snapshot');
  fail=true;if(isWebKit)await page.evaluate(()=>{window.__obsTestTransport.fail=true;});
  await page.locator('#refresh').click();
  await page.waitForFunction(()=>document.querySelector('#freshness').textContent.includes('QUIES'));
  await waitText('#total',2);await checkTransport(1);
  await page.locator('#forget').click();await waitText('#total',33);
  assert.equal(await page.locator('#weekly').isChecked(),false);
  assert.equal(await page.evaluate(()=>localStorage.length),0);
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:30000});
  assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller.scriptURL),base+'sw.js');
  const required=['observatorium/','observatorium/index.html','observatorium/app.mjs','observatorium/model.mjs','observatorium/observatorium.css','observatorium/seed.json'];
  const cached=await page.evaluate(async({base,required})=>{
    const keys=await caches.keys();
    const cacheName=keys.find(k=>k.startsWith('codex-viu-canonical-'));
    if(!cacheName)return [];
    const cache=await caches.open(cacheName);
    const matches=await Promise.all(required.map(p=>cache.match(base+p)));
    return matches.map(Boolean);
  },{base,required});
  assert.deepEqual(cached,required.map(()=>true),'All OBSERVATORIUM resources are in the canonical cache');
  const before=await calls();
  // As in the already verified Creature and DISSENSUS suites, deny origin
  // connections rather than using WebKit's browser-level offline emulation.
  // This is a genuine failed fetch recovered by the actual service worker.
  networkUnavailable=true;
  await page.goto(base);
  await page.locator('a[href="./observatorium/"]').click();
  await waitText('#total',33);
  await page.reload();await waitText('#total',33);
  assert.ok(refusedOfflineRequests>0,'An unavailable origin was actually exercised');
  assert.equal(await calls(),isWebKit?0:before,'Offline initial snapshot makes no external request');
  if(isWebKit)assert.equal(unexpectedExternal,0,'No real external GitHub request in WebKit fixture');
  await page.selectOption('#area','navigator');await waitText('#total',19);
  assert.deepEqual(errors,[]);
  console.log('OBSERVATORIUM AP · filtres, captura inicial, actualització simulada, QUIES, oblit, offline i viewport: OK · '+(isWebKit?'fixture fetch sense xarxa externa':'intercepció HTTP'));
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
