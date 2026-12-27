import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {chromium,webkit} from 'playwright';
const root=new URL('./',import.meta.url);
const html=await readFile(new URL('index.html',root),'utf8');
const inventory=JSON.parse(await readFile(new URL('inventory.json',root),'utf8'));
const image=await readFile(new URL('portada.jpg',root));
assert.equal(inventory.entries.length,41);
assert.equal(inventory.entries.filter(x=>x.verificacio==='present_main').length,40);
assert.equal(inventory.entries.filter(x=>x.verificacio==='no_contrastat').length,1);
assert.ok(html.includes("connect-src 'none'"));
assert.ok(!/localStorage|sessionStorage|fetch\(|sendBeacon|XMLHttpRequest|serviceWorker\.register/.test(html));
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);
assert.equal(new Set(ids).size,ids.length);
for(const [,anchor] of html.matchAll(/href="#([^"]+)"/g))assert.ok(ids.includes(anchor),anchor);
const unexpected=[];
const server=createServer((req,res)=>{
 if(req.url==='/experiments/biglab/'){res.writeHead(200,{'content-type':'text/html; charset=utf-8'});res.end(html);}
 else if(req.url==='/experiments/biglab/portada.jpg'){res.writeHead(200,{'content-type':'image/jpeg'});res.end(image);}
 else if(req.url==='/favicon.ico'){res.writeHead(204);res.end();}
 else {unexpected.push(req.url);res.writeHead(404);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const base='http://127.0.0.1:'+server.address().port;
const type=process.env.PLAYWRIGHT_BROWSER==='webkit'?webkit:chromium;
let browser;
try {
 browser=await type.launch({headless:true});
 for(const viewport of [{width:1440,height:920},{width:390,height:844},{width:320,height:750}]){
  const context=await browser.newContext({viewport,reducedMotion:'reduce',serviceWorkers:'block'});
  const external=[],errors=[];
  await context.route('**/*',async route=>{
   if(route.request().url().startsWith(base+'/'))await route.continue();
   else {external.push(route.request().url());await route.abort();}
  });
  const page=await context.newPage();
  page.on('pageerror',err=>errors.push(err.message));
  await page.goto(base+'/experiments/biglab/');
  await page.locator('.art img').evaluate(img=>img.decode());
  assert.equal(await page.locator('.item:visible').count(),41);
  assert.equal(await page.locator('.quick-links a').count(),3);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow '+viewport.width);
  assert.ok(await page.locator('#controls').isVisible());
  for(const area of ['CONTEMPLA','EXPERIMENTA','COCREA']){
   await page.locator('[data-door="'+area+'"]').click();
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
  assert.deepEqual(external,[]);
  assert.deepEqual(errors,[]);
  await context.close();
 }
 const noJS=await browser.newContext({javaScriptEnabled:false,viewport:{width:390,height:844}});
 const page=await noJS.newPage();
 await page.goto(base+'/experiments/biglab/');
 assert.equal(await page.locator('.item:visible').count(),41);
 assert.equal(await page.locator('#controls').isVisible(),false);
 assert.equal(await page.locator('.quick-links a:visible').count(),3);
 await noJS.close();
 assert.deepEqual(unexpected,[]);
 console.log('BIGLAB · '+type.name()+': tres amplades, filtres, accessos sense JS i absència de rastre verificats.');
} finally {
 if(browser)await browser.close();
 await new Promise(resolve=>server.close(resolve));
}
