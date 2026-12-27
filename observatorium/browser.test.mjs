import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium,webkit} from 'playwright';
const root=process.cwd(),prefix='/codex/';
const [home,sw,seedRaw]=await Promise.all(['index.html','sw.js','observatorium/seed.json'].map(f=>readFile(path.join(root,f),'utf8')));
assert.match(home,/href="\.\/observatorium\/"/);
for(const file of ['','index.html','observatorium.css','app.mjs','model.mjs','seed.json'])assert.ok(sw.includes("'./observatorium/"+file+"'"));
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    if(!pathname.startsWith(prefix))throw Error('outside');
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
  let apiCalls=0,fail=false;
  await context.route(api+'/**',async route=>{
    apiCalls++;
    const req=route.request();assert.equal(req.method(),'GET');
    assert.equal(req.headers().authorization,undefined);
    assert.equal(req.headers().cookie,undefined);
    const headers={'access-control-allow-origin':'*','content-type':'application/json'};
    if(fail){await route.fulfill({status:403,headers,body:'{}'});return;}
    const issue=(number,title,merged_at)=>({number,title,repository_url:api+'/repos/'+repo,pull_request:{merged_at}});
    const url=new URL(req.url());
    let data;
    if(url.pathname==='/search/issues')data={total_count:2,incomplete_results:false,items:[issue(old.number,old.title,old.mergedAt),issue(232,'Fixture test (no real)','2027-01-04T10:00:00Z')]};
    else if(url.pathname.endsWith('/232/files'))data=[{filename:'experiments/limen/app.mjs'}];
    else throw Error('unexpected route '+url);
    await route.fulfill({headers,body:JSON.stringify(data)});
  });
  const page=await context.newPage(),errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  const base='http://127.0.0.1:'+server.address().port+prefix;
  const waitText=(id,value)=>page.waitForFunction(([selector,expected])=>document.querySelector(selector)?.textContent===expected,[id,String(value)]);
  await page.goto(base+'observatorium/');
  await waitText('#total',33);
  assert.equal(apiCalls,0,'Default mode must not contact GitHub');
  assert.equal(await page.locator('#weekly').isChecked(),false);
  assert.equal(await page.evaluate(()=>localStorage.length),0);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No mobile horizontal overflow');
  await page.selectOption('#area','looperum');await waitText('#total',6);
  await page.selectOption('#period','1');await waitText('#total',6);
  await page.selectOption('#area','all');await waitText('#total',23);
  await page.selectOption('#period','4');await waitText('#total',33);
  await page.locator('#weekly').check();
  await waitText('#total',2);
  assert.equal(apiCalls,2);
  assert.equal(await page.evaluate(()=>localStorage.length),1);
  await page.reload();await waitText('#total',2);
  assert.equal(apiCalls,2,'Same week must reuse snapshot');
  fail=true;await page.locator('#refresh').click();
  await page.waitForFunction(()=>document.querySelector('#freshness').textContent.includes('QUIES'));
  await waitText('#total',2);
  await page.locator('#forget').click();await waitText('#total',33);
  assert.equal(await page.locator('#weekly').isChecked(),false);
  assert.equal(await page.evaluate(()=>localStorage.length),0);
  await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:30000});
  const before=apiCalls;
  await context.setOffline(true);
  await page.reload();await waitText('#total',33);
  assert.equal(apiCalls,before,'Offline initial snapshot makes no external request');
  await page.selectOption('#area','navigator');await waitText('#total',19);
  assert.deepEqual(errors,[]);
  console.log('OBSERVATORIUM AP · filtres, captura inicial, actualització simulada, QUIES, oblit, offline i viewport: OK');
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
