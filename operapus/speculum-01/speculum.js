/* SPECULUM-01 0.1 · candidate, sandbox only. No authority, no external effects. */
"use strict";
const Speculum = (() => {
  const format = "ap.speculum-01.sandbox/0.1";
  const motif = "SPECULUM-01";
  const source = "https://github.com/Animic-Protein/Animic-Protein.github.io/blob/9703ba06716af8d2b9f3f0fa3eac8bca6d03a278/operapus/index.html";
  const shared = {motif, source, sourceGitBlob:"71cc1ef41e97a2545824fca0cd1c79faf2e47ea1", sourceSha256:"37544645f0fbd4992d890628e2bad25059be1d511d62dd72140ee630b38e1b02", privateAddendaSha256:"e3419244ea7e72969fd802d67cf6ea233228e16699b59c6be4e98f7c11428e06", editorial:"publicacio-adoptada-variants-obertes"};
  const definitions = Object.freeze({
    "OP-LLINDAR-05": Object.freeze({...shared,id:"OP-LLINDAR-05",domain:"OPERAPUS",title:"L’ombra no torna",window:"08:00–08:40 (40 s); obra 10:00",antecedent:"PROBATIO SCENICA 0.4"}),
    "DR-XVII-01-05": Object.freeze({...shared,id:"DR-XVII-01-05",domain:"INTELART",title:"Acte XVII, escena I",window:"20–30 s; sense música ni vídeo",antecedent:"XVII.1; addendes 0.3/0.4"})
  });
  const ids = Object.keys(definitions);
  const variants = ["pendent","A","B","rebuig"];
  const clone = x => JSON.parse(JSON.stringify(x));
  const canonical = x => Array.isArray(x) ? x.map(canonical) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])) : x;
  const eq = (a,b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
  const keys = (o,k) => o !== null && typeof o === "object" && !Array.isArray(o) && eq(Object.keys(o).sort(),[...k].sort());
  const require = (cond,msg) => {if(!cond) throw new Error(msg);};
  const base = id => ({identity:clone(definitions[id]),history:[{revision:0,previous:null,choice:"pendent",kind:"origen",restores:null}]});
  const initial = () => Object.fromEntries(ids.map(id=>[id,base(id)]));
  const current = r => r.history[r.history.length-1];
  function validateRecord(r) {
    require(keys(r,["identity","history"]),"Estructura de registre no vàlida");
    const id=r.identity?.id;
    require(ids.includes(id)&&eq(r.identity,definitions[id]),"ID, motiu, procedència o àmbit alterat");
    require(Array.isArray(r.history)&&r.history.length>=1&&r.history.length<=256,"Historial no vàlid");
    require(eq(r.history[0],base(id).history[0]),"Origen modificat");
    for(let i=1;i<r.history.length;i++){
      const h=r.history[i];
      require(keys(h,["revision","previous","choice","kind","restores"])&&h.revision===i&&h.previous===i-1&&variants.includes(h.choice),"Revisió no vàlida");
      if(h.kind==="simulacio") require(h.restores===null&&h.choice!==r.history[i-1].choice,"Decisió simulada no vàlida");
      else if(h.kind==="retrodansa") require(Number.isInteger(h.restores)&&h.restores>=0&&h.restores<i&&h.choice===r.history[h.restores].choice,"Retrodansa no vàlida");
      else throw new Error("Cap decisió real o promoció admesa");
    }
    return clone(r);
  }
  function validateState(state) {
    require(keys(state,ids),"Calen dos registres independents");
    for(const id of ids) require(validateRecord(state[id]).identity.id===id,"Clau i ID no concorden");
  }
  function change(state,id,choice) {
    validateState(state);
    require(ids.includes(id)&&variants.includes(choice),"ID o variant no vàlids");
    const next=clone(state),r=next[id],old=current(r);
    if(old.choice===choice) return next;
    r.history.push({revision:old.revision+1,previous:old.revision,choice,kind:"simulacio",restores:null});
    validateState(next);
    return next;
  }
  function restore(state,id,revision=0) {
    validateState(state);require(ids.includes(id),"ID desconegut");
    const next=clone(state),r=next[id],old=current(r);
    require(Number.isInteger(revision)&&revision>=0&&revision<old.revision,"Revisió anterior no disponible");
    r.history.push({revision:old.revision+1,previous:old.revision,choice:r.history[revision].choice,kind:"retrodansa",restores:revision});
    validateState(next);return next;
  }
  function packet(state,selection=ids) {
    validateState(state);require(Array.isArray(selection)&&selection.length>0&&selection.every(id=>ids.includes(id))&&new Set(selection).size===selection.length,"Selecció no vàlida");
    return {format,motif,scope:"sandbox-only",automaticPromotion:false,binaryTransferred:false,records:selection.map(id=>clone(state[id]))};
  }
  function load(state,raw) {
    validateState(state);
    require(typeof raw==="string"&&raw.length<=250000,"Fitxer buit o massa gran");
    const p=JSON.parse(raw);
    require(keys(p,["format","motif","scope","automaticPromotion","binaryTransferred","records"])&&p.format===format&&p.motif===motif&&p.scope==="sandbox-only"&&p.automaticPromotion===false&&p.binaryTransferred===false,"Contracte de paquet no vàlid");
    require(Array.isArray(p.records)&&p.records.length>=1&&p.records.length<=2,"Nombre de registres no vàlid");
    const incoming=p.records.map(validateRecord);
    require(new Set(incoming.map(r=>r.identity.id)).size===incoming.length,"ID duplicat");
    const next=clone(state),actions=[];
    for(const r of incoming){
      const id=r.identity.id,local=state[id];
      const min=Math.min(r.history.length,local.history.length);
      require(eq(r.history.slice(0,min),local.history.slice(0,min)),"Conflicte d'historial: "+id+"; no s'ha importat res");
      if(r.history.length>local.history.length){next[id]=r;actions.push({id,action:"avanç"});}
      else actions.push({id,action:r.history.length===local.history.length?"idèntic":"antic-ignorat"});
    }
    validateState(next);return {state:next,actions};
  }
  return Object.freeze({ids:Object.freeze(ids),definitions,initial,current,change,restore,packet,load,eq});
})();
if(typeof module!=="undefined"&&module.exports)module.exports=Speculum;
