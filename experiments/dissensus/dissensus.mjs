import {mountInitiative} from '../../governanca/initiative-ui.mjs';
import {authorizeTransformation,createSession,recordDecision,canInitiateDissensus} from './protocol.mjs';
import {initializeLanguages,language,resetDefaults,setLanguage,t} from './dissensus-i18n.mjs';

const $=selector=>document.querySelector(selector);
const $$=selector=>[...document.querySelectorAll(selector)];
const musical=new URLSearchParams(location.search).get('cas')==='set-respostes';
let caseInfo=null;
if(musical){
  caseInfo=await import('../../set-respostes/cas.mjs');
  await import('../../set-respostes/instrument.mjs');
  const panel=$('#musicalCase');
  const aquarium=document.querySelector('.aquarium-scene');
  if(aquarium)aquarium.hidden=true;
  panel.innerHTML='<ap-set-respostes cas></ap-set-respostes>';
  panel.hidden=false;
  for(const id of ['sourceText','sourceRef']){
    const field=$('#'+id);
    field.readOnly=true;
    field.value=id==='sourceText'?caseInfo.casMusical.source:caseInfo.casMusical.reference;
    field.lang='ca';
  }
}
const SOURCE_REF_DEFAULT=$('#sourceRef').value;

const requestedActorKind=new URLSearchParams(location.search).get('actorKind')||'human';
let state=createSession(requestedActorKind);
let initiative=null;
initializeLanguages(caseInfo?.casMusical.copy);
let privacyStatusKey='privacyStatus';
const IMPULSE=t('impulseText');

function focusValue(){return document.querySelector('input[name="focus"]:checked')?.value||null}
function focusLabel(){
  const value=focusValue();
  if(value==='other')return $('#focusOther').value.trim()||t('focusOtherFallback');
  return value?({formulació:t('focusFormulation'),evidències:t('focusEvidence'),relacions:t('focusRelations')}[value]||value):null;
}
function registeredRoute(){
  const last=state.events.at(-1);
  return state.decision==='other'&&last?.choice==='other'?last.otherRoute:null;
}
function authorizedLabel(){
  if(state.mutation)return `${t('mutatioRecorded')} ${state.mutation}`;
  const keys={accept:'authorizedAccept',reject:'authorizedReject',other:'authorizedOther',quiet:'authorizedQuiet',transform:'authorizedTransform',stop:'authorizedStop'};
  return state.decision? t(keys[state.decision])+(state.decision==='other'?` ${registeredRoute()}`:''):t('noAuthorizedAction');
}
function render(){
  initiative?.refresh();
  $('#privacyStatus').textContent=t(privacyStatusKey);
  const source=caseInfo?.casMusical.source??$('#sourceText').value.trim();
  $('#retainedQuote').textContent=source||t('notSpecified');
  $('#caseStatus').textContent=state.ended?t('caseStopped'):state.decision?t('caseDecided'):t('caseOpen');
  $('#otherRouteWrap').hidden=state.decision!=='reject';
  $$('[data-decision]').forEach(button=>button.disabled=state.ended||Boolean(state.mutation));
  $('#chooseOtherRoute').disabled=state.decision!=='reject'||!$('#otherRoute').value.trim()||state.ended||Boolean(state.mutation);
  $('#stopNotice').hidden=!state.ended;
  $('#authorizeMutation').disabled=state.decision!=='transform'||state.ended||!$('#mutationText').value.trim()||Boolean(state.mutation);
  $('#mutationSection').hidden=state.decision!=='transform';
  $('#mutationStatus').textContent=state.mutation?`${t('mutationRegistered')} ${state.mutation}`:t('mutationNotAuthorized');
  const decisionText={accept:t('decisionAcceptTrace'),reject:t('decisionRejectTrace'),other:t('decisionOtherTrace'),quiet:t('decisionQuietTrace'),transform:t('decisionTransformTrace'),stop:t('decisionStopTrace')};
  $('#decisionStatus').textContent=state.decision?`${t('chose')} ${decisionText[state.decision]}. ${t('noTransform')}`:t('noDecisionRecorded');
  const rows=[
    [t('sourceTerm'),source?`${source} — ${caseInfo?.casMusical.reference||$('#sourceRef').value.trim()||t('notSpecified')}`:t('pendingSource')],
    [t('attentioTerm'),focusLabel()||t('unspecified')],
    [t('impulseTerm'),t('impulseText')],
    [t('frictionTerm'),`${t('supportPrefix')} ${$('#support').value.trim()||t('blank')}${t('objectionPrefix')} ${$('#objection').value.trim()||t('blank')}${t('noVerifiedSources')}`],
    [t('evidenceTerm'),`${$('#evidenceStatus').selectedOptions[0]?.textContent||$('#evidenceStatus').value} · ${$('#evidenceRequest').value.trim()||t('blank')} · ${$('#evidenceObservation').value.trim()||t('blank')} · ${t('evidenceNotIndependentlyVerified')}`],
    [t('rejectionTerm'),state.rejected?t('rejectionRecorded'):t('rejectionPending')],
    [t('authorizedDecisionTerm'),authorizedLabel()],
    [t('mutatioTerm'),state.mutation?`${t('mutatioRecorded')} ${state.mutation}`:t('notExecuted')],
    [t('uncertaintyTerm'),$('#uncertainty').value.trim()||t('notDeclared')],
    [t('statusTerm'), (state.ended?t('stopped'):state.decision?t('caseDecided'):t('sessionOpen'))+' · '+t('empiricalStatus')]
  ];
  const dl=$('#traceSummary');dl.replaceChildren();
  for(const [term,value] of rows){const dt=document.createElement('dt');dt.textContent=term;const dd=document.createElement('dd');dd.textContent=value;dl.append(dt,dd)}
}

function choose(decision){
  const next=recordDecision(state,decision,decision==='other'?$('#otherRoute').value:'');
  if(next===state)return;
  state=next;
  if(musical&&['stop','quiet','reject'].includes(decision))$('ap-set-respostes').reinicia();
  $$('[data-decision]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.decision===decision)));
  render();
}

$$('[data-decision]').forEach(button=>button.addEventListener('click',()=>choose(button.dataset.decision)));
$('#chooseOtherRoute').addEventListener('click',()=>choose('other'));
$$('[data-language]').forEach(button=>button.addEventListener('click',()=>{setLanguage(button.dataset.language);render();}));
$('#authorizeMutation').addEventListener('click',()=>{
  const exact=$('#mutationText').value.trim();
  state=authorizeTransformation(state,exact);
  render();
});
['sourceText','sourceRef','focusOther','support','objection','evidenceRequest','evidenceObservation','uncertainty','mutationText','otherRoute'].forEach(id=>$('#'+id).addEventListener('input',render));
$('#evidenceStatus').addEventListener('change',render);
$$('input[name="focus"]').forEach(input=>input.addEventListener('change',render));

function trace(){
  return {
    schema:'animic.codex.dissensus/v0.2',
    actorKind:state.actorKind,
    interfaceLanguage:language(),
    createdAt:new Date().toISOString(),
    localOnly:true,
    canonical:false,
    reversible:true,
    case:{id:caseInfo?.casMusical.id??'probatio-libertatis-case-01',validationStatus:'not-validated-empirically-with-a-participant',sessionStatus:state.ended?'stopped':state.decision?'decision-recorded':'not-started'},
    ...(musical?{navigator:caseInfo.evidencia()}:{}),
    source:{text:caseInfo?.casMusical.source??$('#sourceText').value.trim(),reference:caseInfo?.casMusical.reference??$('#sourceRef').value.trim()},
    attentio:{choice:focusLabel(),detail:$('#focusOther').value.trim()||null},
    retentio:{text:caseInfo?.casMusical.source??$('#sourceText').value.trim()},
    frictiones:{authorship:'AI draft; no verified sources attached',support:$('#support').value.trim(),objection:$('#objection').value.trim(),verifiedSources:[],evidenceCheck:{request:$('#evidenceRequest').value.trim()||null,status:$('#evidenceStatus').value,observation:$('#evidenceObservation').value.trim()||null,verification:'human-reported-not-independently-verified'}},
    suggestedImpulse:{author:'AI',text:IMPULSE},
    autonomousInitiative:initiative?.snapshot()??null,
    humanRejection:state.rejected,
    humanDecision:state.actorKind==='human'&&state.decision?{actorKind:'human',choice:state.decision,authorizedAction:state.authorizedDecision,otherRoute:registeredRoute()}:null,
    decisionHistory:state.events,
    mutatio:{authorized:!!state.mutation,exactChange:state.mutation},
    uncertainty:$('#uncertainty').value.trim()||null,
    persistence:'Only exported after explicit user action; no automatic network or browser storage.'
  };
}

$('#exportTrace').addEventListener('click',()=>{
  const blob=new Blob([JSON.stringify(trace(),null,2)+'\n'],{type:'application/json'});
  const url=URL.createObjectURL(blob),link=document.createElement('a');
  link.href=url;link.download='DISSENSUS-rastre.json';link.click();URL.revokeObjectURL(url);
  privacyStatusKey='exportDone';render();
});
$('#dissolve').addEventListener('click',()=>{
  initiative?.clear();
  state=createSession(requestedActorKind);
  $$('[data-decision]').forEach(button=>button.setAttribute('aria-pressed','false'));
  $$('input[name="focus"]').forEach(input=>input.checked=false);
  $('#focusOther').value='';$('#otherRoute').value='';$('#mutationText').value='';$('#evidenceRequest').value='';$('#evidenceObservation').value='';$('#evidenceStatus').value='not-requested';$('#sourceRef').value=SOURCE_REF_DEFAULT;
  resetDefaults();
  $('#uncertainty').value=t('uncertaintyDefault');
  $('#sourceText').value=caseInfo?.casMusical.source??'La inteligencia artificial empobrece necesariamente la creatividad humana.';
  if(musical){
    $('ap-set-respostes').reinicia();
    workbench.hidden=true;
    invitation.hidden=false;
    $('ap-set-respostes').sessio(false);
    skipLink.hidden=true;
  }
  privacyStatusKey='dissolveDone';
  render();window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
});

const workbench=$('#workbench');
const invitation=$('#invitation');
const declineNote=$('#declineNote');
const skipLink=$('#skipLink');
$('#beginSession').addEventListener('click',()=>{
  invitation.hidden=true;
  if(musical)$('ap-set-respostes').sessio(true);
  workbench.hidden=false;
  skipLink.hidden=false;
  $('#case-title').focus();
  render();
});
$('#declineSession').addEventListener('click',()=>{
  invitation.hidden=true;
  if(musical){
    $('ap-set-respostes').atura();
    $('#musicalCase').hidden=true;
  }
  declineNote.hidden=false;
});

initiative=mountInitiative(document.querySelector('[data-initiative-panel=dissensus]'),{scope:'dissensus.contrast',readTarget:()=>$('#evidenceStatus').value,isAllowed:()=>!workbench.hidden&&canInitiateDissensus(state),labels:()=>({title:t('initiativeTitle'),info:t('initiativeInfo'),grant:t('initiativeGrant'),run:t('initiativeRun'),revoke:t('initiativeRevoke'),idle:t('initiativeIdle'),auto:t('initiativeAuto'),autoInfo:t('initiativeAutoInfo')})});
render();
