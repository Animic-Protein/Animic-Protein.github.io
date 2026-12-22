import {frase,font,impuls,casId,observar} from './lectura.mjs';

export const casMusical=Object.freeze({
  id:casId,source:frase,reference:font,
  copy:{
    caseStep:'CREATURE · SET RESPOSTES · CAT',
    caseTitle:'Entrar junts vol dir estar d’acord?',
    caseDescription:'Aquesta és una lectura possible de l’escena. Pots discutir-la o deixar-la oberta.',
    sourceHint:'La frase i la procedència es mantenen fixes per a aquesta passada. Pots proposar una altra lectura més avall.',
    supportDefault:'A la versió B, cada atac del baix coincideix amb una entrada del baríton. Podrien semblar un sol cos.',
    objectionDefault:'A la tercera i la sisena resposta, la novena major podria obrir una distància entre tots dos.',
    impulseText:impuls,
    impulseReason:'Compartir una entrada es pot mesurar. El sentit d’una mirada queda obert.',
    uncertaintyDefault:'Queda per escoltar amb els intèrprets si la mirada acosta o separa les veus.',
    pageTitle:'Set respostes · CREATURE × DISSENSUS',
    pageDescription:'Assaig voluntari amb veus sintètiques. La simultaneïtat implica acord?'
  }
});
export function evidencia(){
  const observacio=observar();
  return {tipus:'partitura-sintetica',observacio,validacioPerceptiva:null,efecteEscenic:null};
}
