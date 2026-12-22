import {observar} from './lectura.mjs';

const pista=new URL('./Set-respostes.mp3',import.meta.url).href;
const noms={Bariton:'Baríton',Pols:'Pols',Ostinato:'Ostinato',Soprano:'Soprano',Vidre:'Vidre'};
const temps=t=>'0:'+String(Math.floor(t)).padStart(2,'0');
// Una corxera dura 1/3 s. El gest dura el solapament de les dues notes.
export function gestEn(t,mode,respostes){
  if(mode!=='junts'&&mode!=='fora')return 0;
  const activa=respostes.some(r=>r.semitons===14&&t>=r.mutacio&&t<r.mutacio+r.durada);
  return activa?(mode==='junts'?1:-1):0;
}
const estil=`
:host{display:block;color-scheme:dark;font:16px/1.5 system-ui,sans-serif;letter-spacing:normal;color:#eaf4f6;max-width:900px;margin:14px auto;text-align:left}
*{box-sizing:border-box}section{border:1px solid #335360;background:radial-gradient(ellipse at 100% 0,#173d47,transparent 58%),#0a1c29;padding:clamp(14px,3vw,26px);border-radius:20px}
h2{font:normal clamp(32px,6vw,52px)/1.1 Georgia,serif;margin:6px 0 12px;color:#ffefcd}
small{font-size:12px;letter-spacing:.13em;color:#94e4dc;font-weight:650}p{margin:8px 0 14px;color:#ccdde4}
audio{display:block;width:100%;margin:16px 0 10px}button,a{font:inherit;cursor:pointer;color:inherit;min-height:44px}
button{border:1px solid #49717e;border-radius:10px;background:#102e3c;padding:7px 3px;flex:1}
button:hover,button[aria-current=true]{background:#a7ece1;color:#071521;border-color:#a7ece1}
button:disabled{opacity:.6;cursor:default}button:focus-visible,summary:focus-visible,a:focus-visible{outline:3px solid white;outline-offset:3px}
nav{display:flex;gap:8px}.notes{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;margin:10px 0}
.notes button{font-size:14px}.notes b{font:26px Georgia,serif;display:block}.notes .novena{background:#ffcf79;color:#142332;border-color:#ffcf79}
.notes button[aria-current=true]{outline:2px solid white;outline-offset:1px}
summary,a{color:#8ce3dc;cursor:pointer;padding:10px 0;font-weight:600}a{display:inline-block}details{border-top:1px solid #31515e;margin-top:14px}
.escena{display:block;width:100%;height:88px;margin:6px auto}
.gestos{display:flex;gap:6px}.gestos button{font-size:14px}.gestos button[aria-pressed=true]{color:#ffdc94;border-color:#ffdc94;background:#302b24}
table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:right;font-size:14px;padding:6px 2px;border-bottom:1px solid #284956}
th:first-child{text-align:left}td:last-child{color:#ffdc94}.hint{font-size:14px}output{display:block;font-size:14px;color:#ffdc94}strong{color:#ffdc94}
`;
export class SetRespostes extends HTMLElement{
  connectedCallback(){
    if(this.shadowRoot){this.carrega?.();return}
    const root=this.attachShadow({mode:'open'});
    const obs=observar();
    if(obs.estat==='QUIES'){root.textContent='QUIES · '+obs.motiu;return}
    const {control,mutacio,respostes}=obs;
    const novenes=respostes.filter(r=>r.semitons===14);
    const files=Object.entries(noms).map(([k,nom])=>
      `<tr><th scope="row">${nom}</th><td>${control[k].length}</td><td>${mutacio[k].length}</td></tr>`).join('');
    const pads=respostes.map(r=>{
      const nom=r.semitons===14?'9a':r.semitons===12?'8a':r.semitons+' st';
      return `<button type="button" class="${r.semitons===14?'novena':''}" data-at="${r.mutacio-1}" aria-label="Resposta ${r.ordre} · ${r.semitons} semitons · escoltar des d’un segon abans">${r.ordre}<b>${nom}</b></button>`;
    }).join('');
    const matrix=this.hasAttribute('matrix');
    const cas=this.hasAttribute('cas');
    const artificial=new URLSearchParams(location.search).get('actorKind')==='artificial';
    const desti=cas?'#invitation':'../experiments/dissensus/?cas=set-respostes'+(artificial?'&actorKind=artificial':'');
    this.lang='ca';this.dir='ltr';
    root.innerHTML=`<style>${estil}</style>
      <section aria-label="Set respostes">
      <small>CREATURE &nbsp; / &nbsp; DISSENSUS &nbsp; · &nbsp; 90 BPM</small>
      <h2>Set respostes</h2>
      <p>Escolta el baix i el baríton. Quan entren junts, sents acord, desacord o cap de les dues coses?</p>
      <audio controls playsinline preload="metadata" aria-label="Control i desplaçament, dos talls sintètics de 24 segons"></audio>
      <nav aria-label="Talls"><button type="button" data-at="0">A · Control<br>0:00</button><button type="button" data-at="24">B · Desplaçament<br>0:24</button></nav>
      <output role="status">Prem el reproductor per escoltar. Els botons situen l’agulla.</output>
      <div class="notes" role="group" aria-label="Set respostes del tall B">${pads}</div>
      <p class="hint">Tall B · Cada botó et porta un segon abans de l’atac. 8a indica octava. Les dues novenes majors (9a) arriben a ${novenes.map(r=>temps(r.mutacio)).join(' i ')}.</p>
      <details ${matrix?'open':''}><summary>NAVIGATOR · Contrasta la partitura</summary>
      <p>Compàs 17 · 56 corxeres. Al tall B retardem una corxera el segon atac del baix a cada cicle. Mantenim notes, durades i intensitats entre talls.</p>
      <table><caption>Entrades simultànies amb el baix</caption><thead><tr><th>Part</th><th>A / ${control.Baix.length}</th><th>B / ${mutacio.Baix.length}</th></tr></thead><tbody>${files}</tbody></table>
      <p class="hint">Les coincidències amb Pols cauen a les corxeres ${control.Pols.map(t=>t-111).join(', ')} al tall A i ${mutacio.Pols.map(t=>t-111).join(', ')} al B, comptant des del compàs 17. Amb Vidre n’hi ha una més. La partitura mesura inicis de nota. La direcció de l’escena queda oberta.</p>
      <p class="hint">Talls sintètics de <em>Qui porta el temps?</em> · En tots dos hem escurçat els set res del baix a 2,7 corxeres per evitar solapaments.</p>
      </details>
      <p><strong>Proposta escènica</strong> · Que es mirin només a les dues novenes. Prova també de negar-los aquesta mirada.</p>
      <svg class="escena" viewBox="0 0 300 88" aria-label="Simulació de la mirada del baix i del baríton" role="img">
        <path d="M5 36Q68 -21 131 36Q68 93 5 36Z M169 36Q232 -21 295 36Q232 93 169 36Z" fill="#081922" stroke="#719ba3" stroke-width="1.5"/>
        <circle id="baix" cy="36" cx="68" r="15" fill="#99e2d6"/><circle id="bariton" cy="36" cx="232" r="15" fill="#ffcf79"/>
        <g fill="#ccdde4" text-anchor="middle" font-size="12" letter-spacing="2"><text x="68" y="85">BAIX</text><text x="232" y="85">BARÍTON</text></g>
      </svg>
      <div class="gestos" role="group" aria-label="Simular només a les dues novenes del tall B">
        <button type="button" aria-pressed="true" data-gest="quiet">Sense gest</button>
        <button type="button" aria-pressed="false" data-gest="junts">Mirar-se</button>
        <button type="button" aria-pressed="false" data-gest="fora">Evitar-se</button>
      </div>
      <p class="hint">Simulació local · Tria un gest i torna a la resposta 3 o 6. Pots provar-los tots sense registrar cap tria.</p>
      <a href="${desti}">${cas?'Anar a la invitació':'Contrastar el gest a DISSENSUS'} →</a>
      </section>`;
    const audio=root.querySelector('audio'),status=root.querySelector('output');
    const botons=[...root.querySelectorAll('[data-at]')];
    let mode='quiet';
    const gestos=[...root.querySelectorAll('[data-gest]')];
    let anterior=null,frame;
    const mostra=()=>{
      const pos=gestEn(audio.currentTime,mode,respostes)*27;
      if(pos===anterior)return;
      anterior=pos;
      root.querySelector('#baix').setAttribute('cx',68+pos);
      root.querySelector('#bariton').setAttribute('cx',232-pos);
    };
    this.simula=gest=>{
      mode=gest;
      gestos.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.gest===mode)));
      mostra();
    };
    gestos.forEach(b=>b.addEventListener('click',()=>this.simula(b.dataset.gest)));
    audio.addEventListener('seeked',mostra);
    const habilita=ok=>botons.forEach(b=>b.disabled=!ok);
    habilita(false);
    audio.addEventListener('loadedmetadata',()=>habilita(true));
    audio.addEventListener('error',()=>{
      habilita(false);
      status.textContent='Àudio no disponible. Pots consultar la partitura i deixar la qüestió oberta.';
    });
    botons.forEach(b=>b.addEventListener('click',()=>{
      audio.currentTime=Number(b.dataset.at);
      status.textContent=temps(audio.currentTime)+(audio.paused?' · Prem reproduir per escoltar.':' · En reproducció.');
    }));
    audio.addEventListener('timeupdate',()=>{
      mostra();
      const t=audio.currentTime;
      botons.forEach((b,i)=>{
        const actiu=i<2?Math.floor(t/24)===i:Math.abs(t-respostes[i-2].mutacio)<0.65;
        b.setAttribute('aria-current',String(actiu));
      });
    });
    const segueix=()=>{
      mostra();
      if(!audio.paused&&this.isConnected)frame=requestAnimationFrame(segueix);
    };
    audio.addEventListener('play',()=>{
      cancelAnimationFrame(frame);
      segueix();
      document.querySelectorAll('ap-set-respostes').forEach(el=>{if(el!==this)el.atura()});
      status.textContent='En reproducció · El gest queda obert.';
    });
    audio.addEventListener('pause',()=>{cancelAnimationFrame(frame);status.textContent=temps(audio.currentTime)+' · En pausa.'});
    this.closest('details')?.addEventListener('toggle',e=>{if(!e.target.open)this.atura()});
    // El fitxer íntegre en memòria permet cercar per temps també amb la còpia offline.
    const carrega=async()=>{
      if(audio.hasAttribute('src')||this.carregant)return;
      this.carregant=true;
      try{
        if(pista.startsWith('data:'))audio.src=pista;
        else{
          const resposta=await fetch(pista);
          if(!resposta.ok)throw Error('audio');
          const blob=await resposta.blob();
          if(!this.isConnected)return;
          this.url=URL.createObjectURL(blob);
          audio.src=this.url;
        }
      }catch{status.textContent='Àudio no disponible. La partitura continua accessible.'}
      finally{this.carregant=false}
    };
    const pare=this.closest('details');
    if(!pare||pare.open)carrega();
    pare?.addEventListener('toggle',()=>{if(pare.open)carrega()});
    this.carrega=carrega;
  }
  sessio(oberta){
    const link=this.shadowRoot?.querySelector('a');
    if(!link)return;
    link.href=oberta?'#case-title':'#invitation';
    link.textContent=oberta?'Torna al cas →':'Anar a la invitació →';
  }
  reinicia(){
    this.atura();
    const audio=this.shadowRoot?.querySelector('audio');
    this.simula?.('quiet');
    if(audio?.readyState)audio.currentTime=0;
  }
  atura(){this.shadowRoot?.querySelector('audio')?.pause()}
  disconnectedCallback(){
    this.atura();
    if(this.url){URL.revokeObjectURL(this.url);this.shadowRoot.querySelector('audio').removeAttribute('src');this.url=null}
  }
}
if(!customElements.get('ap-set-respostes'))customElements.define('ap-set-respostes',SetRespostes);
