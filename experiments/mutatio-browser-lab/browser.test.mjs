import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium,webkit}=require('playwright');
const files=new Map([['/','browser.html'],['/assaigs.mjs','assaigs.mjs'],['/restauracio-compacta.mjs','restauracio-compacta.mjs']]);
const server=createServer(async(req,res)=>{
 const filename=files.get(req.url);
 if(req.method!=='GET'||!filename){res.writeHead(404);res.end();return}
 try{
 const bytes=await readFile(new URL(filename,import.meta.url));
 res.writeHead(200,{'Content-Type':filename.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self'; object-src 'none'; connect-src 'none'; base-uri 'none'"});
 res.end(bytes);
 }catch{res.writeHead(500);res.end()}
});
await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
const origin='http://127.0.0.1:'+server.address().port;
console.log('Origen privat local:',origin);
const results=[];
try{
 for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]]){
  let browser;const result={engine:name,launched:false,suite:[],reloads:[]};
  try{
   browser=await engine.launch({headless:true});result.launched=true;result.version=browser.version();
   const context=await browser.newContext();
   await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
   const page=await context.newPage();await page.goto(origin+'/');
   result.suite=await page.evaluate(async()=>{const {runSuite}=await import('/assaigs.mjs');return runSuite(localStorage)});
   for(const stage of ['prepared','fragments','arrangements','committed']){
    const token=await page.evaluate(async(stage)=>{const {prepareReload}=await import('/assaigs.mjs');return prepareReload(localStorage,stage)},stage);
    await page.reload();result.reloads.push(await page.evaluate(async(token)=>{const {afterReload}=await import('/assaigs.mjs');return afterReload(localStorage,token)},token));
   }
   assert.equal(result.suite.length,33);assert.equal(result.suite.filter(x=>!x.pass).length,0);assert.equal(result.reloads.length,4);assert(result.reloads.every(x=>x.pass===true));result.state='passed';
   await context.close();
  }catch(error){result.state=result.launched?'failed':'blocked-launch';result.error=String(error.message||error)}
  finally{if(browser)await browser.close()}
  results.push(result);console.log(JSON.stringify(result,null,2));
 }
}finally{await new Promise(resolve=>server.close(resolve))}
if(results.some(r=>r.state!=='passed'))process.exitCode=1;
