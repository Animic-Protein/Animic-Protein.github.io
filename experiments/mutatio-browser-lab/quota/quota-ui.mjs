import {runQuota} from './quota-real.mjs';
const b=document.querySelector('#run'),o=document.querySelector('#result');
function permitted(){return ['127.0.0.1','localhost','[::1]'].includes(location.hostname)&&isSecureContext&&localStorage.length===0}
try{
 if(!permitted()){o.textContent='QUIES: cal un origen local aïllat, segur i buit.'}
 else {b.disabled=false;o.textContent='Preparat. Cap dada desada.'}
}catch(e){o.textContent='QUIES: emmagatzematge inaccessible.'}
b.addEventListener('click',async()=>{
 b.disabled=true;
 try{
  if(!permitted())throw Error('Origen no segur o no buit');
  o.textContent='Executant la prova...';const r=await runQuota(localStorage,{isolated:true,label:navigator.userAgent});
  o.textContent=JSON.stringify({...r,origin:location.origin,date:new Date().toISOString()},null,2);
 }catch(e){o.textContent=String(e);}
});
