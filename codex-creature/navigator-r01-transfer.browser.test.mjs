import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium,webkit} from 'playwright';

const root=process.cwd();
const server=createServer(async(req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file=path.resolve(root,'.'+pathname);
    if(!file.startsWith(root+path.sep))throw Error('outside root');
    res.writeHead(200,{'content-type':file.endsWith('.mjs')?'text/javascript':'text/html'});
    res.end(await readFile(file));
  }catch{res.writeHead(404);res.end('Not found')}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
  browser=await (process.env.PLAYWRIGHT_BROWSER==='webkit'?webkit:chromium).launch({headless:true});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,permissions:['clipboard-read','clipboard-write'].filter(()=>false)});
  const page=await context.newPage();
  const origin='http://127.0.0.1:'+server.address().port;
  const external=[];page.on('request',req=>{if(!req.url().startsWith(origin))external.push(req.url())});
  await page.goto(origin+'/codex-creature/navigator-0.7-zones.html');
  const id=page.locator('#transferId'),json=page.locator('#transferJson');
  const copyId=page.locator('#copyRequestId'),copyJson=page.locator('#copyRequestJson');
  assert.equal(await copyId.isDisabled(),true);
  await page.locator('input[value="patch.prepare"]').uncheck();
  await page.locator('#issueMandate').click();
  await page.locator('#resource').fill('.github/workflows/validate.yml');
  await page.locator('#requestOperation').click();
  const trace=JSON.parse(await json.inputValue());
  assert.equal(trace.requests.length,1);
  assert.equal(await id.inputValue(),trace.requests[0].id);
  assert.equal(trace.requests[0].resource,'.github/workflows/validate.yml');
  assert.deepEqual(trace.mandate.capabilities,['repository.read']);
  assert.equal(await copyId.isEnabled(),true);
  assert.equal(await copyJson.isEnabled(),true);
  await page.locator('#revokeMandate').click();
  assert.equal(await copyId.isDisabled(),true);
  assert.equal(await copyJson.isDisabled(),true);
  await page.locator('#dissolve').click();
  await page.locator('input[value="patch.prepare"]').check();
  await page.locator('#issueMandate').click();
  await page.locator('#requestOperation').click();
  assert.equal(await copyId.isDisabled(),true,'additional permission blocked');
  await page.locator('#dissolve').click();
  await page.locator('input[value="patch.prepare"]').uncheck();
  await page.clock.install();
  await page.locator('#issueMandate').click();
  await page.locator('#requestOperation').click();
  await page.clock.fastForward(16*60*1000);
  await page.locator('#requestOperation').click();
  assert.equal(await copyId.isDisabled(),true,'expired mandate blocked');
  assert.equal(await copyJson.isDisabled(),true);
  assert.deepEqual(external,[],'no external requests');
  await context.close();
  console.log('NAV-R01 transfer pair, revocation, additional permissions, expiry: OK');
}finally{
  await browser?.close();
  await new Promise((resolve,reject)=>server.close(err=>err?reject(err):resolve()));
}
