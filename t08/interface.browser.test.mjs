import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium,webkit} from 'playwright';

const root=process.cwd();
const prefix='/codex/';
const [serviceWorker,creatureDocument,dissensusDocument]=await Promise.all([
  readFile(path.join(root,'sw.js'),'utf8'),
  readFile(path.join(root,'codex-creature','index.html'),'utf8'),
  readFile(path.join(root,'experiments','dissensus','index.html'),'utf8'),
]);
for(const asset of ['./t08/','./t08/index.html','./t08/interface.mjs','./t08/research-mechanisms.mjs']) {
  assert.ok(serviceWorker.includes("'"+asset+"'"),'Service worker precaches '+asset);
}
assert.match(creatureDocument,/href="\.\.\/t08\//,'Creature links to the T08 bench');
assert.match(dissensusDocument,/href="\.\.\/\.\.\/t08\//,'DISSENSUS links to the T08 bench');
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.pdf':'application/pdf'};
const server=createServer(async(request,response)=>{
  try{
    const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname);
    if(!pathname.startsWith(prefix))throw new Error('outside site');
    const relative=pathname.slice(prefix.length);
    const file=path.resolve(root,relative,pathname.endsWith('/')?'index.html':'');
    if(!file.startsWith(root+path.sep))throw new Error('outside site');
    response.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});
    response.end(await readFile(file));
  }catch{response.writeHead(404);response.end('not found');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
  const browserType=process.env.PLAYWRIGHT_BROWSER==='webkit'?webkit:chromium;
  browser=await browserType.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});
  const page=await context.newPage();
  const errors=[];
  const outsideRequests=[];
  page.on('pageerror',error=>errors.push(error.message));
  const base='http://127.0.0.1:'+server.address().port+prefix;
  // WebKit also reports local blob: downloads. Require the exact test server origin,
  // including its port, for both navigation and in-memory exports.
  const origin=new URL(base).origin;
  const local=url=>new URL(url).origin===origin;
  assert.ok(local('blob:'+origin+'/synthetic'));
  assert.ok(!local('blob:https://example.invalid/synthetic'));
  assert.ok(!local('http://127.0.0.1:1/'));
  page.on('request',request=>{if(!local(request.url()))outsideRequests.push(request.url())});
  await page.goto(base+'t08/');
  assert.equal(await page.title(),'T08 · Banc d’assaig dels instruments · Còdex Viu');
  assert.equal(await page.locator('h2').count(),3,'Creature, DISSENSUS and NAVIGATOR panels render');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'mobile layout has no horizontal overflow');

  await page.locator('#generateBranches').click();
  await page.locator('.branch-card').first().waitFor({state:'visible'});
  assert.equal(await page.locator('.branch-card').count(),3);
  assert.match(await page.locator('#branchCount').textContent(),/3 hipòtesis/);
  await page.locator('[data-select="openSpace"]').click();
  assert.match(await page.locator('#branchDecision').textContent(),/openSpace/);
  assert.equal(await page.locator('#exportBranch').isEnabled(),true);
  const branchDownload=page.waitForEvent('download');
  await page.locator('#exportBranch').click();
  const exportedBranch=await branchDownload;
  assert.equal(exportedBranch.suggestedFilename(),'t08-creature-variant.json');
  const branchPath=await exportedBranch.path();
  assert.ok(branchPath);
  const creatureJson=JSON.parse(await readFile(branchPath,'utf8'));
  assert.equal(creatureJson.format,'codex-creature-fragments');
  assert.equal(creatureJson.fragments[0].origin,'harmonia');
  assert.match(creatureJson.fragments[0].content,/REST/);
  assert.equal(await page.evaluate(()=>localStorage.length),0,'T08 does not write before the explicit Creature import');

  await page.goto(base+'codex-creature/');
  await page.locator('#importAll').setInputFiles(branchPath);
  await page.locator('#allFragments .fragment').waitFor({state:'visible'});
  const imported=await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-creature-fragments-v1')||'[]'));
  assert.equal(imported.length,1,'The selected branch imports through Creature’s existing manual import');
  assert.equal(imported[0].origin,'harmonia');
  assert.match(imported[0].content,/REST/);
  await page.goto(base+'t08/');

  await page.locator('#correctionText').fill('Deixa més espai abans del retorn');
  await page.locator('#adaptationForm button[type="submit"]').click();
  assert.match(await page.locator('#adaptationStatus').textContent(),/només en aquesta pestanya/);
  await page.locator('#clearAdaptation').click();
  assert.match(await page.locator('#adaptationStatus').textContent(),/tancada i buidada/);

  await page.locator('#relation').selectOption('disagree');
  await page.locator('#dissensusAction').selectOption('quiet');
  await page.locator('#dissensusForm button[type="submit"]').click();
  assert.match(await page.locator('#dissensusStatus').textContent(),/quiet/);
  assert.match(await page.locator('#dissensusPreview').textContent(),/"followUps": 0/);
  const responseDownload=page.waitForEvent('download');
  await page.locator('#exportDissensus').click();
  assert.equal((await responseDownload).suggestedFilename(),'t08-dissensus-response.json');
  await page.locator('#clearDissensus').click();
  assert.match(await page.locator('#dissensusStatus').textContent(),/Cap resposta registrada/);

  await page.locator('#approveFixtureRead').click();
  await page.waitForFunction(()=>document.querySelector('#navigatorStatus').textContent.includes('allowed'));
  assert.match(await page.locator('#navigatorStatus').textContent(),/allowed/);
  assert.match(await page.locator('#navigatorStatus').textContent(),/efectes externs: 0/);
  assert.deepEqual(await page.evaluate(()=>({local:localStorage.length,session:sessionStorage.length,keys:Object.keys(localStorage)})),{local:1,session:0,keys:['codex-creature-fragments-v1']},'Only explicit Creature import changes local storage');
  assert.deepEqual(errors,[]);
  assert.deepEqual(outsideRequests,[]);
  console.log('T08 mobile interface: three mechanisms, explicit exports, local adaptation, zero storage and zero external requests: OK');
  await context.close();
}catch(error){
  console.error(error);
  process.exitCode=1;
}finally{
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
