// Local projection only. No external API or persistence; output is an unpromoted candidate.
import {open} from 'node:fs/promises';
import {integrate} from './integratio.mjs';

const LIMIT=262144;
async function bounded(stream){
  const parts=[];let total=0;
  for await(const part of stream){
    const b=Buffer.isBuffer(part)?part:Buffer.from(part);
    total+=b.length;if(total>LIMIT)throw Error('input-too-large');
    parts.push(b);
  }
  return JSON.parse(Buffer.concat(parts).toString('utf8'));
}
let result;
try{
  if(process.argv.length>3)throw Error('invalid-arguments');
  let registry=[];
  if(process.argv[2]){
    const handle=await open(process.argv[2],'r');
    try{registry=await bounded(handle.createReadStream({autoClose:false}));}
    finally{await handle.close()}
  }
  const input=await bounded(process.stdin);
  if(!input||typeof input!=='object'||Array.isArray(input)||Object.keys(input).some(k=>!['receipt','witnesses'].includes(k)))throw Error('invalid-input');
  result=integrate({receipt:input.receipt,witnesses:input.witnesses,registry});
}catch{result=integrate()}
console.log(JSON.stringify(result,null,2));
if(result.oraculus.state==='QUIES')process.exitCode=2;
