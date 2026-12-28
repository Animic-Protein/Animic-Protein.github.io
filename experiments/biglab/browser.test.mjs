import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {chromium,webkit} from 'playwright';

const here=new URL('./',import.meta.url);
const repoRoot=path.resolve(fileURLToPath(new URL('../../',here)));
const [html,home,sw,inventoryRaw]=await Promise.all([
 readFile(new URL('index.html',here),'utf8'),
 readFile(path.join(repoRoot,'index.html'),'utf8'),
 readFile(path.join(repoRoot,'sw.js'),'utf8'),
 readFile(new URL('inventory.json',here),'utf8')
]);
const inventory=JSON.parse(inventoryRaw);
const resources=['experiments/biglab/','experiments/biglab/index.html','experiments/biglab/portada.jpg'];
assert.equal(inventory.entries.length,41);
assert.equal(inventory.entries.filter(x=>x.verificacio==='present_main').length,40);
assert.equal(inventory.entries.filter(x=>x.verificacio==='no_contrastat').length,1);
assert.ok(html.includes("connect-src 'none'"));
assert.ok(!/localStorage|sessionStorage|fetch\(|sendBeacon|XMLHttpRequest|serviceWorker\.register/.test(html));
assert.match(home,/href="\.\/experiments\/biglab\/"/);
assert.match(home,/href="\.\/universe\/"/);
for(const resource of resources)assert.ok(sw.includes("'./"+resource+"'"),resource);
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
assert.equal(new Set(ids).size,ids.length);
for(const [,anchor] of html.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(anchor),anchor);
const firstSteps=['arrels/','experiments/limen/','t08/'];
for(const route of firstSteps)await readFile(path.join(repoRoot,route,'index.html'));

const prefix='/portalis/';
let networkUnavailable=false,refusedOfflineRequests=0;
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.pdf':'application/pdf'};
const server=createServer(async(req,res)=>{
 try{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(pathname==='/favicon.ico'){res.writeHead(204);res.end();return;}
  if(!pathname.startsWith(prefix))throw Error('outside');
  if(networkUnavailable){refusedOfflineRequests++;req.socket.destroy();return;}
  const file=path.resolve(repoRoot,pathname.slice(prefix.length),pathname.endsWith('/')?'index.html':'');
  if(!file.startsWith(repoRoot+path.sep))throw Error('outside');
  const body=await readFile(file);
  res.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});res.end(body);
 }catch{res.writeHead(404);res.end('not found');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const origin='http://127.0.0.1:'+server.address().port,base=origin+prefix;
const type=process.env.PLAYWRIGHT_BROWSER==='webkit'?webkit:chromium;
let browser;
try {
 browser=await type.launch({headless:true});
 for(const viewport of [{width:1440,height:920},{width:390,height:844},{width:320,height:750}]){
  const context=await browser.newContext({viewport,reducedMotion:'reduce',serviceWorkers:'block'});
  const external=[],errors=[];
  await context.route('**/*',async route=>{
   if(route.request().url().startsWith(origin+'/'))await route.continue();
   else {external.push(route.request().url());await route.abort();}
  });
  const page=await context.newPage();
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(base);
  const firstVisit=page.getByRole('link',{name:/Primera visita/});
  assert.equal(await firstVisit.count(),1);
  assert.ok(await firstVisit.isVisible());
  assert.ok(await firstVisit.evaluate(a=>a.getBoundingClientRect().height>=44));
  assert.ok(await page.locator('a.enter').isVisible(),'Original entry remains');
  await firstVisit.focus();
  await page.keyboard.press('Enter');
  await page.waitForURL(base+'experiments/biglab/');
  await page.locator('.art img').evaluate(img=>img.decode());
  assert.equal(await page.locator('.item:visible').count(),41);
  assert.equal(await page.locator('.door .first-step').count(),3);
  assert.deepEqual(await page.locator('.door .first-step').evaluateAll(links=>links.map(a=>a.href)),firstSteps.map(p=>base+p));
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.first-step,.door-more')].every(a=>a.getBoundingClientRect().height>=44)));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow '+viewport.width);
  assert.ok(await page.locator('#controls').isVisible());
  for(const area of ['CONTEMPLA','EXPERIMENTA','COCREA']){
   const more=page.locator('[data-door="'+area+'"]');
   await more.focus();await page.keyboard.press('Enter');
   assert.equal(await page.locator('#area').inputValue(),area);
   assert.equal(await page.locator('.item:visible').count(),inventory.entries.filter(e=>e.area===area).length);
   await page.waitForFunction(()=>document.activeElement?.id==='inv-title');
  }
  await page.getByRole('button',{name:'Restableix'}).click();
  assert.equal(await page.locator('.item:visible').count(),41);
  await page.getByRole('searchbox').fill('diferencia');
  assert.ok(await page.locator('.item:visible').count()>0);
  await page.getByRole('searchbox').fill('inexistent-abcdef');
  assert.equal(await page.locator('.item:visible').count(),0);
  assert.match(await page.locator('#result').innerText(),/Cap resultat/);
  await page.getByRole('button',{name:'Restableix'}).click();
  for(const area of ['LAB','MEMORIA','PORTALIS']){
   await page.locator('#area').selectOption(area);
   assert.equal(await page.locator('.item:visible').count(),inventory.entries.filter(e=>e.area===area).length);
  }
  assert.deepEqual(await page.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
  assert.deepEqual(await context.cookies(),[]);
  await page.getByRole('navigation',{name:'Navegació principal'}).getByRole('link',{name:/Torna al Còdex/}).click();
  await page.waitForURL(base);
  assert.ok(await firstVisit.isVisible());
  assert.deepEqual(external,[]);
  assert.deepEqual(errors,[]);
  await context.close();
 }

 const noJS=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844},serviceWorkers:'block'});
 const plain=await noJS.newPage();
 await plain.goto(base);
 await plain.getByRole('link',{name:/Primera visita/}).click();
 await plain.waitForURL(base+'experiments/biglab/');
 assert.equal(await plain.locator('.item:visible').count(),41);
 assert.equal(await plain.locator('#controls').isVisible(),false);
 assert.equal(await plain.locator('.door .first-step:visible').count(),3);
 assert.deepEqual(await plain.locator('.door .first-step').evaluateAll(links=>links.map(a=>a.href)),firstSteps.map(p=>base+p));
 await noJS.close();

 // Real service worker, real cache, same origin made unavailable.
 // Existing DISSENSUS/OBSERVATORIUM use this approach for WebKit.
 const offline=await browser.newContext({viewport:{width:390,height:844},reducedMotion:'reduce'});
 const page=await offline.newPage(),errors=[],external=[];
 page.on('pageerror',err=>errors.push(err.message));
 page.on('request',req=>{if(!req.url().startsWith(origin+'/')&&/^https?:/.test(req.url()))external.push(req.url());});
 await page.goto(base);
 await page.waitForFunction(()=>Boolean(navigator.serviceWorker.controller),null,{timeout:60000});
 assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller.scriptURL),base+'sw.js');
 const cached=await page.evaluate(async({base,resources})=>{
  const cacheName=(await caches.keys()).find(k=>k.startsWith('codex-viu-canonical-'));
  if(!cacheName)return [];
  const cache=await caches.open(cacheName);
  return Promise.all(resources.map(async p=>Boolean(await cache.match(base+p))));
 },{base,resources});
 assert.deepEqual(cached,[true,true,true]);
 networkUnavailable=true;
 await page.goto(base);
 await page.getByRole('link',{name:/Primera visita/}).click();
 await page.waitForURL(base+'experiments/biglab/');
 await page.locator('.art img').evaluate(img=>img.decode());
 assert.equal(await page.locator('.item:visible').count(),41);
 await page.locator('[data-door="EXPERIMENTA"]').click();
 assert.equal(await page.locator('.item:visible').count(),9);
 await page.reload();
 assert.equal(await page.locator('.item:visible').count(),41);
 await page.getByRole('navigation',{name:'Navegació principal'}).getByRole('link',{name:/Torna al Còdex/}).click();
 await page.waitForURL(base);
 assert.ok(await page.getByRole('link',{name:/Primera visita/}).isVisible());
 assert.ok(refusedOfflineRequests>0,'An unavailable origin was actually exercised');
 assert.deepEqual(await page.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
 assert.deepEqual(external,[]);
 assert.deepEqual(errors,[]);
 await offline.close();
 console.log('PORTALIS VIVUM · '+type.name()+': accés i retorn canònic, tres gestos, teclat, filtres, tres amplades, sense JS, cache offline i absència de rastre de visita.');
} finally {
 if(browser)await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
