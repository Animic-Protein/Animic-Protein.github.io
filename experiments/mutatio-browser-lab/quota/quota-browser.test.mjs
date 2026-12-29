import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{chromium,webkit}=require('playwright');
const files=new Map([['/','quota.html'],...['quota-real.mjs','quota-ui.mjs','baseline-0.7.mjs','restauracio-compacta.mjs','assaigs.mjs'].map(x=>['/'+x,x])]);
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
const results=[];
try{
 for(const [name,engine] of [['Chromium',chromium],['WebKit',webkit]]){
  let browser;const result={engine:name,launched:false};
  try{
   browser=await engine.launch({headless:true});result.launched=true;result.version=browser.version();
   const context=await browser.newContext();
   await context.route('**/*',route=>route.request().url().startsWith(origin+'/')?route.continue():route.abort());
   const page=await context.newPage();await page.goto(origin+'/');
   result.actual=await page.evaluate(async()=>{const {runQuota}=await import('/quota-real.mjs');return runQuota(localStorage,{isolated:isSecureContext&&localStorage.length===0,label:navigator.userAgent})});
   result.state=result.actual.state;
   await context.close();
  }catch(e){result.state=result.launched?'failed':'blocked-launch';result.error=String(e.message||e)}
  finally{if(browser)await browser.close()}
  results.push(result);console.log(JSON.stringify(result,null,2));
 }
}finally{await new Promise(resolve=>server.close(resolve))}
if(results.some(r=>r.state!=='demonstrated'))process.exitCode=1; // Inconclusive is intentionally not a success.
