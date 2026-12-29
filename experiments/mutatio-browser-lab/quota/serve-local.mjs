import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
const files=new Map([['/','quota.html'],...['quota-real.mjs','quota-ui.mjs','baseline-0.7.mjs','restauracio-compacta.mjs','assaigs.mjs'].map(x=>['/'+x,x])]);
createServer(async(req,res)=>{
 const f=files.get(req.url);
 if(req.method!=='GET'||!f){res.writeHead(404);res.end();return}
 try{res.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; script-src 'self'; object-src 'none'; connect-src 'none'; base-uri 'none'"});res.end(await readFile(new URL(f,import.meta.url)))}
 catch{res.end()}
}).listen(0,'127.0.0.1',function(){console.log('Origen local de prova http://127.0.0.1:'+this.address().port+'/')});
