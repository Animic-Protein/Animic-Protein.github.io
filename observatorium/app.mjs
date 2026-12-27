import {AREAS,REPO,validate,due,summarize,refresh} from './model.mjs';
const $=id=>document.getElementById(id);
const KEY='observatorium-ap:weekly:v1';
let seed,snapshot,weekly=false,expanded=false,controller=null,operation=0;
const labels=new Map(AREAS.map(a=>[a.id,a.label]));
const dateFormat=new Intl.DateTimeFormat('ca-ES',{dateStyle:'medium',timeStyle:'short',timeZone:'UTC'});
const shortDate=new Intl.DateTimeFormat('ca-ES',{day:'numeric',month:'short',timeZone:'UTC'});
function text(tag,value,className) {
  const node=document.createElement(tag);node.textContent=value;
  if(className)node.className=className;return node;
}
function status(message){$('freshness').textContent=message;}
function getSaved() {
  try {
    const raw=localStorage.getItem(KEY);
    if(!raw)return null;
    const value=JSON.parse(raw);
    if(value.weekly!==true)return null;
    weekly=true;
    const saved=validate(value.snapshot);
    return Date.parse(saved.retrievedAt)<=Date.now()?saved:null;
  }catch{weekly=false;return null;}
}
function clearSaved() {
  try{localStorage.removeItem(KEY);return true;}catch{return false;}
}
function save() {
  try{localStorage.setItem(KEY,JSON.stringify({weekly:true,snapshot}));return true;}catch{return false;}
}
function rowBar({name,count,max,selected=false}) {
  const row=document.createElement('div');row.className='bar-item'+(selected?' selected':'');
  const top=document.createElement('div');top.className='bar-top';top.append(text('span',name),text('strong',String(count)));
  const bar=document.createElement('progress');bar.max=Math.max(1,max);bar.value=count;bar.setAttribute('aria-label',name+': '+count+' PR');
  row.append(top,bar);return row;
}
function refreshStatus() {
  if(Date.now()<Date.parse(snapshot.retrievedAt)){status('El rellotge del dispositiu és anterior a la fotografia. No s’actualitza automàticament.');return;}
  status(due(snapshot,new Date())?'Fotografia d’una setmana anterior. Actualització pendent.':'Fotografia de la setmana actual.');
}
function render() {
  const a=$('area').value,period=Number($('period').value);
  const stats=summarize(snapshot,period,a);
  $('total').textContent=stats.count;$('transversal').textContent=stats.transversal;$('latest').textContent=stats.latest;
  $('provenance').textContent='Dades reals · '+shortDate.format(new Date(snapshot.windowStart+'T00:00:00Z'))+' – '+dateFormat.format(new Date(snapshot.retrievedAt))+' UTC · '+snapshot.records.length+' PR úniques';
  const max=Math.max(1,...stats.weekly.map(w=>w.count));
  $('trend').replaceChildren(...stats.weekly.map(w=>{
    const d=new Date(w.start+'T00:00:00Z');const end=new Date(d.getTime()+6*86400000);
    return rowBar({name:shortDate.format(d)+' – '+shortDate.format(end),count:w.count,max});
  }));
  const present=stats.comparison.filter(c=>c.count>0||c.id===a);
  if(!present.length)$('comparison').replaceChildren(text('p','Cap atribució registrada durant aquest període.','hint'));
  else $('comparison').replaceChildren(...present.map(c=>rowBar({name:c.label,count:c.count,max:Math.max(1,...present.map(p=>p.count)),selected:c.id===a})));
  $('evidenceCount').textContent='· '+stats.count;
  const list=expanded?stats.rows:stats.rows.slice(0,5);
  $('evidence').replaceChildren(...list.map(r=>{
    const section=document.createElement('article');section.className='evidence-row';
    const group=document.createElement('div');
    group.append(text('p',r.title),text('small',r.mergedAt.slice(0,10)+' · '+r.areas.map(id=>labels.get(id)).join(' · ')));
    const details=document.createElement('details');details.append(text('summary','Rutes de fitxers ('+r.files.length+')'));
    const ul=document.createElement('ul');for(const file of r.files)ul.append(text('li',file));details.append(ul);group.append(details);
    const link=text('a','#'+r.number);link.href='https://github.com/'+REPO+'/pull/'+r.number;link.target='_blank';link.rel='noopener noreferrer';
    section.append(group,link);return section;
  }));
  if(!list.length)$('evidence').append(text('p','Cap PR atribuïda en el període observat.','hint'));
  $('more').hidden=stats.rows.length<=5;$('more').textContent=expanded?'Redueix la llista':'Mostra totes les PR';
}
async function requestUpdate() {
  if(controller||!snapshot)return;
  const run=++operation;
  controller=new AbortController();
  const localController=controller,timer=setTimeout(()=>localController.abort(),45000);
  $('refresh').disabled=true;status('Consultant només metadades públiques de GitHub…');
  try {
    const updated=await refresh(snapshot,{signal:localController.signal});
    if(run!==operation||localController.signal.aborted)return;
    snapshot=updated;render();
    const stored=!weekly||save();
    status(stored?'Fotografia actualitzada.':'Fotografia actualitzada en memòria; no s’ha pogut desar la còpia local.');
  } catch {
    if(run===operation)status('QUIES · consulta incompleta o no disponible. Es conserva la darrera fotografia vàlida.');
  } finally {
    clearTimeout(timer);
    if(run===operation){controller=null;$('refresh').disabled=false;}
  }
}
function stopAndForget() {
  operation++;controller?.abort();controller=null;weekly=false;$('weekly').checked=false;
  const cleared=clearSaved();snapshot=seed;expanded=false;render();$('refresh').disabled=false;
  refreshStatus();
  if(!cleared)status('Fotografia inicial restaurada en memòria. El navegador no ha permès eliminar la còpia local.');
}
async function start() {
  try{
    const response=await fetch('./seed.json');
    if(!response.ok)throw new Error('Dades no disponibles');
    seed=validate(await response.json());
    const saved=getSaved();
    snapshot=saved&&Date.parse(saved.retrievedAt)>Date.parse(seed.retrievedAt)?saved:seed;
    for(const a of AREAS){const option=text('option',a.label);option.value=a.id;$('area').append(option);}
    $('weekly').checked=weekly;
    for(const id of ['period','area'])$(id).addEventListener('change',()=>{expanded=false;render();});
    $('more').addEventListener('click',()=>{expanded=!expanded;render();});
    $('refresh').addEventListener('click',requestUpdate);
    $('forget').addEventListener('click',stopAndForget);
    $('weekly').addEventListener('change',()=>{
      if(!$('weekly').checked){stopAndForget();return;}
      weekly=true;
      if(!save()){weekly=false;$('weekly').checked=false;status('No s’ha pogut activar la còpia local. La consulta manual continua disponible.');return;}
      if(due(snapshot,new Date()))requestUpdate();
      else status('Consulta setmanal activada en aquest dispositiu.');
    });
    for(const id of ['weekly','refresh','forget'])$(id).disabled=false;
    render();refreshStatus();
    if(weekly&&due(snapshot,new Date()))requestUpdate();
  } catch {
    $('provenance').textContent='QUIES · no hi ha una fotografia vàlida. No es mostren xifres.';
    status('Cal recuperar la fotografia pública inicial.');
  }
}
start();
if('serviceWorker' in navigator)navigator.serviceWorker.register('../sw.js',{updateViaCache:'none'}).catch(()=>{});
