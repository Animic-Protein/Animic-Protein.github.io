import {provaSetRespostes} from '../set-respostes/travessa.mjs';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import path from 'node:path';
import {chromium,webkit} from 'playwright';

const root=process.cwd();
const prefix='/codex/';
let networkUnavailable=false;
let refusedOfflineRequests=0;
const mime={'.mp3':'audio/mpeg','.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.pdf':'application/pdf'};
const server=createServer(async(request,response)=>{
  try {
    const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname);
    if(!pathname.startsWith(prefix))throw new Error('Outside Site');
    if(networkUnavailable){refusedOfflineRequests++;request.socket.destroy();return;}
    const relative=pathname.slice(prefix.length);
    const file=path.resolve(root,relative,pathname.endsWith('/')?'index.html':'');
    if(!file.startsWith(root+path.sep))throw new Error('Outside Site');
    response.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});
    response.end(await readFile(file));
  } catch {response.writeHead(404);response.end('Not found');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
let tempDir;
try {
  const browserType=process.env.PLAYWRIGHT_BROWSER==='webkit'?webkit:chromium;
  browser=await browserType.launch({headless:true,executablePath:process.env.CHROMIUM_EXECUTABLE_PATH||undefined});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true});
  const page=await context.newPage();
  const pageErrors=[];
  page.on('pageerror',error=>pageErrors.push(error.message));
  const base=`http://127.0.0.1:${server.address().port}${prefix}`;

  // Enter through the canonical home page so its service worker controls Creature.
  await page.goto(base);
  await page.evaluate(async()=>{
    const timeout=new Promise((_,reject)=>setTimeout(()=>reject(new Error('Service worker did not become ready within 60 seconds')),60000));
    await Promise.race([navigator.serviceWorker.ready,timeout]);
    if(!navigator.serviceWorker.controller)await Promise.race([new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true})),timeout]);
  });
  assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller.scriptURL),base+'sw.js');
  pageErrors.length=0;
  await page.locator('a[href="./codex-creature/"]').click();
  await page.waitForURL('**/codex-creature/');
  assert.equal(await page.title(),'Còdex Creature · Matriu escènica');
  assert.equal(await page.locator('.dept-card').count(),6,'All six departments render');
  assert.equal(await page.locator('.workspace').count(),7,'Six department workspaces plus transversal arrangements render');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'Mobile page has no horizontal overflow');
  assert.equal(await page.locator('.dept-grid').evaluate(node=>getComputedStyle(node).gridTemplateColumns.split(' ').length),1,'Department cards use a single mobile column');

  assert.equal(await page.locator('#plantilla-escenica').count(),1);
  assert.match(await page.locator('#ensembleBody').innerText(),/Soprano · Contralt · Tenor · Baríton · Baix/);
  assert.match(await page.locator('#ensembleBody').innerText(),/Cor de cambra/);
  assert.match(await page.locator('#ensembleBody').innerText(),/Orquestra de cambra/);
  assert.equal(await page.locator('[data-ensemble-department]').count(),7,'Six departments plus arrangements use the common profile');
  assert.equal(await page.locator('#arrangementEnsemble').inputValue(),'','Legacy or unspecified remains the default');
  const departments=[
    {id:'harmonia',title:'PROVA · Pedal blau',content:'Pedal blau, sense acord final'},
    {id:'melodia',title:'PROVA · Tres notes',content:'Tres notes ascendents; final obert'},
    {id:'ritme',title:'Fragment fictici · Ritme',content:'Pols 6/8'},
    {id:'lyrics',title:'Fragment fictici · Lyrics',content:'Quan el mar calla'},
    {id:'audiovideo',title:'Fragment fictici · Audio/Video',content:'Llum lenta'},
    {id:'misce',title:'Fragment fictici · Misce',content:'Objecte sense cambra'}
  ];
  for(const d of departments){
    await page.locator(`#${d.id}-title`).fill(d.title);
    await page.locator(`#${d.id}-content`).fill(d.content);
    await page.locator(`#${d.id}-author`).fill('Dada fictícia de prova');
    await page.locator(`form[data-form="${d.id}"] button[type="submit"]`).click();
    assert.equal(await page.locator(`#list-${d.id} .fragment`).count(),1,`${d.id} saves its fragment`);
  }

  const originalSelect=page.locator('#list-harmonia [data-dest]');
  const originalId=await originalSelect.getAttribute('data-dest');
  await originalSelect.selectOption('melodia');
  await page.locator(`#list-harmonia [data-action="approve"][data-id="${originalId}"]`).click();
  let fragments=await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-creature-fragments-v1')||'[]'));
  const original=fragments.find(fragment=>fragment.id===originalId);
  const received=fragments.find(fragment=>fragment.parentId===originalId);
  assert.equal(original.content,'Pedal blau, sense acord final','The original content remains intact after an approved handoff');
  assert.equal(original.decision,'transfer-approved','Handoff approval is recorded on the source');
  assert.equal(received.origin,'melodia');
  assert.equal(received.content,'Pedal blau, sense acord final');
  assert.equal(received.decision,'received-copy');
  assert.equal(received.events[0].decision,'human-approved');

  await page.locator('#arrangementScope').selectOption('scene');
  await page.locator('#arrangementEnsemble').selectOption('creature-cambra-2026-12-26-v1');
  await page.locator('input#arrangementTitle').fill('Assaig fictici de la cançó');
  await page.locator('#arrangementAuthor').fill('Autoria de prova');
  await page.locator('#arrangementSourceFragment').selectOption(originalId);
  await page.locator('input[name="departments"][value="harmonia"]').check();
  await page.locator('input[name="departments"][value="melodia"]').check();
  await page.locator('#arrangementIntention').fill('Prova tècnica; cap decisió artística prescrita.');
  await page.locator('#arrangementForm button[type="submit"]').click();
  let arrangement=await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-creature-arrangements-v1')||'[]')[0]);
  assert.equal(arrangement.sourceFragment.id,originalId);
  assert.equal(arrangement.scope,'scene');
  assert.equal(arrangement.ensembleProfile,'creature-cambra-2026-12-26-v1');
  assert.deepEqual(Object.keys(arrangement.sourceFragment).sort(),['id','origin','title','version'].sort(),'Arrangement links to source metadata without copying fragment content');
  assert.deepEqual(arrangement.departments,['harmonia','melodia']);
  assert.equal(arrangement.decision,'open','Creating an arrangement does not decide its artistic outcome');
  assert.equal(await page.evaluate(()=>localStorage.getItem('codex-creature-fragments-v1')!==null&&localStorage.getItem('codex-creature-arrangements-v1')!==null),true,'Separate stores exist');

  const variantForm=page.locator('form[data-arr-variant-form]').first();
  await variantForm.locator('input[name="title"]').fill('Variant de densitat');
  await variantForm.locator('select[name="axis"]').selectOption('density');
  await variantForm.locator('select[name="department"]').selectOption('ritme');
  await variantForm.locator('textarea[name="note"]').fill('Retirar una capa durant un compàs; només una proposta.');
  await variantForm.locator('button[type="submit"]').click();
  arrangement=await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-creature-arrangements-v1')||'[]')[0]);
  assert.equal(arrangement.variants[0].decision,'per-provar','A variant awaits a human decision');
  assert.equal(arrangement.variants[0].axis,'density');
  assert.equal(arrangement.variants[0].department,'ritme');
  await page.locator('[data-arr-decision="oberta"]').first().click();
  await page.reload();
  assert.equal(await page.locator('#list-harmonia .fragment').count(),1,'The Harmonia fragment survives a page reload');
  assert.equal(await page.locator('#list-melodia .fragment').count(),2,'Melodia retains its original plus the transferred copy after reload');
  assert.equal(await page.locator('#arrangementsList .arrangement-card').count(),1,'The arrangement survives a page reload');
  arrangement=await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-creature-arrangements-v1')||'[]')[0]);
  assert.equal(arrangement.variants[0].decision,'oberta');
  assert.equal(arrangement.ensembleProfile,'creature-cambra-2026-12-26-v1','Profile persists after reload');
  assert.match(await page.locator('#arrangementsList').innerText(),/5 solistes \+ cor de cambra \+ orquestra de cambra/);
  assert.equal(arrangement.variants[0].events.at(-1).actor,'human');
  fragments=await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-creature-fragments-v1')||'[]'));
  assert.equal(fragments.find(fragment=>fragment.id===originalId).content,'Pedal blau, sense acord final','Arrangement variants do not alter the original fragment');

  // A failed storage write must leave the entered fields available for retry.
  await page.evaluate(()=>{
    const native=Storage.prototype.setItem;
    Object.defineProperty(Storage.prototype,'setItem',{configurable:true,value:function(key,value){if(key==='codex-creature-fragments-v1')throw new DOMException('Storage full','QuotaExceededError');return native.call(this,key,value)}});
    window.__nativeStorageSetItem=native;
  });
  await page.locator('#ritme-title').fill('PROVA · Error recuperable');
  await page.locator('#ritme-content').fill('El formulari ha de continuar disponible.');
  await page.locator('form[data-form="ritme"] button[type="submit"]').click();
  assert.equal(await page.locator('#ritme-title').inputValue(),'PROVA · Error recuperable','A failed write preserves the title field');
  assert.equal(await page.locator('#ritme-content').inputValue(),'El formulari ha de continuar disponible.','A failed write preserves the content field');
  assert.equal(await page.locator('#list-ritme .fragment').count(),1,'A failed write is not presented as a saved fragment');
  await page.evaluate(()=>Object.defineProperty(Storage.prototype,'setItem',{configurable:true,value:window.__nativeStorageSetItem}));

  tempDir=await mkdtemp(path.join('/tmp','codex-creature-traverse-'));
  const arrangementDownloadEvent=page.waitForEvent('download');
  await page.locator('#exportArrangements').click();
  const arrangementDownload=await arrangementDownloadEvent;
  const arrangementPath=path.join(tempDir,'arrangements.json');
  await arrangementDownload.saveAs(arrangementPath);
  const fragmentDownloadEvent=page.waitForEvent('download');
  await page.locator('#exportAll').click();
  const fragmentDownload=await fragmentDownloadEvent;
  const fragmentPath=path.join(tempDir,'fragments.json');
  await fragmentDownload.saveAs(fragmentPath);
  const arrangementExport=JSON.parse(await readFile(arrangementPath,'utf8'));
  const fragmentExport=JSON.parse(await readFile(fragmentPath,'utf8'));
  assert.equal(arrangementExport.format,'codex-creature-arrangements');
  assert.equal(fragmentExport.format,'codex-creature-fragments');
  assert.equal(arrangementExport.arrangements[0].variants[0].decision,'oberta');
  assert.equal(arrangementExport.arrangements[0].ensembleProfile,'creature-cambra-2026-12-26-v1');
  assert.equal(fragmentExport.fragments.length,7,'Fragment export includes six test fragments and the received copy');

  // Clearing either key must leave the other data set intact; both exports restore independently.
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#clearArrangements').click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('codex-creature-arrangements-v1')||'[]').length===0);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-creature-fragments-v1')||'[]').length),7);
  await page.locator('#importArrangements').setInputFiles(arrangementPath);
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('codex-creature-arrangements-v1')||'[]').length===1);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-creature-arrangements-v1'))[0].ensembleProfile),'creature-cambra-2026-12-26-v1');
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('#clearAll').click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('codex-creature-fragments-v1')||'[]').length===0);
  assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-creature-arrangements-v1')||'[]').length),1);
  await page.locator('#importAll').setInputFiles(fragmentPath);
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('codex-creature-fragments-v1')||'[]').length===7);
  arrangement=await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-creature-arrangements-v1')||'[]')[0]);
  assert.equal(arrangement.variants[0].decision,'oberta','Arrangement JSON restores the human decision');

  // The rehearsal is resumable per tab and never replaces the creative stores.
  const rehearsalContext=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const rehearsalPage=await rehearsalContext.newPage();
  await rehearsalPage.addInitScript(()=>{
    localStorage.setItem('codex-creature-fragments-v1',JSON.stringify([{id:'creative:keep',title:'Original creatiu',origin:'harmonia',content:'No tocar'}]));
    localStorage.setItem('codex-creature-arrangements-v1',JSON.stringify([{id:'creative:arrangement',title:'Arranjament original'}]));
  });
  await rehearsalPage.goto(base+'codex-creature/?navigator-rehearsal=1');
  assert.equal(await rehearsalPage.locator('#list-harmonia .fragment').count(),1,'The rehearsal fixture is available');
  assert.equal(await rehearsalPage.locator('#list-melodia .fragment').count(),1,'The second synthetic test fragment is available');
  assert.equal(await rehearsalPage.locator('#list-harmonia .fragment h3').textContent(),'PROVA · Pedal blau');
  assert.equal(await rehearsalPage.locator('#list-melodia .fragment h3').textContent(),'PROVA · Tres notes');
  assert.equal(await rehearsalPage.evaluate(()=>JSON.parse(localStorage.getItem('codex-creature-fragments-v1'))[0].id),'creative:keep','Rehearsal does not overwrite creative fragments');
  const rehearsalSourceId=await rehearsalPage.locator('#list-harmonia [data-dest]').getAttribute('data-dest');
  await rehearsalPage.locator(`#list-harmonia [data-action="approve"][data-id="${rehearsalSourceId}"]`).click();
  await rehearsalPage.locator('#arrangementSourceFragment').selectOption(rehearsalSourceId);
  await rehearsalPage.locator('#arrangementTitle').fill('Assaig aïllat');
  await rehearsalPage.locator('#arrangementForm button[type="submit"]').click();
  const rehearsalVariantForm=rehearsalPage.locator('form[data-arr-variant-form]').first();
  await rehearsalVariantForm.locator('input[name="title"]').fill('Variant de densitat');
  await rehearsalVariantForm.locator('select[name="axis"]').selectOption('density');
  await rehearsalVariantForm.locator('button[type="submit"]').click();
  await rehearsalPage.reload();
  assert.equal(await rehearsalPage.locator('#list-melodia .fragment').count(),2,'The approved rehearsal handoff survives a reload beside the original Melodia test fragment');
  assert.equal(await rehearsalPage.locator('#arrangementsList .arrangement-card').count(),1,'The rehearsal arrangement survives a reload');
  assert.equal(await rehearsalPage.locator('.arrangement-variant').count(),1,'The density variant survives a reload');
  assert.equal(await rehearsalPage.evaluate(()=>JSON.parse(localStorage.getItem('codex-creature-arrangements-v1'))[0].id),'creative:arrangement','Rehearsal does not overwrite creative arrangements');
  await rehearsalPage.locator('#navigatorRehearsalFinish').click();
  await rehearsalPage.waitForURL('**/codex/');
  assert.equal(await rehearsalPage.evaluate(()=>sessionStorage.getItem('codex-creature-rehearsal-fragments-v1')),null,'Finishing removes only rehearsal fragments');
  assert.equal(await rehearsalPage.evaluate(()=>JSON.parse(localStorage.getItem('codex-creature-fragments-v1'))[0].id),'creative:keep','Finishing leaves creative fragments intact');
  await rehearsalContext.close();

  // Mobile section links remain usable in both engines.
  for(const id of ['harmonia','melodia','ritme','lyrics','audiovideo','misce','arranjaments']){
    const link=id==='arranjaments'?page.locator('.cross-link a[href="#arranjaments"]'):page.locator(`.dept-nav a[href="#${id}"]`);
    await link.click();
    assert.equal(new URL(page.url()).hash,`#${id}`,`Mobile navigation reaches #${id}`);
  }
  assert.deepEqual(pageErrors,[],'Creature scripts execute without browser errors');
  const creativeStateBeforeOffline=await page.evaluate(()=>({
    fragments:localStorage.getItem('codex-creature-fragments-v1'),
    arrangements:localStorage.getItem('codex-creature-arrangements-v1')
  }));
  // The page and service worker stay alive; destroying origin sockets makes their fetches fail,
  // so the service worker must serve its already cached response.
  await provaSetRespostes(browser,base);
  networkUnavailable=true;
  await page.goto(base);
  assert.equal(await page.title(),'Anímic Protein · Còdex Viu','Canonical home remains available offline');
  await page.locator('a[href="./codex-creature/"]').click();
  await page.waitForURL('**/codex-creature/');
  assert.equal(await page.title(),'Còdex Creature · Matriu escènica','Creature route remains available offline');
  assert.match(await page.locator('#ensembleBody').innerText(),/Soprano · Contralt · Tenor · Baríton · Baix/);
  assert.equal(await page.locator('[data-ensemble-department]').count(),7);
  assert.equal(await page.locator('.dept-card').count(),6);
  assert.equal(await page.locator('.workspace').count(),7);
  assert.deepEqual(await page.evaluate(()=>({
    fragments:localStorage.getItem('codex-creature-fragments-v1'),
    arrangements:localStorage.getItem('codex-creature-arrangements-v1')
  })),creativeStateBeforeOffline,'Offline navigation preserves creative fragments and arrangements');
  arrangement=await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-creature-arrangements-v1')||'[]')[0]);
  assert.equal(arrangement.variants[0].decision,'oberta','Offline navigation retains arrangement variants');
  fragments=await page.evaluate(()=>JSON.parse(localStorage.getItem('codex-creature-fragments-v1')||'[]'));
  assert.equal(fragments.length,7,'Offline navigation retains all creative fragments');
  assert.ok(refusedOfflineRequests>0,'The service worker recovered after origin connections were refused');

  // Run the synthetic rehearsal through the cached route and verify its session stores
  // remain isolated from the creative local stores, including after an offline reload.
  await page.goto(base+'codex-creature/?navigator-rehearsal=1');
  assert.equal(await page.locator('#list-harmonia .fragment h3').textContent(),'PROVA · Pedal blau');
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('codex-navigator-rehearsal-v1')),'active');
  assert.deepEqual(await page.evaluate(()=>({
    fragments:localStorage.getItem('codex-creature-fragments-v1'),
    arrangements:localStorage.getItem('codex-creature-arrangements-v1')
  })),creativeStateBeforeOffline,'Offline synthetic rehearsal does not overwrite creative data');
  await page.reload();
  assert.equal(await page.locator('#list-melodia .fragment').count(),1,'Synthetic rehearsal survives an offline reload');
  assert.deepEqual(await page.evaluate(()=>({
    fragments:localStorage.getItem('codex-creature-fragments-v1'),
    arrangements:localStorage.getItem('codex-creature-arrangements-v1')
  })),creativeStateBeforeOffline,'Creative stores remain unchanged after the offline rehearsal reload');
  await page.locator('#navigatorRehearsalFinish').click();
  await page.waitForURL('**/codex/');
  assert.equal(await page.evaluate(()=>sessionStorage.getItem('codex-navigator-rehearsal-v1')),null,'Finishing removes the rehearsal marker');
  assert.deepEqual(await page.evaluate(()=>({
    fragments:localStorage.getItem('codex-creature-fragments-v1'),
    arrangements:localStorage.getItem('codex-creature-arrangements-v1')
  })),creativeStateBeforeOffline,'Finishing the offline rehearsal leaves creative stores intact');
  console.log(`Còdex Creature (${browserType===webkit?'WebKit':'Chromium'}): online traversal, cached offline navigation, persisted fragments/arrangements and isolated synthetic rehearsal: OK`);
} finally {
  await browser?.close();
  if(tempDir)await rm(tempDir,{recursive:true,force:true});
  await new Promise(resolve=>server.close(resolve));
}
