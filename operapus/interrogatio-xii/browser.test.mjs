import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, webkit } from 'playwright';
const root=new URL('../',import.meta.url),leaf=new URL('./',import.meta.url);
const manifest=JSON.parse(await readFile(new URL('manifest.json',leaf),'utf8'));
const expected=['El Multiverse','Passo','Sí','Sí','Caos','Sí','Sí','La memòria','Sí','Cuando la Criatura está preparada','Mutament','…'];
const hash=b=>createHash('sha256').update(b).digest('hex');
assert.deepEqual(manifest.responses.map(x=>x.answer),expected);
assert.equal(manifest.humanDecision.canonical_authorized,true);
assert.equal(manifest.humanDecision.publish_after_validation,true);
assert.equal(manifest.files['INTERROGATIO-XII-0.2-paquet-integral.zip'].sha256,'bf2d0465a62862eca237a9d79268ae2587bb79641fbe1aab10807382376555a0');
for(const [file,expected] of Object.entries(manifest.files)){
 const b=await readFile(new URL('assets/'+file,leaf));assert.equal(b.length,expected.bytes);assert.equal(hash(b),expected.sha256);
}
const paths=new Map([['/operapus/',new URL('index.html',root)],['/operapus/interrogatio-xii/',new URL('index.html',leaf)],['/operapus/interrogatio-xii/manifest.json',new URL('manifest.json',leaf)],['/operapus/interrogatio-xii/HUMANDECISSION.md',new URL('HUMANDECISSION.md',leaf)],...Object.keys(manifest.files).map(f=>['/operapus/interrogatio-xii/assets/'+f,new URL('assets/'+f,leaf)])]);
const type={html:'text/html; charset=utf-8',json:'application/json',md:'text/plain; charset=utf-8',zip:'application/zip',pdf:'application/pdf',mid:'audio/midi',mp4:'video/mp4'};
const server=createServer(async(req,res)=>{
 const f=paths.get(new URL(req.url,'http://127.0.0.1').pathname);
 if(!f){res.writeHead(404);res.end();return}
 try{const b=await readFile(f);res.setHeader('content-type',type[f.pathname.split('.').pop()]||'application/octet-stream');res.setHeader('content-length',b.length);res.end(b)}catch(e){res.writeHead(500);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
const engine=process.env.PLAYWRIGHT_BROWSER==='webkit'?webkit:chromium;
let browser;
try{
 browser=await engine.launch({headless:true,...(process.env.IX_CHROMIUM_EXECUTABLE&&engine===chromium?{executablePath:process.env.IX_CHROMIUM_EXECUTABLE}:{})});
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});
 const page=await context.newPage(),errors=[],external=[];
 // WebKit's native media controls may generate same-origin blob URLs. Their
 // origin is still the loopback server, unlike any actual third-party request.
 const isExternal=url=>new URL(url).origin!==base;
 assert.equal(isExternal(base+'/operapus/'),false);
 assert.equal(isExternal('blob:'+base+'/media-control'),false);
 assert.equal(isExternal('https://example.invalid/'),true);
 assert.equal(isExternal('blob:https://example.invalid/media-control'),true);
 page.on('pageerror',e=>errors.push(e.message));context.on('request',r=>{if(isExternal(r.url()))external.push(r.url())});
 await page.goto(base+'/operapus/');
 await page.getByRole('link',{name:'INTERROGATIO XII · partitura, MIDI i previs audiovisual',exact:true}).click();
 assert.equal(new URL(page.url()).pathname,'/operapus/interrogatio-xii/');
 assert.equal(await page.getByRole('heading',{level:1,name:'INTERROGATIO XII',exact:true}).count(),1);
 assert.deepEqual(await page.locator('tbody tr td:nth-child(3)').allTextContents(),expected);
 assert.equal(await page.locator('video[controls][playsinline]:not([autoplay])').count(),1);
 assert.equal(await page.locator('video').evaluate(v=>v.paused),true);
 assert.equal(await page.locator('a[download]').count(),5);
 for(const width of [320,390,768]){
   await page.setViewportSize({width,height:844});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'horizontal overflow '+width);
 }
 const zipPromise=page.waitForEvent('download');await page.getByRole('link',{name:/Paquet integral ZIP/}).click();
 const zip=await zipPromise;assert.equal(zip.suggestedFilename(),'INTERROGATIO-XII-0.2-paquet-integral.zip');
 assert.equal(hash(await readFile(await zip.path())),manifest.files[zip.suggestedFilename()].sha256);
 for(const name of Object.keys(manifest.files)){
  const response=await context.request.get(base+'/operapus/interrogatio-xii/assets/'+name);
  assert.equal(response.status(),200);assert.equal(hash(await response.body()),manifest.files[name].sha256);
 }
 assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 await page.getByRole('link',{name:'Torna a OPERAPUS'}).click();assert.equal(new URL(page.url()).pathname,'/operapus/');
 console.log('INTERROGATIO XII · '+engine.name()+' · 12 respostes exactes, 5 fitxers íntegres, navegació, mòbil 320/390/768, descàrrega ZIP, sense autoplay, sense storage ni peticions externes: PASS');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
