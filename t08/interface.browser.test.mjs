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
  const t08Requests=[];
  let observeT08Interactions=false;
  page.on('request',request=>{
    if(observeT08Interactions && !request.url().startsWith('blob:'))t08Requests.push(request.url());
  });
  await page.addInitScript(()=>{
    if(!location.pathname.endsWith('/t08/'))return;
    window.t08PersistenceCalls=[];
    for(const [proto,method] of [[Storage.prototype,'setItem'],[Storage.prototype,'removeItem'],[Storage.prototype,'clear'],[IDBFactory.prototype,'open'],[IDBFactory.prototype,'deleteDatabase']]){
      const original=proto[method];
      proto[method]=function(...args){
        window.t08PersistenceCalls.push(method);
        return original.apply(this,args);
      };
    }
  });
  await page.goto(base+'t08/');
  observeT08Interactions=true;
  const download=async selector=>{
    const pending=page.waitForEvent('download');
    await page.locator(selector).click();
    const file=await pending;
    const filename=await file.path();
    return { file, filename, data:JSON.parse(await readFile(filename,'utf8')) };
  };
  const noId=data=>{
    assert.equal(Object.hasOwn(data,'sessionId'),false);
    assert.equal(Object.hasOwn(data,'sessionIdFormat'),false);
    assert.equal(Object.hasOwn(data,'relatedFragmentDigest'),false);
  };
  const noActiveId=async()=>{
    assert.equal(await page.locator('#sessionIdPreview').textContent(),'Cap codi actiu.');
    for(const selector of ['#includeBranchSessionId','#includeDissensusSessionId']){
      assert.equal(await page.locator(selector).isChecked(),false);
      assert.equal(await page.locator(selector).isDisabled(),true);
    }
  };
  await noActiveId();
  assert.equal(await page.title(),'T08 · Banc d’assaig dels instruments · Còdex Viu');
  assert.equal(await page.locator('h2').count(),4,'Optional ID, Creature, DISSENSUS and NAVIGATOR panels render');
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
  noId(creatureJson);
  await page.locator('#createSessionId').click();
  const id=await page.locator('#sessionIdPreview').textContent();
  assert.match(id,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
  assert.equal(await page.locator('#includeBranchSessionId').isChecked(),false);
  noId((await download('#exportBranch')).data);
  await page.locator('#includeBranchSessionId').check();
  await page.locator('[data-select="sustain"]').click();
  assert.equal(await page.locator('#includeBranchSessionId').isChecked(),false);
  await page.locator('[data-select="openSpace"]').click();
  await page.locator('#includeBranchSessionId').check();
  const taggedBranch=await download('#exportBranch');
  assert.equal(taggedBranch.data.sessionId,id);
  assert.equal(taggedBranch.data.sessionIdFormat,'t08-session-id/v1');
  assert.equal(taggedBranch.data.version,1);
  assert.equal(Object.hasOwn(taggedBranch.data.fragments[0],'sessionId'),false);
  assert.equal(Object.hasOwn(taggedBranch.data,'relatedFragmentDigest'),false);
  assert.equal(await page.locator('#includeBranchSessionId').isChecked(),false);
  noId((await download('#exportBranch')).data);

  // Silence stays unexportable even if a voluntary code exists.
  await page.locator('#dissensusForm button[type="submit"]').click();
  assert.match(await page.locator('#dissensusStatus').textContent(),/unanswered/);
  assert.equal(await page.locator('#exportDissensus').isDisabled(),true);
  assert.equal(await page.locator('#includeDissensusSessionId').isDisabled(),true);
  await page.locator('#relation').selectOption('disagree');
  await page.locator('#dissensusAction').selectOption('quiet');
  await page.locator('#dissensusForm button[type="submit"]').click();
  const quiet=await download('#exportDissensus');
  noId(quiet.data);
  assert.equal(quiet.data.status,'quiet');
  await page.locator('#includeDissensusSessionId').check();
  const taggedResponse=await download('#exportDissensus');
  assert.deepEqual(taggedResponse.data,{...quiet.data,sessionIdFormat:'t08-session-id/v1',sessionId:id});
  assert.equal(taggedResponse.data.followUps,0);
  assert.equal(taggedResponse.data.autoStored,false);
  assert.equal(Object.hasOwn(taggedResponse.data,'relatedFragmentDigest'),false);
  assert.equal(Object.hasOwn(taggedResponse.data,'fragmentId'),false);
  assert.equal(await page.locator('#includeDissensusSessionId').isChecked(),false);
  noId((await download('#exportDissensus')).data);
  await page.locator('#includeDissensusSessionId').check();
  await page.locator('#dissensusAction').selectOption('stop');
  assert.equal(await page.locator('#includeDissensusSessionId').isChecked(),false);
  assert.equal(await page.locator('#exportDissensus').isDisabled(),true);
  await page.locator('#dissensusForm button[type="submit"]').click();
  assert.equal((await download('#exportDissensus')).data.status,'stopped');
  await page.locator('#clearDissensus').click();
  await noActiveId();
  await page.locator('#createSessionId').click();
  assert.notEqual(await page.locator('#sessionIdPreview').textContent(),id);
  await page.locator('#clearSessionId').click();
  await noActiveId();
  await page.locator('#createSessionId').click();
  await page.locator('#includeBranchSessionId').check();
  assert.deepEqual(await page.evaluate(()=>({local:localStorage.length,session:sessionStorage.length,calls:window.t08PersistenceCalls})),{local:0,session:0,calls:[]});
  assert.deepEqual(await context.cookies(),[]);
  assert.deepEqual(t08Requests,[],'T08 interactions make no HTTP or backend requests');
  observeT08Interactions=false;
  await page.reload();
  await noActiveId();
  await page.locator('#createSessionId').click();
  await page.goto(base+'codex-creature/');
  await page.locator('#importAll').setInputFiles(taggedBranch.filename);
  await page.locator('#allFragments .fragment').waitFor({state:'visible'});
  const imported=await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-creature-fragments-v1')||'[]'));
  assert.equal(imported.length,1,'The selected branch imports through Creature’s existing manual import');
  assert.equal(imported[0].origin,'harmonia');
  assert.match(imported[0].content,/REST/);
  assert.equal(Object.hasOwn(imported[0],'sessionId'),false);
  await page.goBack();
  await noActiveId();

  await page.locator('#correctionText').fill('Deixa més espai abans del retorn');
  await page.locator('#adaptationForm button[type="submit"]').click();
  assert.match(await page.locator('#adaptationStatus').textContent(),/només en aquesta pestanya/);
  await page.locator('#createSessionId').click();
  await page.locator('#clearAdaptation').click();
  await noActiveId();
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
  assert.deepEqual(await page.evaluate(()=>window.t08PersistenceCalls),[]);
  assert.deepEqual(await context.cookies(),[]);
  assert.deepEqual(errors,[]);
  assert.deepEqual(outsideRequests,[]);
  console.log('T08 mobile interface: voluntary session ID, per-export consent, legacy import, silence/quiet/stop, clearing, zero storage and zero external requests: OK');
  await context.close();
}catch(error){
  console.error(error);
  process.exitCode=1;
}finally{
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}
