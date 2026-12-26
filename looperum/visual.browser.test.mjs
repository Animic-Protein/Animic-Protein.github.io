import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import {chromium,webkit} from 'playwright';
const html=fs.readFileSync(new URL('./index.html',import.meta.url));
// Original synthetic fixture, 18 frames: six red, six green, six blue, no soundtrack.
const mp4=Buffer.from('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','base64');
const webm=Buffer.from('GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAAcJEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEoTbuMU6uEHFO7a1OsggW37AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuNy4xMDNXQYxMYXZmNjEuNy4xMDNEiYhAl3AAAAAAABZUrmvNrgEAAAAAAABE14EBc8WI0vmrbp2UYJycgQAitZyDdW5khoVWX1ZQOYOBASPjg4QE95DV4JiwgUC6gUCagQJVsIxVuYEBVbeBAVW4gQISVMNnQRpzc/pjwIBnyJVFo4tNQUpPUl9CUkFORESHhGlzb21nyJZFo41NSU5PUl9WRVJTSU9ORIeDNTEyZ8inRaORQ09NUEFUSUJMRV9CUkFORFNEh5Bpc29taXNvMmF2YzFtcDQxZ8iZRaOHRU5DT0RFUkSHjExhdmY2MS43LjEwM3NzQJljwItjxYjS+atunZRgnGfInkWjjEhBTkRMRVJfTkFNRUSHjFZpZGVvSGFuZGxlcmfIm0WjiVZFTkRPUl9JRESHjFswXVswXVswXVswXWfIpUWjh0VOQ09ERVJEh5hMYXZjNjEuMTkuMTAxIGxpYnZweC12cDlnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjAxLjUwMDAwMDAwMAAfQ7Z1Q2nngQCjr4EAAICCSYNCAAPwA/YAOCQcGEoAADBgAAATv//4cxAACP////cU2/////6sdYAAo6+BAFOAgkmDQgAD8AP2ADgkHBhKAAAwYAAAE7//+HMQAAj////3FNv////+rHWAAKOvgQCngIJJg0IAA/AD9gA4JBwYSgAAMGAAABO///hzEAAI////9xTb/////qx1gACjr4EA+oCCSYNCAAPwA/YAOCQcGEoAADBgAAATv//4cxAACP////cU2/////6sdYAAo6+BAU2AgkmDQgAD8AP2ADgkHBhKAAAwYAAAE7//+HMQAAj////3FNv////+rHWAAKOvgQGhgIJJg0IAA/AD9gA4JBwYSgAAMGAAABO///hzEAAI////9xTb/////qx1gACjroEB9ICCSYNCAAPwA/YAOCQcGEoAADBgAAAc3//8OYgABH////uKbf////4iIACjroECR4CCSYNCAAPwA/YAOCQcGEoAADBgAAAc3//8OYgABH////uKbf////4iIACjroECm4CCSYNCAAPwA/YAOCQcGEoAADBgAAAc3//8OYgABH////uKbf////4iIACjroEC7oCCSYNCAAPwA/YAOCQcGEoAADBgAAAc3//8OYgABH////uKbf////4iIACjroEDQYCCSYNCAAPwA/YAOCQcGEoAADBgAAAc3//8OYgABH////uKbf////4iIACjroEDlYCCSYNCAAPwA/YAOCQcGEoAADBgAAAc3//8OYgABH////uKbf////4iIACjroED6ICCSYNCAAPwA/YAOCQcGEoAADBgAABnP//+/07/////1HYf///9Xx1EwACjroEEO4CCSYNCAAPwA/YAOCQcGEoAADBgAABnP//+/07/////1HYf///9Xx1EwACjroEEj4CCSYNCAAPwA/YAOCQcGEoAADBgAABnP//+/07/////1HYf///9Xx1EwACjroEE4oCCSYNCAAPwA/YAOCQcGEoAADBgAABnP//+/07/////1HYf///9Xx1EwACjroEFNYCCSYNCAAPwA/YAOCQcGEoAADBgAABnP//+/07/////1HYf///9Xx1EwACjroEFiYCCSYNCAAPwA/YAOCQcGEoAADBgAABnP//+/07/////1HYf///9Xx1EwAAcU7trQUy7j7OBALeK94EB8YICSPCBA7uPs4FTt4r3gQHxggJI8IE0u4+zgae3iveBAfGCAkjwgWW7j7OB+reK94EB8YICSPCBlruQs4IBTbeK94EB8YICSPCBx7uQs4IBobeK94EB8YICSPCB+LuRs4IB9LeL94EB8YICSPCCASm7kbOCAke3i/eBAfGCAkjwggFZu5GzggKbt4v3gQHxggJI8IIBibuRs4IC7reL94EB8YICSPCCAbm7kbOCA0G3i/eBAfGCAkjwggHpu5GzggOVt4v3gQHxggJI8IICGbuRs4ID6LeL94EB8YICSPCCAkm7kbOCBDu3i/eBAfGCAkjwggJ5u5GzggSPt4v3gQHxggJI8IICqbuRs4IE4reL94EB8YICSPCCAtm7kbOCBTW3i/eBAfGCAkjwggMJu5GzggWJt4v3gQHxggJI8IIDOQ==','base64');
const engine=process.env.PLAYWRIGHT_BROWSER==='webkit'?webkit:chromium;
const server=http.createServer((req,res)=>{
 if(req.url==='/'){res.setHeader('content-type','text/html');res.end(html)}
 else{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await engine.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 await page.goto('http://127.0.0.1:'+server.address().port);
 const useMp4=engine===webkit&&await page.evaluate(()=>!!document.createElement('video').canPlayType('video/mp4; codecs="avc1.42E01E"'));
 await page.locator('#file').setInputFiles({name:useMp4?'colors.mp4':'colors.webm',mimeType:useMp4?'video/mp4':'video/webm',buffer:useMp4?mp4:webm});
 await page.waitForFunction(()=>!document.querySelector('#visualReverse').disabled);
 const canvas=page.locator('#visualCanvas');
 await page.evaluate(()=>{
  window.observedFrames=[];
  const canvas=document.querySelector('#visualCanvas');
  new MutationObserver(records=>{
   if(records.some(r=>r.attributeName==='data-frame-index')&&canvas.dataset.state==='playing'){
    const pixel=canvas.getContext('2d').getImageData(32,32,1,1).data;
    window.observedFrames.push({index:Number(canvas.dataset.frameIndex),rgb:Array.from(pixel.slice(0,3))});
   }
  }).observe(canvas,{attributes:true});
 });
 await page.locator('#visualReverse').click();
 await page.waitForFunction(()=>['complete','error'].includes(document.querySelector('#visualCanvas').dataset.state),{},{timeout:30000});
 assert.equal(await canvas.getAttribute('data-state'),'complete',await page.locator('#visualStatus').textContent());
 const frames=await page.evaluate(()=>window.observedFrames);
 assert.deepEqual(frames.map(f=>f.index),Array.from({length:18},(_,i)=>17-i));
 assert.ok(frames[0].rgb[2]>180&&frames[0].rgb[0]<50,'first frame should be blue');
 assert.ok(frames.at(-1).rgb[0]>180&&frames.at(-1).rgb[2]<50,'last frame should be red');
 assert.ok(frames[8].rgb[1]>80&&frames[8].rgb[0]<50&&frames[8].rgb[2]<50,'middle frame should be green');
 assert.ok(await page.locator('#stage video').evaluate(e=>e.controls&&e.paused&&!e.muted));
 await page.locator('#visualStop').click();
 assert.ok(await canvas.evaluate(e=>e.hidden&&e.width===1&&e.height===1));
 await page.evaluate(()=>{
  window.observedFrames=[];
  for(const [id,value] of [['inRange',.5],['outRange',1]]){
   const el=document.getElementById(id);el.value=String(value);el.dispatchEvent(new Event('input'));
  }
 });
 await page.locator('#visualReverse').click();
 await page.waitForFunction(()=>['complete','error'].includes(document.querySelector('#visualCanvas').dataset.state),{},{timeout:20000});
 assert.equal(await canvas.getAttribute('data-state'),'complete',await page.locator('#visualStatus').textContent());
 const segment=await page.evaluate(()=>window.observedFrames);
 assert.deepEqual(segment.map(f=>f.index),[5,4,3,2,1,0]);
 assert.ok(segment.every(f=>f.rgb[1]>80&&f.rgb[0]<50&&f.rgb[2]<50),'nonzero IN/OUT segment should be green');
 await page.locator('#visualStop').click();
 await page.locator('#visualReverse').click();
 await page.locator('#visualStop').click();
 assert.ok(await canvas.evaluate(e=>e.hidden));
 assert.ok(await page.locator('#stage video').evaluate(e=>e.controls&&!e.muted));
 await page.locator('#play').click();
 await page.waitForFunction(()=>!document.querySelector('#stage video').paused);
 console.log('MOVIOLA VISUAL: 18 reverse frames, blue→green→red, cancellation and native playback OK ('+engine.name()+')');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
