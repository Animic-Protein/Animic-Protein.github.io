import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,stat} from 'node:fs/promises';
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
const resources=['experiments/biglab/','experiments/biglab/index.html','experiments/biglab/portada.jpg','assets/spectrum-vivum.css','experiments/biglab/fitxa-coautoria-0.1.txt','governanca/renascentia/','governanca/renascentia/index.html'];
assert.equal(inventory.entries.length,41);
assert.equal(inventory.entries.filter(x=>x.verificacio==='present_main').length,40);
assert.equal(inventory.entries.filter(x=>x.verificacio==='no_contrastat').length,1);
assert.equal(inventory.schema,'biglab.mutatio.inventory/0.4');
assert.match(inventory.source.ref,/^[0-9a-f]{40}$/);
assert.equal(inventory.source.truncated,false);
assert.equal(new Set(inventory.entries.map(e=>e.id)).size,41);
const sources=inventory.entries.filter(e=>e.source);
assert.equal(new Set(sources.map(e=>e.source.split('#')[0])).size,33);
for(const e of sources){
 assert.match(e.sourceBlob,/^[0-9a-f]{40}$/);
 const local=path.resolve(repoRoot,e.source.split('#')[0]);
 assert.ok(local.startsWith(repoRoot+path.sep));
 assert.ok((await stat(local)).isFile(),e.source);
}
const pending=inventory.entries.find(e=>e.id===41);
assert.equal(pending.ruta,null);
assert.equal(pending.sourceBlob,null);
assert.equal(inventory.guardrails.executorEnabled,false);
const nav=await readFile(path.join(repoRoot,'codex-creature/navigator-0.7-zones.html'),'utf8');
assert.match(nav,/id="observatioViva"/);
assert.match(nav,/id="verificatio04"/);
const related=inventory.entries.find(e=>e.id===28).related;
assert.equal(related.length,1);
assert.equal(related[0].sourceBlob,inventory.entries.find(e=>e.id===28).sourceBlob);
assert.match(related[0].ruta,/#verificatio04$/);
const snapshotCards=inventory.entries.map(e=>({
 id:String(e.id),area:e.area,name:e.nom,description:e.funcio,
 links:[...(e.ruta?[e.ruta]:[]),...(e.related||[]).map(r=>r.ruta),
 ...(e.source?['https://github.com/'+inventory.source.repository+'/blob/'+inventory.source.ref+'/'+e.source.split('#')[0]]:[])]
}));
async function assertRenascencia(page,base,viewport){
 const link=page.getByRole('link',{name:/RENASCENTIA · MMXXVII/});
 assert.equal(await link.count(),1);
 assert.ok(await link.isVisible());
 await link.focus();
 await page.keyboard.press('Enter');
 await page.waitForURL(base+'governanca/renascentia/');
 assert.match(await page.locator('h1').innerText(),/RENASCENTIA\s+MMXXVII/);
 assert.equal(await page.locator('.priorities li').count(),3);
 assert.equal(await page.locator('.quarters li').count(),4);
 assert.equal(await page.locator('script,form,input,button,iframe').count(),0);
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'RENASCENTIA reflow '+viewport.width);
 const menu=page.getByRole('navigation',{name:'Navegació del Còdex'});
 assert.ok(await menu.locator('a').evaluateAll(links=>links.every(a=>a.getBoundingClientRect().height>=44)));
 const priorities=menu.getByRole('link',{name:'Primers passos'});
 await priorities.focus();
 await page.keyboard.press('Enter');
 await page.waitForURL(base+'governanca/renascentia/#primers-passos');
 assert.ok(await page.getByRole('heading',{name:'Tres prioritats de la primera travessa'}).isVisible());
 await menu.getByRole('link',{name:'Torna al Còdex Viu'}).click();
 await page.waitForURL(base);
}

async function assertCatalogue(page){
 const cards=await page.locator('#items>.item').evaluateAll(items=>items.map(card=>({
  id:card.dataset.id,area:card.dataset.area,name:card.querySelector('h3').textContent,
  description:card.querySelector('p:nth-of-type(2)').textContent,
  links:[...card.querySelectorAll('a')].map(a=>a.getAttribute('href'))
 })));
 assert.deepEqual(cards,snapshotCards,'static catalogue and JSON must agree');
}

const contributionTemplate=await readFile(new URL('fitxa-coautoria-0.1.txt',here),'utf8');
assert.equal((contributionTemplate.match(/\[ \]/g)||[]).length,5);
assert.ok(!/\[[xX]\]/.test(contributionTemplate),'No selected default decision');
assert.match(contributionTemplate,/BIGLAB no rep ni conserva aquesta fitxa/);
assert.match(contributionTemplate,/No cal omplir-la ni retornar-la/);
async function assertCommunitas(page){
 const section=page.locator('#coautoria');
 assert.equal(await section.locator('form,input,textarea,button').count(),0);
 assert.deepEqual(await section.locator('a').evaluateAll(links=>links.map(a=>a.getAttribute('href'))),
  ['../../codex-creature/','../../inter-nos-creative/','../../t08/','./fitxa-coautoria-0.1.txt']);
 assert.ok(await section.getByRole('heading',{name:'Retorn voluntari'}).isVisible());
 assert.ok(await section.getByRole('link',{name:/fitxa en blanc/}).isVisible());
 assert.ok(await section.locator('a').evaluateAll(links=>links.every(a=>a.getBoundingClientRect().height>=44)));
}
async function inspectTemplate(page,base){
 await page.locator('#coautoria').getByRole('link',{name:/fitxa en blanc/}).click();
 await page.waitForURL(base+'experiments/biglab/fitxa-coautoria-0.1.txt');
 assert.equal((await page.locator('body').innerText()).trim(),contributionTemplate.trim());
 await page.goBack();
 await page.waitForURL(url=>url.pathname===new URL(base+'experiments/biglab/').pathname);
}
assert.ok(html.includes("connect-src 'none'"));
assert.ok(html.includes("style-src 'self' 'unsafe-inline'"));
const spectrumCSS=await readFile(path.join(repoRoot,'assets/spectrum-vivum.css'),'utf8');
assert.ok(!/@import|url\s*\(/i.test(spectrumCSS),'No external style dependencies');
async function assertSpectrum(page,link,focus=false){
 const result=await link.evaluate(a=>{
  const style=getComputedStyle(a),root=getComputedStyle(document.documentElement),rect=a.getBoundingClientRect();
  return {version:document.documentElement.dataset.apSpectrum,
   amber:root.getPropertyValue('--ap-amber').trim(),cyan:root.getPropertyValue('--ap-cyan').trim(),
   title:getComputedStyle(document.querySelector('h1 em')).color,
   radius:style.borderRadius,height:rect.height,left:rect.left,right:rect.right,width:innerWidth};
 });
 assert.equal(result.version,'0.5');
 assert.equal(result.amber,'#ffc385');
 assert.equal(result.cyan,'#91ded7');
 assert.equal(result.title,'rgb(255, 195, 133)');
 assert.equal(result.radius,'8px');
 assert.ok(result.height>=48);
 assert.ok(result.left>=-1&&result.right<=result.width+1,'Passage fits the viewport');
 if(focus){
  await page.keyboard.press('Tab');await link.focus();
  assert.ok(await link.evaluate(a=>a===document.activeElement));
  assert.deepEqual(await link.evaluate(a=>{const x=getComputedStyle(a);return [x.outlineStyle,x.outlineWidth,x.outlineColor]}),['solid','3px','rgb(145, 222, 215)']);
 }
}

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
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.jpg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.pdf':'application/pdf','.txt':'text/plain; charset=utf-8'};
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
  await assertRenascencia(page,base,viewport);
  const firstVisit=page.getByRole('link',{name:/Primera visita/});
  assert.equal(await firstVisit.count(),1);
  assert.ok(await firstVisit.isVisible());
  assert.ok(await firstVisit.evaluate(a=>a.getBoundingClientRect().height>=44));
  assert.ok(await page.locator('a.enter').isVisible(),'Original entry remains');
  await assertSpectrum(page,firstVisit,true);
  await page.keyboard.press('Enter');
  await page.waitForURL(base+'experiments/biglab/');
  await page.locator('.art img').evaluate(img=>img.decode());
  await assertSpectrum(page,page.getByRole('navigation',{name:'Navegació principal'}).getByRole('link',{name:/Torna al Còdex/}),true);
  assert.equal(await page.locator('.item:visible').count(),41);
  await assertCatalogue(page);
  assert.equal(await page.locator('.door .first-step').count(),3);
  assert.deepEqual(await page.locator('.door .first-step').evaluateAll(links=>links.map(a=>a.href)),firstSteps.map(p=>base+p));
  assert.ok(await page.evaluate(()=>[...document.querySelectorAll('.first-step,.door-more')].every(a=>a.getBoundingClientRect().height>=44)));
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow '+viewport.width);
  assert.ok(await page.locator('#controls').isVisible());
  await assertCommunitas(page);
  await page.getByRole('searchbox').fill('NAVIGATOR TOTAL');
  assert.ok(await page.locator('[data-id="27"]').isVisible());
  assert.ok(await page.locator('[data-id="28"]').isVisible());
  await page.getByRole('searchbox').fill('VERIFICATIO 0.4');
  assert.ok(await page.locator('[data-id="28"]').isVisible());
  assert.equal(await page.locator('[data-id="28"] a').nth(1).getAttribute('href'),related[0].ruta);
  await page.getByRole('button',{name:'Restableix'}).click();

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
 await assertRenascencia(plain,base,{width:390});
 await plain.getByRole('link',{name:/Primera visita/}).click();
 await plain.waitForURL(base+'experiments/biglab/');
 assert.equal(await plain.locator('.item:visible').count(),41);
 await assertCatalogue(plain);
 assert.equal(await plain.locator('#controls').isVisible(),false);
 assert.equal(await plain.locator('.door .first-step:visible').count(),3);
 assert.deepEqual(await plain.locator('.door .first-step').evaluateAll(links=>links.map(a=>a.href)),firstSteps.map(p=>base+p));
 await assertCommunitas(plain);
 const creative=plain.getByRole('link',{name:/Crear en local/});
 await assertSpectrum(plain,creative);
 await creative.click();
 await plain.waitForURL(base+'codex-creature/');
 const passage=plain.getByRole('navigation',{name:'Navegació del Còdex'});
 const returnBiglab=passage.getByRole('link',{name:/BIGLAB/});
 const returnHome=passage.getByRole('link',{name:/Tornar al Còdex/});
 for(const width of [320,390,1440]){
  await plain.setViewportSize({width,height:844});
  await assertSpectrum(plain,returnBiglab);
  await assertSpectrum(plain,returnHome);
 }
 await returnBiglab.click();
 await plain.waitForURL(base+'experiments/biglab/');
 await plain.getByRole('navigation',{name:'Navegació principal'}).getByRole('link',{name:/Torna al Còdex/}).click();
 await plain.waitForURL(base);
 // Keep the pointer traversal through Creature independent of a text-document history restore.
 // Verify the history return separately, including a real keyboard activation afterwards.
 await plain.getByRole('link',{name:/Primera visita/}).click();
 await plain.waitForURL(base+'experiments/biglab/');
 await inspectTemplate(plain,base);
 await assertCatalogue(plain);
 await assertCommunitas(plain);
 const plainReturn=plain.getByRole('navigation',{name:'Navegació principal'}).getByRole('link',{name:/Torna al Còdex/});
 await plainReturn.focus();await plain.keyboard.press('Enter');
 await plain.waitForURL(base);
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
 assert.deepEqual(cached,resources.map(()=>true));
 networkUnavailable=true;
 await page.goto(base);
 await assertRenascencia(page,base,{width:390});
 await assertSpectrum(page,page.getByRole('link',{name:/Primera visita/}));
 await page.getByRole('link',{name:/Primera visita/}).click();
 await page.waitForURL(base+'experiments/biglab/');
 await assertSpectrum(page,page.getByRole('navigation',{name:'Navegació principal'}).getByRole('link',{name:/Torna al Còdex/}));
 await page.locator('.art img').evaluate(img=>img.decode());
 assert.equal(await page.locator('.item:visible').count(),41);
 await page.locator('[data-door="EXPERIMENTA"]').click();
 assert.equal(await page.locator('.item:visible').count(),9);
 await page.reload();
 assert.equal(await page.locator('.item:visible').count(),41);
 await assertCatalogue(page);
 await assertCommunitas(page);
 await page.getByRole('navigation',{name:'Navegació principal'}).getByRole('link',{name:/Torna al Còdex/}).click();
 await page.waitForURL(base);
 assert.ok(await page.getByRole('link',{name:/Primera visita/}).isVisible());
 await page.getByRole('link',{name:/Primera visita/}).click();
 await page.waitForURL(base+'experiments/biglab/');
 await inspectTemplate(page,base);
 await assertCatalogue(page);
 await assertCommunitas(page);
 const offlineReturn=page.getByRole('navigation',{name:'Navegació principal'}).getByRole('link',{name:/Torna al Còdex/});
 await offlineReturn.focus();await page.keyboard.press('Enter');
 await page.waitForURL(base);
 assert.ok(refusedOfflineRequests>0,'An unavailable origin was actually exercised');
 assert.deepEqual(await page.evaluate(()=>[localStorage.length,sessionStorage.length]),[0,0]);
 assert.deepEqual(external,[]);
 assert.deepEqual(errors,[]);
 await offline.close();
 console.log('PORTALIS VIVUM · '+type.name()+': accés i retorn canònic, tres gestos, teclat, filtres, tres amplades, sense JS, cache offline i absència de rastre de visita; concordança UNICUS 0.4 JSON/HTML i SPECTRUM VIVUM 0.5 — tres superfícies, focus, reflow, full d’estil offline; COMMUNITAS 0.1, fitxa en blanc sense JS i offline; RENASCENTIA MMXXVII, accés i retorn, teclat, tres amplades, sense JS i travessa offline real.');
} finally {
 if(browser)await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
