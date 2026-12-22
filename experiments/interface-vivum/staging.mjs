// HD-210: staging only; password and access token never persisted.
export const endpoint='https://frdsknijzgcjoeicronu.supabase.co';
const key='sb_publishable_RJidvePbaTzVunqr6kHKxg_QOZNi1xD';
const choices=new Set(['acknowledge','reject','defer','request-evidence']);
export function client(transport=fetch){
 let token=null,expires=0,epoch=0;
 const clear=()=>{token=null;expires=0;epoch++};
 async function request(path,{method='GET',body,auth=true,prefer}={}){
  if(auth&&(!token||Date.now()>=expires)){clear();throw Error('QUIES: sessió caducada')}
  const headers={apikey:key,'Content-Type':'application/json'};
  if(auth)headers.Authorization='Bearer '+token;
  if(prefer)headers.Prefer=prefer;
  const response=await transport(endpoint+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',redirect:'error',credentials:'omit'});
  if(!response.ok){if(auth&&response.status===401)clear();throw Error('QUIES: HTTP '+response.status)}
  return response.status===204?null:response.json();
 }
 return {
  async login(email,password){clear();const e=epoch;const s=await request('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password},auth:false});if(e!==epoch||typeof s?.access_token!=='string'||!Number.isFinite(s.expires_in)||s.expires_in<=0)throw Error('QUIES: sessió no vàlida');token=s.access_token;expires=Date.now()+s.expires_in*1000;try{const u=await request('/auth/v1/user');if(!u?.id||e!==epoch)throw Error('QUIES: identitat');return u.id}catch(err){clear();throw err}},
  async inbox(){const rows=await request('/rest/v1/vivum_inbox?select=id,mandate_id,observed_at,evidence_seq,interpretation,suggested_impulse,expires_at&order=id');if(!Array.isArray(rows)||rows.some(r=>!Number.isSafeInteger(r.id)||!/^SIM-HD210-[A-Z]$/.test(r.mandate_id)||!['QUIES','CLOSED','REOBSERVE'].includes(r.interpretation)||!Number.isFinite(Date.parse(r.expires_at))||!Number.isFinite(Date.parse(r.observed_at))))throw Error('QUIES: evidència no vàlida');return rows},
  async feedback(id,choice){if(!Number.isSafeInteger(id)||!choices.has(choice))throw Error('QUIES: resposta no vàlida');return request('/rest/v1/vivum_feedback',{method:'POST',body:{inbox_id:id,choice},prefer:'return=representation'})},
  async logout(){try{if(token)await request('/auth/v1/logout?scope=local',{method:'POST'})}finally{clear()}},
  clear
 };
}
if(typeof document!=='undefined'){
 const $=id=>document.getElementById(id),api=client();let rows=[],busy=false,signed=false;
 const status=t=>{$('status').textContent=t};
 function sync(){ $('login').hidden=signed;$('logout').hidden=!signed;$('refresh').hidden=!signed;$('dialog').hidden=!signed||rows.length===0;$('send').disabled=busy||!signed||!$('choice').value||!rows.some(r=>String(r.id)===$('case').value&&Date.parse(r.expires_at)>Date.now());for(const x of $('login').elements)x.disabled=busy;$('refresh').disabled=busy;$('logout').disabled=busy }
 function show(){const r=rows.find(x=>String(x.id)===$('case').value);$('evidence').textContent=r?[r.mandate_id,r.interpretation,'Observació '+r.observed_at,'Evidència '+(r.evidence_seq??'sense esdeveniment'),r.suggested_impulse].join(' · '):'';$('choice').value='';$('receipt').textContent='';sync()}
 async function refresh(){rows=[];$('case').replaceChildren();show();rows=await api.inbox();for(const r of rows){const o=document.createElement('option');o.value=r.id;o.textContent=r.mandate_id;$('case').append(o)}show();status(rows.length?'Interpel·lacions de staging recuperades.':'QUIES · Cap interpel·lació vigent.')}
 function reset(){api.clear();signed=false;rows=[];$('case').replaceChildren();show()}
 async function run(fn){if(busy)return;busy=true;sync();try{await fn()}catch{reset();status('QUIES · Operació no confirmada. Torna a iniciar sessió; no repeteixis automàticament cap resposta.')}finally{busy=false;sync()}}
 $('login').addEventListener('submit',e=>{e.preventDefault();run(async()=>{const email=$('email').value,password=$('password').value;$('password').value='';await api.login(email,password);signed=true;await refresh()})});
 $('refresh').addEventListener('click',()=>run(refresh));
 $('case').addEventListener('change',show);$('choice').addEventListener('change',sync);
 $('send').addEventListener('click',()=>run(async()=>{const r=rows.find(x=>String(x.id)===$('case').value),choice=$('choice').value;if(!r||Date.parse(r.expires_at)<=Date.now())throw Error('expired');const result=await api.feedback(r.id,choice);if(!Array.isArray(result)||result.length!==1||result[0].inbox_id!==r.id||result[0].choice!==choice)throw Error('unconfirmed');$('receipt').textContent='Resposta persistent no operativa #'+result[0].id;$('choice').value='';status('Resposta confirmada pel servidor. Cap autorització.')})); 
 $('logout').addEventListener('click',()=>run(async()=>{try{await api.logout()}finally{reset()}status('QUIES · Sessió tancada.')}));
 window.addEventListener('pagehide',reset);sync();
}
