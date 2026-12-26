import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import {chromium,webkit} from 'playwright';
const html=fs.readFileSync(new URL('./index.html',import.meta.url));
function wav(seconds){
 const samples=seconds*8000,b=Buffer.alloc(44+samples*2);
 b.write('RIFF');b.writeUInt32LE(b.length-8,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(8000,24);b.writeUInt32LE(16000,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(samples*2,40);return b;
}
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
 const box=await page.locator('.picker').boundingBox();
 const input=await page.locator('#file').boundingBox();
 assert.ok(input.width>=box.width-4&&input.height>=box.height-4);
 for(const x of [box.x+8,box.x+box.width/2,box.x+box.width-8]){
  await Promise.all([page.waitForEvent('filechooser'),page.touchscreen.tap(x,box.y+box.height/2)]);
 }
 const file=page.locator('#file');
 await file.setInputFiles({name:'long.wav',mimeType:'audio/wav',buffer:wav(4)});
 await page.waitForFunction(()=>document.querySelector('#dur').textContent==='4.000s');
 await page.waitForFunction(()=>!document.querySelector('#reverse').disabled);
 assert.ok(await page.locator('#stage audio').evaluate(e=>e.controls));
 await page.locator('#inRange').evaluate(e=>{e.value='3';e.dispatchEvent(new Event('input'))});
 await file.setInputFiles({name:'short.wav',mimeType:'audio/wav',buffer:wav(1)});
 await page.waitForFunction(()=>document.querySelector('#dur').textContent==='1.000s');
 assert.equal(await page.locator('#inLabel').textContent(),'0.000s');
 assert.equal(await page.locator('#outLabel').textContent(),'1.000s');
 await page.waitForFunction(()=>!document.querySelector('#reverse').disabled);
 await page.locator('#play').click();
 await page.waitForFunction(()=>!document.querySelector('#stage audio').paused);
 console.log('Looperum: selector mòbil, WAV, descodificació i reinici IN/OUT OK ('+engine.name()+')');
}finally{await browser?.close();await new Promise(r=>server.close(r))}
