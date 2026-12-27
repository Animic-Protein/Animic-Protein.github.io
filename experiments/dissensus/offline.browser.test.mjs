import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {chromium,webkit} from 'playwright';
import {messages} from './dissensus-i18n.mjs';

const root=process.cwd();
const prefix='/codex/';
let networkUnavailable=false;
let refusedOfflineRequests=0;
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.pdf':'application/pdf'};
const server=createServer(async(request,response)=>{
  try {
    const pathname=decodeURIComponent(new URL(request.url,'http://localhost').pathname);
    if(!pathname.startsWith(prefix))throw new Error('Outside Site');
    if(networkUnavailable){
      refusedOfflineRequests++;
      request.socket.destroy();
      return;
    }
    const relative=pathname.slice(prefix.length);
    const file=path.resolve(root,relative,pathname.endsWith('/')?'index.html':'');
    if(!file.startsWith(root+path.sep))throw new Error('Outside Site');
    response.writeHead(200,{'content-type':mime[path.extname(file)]||'application/octet-stream'});
    response.end(await readFile(file));
  } catch {response.writeHead(404);response.end('Not found');}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try {
  const browserType=process.env.PLAYWRIGHT_BROWSER==='webkit'?webkit:chromium;
  browser=await browserType.launch({headless:true});
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const page=await context.newPage();
  const base=`http://127.0.0.1:${server.address().port}${prefix}`;
  // Fresh context: visit DISSENSUS directly, never the homepage or the PDF.
  await page.goto(base+'experiments/dissensus/');
  assert.equal(await page.locator('html').getAttribute('lang'),'ca');
  const fish=await page.locator('.fugu').boundingBox();
  assert.ok(fish&&fish.width>200&&fish.height>150&&fish.y<500,'Fugu must be visible at mobile entry');
  const sampleFish=async time=>page.evaluate(time=>{
    for(const animation of document.querySelector('.aquarium-scene').getAnimations({subtree:true})){
      if(['fugu-dive','fugu-inflate','fugu-spines'].includes(animation.animationName)){
        animation.pause();animation.currentTime=time;
      }
    }
    const shape=document.querySelector('.fugu-shape').getBoundingClientRect();
    const aquarium=document.querySelector('.aquarium-scene').getBoundingClientRect();
    const spines=getComputedStyle(document.querySelector('.fugu-spines'));
    return {width:shape.width,y:shape.y,bottom:shape.bottom,floor:aquarium.bottom,spines:Number.parseFloat(spines.strokeDashoffset),opacity:Number(spines.opacity)};
  },time);
  const upper=await sampleFish(0),deflated=await sampleFish(12600),inflated=await sampleFish(21000);
  assert.ok(deflated.width<upper.width*.9,'Fish deflates');
  assert.ok(deflated.y>upper.y+30,'Fish descends');
  assert.ok(inflated.width>deflated.width*1.2,'Fish reinflates at the bottom');
  assert.ok(deflated.spines>20&&inflated.spines<1&&inflated.opacity>.95,'Spines retract then deploy clearly');
  assert.ok(inflated.bottom<inflated.floor,`Inflated fish and spines fit in the mobile aquarium: ${JSON.stringify(inflated)}`);
  for(const lang of ['ur','tl','hi','ca']){
    await page.locator(`[data-language="${lang}"]`).click();
    assert.equal(await page.locator('html').getAttribute('lang'),lang);
    assert.equal(await page.locator('html').getAttribute('dir'),lang==='ur'?'rtl':'ltr');
    assert.equal(await page.locator('#invitation-title').textContent(),messages[lang].invitationTitle);
    assert.equal(await page.locator('#beginSession').textContent(),messages[lang].beginSession);
    assert.equal(await page.locator('#workbench').isVisible(),false,'Changing language cannot start a session');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true,'No mobile overflow');
  }
  async function exportTrace(){
    const pending=page.waitForEvent('download');
    await page.locator('#exportTrace').click();
    const download=await pending;
    return JSON.parse(await readFile(await download.path(),'utf8'));
  }
  await page.locator('#beginSession').click();
  await page.locator('#support').fill('');
  await page.locator('#sourceText').fill('Fragment literal escrit per la persona');
  await page.locator('#uncertainty').fill('La meva incertesa');
  assert.equal(await page.locator('#evidenceRequest').inputValue(),'');
  await page.locator('[data-decision="reject"]').click();
  assert.match(await page.locator('#traceSummary').textContent(),new RegExp(messages.ca.rejectionRecorded));
  await page.locator('#evidenceRequest').fill('Document synthetic');
  await page.locator('#evidenceStatus').selectOption('human-reviewed');
  await page.locator('#evidenceObservation').fill('Observation synthetic');
  await page.locator('#otherRoute').fill('Una ruta pròpia');
  await page.locator('#chooseOtherRoute').click();
  const chosen=await exportTrace();
  assert.equal(chosen.humanDecision.choice,'other');
  assert.equal(chosen.humanDecision.otherRoute,'Una ruta pròpia');
  assert.deepEqual(chosen.decisionHistory.map(e=>e.otherRoute),[null,'Una ruta pròpia']);
  for(const lang of ['ur','tl','hi','ca']){
    await page.locator(`[data-language="${lang}"]`).click();
    assert.equal(await page.locator('#support').inputValue(),'');
    assert.equal(await page.locator('#sourceText').inputValue(),'Fragment literal escrit per la persona');
    assert.equal(await page.locator('#uncertainty').inputValue(),'La meva incertesa');
    assert.equal(await page.locator('#otherRoute').inputValue(),'Una ruta pròpia');
    assert.equal(await page.locator('#evidenceRequest').inputValue(),'Document synthetic');
    assert.equal(await page.locator('#evidenceStatus').inputValue(),'human-reviewed');
    assert.equal(await page.locator('#evidenceObservation').inputValue(),'Observation synthetic');
    assert.equal(await page.locator('#evidenceStatus option:checked').textContent(),messages[lang].evidenceStatusReviewed);
    assert.equal(await page.locator('#decisionStatus').textContent(),`${messages[lang].chose} ${messages[lang].decisionOtherTrace}. ${messages[lang].noTransform}`);
    assert.equal(await page.locator('#mutationSection').isVisible(),false);
    assert.match(await page.locator('#traceSummary').textContent(),new RegExp(messages[lang].rejectionRecorded));
  }
  await page.locator('[data-decision="transform"]').click();
  await page.locator('#mutationText').fill('Canvi exacte autoritzat a la prova automàtica');
  await page.locator('[data-language="ur"]').click();
  assert.equal(await page.locator('#mutationText').inputValue(),'Canvi exacte autoritzat a la prova automàtica');
  assert.equal(await page.locator('#authorizeMutation').isEnabled(),true);
  await page.locator('#authorizeMutation').click();
  await page.locator('[data-language="hi"]').click();
  const trace=await exportTrace();
  assert.equal(trace.humanDecision.otherRoute,null);
  assert.deepEqual(trace.decisionHistory.map(e=>e.otherRoute),[null,'Una ruta pròpia',null]);
  assert.equal(trace.case.validationStatus,'not-validated-empirically-with-a-participant');
  assert.equal(trace.actorKind,'human');
  assert.equal(trace.interfaceLanguage,'hi');
  assert.equal(trace.humanDecision.actorKind,'human');
  assert.equal(trace.humanDecision.choice,'transform');
  assert.equal(trace.mutatio.exactChange,'Canvi exacte autoritzat a la prova automàtica');
  assert.equal(trace.source.text,'Fragment literal escrit per la persona');
  assert.deepEqual(trace.frictiones.evidenceCheck,{request:'Document synthetic',status:'human-reviewed',observation:'Observation synthetic',verification:'human-reported-not-independently-verified'});
  assert.ok(trace.humanRejection,'Rejection must survive language changes');
  await page.locator('#dissolve').click();
  assert.equal(await page.locator('#evidenceRequest').inputValue(),'');
  assert.equal(await page.locator('#evidenceObservation').inputValue(),'');
  assert.equal(await page.locator('#evidenceStatus').inputValue(),'not-requested');
  assert.equal(await page.locator('#support').inputValue(),messages.hi.supportDefault);
  await page.locator('[data-language="ca"]').click();
  assert.equal(await page.locator('#support').inputValue(),messages.ca.supportDefault);
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await page.locator('.fugu').evaluate(node=>getComputedStyle(node).animationName),'none');
  assert.equal(await page.locator('.fugu-shape').evaluate(node=>getComputedStyle(node).animationName),'none');
  assert.equal(await page.locator('.fugu-spines').evaluate(node=>getComputedStyle(node).animationName),'none');
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.evaluate(async()=>{
    await navigator.serviceWorker.ready;
    if(!navigator.serviceWorker.controller)await new Promise(resolve=>navigator.serviceWorker.addEventListener('controllerchange',resolve,{once:true}));
  });
  assert.equal(await page.evaluate(()=>navigator.serviceWorker.controller.scriptURL),base+'sw.js');
  networkUnavailable=true;
  await page.reload();
  await page.getByRole('button',{name:'Sí, començar una passada',exact:true}).click();
  await page.getByRole('button',{name:'Rebutjar-la i triar una altra ruta',exact:true}).click();
  await page.locator('#evidenceRequest').fill('Offline synthetic');
  await page.locator('#evidenceStatus').selectOption('requested');
  const ia=page.locator('[data-initiative-panel="dissensus"]');
  assert.equal(await ia.locator('[data-initiative-grant]').isDisabled(),true,'rejection blocks autonomous initiative');
  assert.equal(await ia.locator('[data-initiative-auto]').isDisabled(),true,'rejection blocks autodetection');
  assert.equal(await ia.locator('[data-initiative-run]').isDisabled(),true);
  const draft='SIM-UNCONFIRMED-ROUTE';
  await page.locator('#otherRoute').fill(draft);
  await page.locator('[data-decision="reject"]').click();
  const offlineTrace=await exportTrace();
  assert.equal(offlineTrace.humanDecision.otherRoute,null);
  assert.ok(!JSON.stringify(offlineTrace).includes(draft));
  assert.equal(offlineTrace.frictiones.evidenceCheck.request,'Offline synthetic');
  assert.equal(offlineTrace.frictiones.evidenceCheck.status,'requested');
  assert.ok(offlineTrace.humanRejection);
  assert.match(await page.locator('#decisionStatus').textContent(),/Rebutjar REOBSERVAR/);
  await page.getByRole('button',{name:'Aturar la prova',exact:true}).click();
  assert.equal(await page.locator('#mutationSection').isVisible(),false);
  assert.equal(await page.locator('#stopNotice').isVisible(),true);
  const stopped=await exportTrace();
  assert.equal(stopped.humanDecision.choice,'stop');
  assert.equal(stopped.humanDecision.otherRoute,null);
  assert.ok(!JSON.stringify(stopped).includes(draft));
  await page.locator('#dissolve').click();
  assert.equal(await page.locator('#otherRoute').inputValue(),'');
  await ia.locator('[data-initiative-grant]').click();
  await ia.locator('[data-initiative-run]').click();
  const initiativeTrace=JSON.parse(await ia.locator('[data-initiative-output]').textContent());
  assert.equal(initiativeTrace.command,'INITIATIVA_AUTONOMA');
  assert.equal(initiativeTrace.status,'quiet');
  assert.equal(initiativeTrace.result.independentlyVerified,false);
  assert.equal(initiativeTrace.result.decisionChanged,false);
  const cleared=await exportTrace();
  assert.equal(cleared.humanDecision,null);
  assert.equal(cleared.autonomousInitiative.command,'INITIATIVA_AUTONOMA');
  await ia.locator('[data-initiative-revoke]').click();
  assert.deepEqual(cleared.decisionHistory,[]);
  // Already offline: reviewed evidence remains human-reported.
  await page.locator('#evidenceStatus').selectOption('human-reviewed');
  await ia.locator('[data-initiative-auto]').click();
  await page.waitForFunction(()=>JSON.parse(document.querySelector('[data-initiative-panel="dissensus"] [data-initiative-output]').textContent).autodetection?.triggered===true);
  const autoDissensus=JSON.parse(await ia.locator('[data-initiative-output]').textContent());
  assert.equal(autoDissensus.status,'completed');
  assert.equal(autoDissensus.result.independentlyVerified,false);
  assert.equal(autoDissensus.result.decisionChanged,false);
  assert.equal((await exportTrace()).humanDecision,null);
  await page.locator('[data-decision="reject"]').click();
  assert.equal(await ia.locator('[data-initiative-auto]').isDisabled(),true);
  await ia.locator('[data-initiative-revoke]').click();
  const pdf='experiments/dissensus/DISSENSUS-guia-CAT-RU-KO-YUE-reparat.pdf';
  const bytes=await page.evaluate(async url=>{
    const response=await fetch(url);
    if(!response.ok||!response.headers.get('content-type')?.includes('application/pdf'))throw new Error('Offline PDF unavailable');
    return [...new Uint8Array(await response.arrayBuffer())];
  },base+pdf);
  assert.deepEqual(Buffer.from(bytes),await readFile(path.join(root,pdf)));
  assert.ok(refusedOfflineRequests>0,'Origin connections were refused');
  assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
  console.log('DISSENSUS: four languages, preserved edits/decisions, RTL, visible Fugu, reduced motion and direct offline access: OK');
} finally {
  await browser?.close();
  await new Promise(resolve=>server.close(resolve));
}

