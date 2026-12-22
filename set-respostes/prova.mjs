// Prova local amb DOM i reproductor simulats. Des de l’arrel, node set-respostes/prova.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {control,mutacio} from './partitura.mjs';
import {casId,frase,observar,impuls} from './lectura.mjs';
import {createBrowserMatrixMandate,invokeBrowserMatrix,rollbackBrowserMatrix} from '../codex-creature/navigator-matrix-iphone.mjs';

const lectura=observar();
for(const k of ['control','mutacio']){
  assert.deepEqual(['Baix','Bariton','Pols','Ostinato','Soprano','Vidre'].map(n=>lectura[k][n].length),
    k==='control'?[14,7,6,6,0,4]:[14,14,6,6,0,5]);
}
assert.deepEqual(lectura.respostes.map(r=>r.semitons),[12,12,14,12,12,14,12]);
assert.deepEqual(lectura.respostes.filter(r=>r.semitons===14).map(r=>r.mutacio),[33,41]);
for(const invalida of [null,{},control,{...mutacio,Pols:[]},{...mutacio,Baix:mutacio.Baix.slice(1)}])
  assert.equal(observar(control,invalida).estat,'QUIES');
const mandat=createBrowserMatrixMandate({mission:'sintètic',durationMinutes:15,maxCycles:3,maxRevisions:1,maxEvents:12});
const abans=structuredClone(mandat);
observar();
assert.deepEqual(mandat,abans);
const invocat=await invokeBrowserMatrix(mandat,'retrodansa');
assert.deepEqual((await rollbackBrowserMatrix(invocat)).fixture.fragment,abans.fixture.fragment);

const fitxer=process.argv[2];
const html=readFileSync(fitxer||'experiments/dissensus/index.html','utf8');
const tags=new Map();
globalThis.customElements={define:(k,v)=>tags.set(k,v),get:k=>tags.get(k)};
let panel,descarrega=null;
class Element{
  constructor(dataset={}){
    Object.assign(this,{dataset,value:'',selectedOptions:[],listeners:{},disabled:false,hidden:false,attributes:{},isConnected:true,readyState:1,currentTime:0,paused:true});
  }
  addEventListener(name,fn){(this.listeners[name]??=[]).push(fn)}
  emit(name){for(const f of this.listeners[name]||[])f({target:this})}
  click(){if(!this.disabled)this.emit('click')}
  pause(){this.paused=true;this.emit('pause')}
  replaceChildren(){}
  append(){}
  focus(){}
  setAttribute(k,v){this.attributes[k]=String(v)}
  hasAttribute(k){return k in this.attributes}
  closest(){return null}
  attachShadow(){return this.shadowRoot=new Shadow()}
  set innerHTML(val){
    if(val.includes('<ap-set-respostes')){
      panel=new (tags.get('ap-set-respostes'))();
      panel.setAttribute('cas','');
      panel.connectedCallback();
    }
  }
}
class Shadow{
  set innerHTML(val){
    this.html=val;
    this.fields={};
    for(const key of ['audio','output','a','#baix','#bariton']){
      assert.ok(val.includes(key.startsWith('#')?'id="'+key.slice(1)+'"':'<'+key+' '));
      this.fields[key]=new Element();
    }
    this.buttons=[...val.matchAll(/data-(at|gest)="([^"]+)"/g)].map(m=>new Element({[m[1]]:m[2]}));
  }
  querySelector(k){return this.fields[k]}
  querySelectorAll(k){return this.buttons.filter(b=>k==='[data-at]'?b.dataset.at:b.dataset.gest)}
}
globalThis.HTMLElement=Element;
globalThis.cancelAnimationFrame=()=>{};
globalThis.fetch=async()=>({ok:true,blob:async()=>new Blob(['audio simulat'])});
globalThis.window={scrollTo(){}};
globalThis.matchMedia=()=>({matches:true});
URL.createObjectURL=x=>{if(x.type==='application/json')descarrega=x;return 'blob:sim'};
URL.revokeObjectURL=()=>{};
if(!fitxer)await import('./instrument.mjs');
function obre(query){
  globalThis.location={search:query};
  const ids=new Map([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],new Element()]));
  const el=id=>{assert.ok(ids.has(id),id);return ids.get(id)};
  const options=key=>[...html.matchAll(new RegExp('data-'+key+'="([^"]+)"','g'))].map(m=>new Element({[key]:m[1]}));
  const buttons=options('decision'),lang=options('language');
  const get=sel=>sel==='ap-set-respostes'?panel:sel.startsWith('#')?el(sel.slice(1)):sel.includes(':checked')?null:new Element();
  globalThis.document={documentElement:{},getElementById:el,createElement:()=>new Element(),
    querySelector:get,querySelectorAll:s=>s==='[data-decision]'?buttons:s==='[data-language]'?lang:[]};
  const tria=id=>buttons.find(b=>b.dataset.decision===id).click();
  const rastre=async()=>{descarrega=null;el('exportTrace').click();return JSON.parse(await descarrega.text())};
  return {el,tria,rastre,lang};
}
async function carrega(query){
  const sessio=obre(query);
  if(fitxer)Function(html.split('<script>')[1].split('</script>')[0])();
  else await import('../experiments/dissensus/dissensus.mjs'+query);
  return sessio;
}
const {el,tria,rastre,lang}=await carrega('?cas=set-respostes');
const ui=panel.shadowRoot;
const audio=ui.querySelector('audio');
const at=ui.querySelectorAll('[data-at]');
const gest=ui.querySelectorAll('[data-gest]');
assert.equal(at.length,9);assert.equal(gest.length,3);
assert.equal(at[0].disabled,true);
audio.emit('loadedmetadata');
for(const [i,t] of [[0,0],[1,24],[4,32],[7,40]]){
  at[i].click();assert.equal(audio.currentTime,t);
}
for(const [b,pos] of [[0,68],[1,95],[2,41]]){
  gest[b].click();
  for(const t of [27.67,32.99,33,33.79,33.81,41,41.81]){
    audio.currentTime=t;audio.emit('timeupdate');
    assert.equal(+ui.querySelector('#baix').attributes.cx,[33,33.79,41].includes(t)?pos:68);
  }
}
assert.equal(descarrega,null);
el('beginSession').click();
assert.equal(el('sourceText').readOnly,true);
assert.equal(el('sourceText').value,frase);
assert.equal(lang.length,4);
for(const tab of lang){
  tab.click();
  const initial=await rastre();
  assert.equal(initial.interfaceLanguage,tab.dataset.language);
  assert.equal(initial.source.text,frase);
  assert.equal(initial.case.id,casId);
  assert.deepEqual(initial.navigator.observacio,lectura);
  assert.equal(initial.navigator.efecteEscenic,null);
  assert.equal(initial.suggestedImpulse.text,impuls);
  assert.equal(initial.humanDecision,null);
  assert.deepEqual(initial.decisionHistory,[]);
  for(const choice of ['quiet','reject','stop','accept','transform']){
    tria(choice);
    const out=await rastre();
    assert.equal(out.humanDecision.choice,choice);
    assert.equal(out.mutatio.authorized,false);
    if(choice==='reject'){
      el('otherRoute').value='ESBORRANY';el('otherRoute').emit('input');
      assert.ok(!JSON.stringify(await rastre()).includes('ESBORRANY'));
      el('otherRoute').value='Mirar la soprano';el('otherRoute').emit('input');el('chooseOtherRoute').click();
      assert.equal((await rastre()).humanDecision.otherRoute,'Mirar la soprano');
    }
    if(choice==='transform'){
      el('mutationText').value='Girar-se';el('mutationText').emit('input');
      assert.equal((await rastre()).mutatio.authorized,false);
      el('authorizeMutation').click();
      el('sourceText').value='Altra frase';
      const out2=await rastre();
      assert.equal(out2.source.text,frase);
      assert.equal(out2.mutatio.exactChange,'Girar-se');
      assert.equal(out2.navigator.efecteEscenic,null);
    }
    el('dissolve').click();
    assert.equal(el('workbench').hidden,true);
    assert.equal(el('sourceText').value,frase);
    assert.equal(audio.currentTime,0);
    el('beginSession').click();
    assert.deepEqual((await rastre()).decisionHistory,[]);
  }
}
const refusa=await carrega('?cas=set-respostes&prova=refusa');
descarrega=null;
refusa.el('declineSession').click();
assert.equal(refusa.el('musicalCase').hidden,true);
assert.equal(descarrega,null);
const agent=await carrega('?cas=set-respostes&actorKind=artificial');
agent.el('beginSession').click();agent.tria('accept');
assert.equal((await agent.rastre()).humanDecision,null);
if(!fitxer){
  const base=await carrega('?cas=original');
  base.el('beginSession').click();
  assert.equal((await base.rastre()).case.id,'probatio-libertatis-case-01');
  assert.equal((await base.rastre()).navigator,undefined);
}
console.log(fitxer||'Mòduls','OK · partitura, QUIES, retorn MATRIX, gestos, 4 idiomes × 5 opcions, refusar i actor artificial. DOM i àudio simulats.');
