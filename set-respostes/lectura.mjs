import {control,mutacio} from './partitura.mjs';

export const casId='creature-set-respostes-v1';
export const font='CREATURE · Qui porta el temps? · Set respostes v1 · Compàs 17 · Control i desplaçament';
export const frase='Quan el baix i el baríton entren junts, estan d’acord.';
export const impuls='REOBSERVAR · En la tercera i la sisena resposta, provem que el baix i el baríton es mirin. Què passa si s’eviten?';

function coincidencies(parts){
  const atacs=parts.Baix.map(([t])=>t);
  return Object.fromEntries(Object.entries(parts).map(([veu,notes])=>{
    const inicis=new Set(notes.map(([t])=>t));
    return [veu,atacs.filter(t=>inicis.has(t))];
  }));
}

// Cap deducció sobre intencions, escolta, autoria o mandat.
export function observar(a=control,b=mutacio){
  const mateix=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
  const veus=['Baix','Bariton','Pols','Ostinato','Soprano','Vidre'];
  const valid=p=>veus.every(k=>Array.isArray(p?.[k])&&p[k].length&&p[k].every((n,i,arr)=>
    Array.isArray(n)&&n.length===4&&n.every(Number.isFinite)&&n[0]>=112&&n[0]+n[2]<=168&&
    n[2]>0&&n[1]>=0&&n[1]<=127&&n[3]>0&&n[3]<=127&&(!i||n[0]>arr[i-1][0])));
  const quies={estat:'QUIES',motiu:'Partitures absents o incompatibles amb aquest assaig.'};
  if(!valid(a)||!valid(b)||a.Baix.length!==14||b.Baix.length!==14||
    veus.slice(1).some(k=>!mateix(a[k],b[k])))return quies;
  const respostes=[];
  for(const [i,n] of a.Baix.entries()){
    const m=b.Baix[i];
    if(!mateix(n.slice(1),m.slice(1))||m[0]-n[0]!==i%2)return quies;
    if(i%2){
      const nota=b.Bariton.find(v=>v[0]===m[0]);
      if(!nota)return quies;
      respostes.push({ordre:(i+1)/2,control:(n[0]-106)/3,mutacio:24+(m[0]-106)/3,semitons:nota[1]-m[1],durada:Math.min(nota[2],m[2])/3});
    }
  }
  return {estat:'observat',cas:casId,control:coincidencies(a),mutacio:coincidencies(b),respostes};
}
