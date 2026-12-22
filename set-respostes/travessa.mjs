import assert from 'node:assert/strict';

// Context independent per a cada motor. El servidor i el navegador són els de Creature.
export async function provaSetRespostes(browser,base){
  const ctx=await browser.newContext({viewport:{width:375,height:812},serviceWorkers:'block'});
  try{
    const page=await ctx.newPage(),errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    page.setDefaultTimeout(15000);
    for(const matrix of [false,true]){
      await page.goto(base+'codex-creature/'+(matrix?'?navigator-matrix=1#matrix':''));
      const block=page.locator(matrix?'#matrixSetRespostes':'#set-respostes');
      await block.locator('summary').first().click();
      const audio=block.locator('audio');
      await block.locator('[data-at="32"]').click();
      assert.ok(Math.abs(await audio.evaluate(a=>a.duration)-48)<0.2);
      assert.ok(Math.abs(await audio.evaluate(a=>a.currentTime)-32)<0.2);
      for(const temps of [33.2,41.2]){
        await block.locator('[data-gest="junts"]').click();
        await audio.evaluate((a,t)=>{a.currentTime=t},temps);
        await block.locator('circle[cx="95"]').waitFor({state:'attached'});
        await block.locator('[data-gest="fora"]').click();
        await block.locator('circle[cx="41"]').waitFor({state:'attached'});
        await audio.evaluate((a,t)=>{a.currentTime=t+1},temps);
        await block.locator('circle[cx="68"]').waitFor({state:'attached'});
      }
      assert.equal(await block.locator('tbody tr:first-child td:last-child').textContent(),'14');
      assert.equal(await page.evaluate(()=>sessionStorage.getItem('codex-navigator-matrix-iphone-v1')),null);
      await block.locator('a').click();
      await page.waitForURL(base+'experiments/dissensus/?cas=set-respostes');
      await page.locator('#musicalCase').waitFor();
      assert.equal(await page.locator('#workbench').isVisible(),false);
      if(!matrix){
        await page.click('#declineSession');
        assert.equal(await page.locator('#musicalCase').isVisible(),false);
      }else{
        await page.click('#beginSession');
        assert.ok(await page.locator('#sourceText').evaluate(el=>el.readOnly));
        assert.equal(await page.locator('[data-decision][aria-pressed="true"]').count(),0);
        await page.click('[data-decision="reject"]');
        assert.ok(await page.locator('#otherRoute').isVisible());
        await page.click('#dissolve');
        assert.ok(await page.locator('#invitation').isVisible());
        assert.equal(await page.locator('#workbench').isVisible(),false);
      }
    }
    await page.goto(base+'experiments/dissensus/');
    await page.click('#beginSession');
    assert.ok(await page.locator('#sourceText').isEditable());
    assert.deepEqual(errors,[]);
    console.log('SET RESPOSTES · '+browser.browserType().name()+' · àudio, novenes, gestos, rebuig i retorn OK');
  }finally{await ctx.close()}
}
