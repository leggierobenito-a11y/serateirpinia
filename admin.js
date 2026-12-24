/* Pannello di Serate Irpinia: tutto il funzionamento.
   Lo stile è in admin.css, la sezione «Il mese» in admin-mese.js. Se cambi questo file, alza il numero ?v= in admin.html */
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const CAT=["Sagre","Concerti","DJ set","Serate e feste","Natale e mercatini","Tradizioni e cultura"];
let PW=localStorage.getItem("si_admin")||"";
const api=async(metodo,corpo,q)=>{
  const fd=corpo instanceof FormData;
  const r=await fetch("/api/admin"+(q||""),{method:metodo,headers:Object.assign({authorization:"Bearer "+PW},corpo&&!fd?{"content-type":"application/json"}:{}),body:fd?corpo:corpo?JSON.stringify(corpo):undefined});
  const o=await r.json().catch(()=>({errore:"Risposta non valida dal server ("+r.status+")."}));
  if(r.status===401){localStorage.removeItem("si_admin");}
  if(!r.ok)throw Object.assign(new Error(o.errore||"Errore "+r.status),{status:r.status});
  return o;
};
/* ---- numeri, icone, pezzi usati dappertutto ---- */
const ic=n=>'<svg class="ic" aria-hidden="true"><use href="#i-'+n+'"/></svg>';
const NF=new Intl.NumberFormat("it-IT",{useGrouping:"always",maximumFractionDigits:1}),nf=n=>NF.format(+n||0);
const breve=n=>{n=+n||0;return n<1000?nf(n):n<1e5?nf(Math.round(n/100)/10)+"k":Math.round(n/1000)+"k";};
const pl=(n,uno,tanti)=>nf(n)+" "+(+n===1?uno:tanti);
const pc=(a,b)=>b?Math.round(a/b*100)+"%":"–";
const gRoma=(d=0)=>{const x=new Date();x.setDate(x.getDate()-d);return x.toLocaleDateString("sv-SE",{timeZone:"Europe/Rome"});};
const fmtG=g=>new Date(g+"T12:00:00").toLocaleDateString("it-IT",{day:"numeric",month:"short"});
const gLungo=g=>new Date(g+"T12:00").toLocaleDateString("it-IT",{weekday:"short",day:"numeric",month:"short"});
const TM={},presto=(k,f,ms)=>{if(!TM[k])TM[k]=setTimeout(()=>{TM[k]=0;f();},ms||250);};
/* confronto tra due numeri: la percentuale solo se il numero di prima è abbastanza grande da avere senso */
function var_(a,b){if(!b||b<10)return "";const d=Math.round((a-b)/b*100);return d?'<span class="'+(d>0?"su":"giu")+'">'+(d>0?"▲ +":"▼ −")+Math.abs(d)+'%</span>':'<span>= uguale</span>';}
/* righe con nome, numero e barra: L=[[nome, numero, "g" se verde, testo dopo il numero]] */
function righe(L,o){o=o||{};const mx=o.max||Math.max(1,...L.map(x=>+x[1]||0));
  return '<div class="rb'+(o.due?" due":"")+'">'+L.map(x=>x[1]===undefined?'<h4>'+x[0]+'</h4>':'<div'+(x[2]?' class="'+x[2]+'"':"")+'><span>'+x[0]+'</span><b>'+nf(x[1])+(x[3]!=null?'<small>'+x[3]+'</small>':"")+'</b><i><u style="width:'+(+x[1]?Math.max(2,x[1]/mx*100):0)+'%"></u></i></div>').join("")+'</div>';}
/* grafico a barre con il numero scritto su ogni barra. Se lo spazio è stretto va a capo su più righe, con la stessa scala.
   D=[{v:numero, l:etichetta, l2:seconda etichetta, t:testo quando si tocca, og:oggi, fu:futuro, fe:festivo}]
   o={h:altezza, f:come scrivere il numero, nota:testo sotto, media:linea della media, c:classe, nome:per chi non vede} */
const GRAF=new Set();
function graf(el,D,o){
  if(!el)return;o=o||{};const W=el.clientWidth||Math.min(innerWidth-60,900),f=o.f||nf,mx=Math.max(...D.map(d=>+d.v||0),0),tx=D.map(d=>d.fu?"":f(d.v));
  const k=JSON.stringify([D,o.nota,o.media,W,o.h,o.c]);if(el._k===k)return;const sel0=el._k&&el.querySelector(".sel"),i0=sel0&&el._n===D.length?+sel0.dataset.i:null;
  el._k=k;el._n=D.length;el._g=[D,o];GRAF.add(el);
  const mw=Math.max(o.mw||20,Math.max(1,...tx.map(t=>t.length))*6.7+3),R=Math.max(1,Math.ceil(D.length*mw/W-.001)),per=Math.ceil(D.length/R),H=o.h||120,h=R===1?H:R===2?Math.round(H*.72):Math.round(H*.6);
  const due=D.some(d=>d.l2);let s="";
  for(let r=0;r<R;r++)if(!r||!D.slice(r*per,(r+1)*per).every(d=>d.fu))s+='<div class="gfb" style="--n:'+per+';--h:'+h+'px">'+D.slice(r*per,(r+1)*per).map((d,j)=>{const i=r*per+j,v=+d.v||0;
    return '<div data-i="'+i+'" class="'+(d.fu?"fu":!v?"z":v===mx?"best":d.bs?"best":"")+(d.og?" og":"")+(d.fe?" fe":"")+'"><b>'+tx[i]+'</b><i style="--v:'+(mx?(v/mx).toFixed(4):0)+'"></i><span>'+(d.l==null?"":d.l)+(d.l2?'<small>'+d.l2+'</small>':"")+'</span></div>';}).join("")
    +(o.media&&mx?'<u style="bottom:calc(var(--lh) + '+((h-17)*Math.min(1,o.media/mx)).toFixed(1)+'px)"></u>':"")+'</div>';
  if(el._c==null)el._c=el.className;el.className=(el._c+" gf"+(due?" due":"")+(o.c?" "+o.c:"")).trim();
  el.innerHTML='<div class="gfs" role="group" tabindex="0" aria-label="'+esc(o.nome||"Grafico")+'">'+s+'</div><p class="gfd"></p>';
  const sel=i=>{el.querySelectorAll(".sel").forEach(x=>x.classList.remove("sel"));const p=el.querySelector(".gfd"),b=i==null?null:el.querySelector('[data-i="'+i+'"]');if(b)b.classList.add("sel");p.innerHTML=b&&D[i].t||o.nota||"";p.hidden=!p.innerHTML;};
  el.onpointerover=e=>{if(e.pointerType!=="mouse")return;const b=e.target.closest("[data-i]");if(b)sel(+b.dataset.i);};
  el.onpointerleave=e=>{if(e.pointerType==="mouse")sel(null);};
  el.onclick=e=>{const b=e.target.closest("[data-i]");if(b)sel(b.classList.contains("sel")&&e.pointerType!=="mouse"?null:+b.dataset.i);};
  el.onkeydown=e=>{const d=e.key==="ArrowRight"?1:e.key==="ArrowLeft"?-1:0;if(!d)return;e.preventDefault();const a=el.querySelector(".sel");sel(Math.max(0,Math.min(D.length-1,(a?+a.dataset.i:d>0?-1:D.length)+d)));};
  sel(i0);
}
/* se cambia la larghezza (telefono girato, finestra allargata) i grafici si rifanno */
function graficiRifai(){document.querySelectorAll("section.tab.on .kk").forEach(k=>{const b=k.parentNode;if(b._K&&b._w!==b.clientWidth)quadro(b,b._K);});GRAF.forEach(el=>{if(!el.isConnected)GRAF.delete(el);else if(el.offsetParent)graf(el,...el._g);});}
let GRW=innerWidth;addEventListener("resize",()=>{if(innerWidth===GRW)return;GRW=innerWidth;presto("graf",graficiRifai,200);});
/* riquadri con i numeri grandi: toccandone uno, il grafico sotto fa vedere quel numero giorno per giorno.
   K=[{k,ic,t:nome,v:numero,d:riga sotto,viva,fn:cosa fa se non ha un grafico,g:()=>[dati del grafico, opzioni, titolo]}] */
function quadro(box,K){
  if(!box.querySelector(".kk")){box.innerHTML='<div class="kk"></div><p class="kgt"></p><div class="kgg"></div>';box.querySelector(".kk").onclick=e=>{const b=e.target.closest("[data-k]");if(!b)return;const x=box._K.find(y=>y.k===b.dataset.k);if(x.fn)return x.fn();if(x.g){box._s=x.k;quadro(box,box._K);}};}
  box._K=K;if(!K.some(x=>x.k===box._s&&x.g))box._s=(K.find(x=>x.g)||{}).k;const kk=box.querySelector(".kk"),nuovi=kk.children.length!==K.length;if(nuovi)kk.innerHTML="";
  K.forEach((x,i)=>{const on=x.k===box._s,h='<span class="kt">'+ic(x.ic)+x.t+'</span><span class="kn">'+(typeof x.v==="number"?nf(x.v):x.v)+'</span><span class="kd">'+(x.d||"")+'</span>';let el=kk.children[i];
    if(!el){el=document.createElement("button");el.type="button";kk.appendChild(el);}
    const era=el.dataset.v;if(el._h!==h){el._h=h;el.innerHTML=h;}
    el.dataset.k=x.k;el.dataset.v=x.v;el.className="kx"+(x.viva?" viva":"")+(on?" on":"")+(x.g||x.fn?"":" ferma")+(!nuovi&&era!=null&&era!==String(x.v)?" flash":"");if(x.g)el.setAttribute("aria-pressed",on);});
  box._w=box.clientWidth;const y=K.find(x=>x.k===box._s);if(!y)return;const [D,o,t]=y.g(box.clientWidth||innerWidth);box.querySelector(".kgt").innerHTML=t;graf(box.querySelector(".kgg"),D,o);
}
/* elenchi lunghi: si disegna un pezzo alla volta, il resto arriva scorrendo (così il pannello resta veloce) */
function aPezzi(box,L,fa,passo){
  passo=passo||30;const gia=box._n||0;if(box._io)box._io.disconnect();box.textContent="";let n=0;
  const piu=document.createElement("div"),b=document.createElement("button");piu.className="altre";b.type="button";b.className="btn o";piu.appendChild(b);box.appendChild(piu);
  const io=box._io=new IntersectionObserver(es=>{if(es.some(e=>e.isIntersecting)&&n<L.length)mette(passo);},{rootMargin:"900px"});
  const mette=k=>{const fr=document.createDocumentFragment(),fine=Math.min(L.length,n+k);for(;n<fine;n++){const x=fa(L[n],n);if(typeof x==="string"){const t=document.createElement("template");t.innerHTML=x;fr.appendChild(t.content);}else fr.appendChild(x);}
    box.insertBefore(fr,piu);box._n=n;const r=L.length-n;piu.hidden=!r;b.textContent="Mostra altri "+Math.min(r,passo);io.unobserve(piu);if(r)io.observe(piu);};
  b.onclick=()=>mette(passo);mette(Math.max(passo,Math.min(gia,L.length)));
}
const scegli=(box,b)=>box.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));
const giorno=s=>s?new Date(s+"T12:00:00").toLocaleDateString("it-IT",{weekday:"short",day:"numeric",month:"short",year:"numeric"}):"";
/* descrizione di base quando l'organizzatore non l'ha scritta (la ricerca del mattino poi la sostituisce leggendo la locandina) */
const AUTO="Tutti i dettagli sono sulla locandina.";
function descrBase(p){
  const gg=s=>s?cap(iso(s).toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long"})):"";
  const dm=s=>iso(s).toLocaleDateString("it-IT",{day:"numeric",month:"long"});
  const q=p.e&&p.e!==p.s?"Dal "+dm(p.s)+" al "+dm(p.e):gg(p.s);
  const h=p.h?p.h[0].toLowerCase()+p.h.slice(1):"";
  const pr=p.p===0||p.p==="0"?(p.pt||"Ingresso gratuito"):p.p?"Ingresso "+String(p.p).replace(".",",")+" €"+(p.pt?" ("+p.pt+")":""):(p.pt||"");
  return [(p.n||"")+(p.z?" a "+p.z:"")+(p.l?", "+p.l:"")+".",[q,h].filter(Boolean).join(", ")+".",pr?pr+".":"",AUTO].filter(x=>x&&x!==".").join(" ").replace(/\.\./g,".");
}
/* scheda di revisione veloce: riassunto + Accetta / Modifica / Scarta; il modulo completo si apre con Modifica */
/* giorni precisi, quando l'evento non c'è tutti i giorni: «27, 29–30 dic · 2, 5–6 gen» */
const giorniP=p=>Array.isArray(p.r)&&p.r.length&&Array.isArray(p.r[0])?p.r:null;
function giorniS(r,lungo){const G=[],m=d=>d.toLocaleDateString("it-IT",{month:lungo?"long":"short"});
  for(const[a,b]of r){const x=iso(a),y=iso(b),k=m(y),t=a===b?""+x.getDate():m(x)===k?x.getDate()+"–"+y.getDate():x.getDate()+" "+m(x)+" – "+y.getDate(),u=G[G.length-1];if(u&&u.k===k)u.t.push(t);else G.push({k,t:[t]});}
  return G.map(g=>g.t.join(", ")+" "+g.k).join(" · ");}
const quandoS=p=>giorniP(p)?"Solo "+giorniS(p.r):giorno(p.s)+(p.e&&p.e!==p.s?" → "+giorno(p.e):"");
/* etichetta colorata: Oggi / Domani / In corso / giorno della settimana */
const quandoB=p=>{if(!p.s)return null;const o=new Date();o.setHours(0,0,0,0);const g=(giorniP(p)||[]).find(x=>iso(x[1])>=o)||[p.s,p.e||p.s],a=iso(g[0]),b=iso(g[1]),n=Math.round((a-o)/864e5);
  if(a<=o&&b>=o)return n<0?["In corso","og"]:["Oggi","og"];if(n===1)return["Domani","dm"];
  if(n>1&&n<7)return[a.toLocaleDateString("it-IT",{weekday:"long"}).replace(/^./,c=>c.toUpperCase())+" · tra "+n+" giorni",""];
  return n>0?["Tra "+n+" giorni",""]:null;};
function rev(p,o){
  const d=document.createElement("div");d.className="card rv";
  const qb=quandoB(p);
  d.innerHTML='<img class="pz" src="'+esc(o.mini||o.src)+'" data-f="'+esc(o.src)+'" onerror="fallback(this)" alt="Locandina" loading="lazy" decoding="async"><div>'
   +'<p class="ct">'+o.info+'</p>'
   +'<div class="sum">'+(qb?'<span class="qd '+qb[1]+'">'+esc(qb[0])+'</span>':'')+'<b class="tt">'+esc(p.n||"(senza nome)")+'</b><span class="ql">📅 '+esc(quandoS(p))+(p.h?' · '+esc(p.h):'')+'</span><span>📍 '+esc([p.l,p.z].filter((v,i,a)=>v&&a.indexOf(v)===i).join(", "))+'</span>'
   +(p.pt||p.p===0?'<span>🎟️ '+esc(p.p===0&&!p.pt?"Gratis":p.pt)+'</span>':'')
   +'<span class="cat">'+esc(p.c||"")+'</span>'+(p.x?'<p class="xx">'+esc(p.x)+'</p>':'')+'</div></div>'
   +'<div class="acts big"><button class="btn ok" type="button" data-a>✓ '+o.si+'</button><button class="btn o" type="button" data-m>✏️ Modifica</button><button class="btn r" type="button" data-r>✕ '+o.no+'</button></div>'
   +'<form hidden></form><p class="err"></p>';
  // il modulo si crea solo quando serve (con cento schede in elenco farebbe rallentare il telefono)
  const f=d.querySelector("form"),err=d.querySelector(".err"),dati=()=>{if(!f.elements.length)f.innerHTML=campi(p)+'<div class="acts"><button class="btn ok" type="submit">✓ Salva le modifiche e pubblica</button></div>';return leggi(f);};
  d.querySelector(".pz").onclick=()=>apriLB(o.src);
  const xx=d.querySelector(".xx");if(xx)xx.onclick=()=>xx.classList.toggle("tutto");
  const via=()=>{d.classList.add("via");setTimeout(()=>d.remove(),250);};
  const fai=async(corpo,dopo)=>{d.querySelectorAll("button").forEach(x=>x.disabled=true);err.textContent="";
    try{await api("POST",corpo);via();o.tolta();dopo&&dopo();}catch(e){err.textContent=e.message;d.querySelectorAll("button").forEach(x=>x.disabled=false);}};
  const si=()=>fai(o.corpoSi(dati()),()=>{toast("Pubblicato ✓");setTimeout(carica,300);});
  d.querySelector("[data-a]").onclick=si;
  f.onsubmit=e=>{e.preventDefault();si();};
  d.querySelector("[data-m]").onclick=()=>{dati();f.hidden=!f.hidden;};
  d.querySelector("[data-r]").onclick=()=>{if(o.conferma&&!confirm(o.conferma))return;fai(o.corpoNo,o.dopoNo);};
  d._accetta=()=>api("POST",o.corpoSi(dati()));
  return d;
}
function scheda(p0){
  let p=p0;if(!String(p.x||"").trim())p=Object.assign({},p,{x:descrBase(p)});
  const d=rev(p,{src:"/api/locandina/"+encodeURIComponent(p.id),mini:p.mini?"/api/locandina/"+encodeURIComponent(p.id)+"?min=1":"",si:"Approva",no:"Rifiuta",
    info:'📥 Inviato da <b>'+esc(p.contatto)+'</b> · '+esc(new Date(p.creato).toLocaleString("it-IT",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})),
    corpoSi:ev=>({azione:"approva",id:p.id,evento:ev}),corpoNo:{azione:"rifiuta",id:p.id},conferma:"Rifiutare e cancellare “"+p.n+"”?",
    tolta:()=>{PROPL=PROPL.filter(x=>x.id!==p0.id);NPROP=PROPL.length;propSegna();avvChiudi(p0.id);},dopoNo:()=>toast("Proposta rifiutata")});
  d.dataset.id=p0.id;return d;
}
function schedaC(p){
  return rev(p,{src:"/locandine/"+encodeURIComponent(p.im)+".webp",mini:"/locandine/min/"+encodeURIComponent(p.im)+".webp",si:"Accetta",no:"Scarta",
    info:'🔎 Dalla ricerca'+(p.fonte?' · <a style="white-space:nowrap" href="'+esc(p.fonte)+'" target="_blank" rel="noopener">vedi la fonte</a>':''),
    corpoSi:ev=>({azione:"accetta",id:p.im,evento:ev}),corpoNo:{azione:"scarta",id:p.im},
    tolta:()=>{CANDL=CANDL.filter(x=>x.im!==p.im);NCAND=CANDL.length;propSegna();},
    dopoNo:()=>toast("Scartato: “"+p.n+"”",async()=>{await api("POST",{azione:"annulla",id:p.im});await carica();})});
}
function propVuote(){$("tp").textContent="In attesa ("+PROPL.length+")";if(!PROPL.length)$("prop").innerHTML='<p class="vuoto">Nessuna proposta in attesa.</p>';}
function candVuoti(){$("tcand").textContent="Trovati dalla ricerca del mattino ("+NCAND+")";if(!NCAND)$("cand").innerHTML='<p class="vuoto">Nessun evento da controllare.</p>';$("accTutti").hidden=NCAND<2;$("accTutti").textContent="Accetta tutti ("+NCAND+")";}
/* le schede si ridisegnano solo se l'elenco è cambiato davvero */
const propChiave=()=>JSON.stringify([PROPL,CANDL]);
function propSegna(){propVuote();candVuoti();badge();SPORCO.add("home");$("prop")._k=propChiave();}
function proposte(){const k=propChiave();if($("prop")._k===k)return;$("prop")._k=k;$("prop").textContent="";PROPL.forEach(p=>$("prop").appendChild(scheda(p)));aPezzi($("cand"),CANDL,schedaC,20);propVuote();candVuoti();}
function apriLB(src){const L=$("lb");L.querySelector("img").src=src;L.showModal();}
let TT=0;function toast(t,undo,ms){$("toastt").textContent=t;$("toastu").hidden=!undo;$("toastu").onclick=async()=>{$("toast").classList.remove("on");try{await undo();}catch(e){ko(e);}};$("toast").classList.add("on");clearTimeout(TT);TT=setTimeout(()=>$("toast").classList.remove("on"),ms||(undo?6000:2600));}
const leggi=f=>{const E=f.elements,ev={};["n","s","e","h","z","c","l","p","pt","x"].forEach(k=>ev[k]=E[k].value.trim());ev.p=ev.p.replace(",",".");ev.top=E.top.checked;return ev;};
function campi(p){
  return '<label>Nome<input name="n" value="'+esc(p.n)+'"></label>'
   +'<div class="two"><label>Primo giorno<input type="date" name="s" value="'+esc(p.s)+'"></label><label>Ultimo giorno<input type="date" name="e" value="'+esc(p.e)+'"></label></div>'
   +(giorniP(p)?'<p class="leg" style="margin-bottom:12px">📅 Sul sito compare solo nei giorni giusti: <b>'+esc(giorniS(p.r))+'</b>. Se cambi le date qui sopra, valgono tutte quelle dal primo all’ultimo giorno.</p>':'')
   +'<label>Orari<input name="h" value="'+esc(p.h)+'"></label>'
   +'<div class="two"><label>Paese<input name="z" value="'+esc(p.z)+'"></label><label>Categoria<select name="c">'+CAT.map(c=>'<option'+(c===p.c?" selected":"")+'>'+c+'</option>').join("")+'</select></label></div>'
   +'<label>Luogo<input name="l" value="'+esc(p.l)+'"></label>'
   +'<div class="two"><label>Prezzo € <small>(0 = gratis, vuoto = non noto)</small><input name="p" inputmode="decimal" value="'+esc(p.p??"")+'"></label><label>Note prezzo<input name="pt" value="'+esc(p.pt)+'"></label></div>'
   +'<label>Descrizione<textarea name="x">'+esc(p.x)+'</textarea></label>'
   +'<label class="chk"><input type="checkbox" name="top"'+(p.top?" checked":"")+'> In evidenza (in cima, per gli sponsor)</label>';
}
/* ---- date e testi ---- */
const iso=s=>{const[y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d);};
const OGGI=new Date();OGGI.setHours(0,0,0,0);
const dopo=n=>{const d=new Date(OGGI);d.setDate(d.getDate()+n);return d;};
const per=e=>e.r?e.r.map(([a,b])=>[iso(a),iso(b)]):[[iso(e.s),iso(e.e||e.s)]];
const tocca=(e,a,b)=>per(e).some(([x,y])=>x<=b&&y>=a);
const dow=OGGI.getDay(),WE=[dow===0||dow===6?OGGI:dopo(5-dow),dow===0?OGGI:dopo((7-dow)%7)];
const gl=d=>d.toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long"});
const cap=s=>s?s[0].toUpperCase()+s.slice(1):s;
const quando=e=>giorniP(e)?giorniS(e.r,1):e.e&&e.e!==e.s?"Dal "+gl(iso(e.s))+" al "+gl(iso(e.e)):cap(gl(iso(e.s)));
const prezzo=e=>e.p>0?e.p+" €"+(e.pt?" · "+e.pt:""):e.p===0?(e.pt||"Ingresso gratuito"):(e.pt||"");
const tag=s=>"#"+s.normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^A-Za-z0-9]/g,"").toLowerCase();
const CATTAG={"Sagre":"#sagre #sagreirpinia","Concerti":"#concerti #musicalive","DJ set":"#djset #nightlife","Serate e feste":"#serate #party","Natale e mercatini":"#natale #mercatinidinatale","Tradizioni e cultura":"#tradizioni #cultura"};
const tags=(zs,cs)=>[...new Set(["#serateirpinia","#irpinia","#avellino",...zs.map(tag),"#eventiirpinia","#cosafarestasera",...cs.flatMap(c=>(CATTAG[c]||"").split(" ")).filter(Boolean)])].slice(0,15).join(" ");
const img=e=>e.src||"/locandine/"+e.im+".webp";
const linkEv=e=>location.origin+"/?e="+encodeURIComponent(e.im);
function didascalia(e){
  const pr=prezzo(e);
  return ["✨ "+e.n,"📅 "+quando(e)+(e.h?" · "+e.h:""),"📍 "+e.l+", "+e.z,pr?"🎟 "+pr:"","",e.x||"","","👉 Locandina, orari e navigatore su serateirpinia.it (link in bio)","",tags([e.z],[e.c])]
    .join("\n").replace(/\n{3,}/g,"\n\n").trim();
}
function didascaliaGiorno(q){
  const[a,b]=q==="stasera"?[OGGI,OGGI]:q==="domani"?[dopo(1),dopo(1)]:WE;
  const L=vivi().filter(e=>tocca(e,a,b)).sort((x,y)=>(y.top?1:0)-(x.top?1:0)||(x.s<y.s?-1:1));
  const dt=d=>d.toLocaleDateString("it-IT",{weekday:"short",day:"numeric",month:"long"});
  const tit=q==="stasera"?"🌙 Cosa fare stasera in Irpinia · "+gl(OGGI):q==="domani"?"📅 Domani in Irpinia · "+gl(dopo(1)):"🎉 Il weekend in Irpinia · "+dt(a)+(+a===+b?"":" – "+dt(b));
  if(!L.length)return tit+"\n\nAncora nessun evento in calendario: hai una serata da segnalare? Scrivici in DM!";
  const righe=L.map(e=>"📍 "+e.z+" – "+e.n+(e.h&&e.h.length<=40?" ("+e.h+")":""));
  return tit+"\n\n"+righe.join("\n")+"\n\nLocandine, orari e navigatore 👉 serateirpinia.it/"+(q==="weekend"?"weekend":"stasera")+" (link in bio)\nHai un evento? Scrivici in DM, pubblicarlo è gratis!\n\n"+tags([...new Set(L.map(e=>e.z))].slice(0,5),[...new Set(L.map(e=>e.c))].slice(0,2));
}
const copia=async(t,b)=>{try{await navigator.clipboard.writeText(t);if(b&&!b._c){const v=b.innerHTML;b._c=1;b.textContent="Copiato ✓";setTimeout(()=>{b.innerHTML=v;b._c=0;},1500);}}catch(_){prompt("Copia il testo:",t);}};

/* ---- stato ---- */
let TUTTI=[],RIT={fissati:{},nascosti:[],modifiche:{},tolti:[]},STAT={},FILTRO="",GIORNO=null;
const nascosto=e=>RIT.nascosti.includes(e.im);
const tolto=e=>!e.kv&&(RIT.tolti||[]).includes(e.im);
const fissoFino=e=>RIT.fissati[e.im]&&iso(RIT.fissati[e.im])>=OGGI?RIT.fissati[e.im]:"";
const vivi=()=>TUTTI.filter(e=>!nascosto(e)).map(e=>fissoFino(e)?Object.assign({},e,{top:1}):e);
const giornoBreve=s=>iso(s).toLocaleDateString("it-IT",{day:"numeric",month:"short"});
const leggiData=t=>{t=(t||"").trim();let m=t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);if(m)return m[1]+"-"+m[2].padStart(2,"0")+"-"+m[3].padStart(2,"0");
  m=t.match(/^(\d{1,2})[\/.\-](\d{1,2})(?:[\/.\-](\d{2,4}))?$/);if(!m)return"";const y=m[3]?(m[3].length===2?"20"+m[3]:m[3]):String(OGGI.getFullYear());return y+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0");};
let NPROP=0,RIC=null,NCAND=0,PROPL=[],CANDL=[],IG=null,IGM=null;
const SOMMA=S=>{const t={ap:0,nav:0,shr:0,sv:0,dl:0,cal:0,ig:0,vt:0};Object.values(S).forEach(c=>{t.ap+=(c.v||0)+(c.pg||0);t.vt+=c.vt||0;t.nav+=c.nav||0;t.shr+=c.shr||0;t.sv+=c.sv||0;t.dl+=c.dl||0;t.cal+=c.cal||0;t.ig+=c.ig||0;});return t;};
let BASE=null; // totali all'apertura del pannello, per il "+N"

/* ===== sezioni: si disegna solo quella aperta; le altre si segnano «da rifare» e si disegnano quando le apri ===== */
let SEZ="home";const SPORCO=new Set();
const DIS={
  home(){oggiRender();fare();meseHome();panoramica();stasera();tops();giorni();bannerHome();ricercaHome();diarioNumeri();diarioRender();},
  mese(){carJS("/admin-mese.js?v=1").then(()=>meseApri()).catch(()=>{$("mese").innerHTML='<p class="vuoto">Non riesco a caricare questa parte. Controlla la connessione e riprova.</p>';SPORCO.add("mese");});},
  stat(){statistiche();},prop(){proposte();},eventi(){giorni();lista();},nuovo(){},rep(){report();},rub(){rubrica();},ban(){banner();},
  noti(){ntRender();},social(){igBox();capAgg();},ric(){ricerca();},link(){}
};
function rifai(...S){(S.length?S:Object.keys(DIS)).forEach(s=>{if(s===SEZ&&!$("app").hidden)DIS[s]();else SPORCO.add(s);});}
const CARJS={};function carJS(u){return CARJS[u]||(CARJS[u]=new Promise((si,no)=>{const s=document.createElement("script");s.src=u;s.onload=si;s.onerror=()=>{delete CARJS[u];s.remove();no(new Error("rete"));};document.head.appendChild(s);}));}
function vai(t){
  if(t==="altro"){$("sheet").classList.add("on");return;}
  if(!DIS[t])t="home";
  $("sheet").classList.remove("on");SEZ=t;
  const prin=["home","prop","eventi","nuovo"].includes(t)?t:"altro";
  document.querySelectorAll("#tabs button").forEach(b=>{b.classList.toggle("on",b.dataset.t===t);b.dataset.t===t?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current");});
  document.querySelectorAll("#bnav button").forEach(b=>b.classList.toggle("on",b.dataset.t===prin));
  document.querySelectorAll("#sheet [data-t]").forEach(b=>b.classList.toggle("on",b.dataset.t===t));
  document.querySelectorAll("section.tab").forEach(x=>x.classList.toggle("on",x.dataset.t===t));
  localStorage.setItem("si_tab",t);titolo();
  if(t==="mese"||(SPORCO.has(t)&&!formAperto(t))){SPORCO.delete(t);DIS[t]();}else graficiRifai();
  if(t==="noti"){ntCarica();ntEvSel();}
  window.scrollTo({top:0});
}
/* titolo in alto, con il riassunto della sezione */
function titolo(){
  const h=new Date().getHours(),n=repDaInviare(),V=TUTTI.filter(e=>!tolto(e)),st=vivi().filter(e=>tocca(e,OGGI,OGGI)).length,u=RIC&&RIC.rapporti&&RIC.rapporti[0];
  const T={home:[h<5?"Buonanotte":h<13?"Buongiorno":h<18?"Buon pomeriggio":"Buonasera",cap(new Date().toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long"}))+" · "+pl(st,"evento stasera","eventi stasera")],
    mese:["Il mese",window.meseSott?cap(meseSott()):"Tutti i numeri, mese per mese"],stat:["Statistiche",pl(Object.keys(STAT).length,"locandina","locandine")+" · "+pl(Object.values(STAT).reduce((a,c)=>a+repTot(c),0),"interazione","interazioni")],
    prop:["Proposte",NPROP+NCAND?pl(NPROP,"inviata","inviate")+" dagli organizzatori · "+pl(NCAND,"trovata","trovate")+" dalla ricerca":"Tutto controllato"],
    eventi:["Eventi",pl(V.length,"evento","eventi")+" sul sito · "+st+" stasera"],nuovo:["Aggiungi locandine","Il pannello le legge da solo"],
    rep:["Report",n?nf(n)+" da mandare agli organizzatori":"Tutti inviati"],rub:["Contatti",RUB.length?pl(RUB.length,"organizzatore","organizzatori"):"Gli organizzatori che ti hanno scritto"],
    ban:["Banner sponsor",["vetrina","lista"].filter(s=>BCONF[s]&&BCONF[s].on&&BCONF[s].nome).length+" attivi su 2 spazi"],noti:["Notifiche e app",NT?pl(NT.app.tot,"persona con l’app","persone con l’app")+" · "+nf(NT.iscritti)+" con le notifiche":"Chi ha l’app e chi riceve le notifiche"],
    social:["Social","Instagram, storie e didascalie"],ric:["Ricerca del mattino",u?"Ultima: "+gl(iso(u.data)):"Ogni mattina alle 7:37"],link:["Link utili","Pagine del sito e strumenti"]}[SEZ];
  if($("tit").textContent!==T[0])$("tit").textContent=T[0];if($("sott").textContent!==T[1])$("sott").textContent=T[1];
}
/* numeretti rossi e verdi nei menu */
function badge(){
  const p=NPROP+NCAND,r=repDaInviare(),n=ricNovita(),m=v=>v>99?"99+":v||"";
  [["bdp",p],["bbdp",p],["bdrep",r],["sbdrep",r],["bdr",n],["sbdr",n],["bbdrep",r||n]].forEach(([i,v])=>$(i).textContent=m(v));$("bbdrep").classList.toggle("v",!r);
  document.title=(NPROP?"("+NPROP+") ":"")+"Serate Irpinia: pannello";titolo();avvNumero();
}
$("tabs").querySelectorAll("button").forEach(b=>b.onclick=()=>{if(b.dataset.t==="eventi"&&GIORNO!==null){GIORNO=null;rifai("eventi");}vai(b.dataset.t);});
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-vai]");if(!b||b.closest(".home.ed"))return;e.preventDefault();if(b.dataset.g!=null){GIORNO=+b.dataset.g;SPORCO.add("eventi");}vai(b.dataset.vai);});
/* apre Eventi già filtrato su un nome */
function cercaEvento(n){$("cerca").value=n;GIORNO=null;FILTRO="";$("filtri").querySelectorAll("button").forEach(b=>b.classList.toggle("on",!b.dataset.f));SPORCO.add("eventi");vai("eventi");}
document.querySelectorAll("#bnav button,#sheet button[data-t]").forEach(b=>b.onclick=()=>vai(b.dataset.t));
$("sheet").onclick=e=>{if(e.target===$("sheet"))$("sheet").classList.remove("on");};
addEventListener("scroll",()=>$("top").classList.toggle("sco",scrollY>6),{passive:true});

/* ===== HOME ===== */
/* giorni degli ultimi n, anche quelli senza visite */
function ultimiGiorni(P,n){const G={};(P.giorni||[]).forEach(d=>G[d.g]=d);return [...Array(n)].map((_,i)=>gRoma(n-1-i)).map(g=>G[g]||{g,visite:0,persone:0,pagine:0,azioni:0});}
/* barre dei giorni: numero del giorno e nome sotto; i giorni prima dell'inizio del conteggio non entrano nella media */
function barreGiorni(L,k,uno,tanti,dal){
  const oggi=gRoma(),D=L.map(d=>{const x=new Date(d.g+"T12:00"),w=x.getDay();return {v:+d[k]||0,l:x.getDate(),l2:x.toLocaleDateString("it-IT",{weekday:"short"}),og:d.g===oggi,fu:d.g>oggi||(dal&&d.g<dal),fe:w===0||w===6,t:"<b>"+cap(gLungo(d.g))+"</b>: "+(dal&&d.g<dal?"il conteggio non era ancora attivo":pl(d[k],uno,tanti)+(d.g===oggi?" fino a ora":""))};});
  const I=L.filter(d=>d.g<oggi&&(!dal||d.g>=dal)),m=I.length>1?I.reduce((a,d)=>a+(+d[k]||0),0)/I.length:0,b=L.slice().sort((x,y)=>(+y[k]||0)-(+x[k]||0))[0];
  return [D,{media:m,nome:tanti+" giorno per giorno",nota:(m?'<span class="med">media '+nf(m>=20?Math.round(m):m)+' al giorno</span>':"")+(b&&+b[k]?(m?" · ":"")+'giorno migliore <b>'+gLungo(b.g)+'</b> ('+nf(b[k])+')':"")}];
}
function oggiRender(){
  const P=DRI&&DRI.periodi;if(!P)return;const O=P.ore||{},h=O.ora,M={};(O.ieri||[]).forEach(x=>M[x.h]=x);
  // ieri fino a quest'ora: le ore intere più la parte di ora già passata
  const ieri=k=>{let s=0;for(let i=0;i<h;i++)s+=+(M[i]||{})[k]||0;return Math.round(s+(+(M[h]||{})[k]||0)*new Date().getMinutes()/60);};
  const cf=k=>{const y=ieri(k),v=var_(P.oggi[k],y);return (v?v+"<br>":"")+"ieri a quest’ora <b>"+nf(y)+"</b>";},dal=P.tot&&P.tot.dal;
  const g=(k,uno,tanti,t)=>w=>{const n=w<620?14:30,[D,o]=barreGiorni(ultimiGiorni(P,n),k,uno,tanti,dal);return [D,o,t+", ultimi "+n+" giorni"];};
  const at=NT?NT.app.tot:(P.modi&&P.modi.appTot||{}).n||0;
  $("oggin").textContent=new Date().toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long"});
  quadro($("oggi"),[
    {k:"persone",ic:"utenti",t:"Persone",v:P.oggi.persone,d:"ieri <b>"+nf(P.ieri.persone)+"</b> in tutto il giorno",g:g("persone","persona","persone","Persone diverse")},
    {k:"visite",ic:"occhio",t:"Visite",v:P.oggi.visite,d:cf("visite"),g:g("visite","visita","visite","Visite")},
    {k:"pagine",ic:"rep",t:"Pagine viste",v:P.oggi.pagine,d:cf("pagine"),g:g("pagine","pagina","pagine","Pagine viste")},
    {k:"azioni",ic:"tocco",t:"Azioni",v:P.oggi.azioni,d:cf("azioni"),g:g("azioni","azione","azioni","Azioni")},
    {k:"app",ic:"app",t:"Hanno l’app",v:at,d:NT?'<span class="'+(NT.app.oggi?"su":"")+'">+'+nf(NT.app.oggi)+"</span> oggi<br><b>"+nf(NT.iscritti)+"</b> con le notifiche":"",
      g:NT?w=>{const n=w<620?14:30,G={};(NT.appGiorni||[]).forEach(r=>G[r.g]=r.n);const [D,o]=barreGiorni([...Array(n)].map((_,i)=>gRoma(n-1-i)).map(x=>({g:x,n:G[x]||0})),"n","persona nuova","persone nuove",NT.app.dal);return [D,o,"Persone nuove con l’app, ultimi "+n+" giorni"];}:null},
    {k:"online",ic:"live",t:"Online ora",v:DRI.online||0,viva:!!DRI.online,d:"negli ultimi 5 minuti<br>tocca per vedere cosa fanno",fn:()=>document.querySelector('.home [data-p="feed"]').scrollIntoView({behavior:"smooth",block:"start"})}
  ]);
}
/* il mese in breve (il resto è nella sezione «Il mese») */
const MESI=["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
function meseHome(){
  const P=DRI&&DRI.periodi;if(!P)return;const oggi=gRoma(),[a,m,g]=oggi.split("-").map(Number),n=new Date(a,m,0).getDate(),L=(P.giorni||[]).filter(d=>d.g.slice(0,7)===oggi.slice(0,7)),I=L.filter(d=>d.g<oggi);
  const med=I.length?I.reduce((s,d)=>s+d.visite,0)/I.length:0,best=L.slice().sort((x,y)=>y.visite-x.visite)[0],st=I.length>2?Math.round(P.mese.visite+med*(n-g)+Math.max(0,med-(P.oggi.visite||0))):0;
  const M=P.mesePrima&&P.mesePrima.visite?P.mesePrima:null,mp=MESI[(m+10)%12],dal=P.tot&&P.tot.dal&&P.tot.dal.slice(0,7)===oggi.slice(0,7)&&P.tot.dal.slice(8)!=="01"?P.tot.dal:"";
  $("mesen").textContent=cap(MESI[m-1])+" "+a;
  $("meseH").innerHTML='<div class="mh0">'+[["persone","persone"],["visite","visite"],["pagine","pagine viste"],["azioni","azioni"]].map(([k,t])=>'<div><b>'+nf(P.mese[k])+'</b><span>'+t+(M?'<br>'+mp+': '+nf(M[k]):'')+'</span></div>').join("")+'</div>'
    +'<div class="avz" role="img" aria-label="'+g+' giorni su '+n+'"><i style="width:'+g/n*100+'%"></i></div><p class="leg" style="margin-bottom:12px">Giorno '+g+' di '+n+(dal?' · il conteggio è partito il '+fmtG(dal):'')+'</p>'
    +'<ul class="lst">'+(best&&best.visite?'<li><span>🏆</span><div>Giorno migliore: <b>'+gLungo(best.g)+'</b>, '+pl(best.visite,"visita","visite")+'</div></li>':'')
    +(med?'<li><span>📅</span><div>In media <b>'+nf(med>=20?Math.round(med):med)+' visite</b> al giorno</div></li>':'')
    +(st&&g<n?'<li><span>🔭</span><div>Di questo passo il mese chiude a circa <b>'+nf(st)+' visite</b> (stima)</div></li>':'')
    +(P.nuovi30?'<li><span>✨</span><div><b>'+pl(P.nuovi30,"persona nuova","persone nuove")+'</b> negli ultimi 30 giorni</div></li>':'')+'</ul>';
}
/* totali da sempre: locandine, sito, Instagram */
function panoramica(){
  const V=vivi(),n=(a,b)=>V.filter(e=>tocca(e,a,b)).length,T=SOMMA(STAT);if(!BASE)BASE=T;
  const G=[["Locandine, da sempre",[["ap",T.ap,"👀 aperture"],["vt",T.vt,"🏠 viste in vetrina"],["nav",T.nav,"📍 “Portami lì”"],["shr",T.shr,"📤 condivisioni"],["sv",T.sv,"♥ salvati"],["cal",T.cal,"📅 in calendario"],["dl",T.dl,"⬇️ scaricate"],["ig",T.ig,"📸 Instagram aperti"]]],
    ["Sul sito",[["ev",V.length,"eventi pubblicati"],["og",n(OGGI,OGGI),"stasera"],["we",n(WE[0],WE[1]),"questo weekend"],["p",NPROP+NCAND,"da controllare"]]],
    ["Instagram",[["fo",IGM&&IGM.follower,"follower"],["vi",IGM&&IGM.views,"visualizzazioni in 30 giorni"]].filter(x=>x[1]!=null)]].filter(x=>x[1].length);
  const box=$("pano"),chiave=G.map(g=>g[1].map(x=>x[0])).join();
  if(box.dataset.c!==chiave){box.dataset.c=chiave;box.innerHTML=G.map(([t,L])=>'<div><h4>'+t+'</h4><div class="kpr">'+L.map(([k])=>'<div class="kp" data-n="'+k+'"></div>').join("")+'</div></div>').join("");
    const p=box.querySelector('[data-n="p"]');p.setAttribute("role","button");p.tabIndex=0;p.onclick=()=>vai("prop");}
  G.forEach(g=>g[1].forEach(([k,v,t])=>{const el=box.querySelector('[data-n="'+k+'"]'),d=T[k]!=null&&BASE[k]!=null?T[k]-BASE[k]:0,s=v+"|"+d;if(el.dataset.v===s)return;const prima=el.dataset.v;el.dataset.v=s;
    el.innerHTML="<b>"+nf(v)+"</b><span>"+t+"</span>"+(d>0?"<em>+"+nf(d)+" ora</em>":"");if(prima!=null){el.classList.remove("flash");void el.offsetWidth;el.classList.add("flash");}}));
}
function fare(){
  const V=vivi(),L=[],add=(c,e,t,sub,fn)=>L.push({c,e,t,sub,fn});
  if(NPROP)add("r","📥",NPROP===1?"1 proposta da approvare":NPROP+" proposte da approvare","Eventi inviati dagli organizzatori",()=>vai("prop"));
  if(NCAND)add("r","🔎",NCAND===1?"1 evento trovato dalla ricerca":NCAND+" eventi trovati dalla ricerca","Accetta quelli giusti, scarta gli altri",()=>{vai("prop");$("tcand").scrollIntoView({behavior:"smooth"});});
  const vuoti=[];for(let i=0;i<7;i++){const d=dopo(i);if(!V.some(e=>tocca(e,d,d)))vuoti.push(i===0?"oggi":d.toLocaleDateString("it-IT",{weekday:"short",day:"numeric"}));}
  if(vuoti.length)add("y","📭","Giorni senza eventi: "+vuoti.join(", "),"Cerca o aggiungi una locandina per quei giorni",()=>vai("nuovo"));
  Object.entries(RIT.fissati||{}).forEach(([im,tf])=>{const g=Math.round((iso(tf)-OGGI)/864e5);if(g>=0&&g<=2){const e=NOMI[im];add("y","📌","Il fisso di “"+(e?e.n:im)+"” scade "+(g===0?"oggi":g===1?"domani":"dopodomani"),"Se lo sponsor rinnova, premi Fissa in Eventi",()=>cercaEvento(e?e.n:""));}});
  if(RIC&&RIC.sospesi&&RIC.sospesi.length)add("y","⏳",RIC.sospesi.length===1?"1 evento in sospeso":RIC.sospesi.length+" eventi in sospeso",RIC.sospesi.map(x=>x.n).join(", "),()=>vai("ric"));
  const ult=RIC&&RIC.rapporti&&RIC.rapporti[0],oggiS=gRoma();
  if(ult&&ult.data===oggiS){const a=(ult.aggiunti||[]).length+(ult.proposti||[]).length,u=(ult.aggiornati||[]).length,t=(ult.tolti||[]).length;add("k","🤖",a+u+t?"Ricerca di stamattina: "+a+" nuovi, "+u+" aggiornati"+(t?", "+t+" tolti":""):"La ricerca di stamattina non ha trovato novità","Tocca per vedere i dettagli",()=>vai("ric"));}
  else if(new Date().getHours()>=9)add("y","🤖","Nessun rapporto della ricerca di stamattina","Controlla la notifica nell’app Claude",()=>vai("ric"));
  {const n=repDaInviare();if(n)add("y","📨",n===1?"1 report da mandare":nf(n)+" report da mandare","Eventi finiti: mandali a chi li ha organizzati",()=>vai("rep"));}
  const st=V.filter(e=>tocca(e,OGGI,OGGI)).length;
  add("k","📱","Pubblica la storia di stasera",pl(st,"evento","eventi")+": è già pronta da scaricare",()=>window.open("/storia.html","_blank"));
  $("fare").innerHTML="";
  L.forEach(x=>{const b=document.createElement("button");b.type="button";b.className="todo "+x.c;b.innerHTML='<span class="e">'+x.e+'</span><div><b>'+esc(x.t)+'</b><span>'+esc(x.sub)+'</span></div>'+ic("dx");b.onclick=x.fn;$("fare").appendChild(b);});
}
const mini=e=>{const s=e.src;if(!s)return"/locandine/min/"+e.im+".webp";const m=s.match(/^\/locandine\/([a-z0-9]+)\.webp$/);if(m)return"/locandine/min/"+m[1]+".webp";return e.mini&&s.startsWith("/api/locandina/")?s+"?min=1":s;};
const fallback=el=>{el.onerror=null;el.src=el.dataset.f;};
/* nome e foto di una locandina, anche se l'evento è finito */
let ARCHM={};const chiE=im=>NOMI[im]||ARCHM[im]||{im,n:im,manca:1};
const fotina=e=>{const s=e.manca?"":ARCHM[e.im]&&!NOMI[e.im]?(e.src?(e.src.startsWith("/api/")?e.src+(e.src.includes("?")?"&":"?")+"min=1":e.src):""):mini(e);return s?'<img src="'+esc(s)+'" data-f="'+esc(e.src||img(e))+'" onerror="fallback(this)" alt="" loading="lazy" decoding="async">':'<span class="ni">🎟️</span>';};
function stasera(){
  const L=vivi().filter(e=>tocca(e,OGGI,OGGI)).sort((a,b)=>(b.top?1:0)-(a.top?1:0));
  $("seran").textContent=L.length?pl(L.length,"evento","eventi"):"";
  $("sera").innerHTML=L.length?L.map(e=>'<a href="'+esc(linkEv(e))+'" target="_blank" rel="noopener"><img src="'+esc(mini(e))+'" data-f="'+esc(img(e))+'" onerror="fallback(this)" alt="" loading="lazy" decoding="async">'+esc(e.n)+'<br><small>'+esc(e.z)+'</small></a>').join(""):'<p class="leg">Nessun evento stasera.</p>';
}
function tops(){
  const T=(RIT.tolti||[]),R=Object.entries(STAT).filter(([im])=>NOMI[im]&&!T.includes(im)).map(([im,c])=>({e:NOMI[im],ap:(c.v||0)+(c.pg||0),vt:c.vt||0})).map(r=>(r.v=r.ap+r.vt,r)).sort((a,b)=>b.v-a.v);
  $("topsn").textContent=R.length?"tra le "+nf(R.length)+" sul sito":"";
  if(!R.length){$("tops").innerHTML='<p class="leg">Ancora nessun dato.</p>';return;}
  const mx=R[0].v||1,sc=$("tops").scrollTop;
  $("tops").innerHTML=R.slice(0,30).map((r,i)=>'<div class="rg"><span class="n0">'+(i+1)+'</span><img src="'+esc(mini(r.e))+'" data-f="'+esc(img(r.e))+'" onerror="fallback(this)" alt="" loading="lazy" decoding="async"><div style="min-width:0"><div class="nm">'+esc(r.e.n)+'</div><div class="ns">👀 '+nf(r.ap)+' aperture · 🏠 '+nf(r.vt)+' in vetrina</div><div class="bar"><i style="width:'+Math.max(4,r.v/mx*100)+'%"></i></div></div><span class="v">'+nf(r.v)+'</span></div>').join("");$("tops").scrollTop=sc;
}
/* ===== il pannello si aggiorna da solo: numeri in diretta, senza premere niente ===== */
const hhmm=t=>new Date(t).toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit"});
/* spazi che non vanno a capo: il numero resta attaccato alla sua parola */
const miniNum=c=>["👀 "+nf((c.v||0)+(c.pg||0))+" aperture","🏠 "+nf(c.vt)+" in vetrina","📍 "+nf(c.nav)+" Portami lì","📤 "+nf(c.shr)+" condivisi","♥ "+nf(c.sv)+" salvati","⬇️ "+nf(c.dl)+" scaricate"].map(x=>x.replace(/ /g,"\u00a0")).join("\u2002 ");
function aggiornaMini(){document.querySelectorAll("#tutti .mini[data-im]").forEach(m=>{const t=miniNum(STAT[m.dataset.im]||{});if(m.textContent!==t)m.textContent=t;});}
/* sono cambiati i numeri delle locandine: si aggiorna solo quello che si vede */
function statNuovi(){presto("stat",()=>{
  localStorage.setItem("si_snap",JSON.stringify(STAT));localStorage.setItem("si_snapt",Date.now());
  if(SEZ==="home"){panoramica();tops();}else SPORCO.add("home");
  if(SEZ==="eventi")aggiornaMini();else SPORCO.add("eventi");
  if(SEZ==="stat")statistiche(true);else SPORCO.add("stat");
  if(SEZ!=="rep")SPORCO.add("rep");
},400);}
/* c'è un modulo aperto a metà? allora il pannello non si ridisegna da solo */
const formAperto=t=>{const s=document.querySelector('section.tab[data-t="'+t+'"]');return !!(s&&s.querySelector("#tutti form,.rv form:not([hidden]),#ban details[data-s][open]"));};
const occupato=()=>{const a=document.activeElement;return !!((a&&a.closest&&a.closest("section form"))||document.querySelector("dialog[open]")||formAperto(SEZ));};
let ULT=0,NPOLL=0,POLLING=false,ULTCARICA=0;
function vivoStato(ok,t){$("live").classList.toggle("off",!ok);if($("livet").textContent!==t)$("livet").textContent=t;}
async function vivo(){
  if(POLLING||document.hidden||$("app").hidden)return;POLLING=true;
  try{
    const conP=NPOLL++%5===0,o=await api("GET",null,"?vivo=1"+(conP?"&p=1":""));
    STAT=statUnisci(o.stat||{});statNuovi();
    if(o.bstat&&JSON.stringify(o.bstat)!==JSON.stringify(BSTAT)){BSTAT=o.bstat;bannerNumeri();}
    if(o.proposte!=null){NPROP=o.proposte;if(o.candidati!=null)NCAND=o.candidati;badge();}
    ULT=Date.now();vivoStato(true,WSOK?"In diretta":"Aggiornato ora");
    if(!occupato()&&(Date.now()-ULTCARICA>15*60e3||NPROP!==PROPL.length||NCAND!==CANDL.length))await carica();
  }catch(e){ULT=Date.now();vivoStato(false,e.status===401?"Password cambiata: rientra":"Non connesso, riprovo…");}
  POLLING=false;
}
/* il giorno è cambiato con il pannello aperto (sul telefono resta aperto per giorni): si ricarica, così «stasera» è davvero stasera */
const NATO=new Date().toDateString();
const giornoNuovo=()=>{if(new Date().toDateString()!==NATO&&!occupato()&&!QUEUE.length&&!SCHEDE.some(S=>S.stato==="pronta"||S.stato==="leggo")){location.reload();return true;}return false;};
setInterval(()=>{
  if(!ULT||$("app").hidden||document.hidden)return;const s=Math.round((Date.now()-ULT)/1000);
  if(!$("live").classList.contains("off"))vivoStato(true,WSOK?"In diretta":"Aggiornato "+(s<5?"ora":s<60?s+" s fa":Math.floor(s/60)+" min fa"));
  if(s>=(WSOK?300:60))vivo();
  if(s%30===0)giornoNuovo();
  if(document.body.classList.contains("fs"))$("ora").textContent=hhmm(Date.now());
},1000);
document.addEventListener("visibilitychange",()=>{if(document.hidden||$("app").hidden||giornoNuovo())return;if(ULT&&Date.now()-ULT>15e3)vivo();diario();wsConnetti();});
$("live").onclick=()=>toast($("live").classList.contains("off")?"⚠️ "+$("livet").textContent:"🟢 Collegato: quello che succede sul sito arriva qui da solo");
/* avvisi in cima alla Home; B=[[pulsante, cosa fa, secondario]] */
function avviso(id,html,B,chiuso){const v=$("novita").querySelector('[data-n="'+id+'"]');if(v)v.remove();if(!html)return;const d=document.createElement("div");d.className="avv";d.dataset.n=id;d.innerHTML='<p>'+html+'</p>';
  (B||[]).concat([["✕",chiuso]]).forEach(([t,f,o])=>{const b=document.createElement("button");b.type="button";b.className=t==="✕"?"x":"btn p"+(o?" o":"");b.textContent=t;if(t==="✕")b.setAttribute("aria-label","Chiudi");b.onclick=()=>{d.remove();f&&f();};d.appendChild(b);});$("novita").appendChild(d);}
/* cosa è successo mentre il pannello era chiuso su questo dispositivo */
function mentreVia(){
  let P=null;const t=+localStorage.getItem("si_snapt")||0;try{P=JSON.parse(localStorage.getItem("si_snap")||"null");}catch(_){}
  if(P&&Date.now()-t>10*60e3){const A=SOMMA(P),B=SOMMA(STAT),L=[["ap","👀","aperture"],["vt","🏠","viste in vetrina"],["nav","📍","Portami lì"],["shr","📤","condivisioni"],["sv","♥","salvati"],["cal","📅","in calendario"],["ig","📸","Instagram"],["dl","⬇️","scaricate"]].map(([k,e,n])=>[B[k]-A[k],e,n]).filter(x=>x[0]>0);
    if(L.length){const d=new Date(t),g=t?Math.round((OGGI-new Date(d.getFullYear(),d.getMonth(),d.getDate()))/864e5):-1;
      avviso("via","🌙 <b>"+(t?"Dalle "+hhmm(t)+(g===0?"":g===1?" di ieri":" del "+d.toLocaleDateString("it-IT",{day:"numeric",month:"long"})):"Mentre eri via")+"</b>: "+L.map(x=>"<span>"+x[1]+" +"+nf(x[0])+" "+x[2]+"</span>").join(" "));}}
  localStorage.setItem("si_snap",JSON.stringify(STAT));localStorage.setItem("si_snapt",Date.now());
}

/* ===== Instagram: numeri mandati ogni mattina (dati/instagram.json) o presi dal server se c'è la chiave ===== */
const igt=(v,t,s)=>'<div class="igt"><b>'+(v==null?"–":nf(v))+'</b><span>'+t+'</span>'+(s?'<em'+(/^[-−]/.test(s)?' class="giu"':'')+'>'+esc(s)+'</em>':'')+'</div>';
/* follower giorno per giorno: ogni barra è quanti follower in più (o in meno) rispetto al giorno prima */
function igCrescita(el,st){
  const G=Object.keys(st||{}).sort().slice(-31);if(!el)return;if(G.length<2){el.innerHTML='<p class="leg">Il grafico dei follower parte dal secondo giorno di dati.</p>';return;}
  const seg=n=>(n>0?"+":n<0?"−":"")+nf(Math.abs(n)),D=G.slice(1).map((g,i)=>{const d=st[g]-st[G[i]],x=new Date(g+"T12:00");return {v:d,l:x.getDate(),l2:x.toLocaleDateString("it-IT",{weekday:"short"}),og:i===G.length-2,t:"<b>"+cap(gLungo(g))+"</b>: "+seg(d)+" follower ("+nf(st[g])+" in tutto)"};}),t=st[G[G.length-1]]-st[G[0]];
  graf(el,D,{f:seg,h:100,nome:"Follower in più ogni giorno",nota:"Dal "+fmtG(G[0])+" al "+fmtG(G[G.length-1])+": <b>"+seg(t)+" follower</b>, da "+nf(st[G[0]])+" a "+nf(st[G[G.length-1]])});
}
function igBox(){
  const B=$("igbox"),tit='<h3>'+ic("social")+'Instagram @serateirpinia</h3>';
  if(IGM&&IGM.follower!=null&&!(IG&&IG.dati&&IG.dati.ok)){const d=IGM;
    B.innerHTML=tit+'<p class="m">Dati arrivati il '+esc(d.aggiornato?new Date(d.aggiornato).toLocaleString("it-IT",{day:"numeric",month:"long",hour:"2-digit",minute:"2-digit"}):"")+', ultimi 30 giorni'+(d.periodo?' ('+esc(d.periodo)+')':'')+'. La percentuale è il confronto con i 30 giorni prima.</p>'
     +'<div class="igg">'+igt(d.follower,"follower",d.follower_var)+igt(d.follower_netti,"follower netti",d.nuovi_follower==null?"":"+"+nf(d.nuovi_follower)+" nuovi, −"+nf(d.unfollow)+" unfollow")+igt(d.visite_profilo,"visite al profilo",d.visite_profilo_var)+igt(d.click_link,"clic sul link in bio",d.click_link_var)+'</div>'
     +'<h4>Visualizzazioni</h4><div class="igg">'+igt(d.views,"visualizzazioni",d.views_var)+igt(d.viewers,"persone diverse",d.viewers_var)+igt(d.views_storie,"dalle storie")+igt(d.views_reel,"dai reel")+'</div>'
     +'<h4>Interazioni</h4><div class="igg">'+igt(d.interazioni,"interazioni",d.interazioni_var)+igt(d.like,"mi piace")+igt(d.repost,"repost")+igt(d.commenti,"commenti")+'</div>'
     +'<h4>Follower in più ogni giorno</h4><div id="igst"></div>'+(d.pubblicati?'<p class="leg" style="margin-top:10px">Pubblicati nel periodo: '+esc(d.pubblicati)+'</p>':'');
    return igCrescita($("igst"),d.storico);}
  if(!IG||!IG.chiave){B.innerHTML=tit+'<p class="m">Ancora nessun numero: arrivano con la mail del mattino.</p>';return;}
  const d=IG.dati;
  if(!d||!d.ok){const e=(IG.errore&&IG.errore.errore)||(d&&d.errore)||"";B.innerHTML=tit+'<p class="m">'+(e?"Instagram non risponde: "+esc(e):"La chiave c’è: i primi numeri arrivano entro un’ora.")+'</p>';return;}
  const st=IG.storia||{},gg=Object.keys(st).sort(),ieri=gg.length>1?st[gg[gg.length-2]]:null,diff=ieri!=null&&d.follower!=null?d.follower-ieri:null,k7=d.g7||{},k28=d.g28||{},k1=d.g1||{};
  const med=(d.media||[]).map(x=>'<a class="igm" href="'+esc(x.url||"#")+'" target="_blank" rel="noopener">'+(x.img?'<img loading="lazy" referrerpolicy="no-referrer" src="'+esc(x.img)+'" alt="">':'<span class="igi">'+(x.tipo==="reel"?"🎬":"🖼")+'</span>')+'<div><b>'+(x.tipo==="reel"?"🎬 Reel":x.tipo==="carosello"?"🗂 Carosello":"🖼 Post")+' · '+new Date(x.t).toLocaleDateString("it-IT",{day:"numeric",month:"short"})+'</b><small>'+esc(x.testo||"")+'</small><span>'+(x.views!=null?'👁 '+nf(x.views)+' ':'')+(x.reach!=null?'👥 '+nf(x.reach)+' ':'')+'♥ '+nf(x.like)+' 💬 '+nf(x.com)+(x.saved!=null?' 🔖 '+nf(x.saved):'')+(x.shares!=null?' ↗️ '+nf(x.shares):'')+'</span></div></a>').join("");
  B.innerHTML=tit+'<p class="m">Aggiornato alle '+hhmm(d.t)+', si aggiorna da solo ogni ora.</p>'
   +'<div class="igg">'+igt(d.follower,"follower",diff?(diff>0?"+":"−")+Math.abs(diff)+" da ieri":"")+igt(d.post,"post pubblicati")+igt(k1.reach,"raggiunti oggi")+igt(k1.views,"visualizzazioni oggi")+'</div>'
   +'<h4>Ultimi 7 giorni</h4><div class="igg">'+igt(k7.reach,"persone raggiunte")+igt(k7.views,"visualizzazioni")+igt(k7.profile_views,"visite al profilo")+igt(k7.total_interactions,"interazioni")+'</div>'
   +'<h4>Ultimi 28 giorni</h4><div class="igg">'+igt(k28.reach,"persone raggiunte")+igt(k28.views,"visualizzazioni")+igt(k28.profile_views,"visite al profilo")+igt(k28.accounts_engaged,"account che hanno interagito")+'</div>'
   +'<h4>Follower in più ogni giorno</h4><div id="igst"></div>'+(med?'<h4>Ultimi post e reel</h4><div class="igl">'+med+'</div>':'');
  igCrescita($("igst"),st);
}

/* ===== schermo intero (orizzontale e verticale) ===== */
let WL=null;
const FSOK=!!(document.fullscreenEnabled||document.webkitFullscreenEnabled);
const fsOn=()=>FSOK?!!(document.fullscreenElement||document.webkitFullscreenElement):document.body.classList.contains("fs");
function fsToggle(){
  const el=document.documentElement;
  if(FSOK){if(fsOn())(document.exitFullscreen||document.webkitExitFullscreen).call(document);else{vai("home");(el.requestFullscreen||el.webkitRequestFullscreen).call(el);}}
  else{document.body.classList.toggle("fs");fsCambio();}
}
async function fsCambio(){
  const on=fsOn();document.body.classList.toggle("fs",on);$("ora").textContent=hhmm(Date.now());setTimeout(graficiRifai,120);
  try{if(on&&"wakeLock" in navigator)WL=await navigator.wakeLock.request("screen");else if(!on&&WL){WL.release();WL=null;}}catch(_){}
}
$("fsb").onclick=$("fsx").onclick=fsToggle;
document.addEventListener("fullscreenchange",fsCambio);document.addEventListener("webkitfullscreenchange",fsCambio);
document.addEventListener("keydown",e=>{if((e.key==="f"||e.key==="F")&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&!$("app").hidden&&!document.querySelector("dialog[open]")&&!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))fsToggle();});

/* ===== EVENTI ===== */
function giorni(){
  const V=vivi();let s="";
  for(let i=0;i<14;i++){const d=dopo(i),k=V.filter(e=>tocca(e,d,d)),c=k.length===0?"z":k.length<3?"p":"ok";
    s+='<button type="button" data-i="'+i+'" class="'+c+(GIORNO===i?" on":"")+'" title="'+esc(k.map(e=>e.n).join(", "))+'">'+(i===0?"Oggi":d.toLocaleDateString("it-IT",{weekday:"short"}))+"<b>"+k.length+"</b>"+d.getDate()+"/"+(d.getMonth()+1)+"</button>";}
  ["giorni","giorni2"].forEach(id=>{const g=$(id);if(g._s===s)return;g._s=s;g.innerHTML=s;});
}
["giorni","giorni2"].forEach(id=>$(id).onclick=e=>{const b=e.target.closest("[data-i]");if(!b)return;const i=+b.dataset.i;GIORNO=id==="giorni"||GIORNO!==i?i:null;if(id==="giorni"){SPORCO.add("eventi");vai("eventi");}else{giorni();lista();}});
const ko=x=>toast("⚠️ "+(x.message||x),null,7000);
function riga(e){
  const d=document.createElement("div"),nas=nascosto(e),tol=tolto(e),ff=fissoFino(e);
  d.className="ap"+(nas?" nas":"");
  const per=giorniP(e)?"Solo "+giorniS(e.r):e.e&&e.e!==e.s?giornoBreve(e.s)+" – "+giornoBreve(e.e):cap(gLungo(e.s));
  const tg=(tol?[["n","🗑 Tolto dal sito"]]:[ff?["","📌 Fissata fino al "+giornoBreve(ff)]:e.top?["","⭐ In evidenza"]:null,nas?["n","🙈 Nascosto"]:null,e.kv?["k","Aggiunto da qui"]:null,e.mod?["k","✏️ Modificato"]:null]).filter(Boolean).map(([k,t])=>'<span class="tg '+k+'">'+esc(t)+'</span>').join("");
  const B=(a,e2,t,c)=>'<button type="button" data-a="'+a+'"'+(c?' class="'+c+'"':"")+'><span>'+e2+'</span>'+t+'</button>';
  const bt=tol?B("rimetti","↩️","Rimetti sul sito","g")
   :'<a class="sb" href="/storia.html?sp='+encodeURIComponent(e.im)+'" target="_blank" rel="noopener"><span>📱</span>Storia</a>'+B("cap","📝","Didascalia")+B("link","🔗","Link")
   +(ff?B("sfissa","📌","Togli fisso"):B("fissa","📌","Fissa"))+(nas?B("mostra","👁","Mostra"):B("nascondi","🙈","Nascondi"))+B("mod","✏️","Modifica")+(e.mod?B("rip","↩️","Originale"):"")+B("togli","🗑","Togli","r");
  d.innerHTML='<img src="'+esc(mini(e))+'" data-f="'+esc(img(e))+'" onerror="fallback(this)" alt="Locandina" loading="lazy" decoding="async">'
   +'<div class="ed"><b>'+esc(e.n)+'</b><span>'+esc(per)+(e.h?" · "+esc(e.h):"")+'</span><span>'+esc([e.l,e.z].filter((v,i,a)=>v&&a.indexOf(v)===i).join(", "))+'</span>'+(tg?'<p>'+tg+'</p>':'')+'<span class="mini" data-im="'+esc(e.im)+'">'+miniNum(STAT[e.im]||{})+'</span></div>'
   +'<div class="bb">'+bt+'</div>';
  d.querySelector("img").onclick=()=>apriLB(img(e));
  const az=async(corpo,b,ok)=>{b.disabled=true;try{await api("POST",corpo);await carica();ok&&toast(ok);}catch(x){ko(x);b.disabled=false;}};
  const modulo=(html,invia,cl)=>{const v=d.querySelector("form");if(v){v.remove();if(v.className===cl)return;}
    const f=document.createElement("form");f.className=cl;f.innerHTML=html+'<p class="err"></p>';d.appendChild(f);f.scrollIntoView({block:"nearest",behavior:"smooth"});f.querySelector("[data-x]").onclick=()=>f.remove();
    f.onsubmit=async ev=>{ev.preventDefault();const s=f.querySelector("[type=submit]");s.disabled=true;try{const t=await invia(f);await carica();toast(t);}catch(x){f.querySelector(".err").textContent=x.message;s.disabled=false;}};};
  d.querySelector(".bb").onclick=ev=>{const b=ev.target.closest("[data-a]");if(!b)return;const a=b.dataset.a;
    if(a==="cap")copia(didascalia(e)).then(()=>toast("Didascalia copiata ✓"));
    else if(a==="link")copia(linkEv(e)).then(()=>toast("Link copiato ✓"));
    else if(a==="fissa")modulo('<label>Resta in prima posizione fino al<input type="date" name="tf" required min="'+gRoma()+'" value="'+esc(e.e||e.s)+'"></label><div class="acts"><button class="btn" type="submit">📌 Fissa</button><button class="btn o" type="button" data-x>Annulla</button></div>',async f=>{await api("POST",{azione:"fissa",im:e.im,tf:f.elements.tf.value});return "Fissata in prima posizione ✓";},"fissa");
    else if(a==="sfissa")az({azione:"sfissa",im:e.im},b,"Non è più fissata");
    else if(a==="nascondi"){if(confirm("Nascondere “"+e.n+"” dal sito? Potrai rimetterlo quando vuoi."))az({azione:"nascondi",im:e.im},b,"Nascosto dal sito");}
    else if(a==="mostra")az({azione:"mostra",im:e.im},b,"Di nuovo sul sito ✓");
    else if(a==="rip"){if(confirm("Annullare le tue modifiche a “"+e.n+"”?"))az({azione:"ripristina",im:e.im},b,"Tornato all’originale ✓");}
    else if(a==="togli"){
      if(e.kv){if(confirm("Togliere “"+e.n+"” dal sito? La locandina viene cancellata."))az({azione:"rimuovi",id:e.id},b,"Tolto dal sito");}
      else if(confirm("Togliere “"+e.n+"” dal sito?\nSparisce subito da tutte le pagine.")){b.disabled=true;
        api("POST",{azione:"togli",im:e.im}).then(async()=>{await carica();toast("Tolto: “"+e.n+"”",async()=>{await api("POST",{azione:"rimetti",im:e.im});await carica();toast("Rimesso sul sito ✓");});}).catch(x=>{ko(x);b.disabled=false;});}
    }
    else if(a==="rimetti")az({azione:"rimetti",im:e.im},b,"Rimesso sul sito ✓");
    else if(a==="mod"){modulo(campi(e)+'<div class="acts"><button class="btn" type="submit">Salva le modifiche</button><button class="btn o" type="button" data-x>Annulla</button></div>',async f=>{await api("POST",e.kv?{azione:"modifica",id:e.id,evento:leggi(f)}:{azione:"modsito",im:e.im,evento:leggi(f)});return "Modifiche salvate ✓";},"mod");
      if(!e.kv){const k=d.querySelector("form .chk");if(k)k.hidden=true;}}
  };
  return d;
}
function lista(){
  const q=norm($("cerca").value),base=TUTTI.filter(e=>FILTRO==="tol"?tolto(e):!tolto(e));let L=base.slice();
  if(FILTRO==="fix")L=L.filter(e=>fissoFino(e)||e.top);
  if(FILTRO==="nas")L=L.filter(nascosto);
  if(FILTRO==="kv")L=L.filter(e=>e.kv);
  if(GIORNO!==null){const d=dopo(GIORNO);L=L.filter(e=>tocca(e,d,d));}
  if(q)L=L.filter(e=>norm([e.n,e.z,e.l,e.c].join(" ")).includes(q));
  L.sort((a,b)=>a.s<b.s?-1:a.s>b.s?1:0);
  $("ta").textContent=(FILTRO==="tol"?"Eventi tolti":"Eventi sul sito")+" ("+nf(L.length)+(L.length!==base.length?" di "+nf(base.length):"")+")"+(GIORNO!==null?" · "+gl(dopo(GIORNO)):"");
  if(!L.length){if($("tutti")._io)$("tutti")._io.disconnect();$("tutti")._n=0;$("tutti").innerHTML='<p class="vuoto">'+(FILTRO==="tol"?"Nessun evento tolto. Quelli che togli restano qui fino alla ricerca del mattino dopo: fino ad allora puoi rimetterli.":q?"Nessun evento con questo nome.":"Nessun evento.")+'</p>';return;}
  aPezzi($("tutti"),L,riga,24);
}
$("cerca").oninput=()=>presto("lista",lista,160);
$("filtri").onclick=e=>{const b=e.target.closest("[data-f]");if(!b)return;FILTRO=b.dataset.f;scegli($("filtri"),b);lista();};
/* didascalie per Instagram */
let CAPQ="stasera";
const capAgg=()=>$("cap").value=didascaliaGiorno(CAPQ);
$("capq").onclick=e=>{const b=e.target.closest("[data-q]");if(!b)return;CAPQ=b.dataset.q;scegli($("capq"),b);capAgg();};
$("capc").onclick=e=>copia($("cap").value,e.currentTarget);
const COMUNI=["Aiello del Sabato", "Altavilla Irpina", "Andretta", "Aquilonia", "Ariano Irpino", "Atripalda", "Avella", "Avellino", "Bagnoli Irpino", "Baiano", "Bisaccia", "Bonito", "Cairano", "Calabritto", "Calitri", "Candida", "Caposele", "Capriglia Irpina", "Carife", "Casalbore", "Cassano Irpino", "Castel Baronia", "Castelfranci", "Castelvetere sul Calore", "Cervinara", "Cesinali", "Chianche", "Chiusano di San Domenico", "Contrada", "Conza della Campania", "Domicella", "Flumeri", "Fontanarosa", "Forino", "Frigento", "Gesualdo", "Greci", "Grottaminarda", "Grottolella", "Guardia Lombardi", "Lacedonia", "Lapio", "Lauro", "Lioni", "Luogosano", "Manocalzati", "Marzano di Nola", "Melito Irpino", "Mercogliano", "Mirabella Eclano", "Montaguto", "Montecalvo Irpino", "Montefalcione", "Monteforte Irpino", "Montefredane", "Montefusco", "Montella", "Montemarano", "Montemiletto", "Monteverde", "Montoro", "Morra De Sanctis", "Moschiano", "Mugnano del Cardinale", "Nusco", "Ospedaletto d’Alpinolo", "Pago del Vallo di Lauro", "Parolise", "Paternopoli", "Petruro Irpino", "Pietradefusi", "Pietrastornina", "Prata di Principato Ultra", "Pratola Serra", "Quadrelle", "Quindici", "Roccabascerana", "Rocca San Felice", "Rotondi", "Salza Irpina", "San Mango sul Calore", "San Martino Valle Caudina", "San Michele di Serino", "San Nicola Baronia", "San Potito Ultra", "San Sossio Baronia", "Sant’Andrea di Conza", "Sant’Angelo a Scala", "Sant’Angelo all’Esca", "Sant’Angelo dei Lombardi", "Santa Lucia di Serino", "Santa Paolina", "Santo Stefano del Sole", "Savignano Irpino", "Scampitella", "Senerchia", "Serino", "Sirignano", "Solofra", "Sorbo Serpico", "Sperone", "Sturno", "Summonte", "Taurano", "Taurasi", "Teora", "Torella dei Lombardi", "Torre Le Nocelle", "Torrioni", "Trevico", "Tufo", "Vallata", "Vallesaccarda", "Venticano", "Villamaina", "Villanova del Battista", "Volturara Irpina", "Zungoli"];
$("comuni").innerHTML=COMUNI.map(c=>'<option value="'+esc(c)+'">').join("");
/* miniatura larga 520 px: le pagine del sito caricano questa e non la locandina intera */
const faiMini=async c=>{const k=Math.min(1,520/c.width),m=document.createElement("canvas");m.width=Math.round(c.width*k);m.height=Math.round(c.height*k);m.getContext("2d").drawImage(c,0,0,m.width,m.height);let x=await new Promise(r=>m.toBlob(r,"image/webp",.72));if(!x||x.type!=="image/webp")x=await new Promise(r=>m.toBlob(r,"image/jpeg",.75));return x;};
/* una volta sola: miniature per gli eventi aggiunti prima che esistessero (in sottofondo, uno alla volta) */
let MINIFATTE=false;
async function miniMancanti(L){
  if(MINIFATTE)return;MINIFATTE=true;
  for(const e of L){
    if(e.mini||!e.src||e.src!=="/api/locandina/"+e.id)continue;
    try{const im=new Image();im.src=e.src;await im.decode();
      const c=document.createElement("canvas");c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext("2d").drawImage(im,0,0);
      const m=await faiMini(c);if(!m)continue;
      const d=new FormData();d.append("azione","mini");d.append("id",e.id);d.append("mini",m,"mini."+(m.type==="image/webp"?"webp":"jpg"));
      await api("POST",d);e.mini=1;
    }catch(_){}
  }
}
/* ===== Aggiungi locandine: lettura automatica (Workers AI) ===== */
const norm=t=>String(t||"").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]+/g," ").trim();
function trovaComune(z){
  const n=norm(z);if(!n)return "";
  const es=COMUNI.find(c=>norm(c)===n);if(es)return es;
  const c=COMUNI.filter(c=>n.includes(norm(c))||norm(c).includes(n)).sort((a,b)=>b.length-a.length);
  return c[0]||z;
}
function forseDoppio(ev){
  const n=norm(ev.n).split(" ").filter(w=>w.length>3);if(!ev.s)return null;
  return TUTTI.find(e=>{const fin=e.e||e.s;if(!(ev.s<=fin&&(ev.e||ev.s)>=e.s))return false;const m=norm(e.n);return n.some(w=>m.includes(w))&&(!ev.z||!e.z||norm(e.z)===norm(ev.z));})||null;
}
const QUEUE=[];let LEGGO=false;
/* ===== immagine della locandina: ritaglio dei bordi, ritaglio a mano, «migliora», impronta per i doppioni ===== */
// bordi tinta unita (bande nere/bianche, barre degli screenshot): righe e colonne quasi tutte dello stesso colore
function bordi(c){
  const W=c.width,H=c.height,k=Math.min(1,360/Math.max(W,H)),w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k));
  const t=document.createElement("canvas");t.width=w;t.height=h;const x=t.getContext("2d",{willReadFrequently:true});x.drawImage(c,0,0,w,h);const D=x.getImageData(0,0,w,h).data;
  const px=(X,Y)=>{const o=(Y*w+X)*4;return [D[o],D[o+1],D[o+2]];};
  const piatta=(n,get)=>{const m=get(Math.floor(n/2));let ok=0;for(let q=0;q<n;q++){const v=get(q);if(Math.abs(v[0]-m[0])+Math.abs(v[1]-m[1])+Math.abs(v[2]-m[2])<60)ok++;}return ok/n>.9;};
  let T=0,B=h-1,L=0,R=w-1;
  while(T<h*.35&&piatta(w,X=>px(X,T)))T++;
  while(B>h*.65&&piatta(w,X=>px(X,B)))B--;
  while(L<w*.3&&piatta(B-T+1,Y=>px(L,T+Y)))L++;
  while(R>w*.7&&piatta(B-T+1,Y=>px(R,T+Y)))R--;
  return {t:T/h,b:(h-1-B)/h,l:L/w,r:(w-1-R)/w};
}
// «migliora»: contrasto automatico leggero (1%–99%) e un po' di nitidezza
function migliora(c){
  const x=c.getContext("2d",{willReadFrequently:true}),W=c.width,H=c.height,im=x.getImageData(0,0,W,H),d=im.data,n=W*H;
  const hist=new Uint32Array(256);for(let o=0;o<d.length;o+=4)hist[(d[o]*.3+d[o+1]*.59+d[o+2]*.11)|0]++;
  let lo=0,hi=255,acc=0;for(;lo<255;lo++){acc+=hist[lo];if(acc>n*.01)break;}acc=0;for(;hi>0;hi--){acc+=hist[hi];if(acc>n*.01)break;}
  if(hi-lo<40){lo=0;hi=255;}const f=255/Math.max(1,hi-lo),lut=new Uint8ClampedArray(256);
  for(let v=0;v<256;v++)lut[v]=Math.round(v*.45+Math.max(0,Math.min(255,(v-lo)*f))*.55);
  for(let o=0;o<d.length;o+=4){d[o]=lut[d[o]];d[o+1]=lut[d[o+1]];d[o+2]=lut[d[o+2]];}
  // nitidezza (maschera di contrasto leggera)
  const s=new Uint8ClampedArray(d),a=.35;
  for(let y=1;y<H-1;y++)for(let X=1;X<W-1;X++){const o=(y*W+X)*4;for(let ch=0;ch<3;ch++){const v=s[o+ch],m=(s[o-4+ch]+s[o+4+ch]+s[o-W*4+ch]+s[o+W*4+ch])/4;d[o+ch]=v+(v-m)*a*2;}}
  x.putImageData(im,0,0);return c;
}
// impronta 8×8 (dHash) per riconoscere la stessa locandina anche se ridimensionata
function impronta(c){const t=document.createElement("canvas");t.width=9;t.height=8;const x=t.getContext("2d",{willReadFrequently:true});x.drawImage(c,0,0,9,8);const d=x.getImageData(0,0,9,8).data;let h="";
  for(let y=0;y<8;y++)for(let X=0;X<8;X++){const o=(y*9+X)*4,p=o+4;h+=(d[o]+d[o+1]+d[o+2])>(d[p]+d[p+1]+d[p+2])?"1":"0";}return h;}
const hamm=(a,b)=>{let n=0;for(let i=0;i<64;i++)if(a[i]!==b[i])n++;return n;};
const IMPR={};
async function improntaDi(src){if(IMPR[src]!==undefined)return IMPR[src];IMPR[src]=null;try{const im=new Image();im.src=src;await im.decode();const c=document.createElement("canvas");c.width=im.naturalWidth;c.height=im.naturalHeight;c.getContext("2d").drawImage(im,0,0);IMPR[src]=impronta(ritagliata(c,bordi(c)));}catch(_){}return IMPR[src];}
function ritagliata(c,k){const x0=Math.round(c.width*k.l),y0=Math.round(c.height*k.t),w=Math.max(20,Math.round(c.width*(1-k.l-k.r))),h=Math.max(20,Math.round(c.height*(1-k.t-k.b)));
  const o=document.createElement("canvas");o.width=w;o.height=h;o.getContext("2d").drawImage(c,x0,y0,w,h,0,0,w,h);return o;}
// prepara i file da pubblicare a partire dall'originale, con ritaglio e «migliora»
async function costruisci(S){
  const k=S.crop,c0=ritagliata(S.orig,k),q=Math.min(1,1400/Math.max(c0.width,c0.height)),c=document.createElement("canvas");c.width=Math.round(c0.width*q);c.height=Math.round(c0.height*q);c.getContext("2d").drawImage(c0,0,0,c.width,c.height);
  const hh=impronta(c);if(S.mig)migliora(c);
  const blob=(cv,t,qq)=>new Promise(r=>cv.toBlob(r,t,qq));
  let b=await blob(c,"image/webp",.85);if(!b||b.type!=="image/webp")b=await blob(c,"image/jpeg",.85);
  const q2=Math.min(1,1100/Math.max(c.width,c.height)),l=document.createElement("canvas");l.width=Math.round(c.width*q2);l.height=Math.round(c.height*q2);l.getContext("2d").drawImage(c,0,0,l.width,l.height);
  if(S.img&&S.img.u&&S.img.u.startsWith("blob:")&&S.img.u!==S.img.u0)URL.revokeObjectURL(S.img.u);
  S.img={u:URL.createObjectURL(b),u0:null,b,ar:c.width/c.height,m:await faiMini(c).catch(()=>null),l:await blob(l,"image/jpeg",.82),h:hh};
  return S.img;
}
async function prepara(file,S){
  const u=URL.createObjectURL(file),im=new Image();im.src=u;await im.decode();
  const k=Math.min(1,2200/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement("canvas");c.width=Math.round(im.naturalWidth*k);c.height=Math.round(im.naturalHeight*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);
  S.orig=c;S.crop=bordi(c);S.mig=true;
  return costruisci(S);
}
function campiNuovi(){
  return '<form>'
   +'<label>Nome dell’evento<input name="n" required maxlength="120"></label>'
   +'<div class="two"><label>Primo giorno<input type="date" name="s" required></label><label>Ultimo giorno<input type="date" name="e"></label></div>'
   +'<label>Orari<input name="h" maxlength="200" placeholder="Es. Dalle 22:00"></label>'
   +'<div class="two"><label>Paese<input name="z" list="comuni" required></label><label>Categoria<select name="c">'+CAT.map(c=>"<option>"+c+"</option>").join("")+'</select></label></div>'
   +'<label>Luogo<input name="l" required maxlength="120" placeholder="Locale, piazza…"></label>'
   +'<div class="two"><label>Prezzo € <small>(0 = gratis, vuoto = non noto)</small><input name="p" inputmode="decimal"></label><label>Note prezzo<input name="pt" maxlength="200"></label></div>'
   +'<label>Descrizione<textarea name="x" maxlength="6000" rows="5"></textarea></label>'
   +'<label class="chk"><input type="checkbox" name="top" value="1"> Locandina fissata in prima posizione (sponsor)</label>'
   +'</form>';
}
function nuovaScheda(file){
  const d=document.createElement("div");d.className="box nc";
  d.innerHTML='<img alt="Locandina"><div><p class="sto y">⏳ In coda…</p><div class="dupw"></div><div class="imgb"><button type="button" class="btn o" data-a="crop">✂️ Ritaglia</button><label class="chk"><input type="checkbox" data-a="mig" checked> ✨ Migliora</label></div><p class="leg imgl">Bordi tolti da soli. Se serve, ritaglia a mano.</p></div>'+campiNuovi()
   +'<div class="acts"><button class="btn ok" type="button" data-a="pub">✅ Pubblica</button><button class="btn o" type="button" data-a="rileggi">🔄 Rileggi</button><button class="btn r" type="button" data-a="via">✕ Scarta</button></div><p class="err"></p>';
  $("ncode").prepend(d);
  const S={d,file,img:null,stato:"coda"};
  const sto=(t,k)=>{const p=d.querySelector(".sto");p.textContent=t;p.className="sto "+(k||"");};
  S.sto=sto;
  d.querySelector('[data-a=via]').onclick=()=>{S.stato="via";d.remove();aggTutte();};
  d.querySelector('[data-a=rileggi]').onclick=()=>{if(S.img){S.stato="coda";sto("⏳ In coda…","y");QUEUE.push(S);leggiCoda();}};
  d.querySelector('[data-a=pub]').onclick=()=>pubblica(S);
  d.querySelector("img").onclick=()=>S.img&&window.open(S.img.u,"_blank");
  d.querySelector('[name=z]').oninput=e=>e.target.classList.toggle("no",!!e.target.value&&!COMUNI.includes(e.target.value));
  d.querySelector('[data-a=crop]').onclick=()=>S.orig&&ritaglioAMano(S);
  d.querySelector('[data-a=mig]').onchange=async e=>{if(!S.orig)return;S.mig=e.target.checked;await costruisci(S);d.querySelector("img").src=S.img.u;controllaDoppi(S);};
  prepara(file,S).then(x=>{d.querySelector("img").src=x.u;controllaDoppi(S);QUEUE.push(S);leggiCoda();}).catch(()=>{sto("Immagine non valida","r");S.stato="errore";});
  return S;
}
const SCHEDE=[];
function riempi(S,ev){
  const E=S.d.querySelector("form").elements;
  ["n","s","e","h","l","p","pt","x"].forEach(k=>{if(ev[k]!=null)E[k].value=ev[k];});
  E.z.value=trovaComune(ev.z);E.z.classList.toggle("no",!!E.z.value&&!COMUNI.includes(E.z.value));
  if(CAT.includes(ev.c))E.c.value=ev.c;
  controllaDoppi(S);
  ["n","s","e","z"].forEach(k=>E[k].addEventListener("change",()=>controllaDoppi(S)));
}
// doppioni: stesso evento (nome, date, paese) sul sito o tra le proposte, oppure la stessa immagine
async function controllaDoppi(S){
  const E=S.d.querySelector("form").elements,ev={n:E.n.value,s:E.s.value,e:E.e.value,z:E.z.value},W=[];
  const dp=forseDoppio(ev);if(dp)W.push('⚠️ Forse è già sul sito: <b>'+esc(dp.n)+'</b> ('+esc(giorno(dp.s))+', '+esc(dp.z||"")+').');
  const n=norm(ev.n).split(" ").filter(w=>w.length>3);
  const pr=ev.s&&(PROPL||[]).find(p=>p&&p.s&&ev.s<=(p.e||p.s)&&(ev.e||ev.s)>=p.s&&n.some(w=>norm(p.n).includes(w)));
  if(pr)W.push('📥 C’è già tra le proposte da approvare: <b>'+esc(pr.n)+'</b> ('+esc(giorno(pr.s))+').');
  const altre=SCHEDE.filter(x=>x!==S&&x.stato!=="via"&&x.img&&S.img&&hamm(x.img.h,S.img.h)<=12);
  if(altre.length)W.push('🖼️ Hai caricato due volte la stessa immagine qui sotto.');
  S.d.querySelector(".dupw").innerHTML=W.map(t=>'<div class="dup">'+t+' Controlla prima di pubblicare.</div>').join("");
  if(S.img&&S.img.h){const h=S.img.h;
    for(const e of TUTTI){const src=mini(e);const m=await improntaDi(src);if(m&&hamm(m,h)<=12){if(S.img.h!==h)return;
      S.d.querySelector(".dupw").insertAdjacentHTML("beforeend",'<div class="dup">🖼️ Questa locandina è già sul sito: <b>'+esc(e.n)+'</b> ('+esc(giorno(e.s))+'). Controlla prima di pubblicare.</div>');break;}}}
}
// ritaglio a mano: quattro cursori (sopra, sotto, sinistra, destra) con anteprima
function ritaglioAMano(S){
  const dl=document.createElement("dialog");dl.className="crop";const k=Object.assign({},S.crop);
  const rng=(id,t,v)=>'<label>'+t+' <input type="range" min="0" max="45" step="0.5" value="'+(v*100).toFixed(1)+'" data-k="'+id+'"></label>';
  dl.innerHTML='<div class="cropw"><h3>✂️ Ritaglia la locandina</h3><div class="cropv"><canvas></canvas></div>'+rng("t","Sopra",k.t)+rng("b","Sotto",k.b)+rng("l","Sinistra",k.l)+rng("r","Destra",k.r)
    +'<div class="acts"><button type="button" class="btn ok" data-a="ok">✓ Usa questo ritaglio</button><button type="button" class="btn o" data-a="auto">Ritaglio automatico</button><button type="button" class="btn o" data-a="zero">Immagine intera</button><button type="button" class="btn r" data-a="no">Annulla</button></div></div>';
  document.body.appendChild(dl);const cv=dl.querySelector("canvas");
  const disegna=()=>{const c=S.orig,q=Math.min(1,520/Math.max(c.width,c.height));cv.width=Math.round(c.width*q);cv.height=Math.round(c.height*q);const x=cv.getContext("2d");x.drawImage(c,0,0,cv.width,cv.height);
    x.fillStyle="rgba(0,0,0,.6)";const W=cv.width,H=cv.height;x.fillRect(0,0,W,H*k.t);x.fillRect(0,H*(1-k.b),W,H*k.b);x.fillRect(0,H*k.t,W*k.l,H*(1-k.t-k.b));x.fillRect(W*(1-k.r),H*k.t,W*k.r,H*(1-k.t-k.b));
    x.strokeStyle="#F5B82E";x.lineWidth=2;x.strokeRect(W*k.l,H*k.t,W*(1-k.l-k.r),H*(1-k.t-k.b));};
  const sinc=()=>{dl.querySelectorAll("[data-k]").forEach(r=>r.value=(k[r.dataset.k]*100).toFixed(1));disegna();};
  dl.querySelectorAll("[data-k]").forEach(r=>r.oninput=()=>{k[r.dataset.k]=r.value/100;disegna();});
  dl.querySelector('[data-a=auto]').onclick=()=>{Object.assign(k,bordi(S.orig));sinc();};
  dl.querySelector('[data-a=zero]').onclick=()=>{Object.assign(k,{t:0,b:0,l:0,r:0});sinc();};
  dl.querySelector('[data-a=no]').onclick=()=>{dl.close();dl.remove();};
  dl.querySelector('[data-a=ok]').onclick=async()=>{S.crop=Object.assign({},k);dl.close();dl.remove();await costruisci(S);S.d.querySelector("img").src=S.img.u;S.d.querySelector(".imgl").textContent="Ritagliata a mano.";controllaDoppi(S);};
  dl.showModal();disegna();
}
async function leggiCoda(){
  if(LEGGO)return;LEGGO=true;
  while(QUEUE.length){
    const S=QUEUE.shift();if(S.stato==="via"||S.stato==="pubblicata")continue;
    S.stato="leggo";S.sto("🔎 Leggo la locandina…","y");aggTutte();
    try{
      const d=new FormData();d.append("azione","leggi");d.append("img",S.img.l,"locandina.jpg");
      const o=await api("POST",d);riempi(S,o.ev||{});
      S.stato="pronta";S.sto("✨ Dati compilati in automatico: controlla e premi Pubblica","g");
    }catch(x){S.stato="pronta";S.sto("✍️ Non sono riuscito a leggerla: compila i campi a mano","r");S.d.querySelector(".err").textContent=x.message;}
    aggTutte();
  }
  LEGGO=false;
}
function aggTutte(){
  const pr=SCHEDE.filter(S=>S.stato==="pronta"),att=SCHEDE.filter(S=>S.stato==="coda"||S.stato==="leggo");
  $("nall").hidden=!pr.length&&!att.length;
  $("npuball").textContent="✅ Pubblica tutte ("+pr.length+")";$("npuball").disabled=!pr.length||!!att.length;
  $("nstato").textContent=att.length?"Sto leggendo "+att.length+" locandin"+(att.length>1?"e":"a")+"…":"";
}
async function pubblica(S,muto){
  const f=S.d.querySelector("form"),E=f.elements,er=S.d.querySelector(".err");er.textContent="";
  if(!S.img){er.textContent="Immagine non pronta.";return false;}
  if(!E.n.value.trim()||!E.s.value||!E.l.value.trim()||!E.z.value.trim()){er.textContent="Servono almeno nome, primo giorno, luogo e paese.";return false;}
  if(!COMUNI.includes(E.z.value.trim())){er.textContent="Il paese deve essere un comune della provincia di Avellino: sceglilo dall’elenco.";E.z.classList.add("no");return false;}
  const d=new FormData();["n","s","e","h","z","c","l","p","pt","x"].forEach(k=>d.append(k,E[k].value.trim()));if(E.top.checked)d.append("top","1");
  d.append("ar",String(S.img.ar));d.append("locandina",S.img.b,"locandina."+(S.img.b.type==="image/webp"?"webp":"jpg"));
  if(S.img.m)d.append("mini",S.img.m,"mini."+(S.img.m.type==="image/webp"?"webp":"jpg"));
  const bt=S.d.querySelector("[data-a=pub]");bt.disabled=true;bt.textContent="Pubblico…";
  try{await api("POST",d);S.stato="pubblicata";S.d.classList.add("fatto");f.remove();S.d.querySelector(".acts").remove();S.d.querySelector(".dupw").innerHTML="";
    S.sto("✅ Pubblicata: "+E.n.value.trim()+" · sul sito entro un minuto","g");
    if(!muto){await carica();toast("Pubblicata sul sito");}
    aggTutte();return true;}
  catch(x){er.textContent=x.message;bt.disabled=false;bt.textContent="✅ Pubblica";return false;}
}
$("nfiles").onchange=e=>{[...e.target.files].forEach(f=>SCHEDE.push(nuovaScheda(f)));e.target.value="";aggTutte();};
$("npuball").onclick=async()=>{
  const L=SCHEDE.filter(S=>S.stato==="pronta");if(!L.length)return;
  if(!confirm("Pubblico "+L.length+" locandin"+(L.length>1?"e":"a")+" sul sito?"))return;
  $("npuball").disabled=true;let ok=0;
  for(const S of L)if(await pubblica(S,true))ok++;
  await carica();toast(ok+" pubblicat"+(ok===1?"a":"e")+" sul sito"+(ok<L.length?" · "+(L.length-ok)+" da sistemare":""));aggTutte();
};
/* ===== dati: tutto quello che serve al pannello ===== */
let NOMI={},SITO=[];
function nomi(app){
  SITO.forEach(e=>NOMI[e.im]=e);app.forEach(e=>NOMI[e.im]=e);
  const ritocca=(e,M)=>{const m=M&&M[e.im];if(!m)return e;const o=Object.assign({},e,{mod:1});if(m.s&&(m.s!==e.s||(m.e||null)!==(e.e||null)))delete o.r;for(const k in m)if(m[k]===null)delete o[k];else o[k]=m[k];return o;};
  TUTTI=SITO.map(e=>ritocca(e,RIT.modifiche)).concat(app.map(e=>Object.assign({},e,{kv:1}))).filter(e=>e&&e.s&&e.n&&e.im&&iso(e.e||e.s)>=OGGI);
}

/* ===== STATISTICHE delle locandine ===== */
const SCK=[["vt","🏠","In vetrina"],["v","👀","Aperture"],["pg","📄","Pagina"],["nav","📍","Portami lì"],["shr","📤","Condivisi"],["cal","📅","Calendario"],["ig","📸","Instagram"],["sv","♥","Salvati"],["dl","⬇️","Scaricati"]];
const celle=c=>'<div class="scg">'+SCK.map(([k,i,nm])=>'<div class="scn'+(c[k]?'':' z')+'"><span>'+i+' '+nm+'</span><b>'+nf(c[k])+'</b></div>').join("")+'</div>';
const statTesto=(n,c)=>"📊 «"+n+"» su Serate Irpinia\n"+nf((c.v||0)+(c.pg||0))+" persone hanno aperto la locandina\n"+(c.vt?nf(c.vt)+" l’hanno vista nella vetrina in home\n":"")+nf(c.nav)+" hanno chiesto le indicazioni per arrivare\n"+nf(c.shr)+" l’hanno condivisa\n"+nf(c.cal)+" l’hanno salvata nel calendario\n"+nf(c.sv)+" l’hanno salvata tra i preferiti\n"+nf(c.dl)+" hanno scaricato la locandina\n\nVuoi la locandina fissata in prima posizione o nelle storie Instagram? Scrivici!";
const stSub=c=>["👀 "+nf((c.v||0)+(c.pg||0)),c.vt?"🏠 "+nf(c.vt):"",c.nav?"📍 "+nf(c.nav):"",c.shr?"📤 "+nf(c.shr):"",c.sv?"♥ "+nf(c.sv):""].filter(Boolean).map(x=>"<span>"+x+"</span>").join(" ");
function stTot(){const T={},L=Object.values(STAT);SCK.forEach(([k])=>T[k]=L.reduce((s,c)=>s+(c[k]||0),0));$("stsum").innerHTML='<div class="sc sct"><div class="azn">'+nf(repTot(T))+'<small>interazioni da sempre, su '+pl(Object.keys(STAT).length,"locandina","locandine")+'</small></div>'+celle(T)+'</div>';}
/* soloNumeri: arrivano numeri nuovi mentre guardi: cambiano al loro posto, senza spostare le righe sotto il dito */
function statistiche(soloNumeri){
  stTot();
  if(soloNumeri===true){$("stat").querySelectorAll(".sc[data-im]").forEach(d=>{const c=STAT[d.dataset.im]||{},t=nf(stVal(c)),e=d.querySelector("em b"),s=d.querySelector(".sch small");if(e.textContent!==t)e.textContent=t;const u=stSub(c);if(s.dataset.s!==u){s.dataset.s=u;s.innerHTML=u;}const g=d.querySelector(".scg");if(g)g.outerHTML=celle(c);});return;}
  const so=$("stord").value||"tot",su=$("stdir").value==="su",q=norm($("stq").value);
  const L=Object.entries(STAT).map(([im,c])=>({im,e:chiE(im),c})).filter(r=>!q||norm(r.e.n+" "+(r.e.z||"")).includes(q)).sort((a,b)=>(su?stVal(a.c)-stVal(b.c):stVal(b.c)-stVal(a.c))||String(a.e.n).localeCompare(b.e.n,"it"));
  titolo();if(!L.length){if($("stat")._io)$("stat")._io.disconnect();$("stat").innerHTML='<p class="vuoto">'+(q?"Nessuna locandina con questo nome.":"Ancora nessun dato: i numeri arrivano man mano che le persone aprono le locandine.")+'</p>';return;}
  const nome=so==="tot"?"interazioni":(SCK.find(k=>k[0]===so)||[])[2].toLowerCase();
  aPezzi($("stat"),L,(r,i)=>'<div class="sc" data-im="'+esc(r.im)+'"><button type="button" class="sch" aria-expanded="false"><span class="n0">'+(i+1)+'</span>'+fotina(r.e)+'<div><b>'+esc(r.e.n)+'</b><small class="nw" data-s="'+esc(stSub(r.c))+'">'+stSub(r.c)+'</small></div><em><b>'+nf(stVal(r.c))+'</b><small>'+nome+'</small></em>'+ic("giu")+'</button></div>',40);
}
const stVal=c=>{const so=$("stord").value||"tot";return so==="tot"?repTot(c):+c[so]||0;};
$("stord").innerHTML=[["tot","🔥 Interazioni"]].concat(SCK.map(([k,i,n])=>[k,i+" "+n])).map(([k,t])=>'<option value="'+k+'">'+t+'</option>').join("");
$("stord").value=localStorage.getItem("si_stord")||"tot";if(!$("stord").value)$("stord").value="tot";$("stdir").value=localStorage.getItem("si_stdir")||"giu";
["stord","stdir"].forEach(i=>$(i).onchange=e=>{localStorage.setItem("si_"+i,e.target.value);$("stat")._n=0;statistiche();});
$("stq").oninput=()=>presto("stq",()=>{$("stat")._n=0;statistiche();},160);
$("stat").onclick=async ev=>{const r=ev.target.closest(".sc[data-im]");if(!r)return;const im=r.dataset.im,e=chiE(im),c=STAT[im]||{},a=ev.target.closest("[data-a]");
  if(a){if(a.dataset.a==="rep")copia(statTesto(e.n,c),a);else if(a.dataset.a==="ev")cercaEvento(e.n);return;}
  const h=ev.target.closest(".sch");if(!h)return;const ap=!r.classList.contains("ap2");r.classList.toggle("ap2",ap);h.setAttribute("aria-expanded",ap);const v=r.querySelector(".scd");if(!ap){if(v)v.remove();return;}
  const fin=!TUTTI.some(x=>x.im===im);r.insertAdjacentHTML("beforeend",'<div class="scd">'+(e.s?'<p class="leg">'+esc(repData(e))+(e.z?" · "+esc([e.l&&e.l!==e.z?e.l:"",e.z].filter(Boolean).join(", ")):"")+(fin?" · evento finito":"")+'</p>':"")+celle(c)+'<div class="acts"><button type="button" class="btn p" data-a="rep">'+ic("copia")+'Copia il report</button>'+(fin?"":'<button type="button" class="btn o p" data-a="ev">Apri in Eventi</button>')+'</div></div>');
};

/* ===== REPORT per gli organizzatori (eventi finiti) ===== */
let ARCH=[],REPF="da",BSTO=[];
window.prefSalva=(k,v)=>{clearTimeout(prefSalva["t"+k]);prefSalva["t"+k]=setTimeout(()=>ntApi({azione:"pref",k,v}).catch(()=>{}),800);};
const REPK="si_rep_inviati",repInv=()=>{try{return JSON.parse(localStorage.getItem(REPK)||"{}")}catch(_){return{}}};
const repTot=c=>(c.v||0)+(c.pg||0)+(c.vt||0)+(c.nav||0)+(c.shr||0)+(c.cal||0)+(c.ig||0)+(c.sv||0)+(c.dl||0);
const repData=e=>{const f=x=>new Date(x+"T12:00").toLocaleDateString("it-IT",{weekday:"short",day:"numeric",month:"short"});return e.e&&e.e!==e.s?"dal "+f(e.s)+" al "+f(e.e):f(e.s);};
const repRighe=c=>[[(c.v||0)+(c.pg||0),"👀","persone hanno aperto la locandina","persona ha aperto la locandina"],[c.vt||0,"🏠","l’hanno vista nella vetrina in home","l’ha vista nella vetrina in home"],[c.nav||0,"📍","hanno chiesto le indicazioni per arrivare","ha chiesto le indicazioni per arrivare"],[c.shr||0,"📤","l’hanno condivisa con gli amici","l’ha condivisa con gli amici"],[c.sv||0,"❤️","l’hanno salvata tra i preferiti","l’ha salvata tra i preferiti"],[c.cal||0,"📅","l’hanno aggiunta al calendario","l’ha aggiunta al calendario"],[c.dl||0,"⬇️","hanno scaricato la locandina","ha scaricato la locandina"],[c.ig||0,"📸","hanno aperto il vostro Instagram","ha aperto il vostro Instagram"]].filter(r=>r[0]>0);
function repTesto(e,c){
  const R=repRighe(c),dove=[e.l&&e.l!==e.z?e.l:"",e.z].filter(Boolean).join(", ");
  return "Ciao! 👋 Ecco com’è andato «"+e.n+"» ("+repData(e)+(dove?", "+dove:"")+") su Serate Irpinia:\n\n"+
    (R.length?R.map(r=>r[1]+" "+r[0]+" "+(r[0]===1?r[3]:r[2])).join("\n"):"La locandina è stata pubblicata sul sito, sulla mappa e nella pagina del paese.")+
    "\n\nGrazie per averci fatto conoscere l’evento! 🙏 Per i prossimi mandateci pure la locandina in privato o caricatela da serateirpinia.it (pulsante «Pubblica un evento»): è gratis.\nSe volete più visibilità (locandina fissata in alto, storie o post su Instagram, banner sul sito) scriveteci.\n\nSerate Irpinia · serateirpinia.it · @serateirpinia";
}
function repImg(e){
  if(!e.src)return Promise.resolve(null);
  return new Promise(r=>{const i=new Image();i.crossOrigin="anonymous";i.onload=()=>r(i);i.onerror=()=>r(null);i.src=e.src+(e.src.startsWith("/api/")?(e.src.includes("?")?"&":"?")+"min=1":"");});
}
async function repCanvas(e,c){
  const W=1080,H=1350,cv=document.createElement("canvas");cv.width=W;cv.height=H;const x=cv.getContext("2d");
  const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,"#0b1226");g.addColorStop(1,"#141d3a");x.fillStyle=g;x.fillRect(0,0,W,H);
  const rr=(X,Y,w,h,r)=>{x.beginPath();x.moveTo(X+r,Y);x.arcTo(X+w,Y,X+w,Y+h,r);x.arcTo(X+w,Y+h,X,Y+h,r);x.arcTo(X,Y+h,X,Y,r);x.arcTo(X,Y,X+w,Y,r);x.closePath();};
  const F='"Barlow Condensed","Arial Narrow",system-ui,sans-serif',F2='system-ui,-apple-system,"Segoe UI",sans-serif';
  x.fillStyle="#ffd23f";x.font="800 italic 46px "+F;x.fillText("SERATE IRPINIA",64,104);
  x.fillStyle="rgba(255,255,255,.7)";x.font="500 30px "+F2;x.fillText("Report del vostro evento",64,150);
  const im=await repImg(e);let ty=200;
  if(im){const w=300,h=Math.min(420,w*im.height/im.width);x.save();rr(64,ty,w,h,22);x.clip();x.drawImage(im,64,ty,w,h);x.restore();}
  const tx=im?400:64,tw=W-tx-64;
  const wrap=(t,X,Y,w,lh,max)=>{const p=String(t).split(" ");let l="",n=0;for(const q of p){const k=l?l+" "+q:q;if(x.measureText(k).width>w&&l){x.fillText(l,X,Y+n*lh);n++;l=q;if(n>=max-1){/*ultima*/}}else l=k;}x.fillText(l,X,Y+n*lh);return Y+(n+1)*lh;};
  x.fillStyle="#fff";x.font="800 58px "+F;let y=wrap(e.n,tx,ty+52,tw,62,4);
  x.fillStyle="rgba(255,255,255,.75)";x.font="500 30px "+F2;y=wrap(repData(e),tx,y+18,tw,40,2);
  y=wrap([e.l&&e.l!==e.z?e.l:"",e.z].filter(Boolean).join(", "),tx,y+4,tw,40,3);
  let by=Math.max(y,ty+(im?440:0))+40;
  const R=repRighe(c).slice(0,6);
  const cw=(W-128-24)/2,ch=150;
  R.forEach((r,i)=>{const X=64+(i%2)*(cw+24),Y=by+Math.floor(i/2)*(ch+22);x.fillStyle="rgba(255,255,255,.06)";rr(X,Y,cw,ch,24);x.fill();
    x.fillStyle="#fff";x.font="52px "+F2;x.fillText(r[1],X+26,Y+72);x.fillStyle="#ffd23f";x.font="800 72px "+F;x.fillText(String(r[0]),X+104,Y+78);
    x.fillStyle="rgba(255,255,255,.8)";x.font="500 25px "+F2;wrap(r[0]===1?r[3]:r[2],X+26,Y+116,cw-40,28,2);x.fillStyle="#fff";});
  const fy=by+Math.ceil(R.length/2)*(ch+22)+30,tot=repTot(c);
  if(R.length&&fy<H-330){x.fillStyle="rgba(255,210,63,.12)";rr(64,fy,W-128,150,28);x.fill();x.fillStyle="#ffd23f";x.font="800 84px "+F;x.textAlign="center";x.fillText(String(tot),W/2,fy+88);x.fillStyle="rgba(255,255,255,.85)";x.font="500 28px "+F2;x.fillText("interazioni totali con il vostro evento",W/2,fy+128);x.textAlign="left";}
  if(R.length&&fy+190<H-260){x.fillStyle="rgba(255,255,255,.85)";x.font="600 34px "+F2;x.textAlign="center";x.fillText("Grazie per averci fatto conoscere l’evento! 🙏",W/2,Math.min(fy+250,H-220));x.textAlign="left";}
  if(!R.length){x.fillStyle="rgba(255,255,255,.8)";x.font="500 34px "+F2;wrap("La locandina è stata pubblicata sul sito, sulla mappa e nella pagina del paese.",64,by+40,W-128,46,3);}
  x.fillStyle="#ffd23f";rr(64,H-170,W-128,96,48);x.fill();x.fillStyle="#111";x.font="800 40px "+F;x.textAlign="center";x.fillText("serateirpinia.it  ·  @serateirpinia",W/2,H-108);x.textAlign="left";
  return new Promise(r=>cv.toBlob(r,"image/png"));
}
const repDaInviare=()=>{const inv=repInv();return ARCH.filter(e=>!inv[e.im]&&repTot(STAT[e.im]||{})>0).length+BSTO.filter(x=>!inv["sp:"+x.id]).length;};
{const v=localStorage.getItem("si_repo");if(v)$("repo").value=v;if(!$("repo").value)$("repo").value="tot";}
$("repo").onchange=e=>{localStorage.setItem("si_repo",e.target.value);prefSalva("repo",e.target.value);$("rep")._n=0;report();};
function report(){
  const inv=repInv(),q=norm($("repq").value),ord=$("repo").value||"tot",dat=(a,b)=>(b.e.e||b.e.s).localeCompare(a.e.e||a.e.s);
  const val=c=>ord==="tot"?repTot(c):ord==="ape"?(c.v||0)+(c.pg||0):(c[ord]||0);
  const L=ARCH.map(e=>({e,c:STAT[e.im]||{}})).sort((a,b)=>ord==="dat"?dat(a,b):(val(b.c)-val(a.c))||dat(a,b));
  const SP=BSTO.filter(x=>REPF==="da"?!inv["sp:"+x.id]:REPF==="ok"?inv["sp:"+x.id]:true).filter(x=>!q||norm(x.nome).includes(q));
  $("repsp").innerHTML=SP.length?'<h3 class="sph">Sponsor finiti</h3>'+SP.slice(0,30).map(x=>spCard(x,inv)).join("")+'<h3 class="sph">Eventi finiti</h3>':"";
  let V=REPF==="da"?L.filter(r=>!inv[r.e.im]&&repTot(r.c)>0):REPF==="ok"?L.filter(r=>inv[r.e.im]):L;
  if(q)V=V.filter(r=>norm(r.e.n+" "+(r.e.z||"")+" "+(r.e.l||"")).includes(q));
  titolo();if(!V.length){if($("rep")._io)$("rep")._io.disconnect();$("rep").innerHTML='<p class="vuoto">'+(q?"Nessun evento con questo nome.":REPF==="da"?"Nessun report da inviare: quando un evento finisce compare qui.":REPF==="ok"?"Non hai ancora segnato report come inviati.":"Nessun evento finito.")+'</p>';return;}
  aPezzi($("rep"),V,({e,c})=>{const R=repRighe(c),ok=!!inv[e.im];
    return '<div class="rp'+(ok?" ok":"")+'" data-im="'+esc(e.im)+'">'+fotina(e)+'<div class="rt"><h4>'+esc(e.n)+'</h4><p class="q">'+esc(cap(repData(e)))+' · '+esc([e.l&&e.l!==e.z?e.l:"",e.z].filter(Boolean).join(", "))+(ok?' · ✅ inviato '+esc(new Date(inv[e.im]).toLocaleDateString("it-IT",{day:"numeric",month:"short"})):"")+'</p>'+
    (R.length?'<div class="nn">'+R.slice(0,6).map(r=>'<span>'+r[1]+' <b>'+nf(r[0])+'</b></span>').join("")+'</div>':'<p class="zero">Nessun dato registrato per questo evento.</p>')+'</div>'+
    '<div class="bt"><button type="button" class="btn" data-a="txt">'+ic("copia")+'Testo</button><button type="button" class="btn o" data-a="img">'+ic("foto")+'Immagine</button><button type="button" class="btn '+(ok?"o":"ok")+'" data-a="inv">'+(ok?"↩ Da inviare":ic("ok")+"Inviato")+'</button></div></div>';},24);
}
/* manda un'immagine: sul telefono apre Condividi, sul PC la scarica */
async function mandaImg(bl,nome,testo){const f=new File([bl],nome,{type:"image/png"});
  if(navigator.canShare&&navigator.canShare({files:[f]})&&matchMedia("(pointer:coarse)").matches){try{await navigator.share({files:[f],text:testo});return;}catch(e){if(e.name==="AbortError")return;}}
  const a=document.createElement("a");a.href=URL.createObjectURL(bl);a.download=nome;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast("Immagine scaricata ✓");}
/* i caratteri del sito, per le immagini da mandare (si caricano solo quando servono) */
let CARATT=null;const caratteri=()=>CARATT||(CARATT=new Promise(si=>{const l=document.createElement("link");l.rel="stylesheet";l.href="/vendor/font/caratteri.css";l.onload=()=>Promise.all(["700 40px","800 40px","italic 800 40px"].map(f=>document.fonts.load(f+' "Barlow Condensed"','Aà1'))).then(si,si);l.onerror=si;document.head.appendChild(l);setTimeout(si,3500);}));
$("rep").onclick=async ev=>{const b=ev.target.closest("[data-a]"),d=b&&b.closest("[data-im]");if(!d)return;const e=ARCH.find(x=>x.im===d.dataset.im),c=STAT[e.im]||{},a=b.dataset.a;
  if(a==="txt")copia(repTesto(e,c),b);
  else if(a==="img"){b.disabled=true;try{await caratteri();await mandaImg(await repCanvas(e,c),"report-"+e.im+".png",repTesto(e,c));}catch(x){ko("Immagine non riuscita");}b.disabled=false;}
  else if(a==="inv")repSegna(e.im,d);};
function repSegna(k,d){const I=repInv(),era=I[k];if(era)delete I[k];else I[k]=Date.now();localStorage.setItem(REPK,JSON.stringify(I));prefSalva("rep",I);SPORCO.add("home");badge();
  const fine=()=>{report();if(!era)toast("Segnato come inviato ✓",async()=>{const J=repInv();delete J[k];localStorage.setItem(REPK,JSON.stringify(J));prefSalva("rep",J);SPORCO.add("home");badge();report();});};
  if(d&&REPF!=="tutti"){d.classList.add("via");setTimeout(fine,220);}else fine();}
$("repf").onclick=e=>{const b=e.target.closest("[data-f]");if(!b)return;REPF=b.dataset.f;scegli($("repf"),b);$("rep")._n=0;report();};
$("repq").oninput=()=>presto("repq",()=>{$("rep")._n=0;report();},160);

/* ===== RICERCA del mattino ===== */
const ricNovita=()=>{const u=RIC&&RIC.rapporti&&RIC.rapporti[0];return u&&u.data===gRoma()?["aggiunti","proposti","aggiornati","tolti"].reduce((s,k)=>s+(u[k]||[]).length,0):0;};
function ricercaHome(){
  const R=RIC,u=R&&R.rapporti&&R.rapporti[0];if(!u){$("ricH").innerHTML='<p class="leg">Il primo rapporto arriva domani mattina.</p>';return;}
  const A=(u.aggiunti||[]).concat(u.proposti||[]);
  $("ricH").innerHTML='<div class="rr"><b>'+esc(cap(gl(iso(u.data))))+(u.ora?", ore "+esc(u.ora):"")+'</b><div class="kpr" style="margin:10px 0">'+[[A.length,"trovati"],[(u.aggiornati||[]).length,"aggiornati"],[(u.tolti||[]).length,"tolti"],[(u.scartati||[]).length,"scartati"]].map(x=>'<div class="kp"><b>'+nf(x[0])+'</b><span>'+x[1]+'</span></div>').join("")+'</div>'+(A.length?'<ul>'+A.slice(0,5).map(x=>'<li><b>'+esc(x.n)+'</b> · '+esc(x.z)+'</li>').join("")+(A.length>5?'<li class="leg">e altri '+(A.length-5)+'…</li>':"")+'</ul>':"")+'</div>'+(R.sospesi&&R.sospesi.length?'<p class="leg">⏳ In sospeso: '+R.sospesi.map(x=>esc(x.n)).join(", ")+'</p>':"");
}
function ricerca(){
  const box=$("ric"),R=RIC;if(!R||!R.rapporti){box.innerHTML='<p class="vuoto">Ancora nessun rapporto: il primo arriva domani mattina.</p>';return;}
  const f=u=>u?' · <a href="'+esc(u)+'" target="_blank" rel="noopener">fonte</a>':"",gg=s=>gl(iso(s));
  const V=[["Da approvare (vedi Proposte)","📥","proposti",x=>(x.s?' · '+esc(gg(x.s)):"")+f(x.fonte)],["Aggiunti","✅","aggiunti",x=>(x.s?' · '+esc(gg(x.s)):"")+f(x.fonte)],["Aggiornati","✏️","aggiornati",x=>x.cosa?': '+esc(x.cosa)+f(x.fonte):f(x.fonte)],["Tolti (annullati)","🗑️","tolti",x=>(x.motivo?': '+esc(x.motivo):"")+f(x.fonte)],["Parlano di noi","📰","articoli",null],["Non aggiunti","⏭️","scartati",x=>(x.motivo?': '+esc(x.motivo):"")+f(x.fonte)]];
  box.innerHTML=(R.sospesi&&R.sospesi.length?'<div class="rr"><h3>⏳ In sospeso</h3><ul>'+R.sospesi.map(x=>'<li><b>'+esc(x.n)+'</b> · '+esc(x.z)+': '+esc(x.motivo)+f(x.fonte)+'</li>').join("")+'</ul></div>':"")+
   R.rapporti.slice(0,10).map((r,i)=>{const P=V.filter(v=>(r[v[2]]||[]).length);
    return '<details class="rr"'+(i<1?" open":"")+'><summary><b>'+esc(cap(gg(r.data)))+'</b><span>'+(P.length?P.map(v=>'<i title="'+v[0]+'">'+v[1]+" "+r[v[2]].length+'</i>').join(""):"nessuna novità")+'</span></summary>'+(r.nota?'<p class="leg">'+esc(r.nota)+'</p>':"")+
     P.map(v=>'<div class="t">'+v[1]+" "+v[0]+' ('+r[v[2]].length+')</div><ul>'+r[v[2]].map(x=>v[3]?'<li><b>'+esc(x.n)+'</b>'+(x.z?' · '+esc(x.z):"")+v[3](x)+'</li>':'<li><b>'+esc(x.sito||"")+'</b> · '+esc(x.titolo||"")+f(x.url)+'</li>').join("")+'</ul>').join("")+'</details>';}).join("");
}
/* ===== BANNER sponsor: impostazioni e statistiche ===== */
let BCONF={},BSTAT=[];const BNOMI={vetrina:"Locandina sponsor nella vetrina",lista:"Card tra gli eventi"};
function bSomma(s,f){let v=0,c=0;BSTAT.forEach(r=>{if(r.s===s&&f(r)){v+=r.v;c+=r.c;}});return {v,c};}
function bCTR(v,c){return v?(c/v*100).toLocaleString("it-IT",{maximumFractionDigits:1})+"%":"–";}
function spNum(x){const R=BSTAT.filter(r=>r.s===x.s&&r.sp===x.nome&&(!x.dal||r.g>=x.dal)&&(!x.al||r.g<=x.al));return {R,v:R.reduce((a,r)=>a+r.v,0),k:R.reduce((a,r)=>a+r.c,0)};}
function spTesto(x,finito){const {R,v,k}=spNum(x),s=x.s,g0=R.length?R[0].g:(x.dal||gRoma()),fin=x.al||gRoma(),best=R.slice().sort((a,b)=>b.v-a.v)[0];
  return "📣 "+(finito?"Report finale del tuo banner":"Il tuo banner")+" su Serate Irpinia\n"+(s==="vetrina"?"Spazio: locandina sponsor nella vetrina della home":"Spazio: card tra gli eventi della home")+"\nPeriodo: dal "+fmtG(x.dal||g0)+(finito?" al "+fmtG(fin):" a oggi ("+fmtG(gRoma())+")")+"\n\n👀 "+v.toLocaleString("it-IT")+" visualizzazioni\n👆 "+k+" clic sul banner ("+bCTR(v,k)+")\n"+(best?"📈 Giorno migliore: "+fmtG(best.g)+" con "+best.v+" visualizzazioni\n":"")+"\nI numeri contano le persone reali che hanno visto il banner sul sito (almeno un secondo sullo schermo, una volta per visita) e quelle che lo hanno toccato. Bot esclusi.\n\n"+(finito?"Grazie per aver scelto Serate Irpinia! Se vuoi ripartire, scrivici 🙌\n":"")+"serateirpinia.it · @serateirpinia";}
async function spCopia(t,msg){try{await navigator.clipboard.writeText(t);toast(msg||"Copiato");}catch(_){prompt("Copia il testo:",t);}}
function spCard(x,inv){const {v,k}=spNum(x),ok=inv&&inv["sp:"+x.id];
  return '<div class="rp'+(ok?" ok":"")+'" data-sp="'+esc(x.id)+'"><div class="ni sp">📣</div><div class="rt"><h4>'+esc(x.nome)+'</h4><p class="q">'+esc(BNOMI[x.s]||x.s)+' · dal '+esc(fmtG(x.dal||x.fine))+' al '+esc(fmtG(x.al||x.fine))+(ok?' · ✅ inviato':'')+'</p><div class="nn"><span>👀 <b>'+nf(v)+'</b> viste</span><span>👆 <b>'+nf(k)+'</b> clic</span><span>'+bCTR(v,k)+'</span></div></div>'
   +'<div class="acts"><button class="btn" type="button" data-spc="'+esc(x.id)+'">'+ic("copia")+'Copia il report</button>'+(inv?'<button class="btn '+(ok?"o":"ok")+'" type="button" data-spi="'+esc(x.id)+'">'+(ok?'↩ Da inviare':ic("ok")+'Inviato')+'</button>':'')+'</div></div>';}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-spc],[data-spi]");if(!b)return;
  if(b.dataset.spc){const x=BSTO.find(y=>y.id===b.dataset.spc);if(x)spCopia(spTesto(x,true),"Report copiato: mandalo allo sponsor");}else repSegna("sp:"+b.dataset.spi,b.closest(".rp"));});
/* numeri di uno spazio: si aggiornano da soli anche mentre stai compilando il modulo sotto */
function bNumeri(s){
  const d=document.querySelector('.bsp[data-s="'+s+'"]');if(!d)return;const b=BCONF[s]||{},oggi=gRoma(),dal=b.dal||"",al=b.al||"",att=b.on&&b.nome,per=n=>bSomma(s,r=>r.g>=gRoma(n-1));
  const S7=per(7),S30=per(30),TOT=bSomma(s,()=>true),SP=att?bSomma(s,r=>r.sp===b.nome&&(!dal||r.g>=dal)&&(!al||r.g<=al)):null,T=bSomma(s,r=>r.g===oggi);
  const K=[["oggi",T,"viste oggi"],["g7",S7,"viste in 7 giorni"],["g30",S30,"viste in 30 giorni"],["tot",TOT,"viste da sempre"]].concat(SP?[["sp",SP,"viste di "+b.nome]]:[]),bk=d.querySelector(".bk");
  if(bk.children.length!==K.length)bk.innerHTML=K.map(x=>'<div data-k="'+x[0]+'"></div>').join("");
  K.forEach(([k,x,t],i)=>{const h='<b>'+nf(x.v)+'</b><span>'+esc(t)+'</span><em>👆 '+pl(x.c,"clic","clic")+(x.v&&x.c?" · "+bCTR(x.v,x.c):"")+'</em>',el=bk.children[i];if(el._h!==h){const era=el._h;el._h=h;el.innerHTML=h;if(era){el.classList.remove("fl");void el.offsetWidth;el.classList.add("fl");}}});
  const D=[...Array(14)].map((_,k)=>gRoma(13-k)).map(g=>{const x=bSomma(s,r=>r.g===g),q=new Date(g+"T12:00");return {v:x.v,l:q.getDate(),l2:x.c?"👆"+x.c:"–",og:g===oggi,fe:q.getDay()%6===0,t:"<b>"+cap(gLungo(g))+"</b>: "+pl(x.v,"vista","viste")+", "+pl(x.c,"clic","clic")+(x.v&&x.c?" ("+bCTR(x.v,x.c)+")":"")};});
  graf(d.querySelector(".bg14"),D,{h:104,nome:"Viste negli ultimi 14 giorni",nota:"Ultimi 14 giorni: sopra ogni barra le viste, sotto il giorno i clic (👆)."});
}
function bannerNumeri(){if(SEZ==="ban")["vetrina","lista"].forEach(bNumeri);else SPORCO.add("ban");if(SEZ==="home")bannerHome();else SPORCO.add("home");}
function banner(){
  const box=$("ban"),aperto={},oggi=gRoma();box.querySelectorAll("details[data-s]").forEach(d=>aperto[d.dataset.s]=d.open);
  box.innerHTML=["vetrina","lista"].map(s=>{
    const b=BCONF[s]||{},att=b.on&&b.nome,dal=b.dal||"",al=b.al||"",ora=att&&(!dal||dal<=oggi)&&(!al||al>=oggi),VE=BSTO.filter(x=>x.s===s);
    return '<div class="bsp" data-s="'+s+'"><h3>'+BNOMI[s]+'<span class="sta '+(ora?"si":att?"at":"")+'">'+(ora?"Attivo":att?"In pausa":"Libero")+'</span></h3><p class="st0">'+(ora?'<b>'+esc(b.nome)+'</b>'+(dal?' dal '+fmtG(dal):'')+(al?' al '+fmtG(al):''):att?esc(b.nome)+' non è attivo oggi'+(dal&&dal>oggi?' (parte il '+fmtG(dal)+')':al&&al<oggi?' (scaduto il '+fmtG(al)+')':''):'Mostra «Aggiungi il tuo banner pubblicitario»')+'</p>'
     +'<div class="bk"></div><div class="bg14"></div>'
     +(att?'<div class="acts" style="margin-top:10px"><button class="btn" type="button" data-rep="'+s+'">'+ic("copia")+'Copia il report per lo sponsor</button></div>':'')
     +(VE.length?'<details class="sto"><summary>Sponsor passati ('+VE.length+')</summary>'+VE.slice(0,20).map(x=>spCard(x,null)).join("")+'</details>':'')
     +'<details data-s="'+s+'"'+(aperto[s]?' open':'')+'><summary>'+(att?'Modifica lo sponsor':'Metti uno sponsor')+'</summary><form data-s="'+s+'">'
     +'<label>Nome dello sponsor<input name="nome" maxlength="80" value="'+esc(b.nome||"")+'" placeholder="es. Discoteca Mythos"></label>'
     +'<label>Link (Instagram o sito)<input name="link" maxlength="300" value="'+esc(b.link||"")+'" placeholder="https://instagram.com/…"></label>'
     +'<label>Frase breve <span class="leg">(se non metti l’immagine)</span><input name="testo" maxlength="120" value="'+esc(b.testo||"")+'"></label>'
     +'<label>Immagine del banner <span class="leg">('+(s==="vetrina"?"verticale, come una locandina: 1080×1500":"orizzontale o quadrata, larga almeno 800 px")+')</span><input name="img" type="file" accept="image/jpeg,image/png,image/webp"></label>'
     +(b.img?'<img class="prev" src="/api/banner/img/'+s+'?v='+esc(b.img)+'" alt="">':'')
     +'<div class="two"><label>Dal<input name="dal" type="date" value="'+esc(dal)+'"></label><label>Al<input name="al" type="date" value="'+esc(al)+'"></label></div>'
     +'<label class="chk"><input name="on" type="checkbox"'+(b.on?' checked':'')+'> Attivo sul sito</label>'
     +'<div class="acts"><button class="btn ok" type="submit">Salva</button>'+(b.nome?'<button class="btn r" type="button" data-togli="'+s+'">Togli lo sponsor</button>':'')+'</div><p class="err"></p></form></details></div>';
  }).join("");
  ["vetrina","lista"].forEach(bNumeri);
  const dopo=o=>{BCONF=o.banner||{};BSTO=o.bstorico||BSTO;box.querySelectorAll("details[data-s]").forEach(d=>d.open=false);rifai("ban","home","rep");badge();};
  box.querySelectorAll("form").forEach(f=>f.onsubmit=async ev=>{ev.preventDefault();const d=new FormData(f);d.append("azione","banner");d.append("spazio",f.dataset.s);if(!f.on.checked)d.delete("on");
    if(!f.img.files[0])d.delete("img");const bt=f.querySelector("[type=submit]");bt.disabled=true;
    try{dopo(await api("POST",d));toast("Banner salvato: sul sito entro un minuto");}catch(x){f.querySelector(".err").textContent=x.message;bt.disabled=false;}});
  box.querySelectorAll("[data-togli]").forEach(b=>b.onclick=async()=>{if(!confirm("Togliere lo sponsor da questo spazio? Torna «Aggiungi il tuo banner pubblicitario». Le statistiche restano e trovi il report finale in Report."))return;
    const d=new FormData();d.append("azione","banner");d.append("spazio",b.dataset.togli);d.append("togli","1");try{dopo(await api("POST",d));toast("Sponsor tolto: il report finale è in Report");}catch(x){ko(x);}});
  box.querySelectorAll("[data-rep]").forEach(b=>b.onclick=()=>{const s=b.dataset.rep,c=BCONF[s]||{};spCopia(spTesto({s,nome:c.nome,dal:c.dal||c.inizio||"",al:c.al&&c.al<gRoma()?c.al:""},!!(c.al&&c.al<gRoma())),"Report copiato: incollalo su Instagram o WhatsApp");});
}
function bannerHome(){const o=gRoma();
  $("banH").innerHTML='<div class="bh">'+["vetrina","lista"].map(s=>{const b=BCONF[s]||{},T=bSomma(s,r=>r.g===o),S7=bSomma(s,r=>r.g>=gRoma(6)),att=b.on&&b.nome;
    return '<div><h4>'+BNOMI[s]+'<span class="sta '+(att?"si":"")+'">'+(att?esc(b.nome):"Libero")+'</span></h4><div class="kpr"><div class="kp"><b>'+nf(T.v)+'</b><span>viste oggi</span></div><div class="kp"><b>'+nf(T.c)+'</b><span>clic oggi</span></div><div class="kp"><b>'+nf(S7.v)+'</b><span>viste in 7 giorni</span></div><div class="kp"><b>'+nf(S7.c)+'</b><span>clic in 7 giorni'+(S7.c?' ('+bCTR(S7.v,S7.c)+')':'')+'</span></div></div></div>';}).join("")+'</div>';}
function bannerBump(m){const g=m.g||gRoma();let r=BSTAT.find(x=>x.g===g&&x.s===m.s&&x.sp===m.sp);if(!r){r={g,s:m.s,sp:m.sp,v:0,c:0};BSTAT.push(r);}r[m.a]++;presto("ban",bannerNumeri,500);}

/* ===== CONTATTI degli organizzatori ===== */
let RUB=[];
function rubrica(){
  const q=norm($("rubq").value),L=RUB.filter(r=>!q||norm(JSON.stringify([r.nome,r.contatto,r.tel,r.ig,r.eventi])).includes(q)||(r.tel&&/\d{3}/.test(q)&&r.tel.replace(/\D/g,"").includes(q.replace(/\D/g,""))));
  $("rub").innerHTML=!L.length?'<p class="vuoto">'+(RUB.length?"Nessun contatto trovato.":"Ancora nessun contatto. Compariranno qui da soli quando qualcuno pubblica un evento dal sito.")+'</p>'
   :'<div class="cong">'+L.map(r=>{const e=r.eventi||[],loc=[...new Set(e.map(x=>x.l).filter(Boolean))].slice(0,3).join(" · "),z=[...new Set(e.map(x=>x.z).filter(Boolean))].join(", "),n=r.nome||loc||r.contatto;
    return '<div class="box con" data-k="'+esc(r.k)+'"><span class="av">'+esc((n.replace(/[^\p{L}\p{N}]/gu,"")||"?")[0].toUpperCase())+'</span><div><b class="no">'+esc(n)+'</b><div class="du">'+esc([r.nome&&loc?loc:"",z].filter(Boolean).join(" · "))+'</div><div class="rec">'+esc(r.contatto)+'</div></div>'+
      '<button type="button" class="cestino" data-a="togli" aria-label="Togli dai contatti" title="Togli dai contatti">'+ic("x")+'</button>'+
      '<div class="acts">'+(r.tel?'<a class="btn ok p" href="tel:'+esc(r.tel)+'">📞 Chiama</a><a class="btn p wa" href="https://wa.me/'+r.tel.replace(/\D/g,"")+'" target="_blank" rel="noopener">WhatsApp</a>':'')+
      (r.ig?'<a class="btn o p" href="https://instagram.com/'+encodeURIComponent(r.ig)+'" target="_blank" rel="noopener">📸 @'+esc(r.ig)+'</a>':'')+'<button type="button" class="btn o p" data-a="nome">✏️ Nome</button></div>'+
      '<details><summary>'+pl(e.length,"evento mandato","eventi mandati")+'</summary><ul>'+e.map(x=>'<li>'+esc(x.n)+' <span class="m">· '+esc([x.l,x.z].filter(Boolean).join(", "))+(x.s?' · '+esc(new Date(x.s+"T12:00").toLocaleDateString("it-IT",{day:"numeric",month:"short",year:"numeric"})):"")+'</span></li>').join("")+'</ul></details></div>';}).join("")+'</div>';
  titolo();
}
$("rubq").oninput=()=>presto("rub",rubrica,160);
$("rub").onclick=async ev=>{const b=ev.target.closest("[data-a]"),d=b&&b.closest("[data-k]"),r=d&&RUB.find(x=>x.k===d.dataset.k);if(!r)return;
  if(b.dataset.a==="togli"){if(!confirm("Togliere "+(r.nome||r.contatto)+" dai contatti?"))return;try{await api("POST",{azione:"rubricaTogli",k:r.k});RUB=RUB.filter(x=>x!==r);rubrica();toast("Tolto dai contatti");}catch(x){ko(x);}}
  else{const nome=prompt("Nome della persona o del locale:",r.nome||"");if(nome==null)return;try{await api("POST",{azione:"rubricaNota",k:r.k,nome});r.nome=nome.trim();rubrica();}catch(x){ko(x);}}};

/* ===== si caricano i dati e si entra ===== */
async function carica(){
  const [o,S]=await Promise.all([api("GET"),fetch("/eventi.json",{cache:"no-cache"}).then(r=>r.json()).catch(()=>null)]);
  if(S)SITO=S;RIT=Object.assign({fissati:{},nascosti:[],modifiche:{},tolti:[]},o.ritocchi||{});SSERVER={};STAT=statUnisci(o.stat||{});
  ARCH=o.archivio||[];ARCHM={};ARCH.forEach(e=>ARCHM[e.im]=e);nomi(o.approvati||[]);
  RIC=o.ricerca||null;BCONF=o.banner||{};BSTAT=o.bstat||[];BSTO=o.bstorico||[];IG=o.ig||null;IGM=o.igm||null;RUB=o.rubrica||[];
  PROPL=o.proposte||[];CANDL=(o.candidati||[]).slice().sort((a,b)=>a.s<b.s?-1:1);NPROP=PROPL.length;NCAND=CANDL.length;ULTCARICA=Date.now();
  rifai();badge();setTimeout(()=>miniMancanti(o.approvati||[]),3000);
}
const dentro=si=>document.documentElement.classList.toggle("dentro",si);
let RITENTA=0;
async function entra(){
  $("lerr").textContent="";clearTimeout(RITENTA);
  try{await carica();}
  catch(e){const rete=!e.status;$("lerr").textContent=rete?"Non riesco a collegarmi: controlla la connessione. Riprovo da solo tra poco.":e.message;$("app").hidden=true;$("login").hidden=false;dentro(false);
    if(rete&&PW)RITENTA=setTimeout(()=>{if($("app").hidden)entra();},5000);return;}
  localStorage.setItem("si_admin",PW);$("login").hidden=true;$("app").hidden=false;dentro(false);ULT=Date.now();mentreVia();
  const t=localStorage.getItem("si_tab");vai(DIS[t]?t:"home");propMostra();
  ntCarica();avvSveglia();diario().then(wsConnetti);
}
$("accTutti").onclick=async()=>{if(!confirm("Pubblicare tutti i "+NCAND+" eventi trovati dalla ricerca?"))return;const b=$("accTutti"),L=CANDL.slice();b.disabled=true;let ok=0;
  for(const p of L){b.textContent="Pubblico "+(ok+1)+" di "+L.length+"…";try{await schedaC(p)._accetta();ok++;}catch(_){}}
  b.disabled=false;await carica();toast(pl(ok,"evento pubblicato","eventi pubblicati")+(ok<L.length?" · "+(L.length-ok)+" non riusciti":""));};
$("esci2").onclick=()=>{$("sheet").classList.remove("on");$("esci").click();};
$("lb").onclick=()=>$("lb").close();
$("login").onsubmit=async e=>{e.preventDefault();PW=$("pw").value;const b=e.target.querySelector(".btn");b.disabled=true;await entra();b.disabled=false;};
$("esci").onclick=async()=>{const av=AVV==="on";if(!confirm("Uscire dal pannello su questo dispositivo? Per rientrare serve la password."+(av?" Qui si spengono anche gli avvisi degli eventi da approvare.":"")))return;if(av){await avvSpegni(AVID).catch(avvStacca);avvSegna("");localStorage.removeItem("si_avvno");}if("clearAppBadge" in navigator)navigator.clearAppBadge().catch(()=>{});if(fsOn())fsToggle();localStorage.removeItem("si_admin");PW="";$("pw").value="";$("app").hidden=true;$("login").hidden=false;if(WS)WS.close();};

/* ===== DIARIO in diretta: ogni azione delle persone sul sito ===== */
let DOK=null,DR=[],DMAX=0,DF="tutto",DCHI="",DRI=null,DPOLL=false,FMAX=0,FK="",FN=60;
const DG={pag:["pagina","scorri","esci","app"],loc:["locandina","zoom","chiudi"],az:["portami","condividi","salva","calendario","instagram","scarica"],cer:["cerca","filtro","data","zona"],pul:["clic","link","mappa","modulo","errore"]};
const DIC={pagina:"📄",clic:"👆",locandina:"👁",cerca:"🔎",filtro:"🎛",data:"📅",zona:"📍",mappa:"🗺",condividi:"↗️",portami:"🧭",salva:"♥",calendario:"🗓",instagram:"📸",scarica:"⬇️",link:"🔗",modulo:"📨",zoom:"🔍",scorri:"📜",app:"📲",esci:"🚪",errore:"⚠️",chiudi:"✖️"};
const q=t=>"«"+t+"»";
function dFrase(r){const c=r.cosa||"",d=r.dett||"";switch(r.tipo){
  case"pagina":return "Ha aperto la pagina "+(c?q(c):"")+(d?" · "+d:"");
  case"locandina":return "Ha aperto la locandina "+q(c)+(d&&d!=="scheda aperta"?" "+d:"");
  case"cerca":return "Ha cercato "+q(c);
  case"filtro":return "Ha scelto il filtro "+q(c);
  case"data":return "Ha scelto la data "+c;
  case"zona":return "Ha scelto la zona "+q(c);
  case"mappa":return "Sulla mappa: "+c;
  case"condividi":return "Ha condiviso "+q(c);
  case"portami":return "Ha premuto Portami lì: "+c+(d&&!/scheda/.test(d)?" · "+d:"");
  case"salva":return "Ha salvato "+q(c);
  case"calendario":return "Ha messo in calendario "+q(c);
  case"instagram":return "Ha aperto Instagram"+(c?": "+c:"");
  case"scarica":return "Ha scaricato la locandina "+q(c);
  case"link":return "Ha premuto il link "+q(c)+(d?" → "+d:"");
  case"modulo":return "Ha inviato il modulo "+q(c.replace(/ inviato$/,""));
  case"zoom":return "Ha ingrandito la locandina";
  case"scorri":return /^(Vetrina|Vicino|Fila)/.test(r.cosa||"")?"Ha sfogliato "+c.replace(/^Vetrina in alto/,"la vetrina in alto").replace(/^Vicino a te/,"«Vicino a te»").replace(/^Fila: /,"la fila "):"Ha scorso "+c+(r.pag?" in "+r.pag:"");
  case"app":return "Ha installato l’app 📲";
  case"esci":return "Ha lasciato "+q(c)+(d?" dopo "+d.replace(" sulla pagina",""):"");
  case"errore":return "Errore sul sito: "+c+(d?" ("+d+")":"");
  case"chiudi":return "Ha chiuso "+q(c)+(d?" · "+d:"");
  default:if(/^testo «|^spazio vuoto$/.test(r.cosa||""))return "Ha toccato "+c.replace(/^testo /,"il testo ").replace(/^spazio vuoto$/,"uno spazio vuoto")+(d?" · "+d:"");return "Ha premuto "+q(c)+(d?" · "+d:"");}}
const INFO={};
const nVis=n=>n?(+n===1?"1ª visita":n+"ª visita"):"";
function dRiga(r){const I=INFO[r.v]||{};return [r.disp,I.mod,I.os,I.b,r.citta+(I.rg&&I.rg!==r.citta?" ("+I.rg+")":""),r.fonte&&r.fonte!=="Diretto"?"da "+r.fonte:"",nVis(I.n)].filter(x=>x&&x.trim()).join(" · ");}
function dDett(r){const I=INFO[r.v]||{},x=[["Ora",new Date(r.t).toLocaleString("it-IT")],["Pagina",r.pag],["Dettaglio",r.dett],["Dispositivo",[r.disp,I.mod].filter(Boolean).join(" ")],["Sistema",I.os],["Browser",I.b],["Schermo",I.sc],["Lingua",I.l],["Connessione",I.con],["Tema",I.tema],["Città",[r.citta,I.rg,I.nz].filter(Boolean).join(", ")],["Arrivato da",r.fonte],["Sito di provenienza",I.r],["Campagna",I.c],["Visite fatte",I.n],["Prima volta sul sito",I.d0&&new Date(I.d0).toLocaleDateString("it-IT")],["Codice visitatore",dChi(r.v)]];
  return x.filter(a=>a[1]!=null&&a[1]!=="").map(a=>a[0]+": <b>"+esc(String(a[1]))+"</b>").join("<br>");}
const dChi=v=>(v||"?").slice(-3).toUpperCase();
const dCol=v=>{let h=0;for(const ch of v||"")h=(h*31+ch.charCodeAt(0))%360;return "hsl("+h+",80%,65%)";};
/* chi è sul sito adesso: persone con almeno un'azione negli ultimi 5 minuti */
function dOnline(){const ora=Date.now(),P={};for(const r of DR){if(ora-r.t>5*60e3){if(ora-r.t>9*60e3)break;continue;}const p=P[r.v]||(P[r.v]={v:r.v,n:0,t0:r.t,t1:r.t,ult:r,r});p.n++;p.t0=Math.min(p.t0,r.t);if(r.t>p.t1){p.t1=r.t;p.ult=r;}}return Object.values(P).sort((a,b)=>b.t1-a.t1);}
function dOra(){const L=dOnline(),n=L.length;$("donl").textContent=n?nf(n)+" online ora":"";
  const h=L.slice(0,40).map(p=>{const I=INFO[p.v]||{},m=Math.max(1,Math.round((p.t1-p.t0)/60e3));
    return '<button type="button" class="dpc vis'+(DCHI===p.v?" on":"")+'" data-v="'+esc(p.v)+'" style="border-color:'+dCol(p.v)+'"><b style="color:'+dCol(p.v)+'">👤 '+esc(dChi(p.v))+'</b> <i>· '+esc(nVis(I.n)||"")+'</i><br>'+esc([p.r.disp,I.b].filter(Boolean).join(" · "))+'<br><i>'+esc([p.r.citta,p.r.fonte&&p.r.fonte!=="Diretto"?"da "+p.r.fonte:""].filter(Boolean).join(" · "))+'</i><br>'+pl(p.n,"azione","azioni")+' · da '+m+' min<span class="ul">'+(DIC[p.ult.tipo]||"")+" "+esc(dFrase(p.ult))+'</span></button>';}).join("");
  if($("dora")._h!==h){$("dora")._h=h;const x=$("dora").scrollLeft;$("dora").innerHTML=h;$("dora").scrollLeft=x;}}
const dLi=r=>'<li'+(r._n?' class="nw"':'')+' data-id="'+r.id+'"><time>'+new Date(r.t).toLocaleTimeString("it-IT",{hour:"2-digit",minute:"2-digit",second:"2-digit"})+'</time><span class="dic">'+(DIC[r.tipo]||"•")+'</span><div class="dtx"><b>'+esc(dFrase(r))+'</b><small>'+esc(dRiga(r))+' · <button type="button" class="vis" data-v="'+esc(r.v)+'" style="color:'+dCol(r.v)+'">👤 '+esc(dChi(r.v))+'</button></small></div></li>';
/* l'elenco: se arrivano azioni nuove si aggiungono in cima, senza rifare tutto e senza spostare quello che stai leggendo */
function diarioRender(){
  if(!DOK||SEZ!=="home"){SPORCO.add("home");return;}
  dOra();const U=$("feed"),k=DF+"|"+DCHI+"|"+FN,R=DR.filter(r=>(DF==="tutto"||DG[DF].includes(r.tipo))&&(!DCHI||r.v===DCHI)),sc=U.scrollTop;
  if(k===FK&&U.querySelector("li[data-id]")){const N=R.filter(r=>r.id>FMAX);if(N.length){const h0=U.scrollHeight;U.insertAdjacentHTML("afterbegin",N.slice(0,FN).map(dLi).join(""));const T=U.querySelectorAll("li[data-id]");for(let i=FN+20;i<T.length;i++)T[i].remove();if(sc>4)U.scrollTop=sc+U.scrollHeight-h0;}}
  else{U.innerHTML=R.length?R.slice(0,FN).map(dLi).join("")+(R.length>FN?'<li class="al">Mostra altre</li>':""):'<li class="vu"><span class="leg">'+(DR.length?"Niente con questo filtro, per ora.":"Qui compare in tempo reale tutto quello che fanno le persone sul sito: pagine aperte, locandine, pulsanti, ricerche, filtri, mappa.")+'</span></li>';if(k===FK)U.scrollTop=sc;}
  FK=k;FMAX=DMAX;DR.forEach(r=>{if(r._n)delete r._n;});
  if(DCHI){const r=DR.find(x=>x.v===DCHI);$("dchi").hidden=false;$("dchi").innerHTML='Stai seguendo solo <b style="color:'+dCol(DCHI)+'">👤 '+esc(dChi(DCHI))+'</b>'+(r?' ('+esc(dRiga(r))+')':'')+'<button type="button" class="ib" id="dchix">✕ Tutti</button>';}
  else $("dchi").hidden=true;
}
/* numeri di oggi e grafici: si rifanno solo quando arriva un riepilogo nuovo */
function diarioNumeri(){
  const I=DRI;if(I&&SEZ==="mese"&&window.meseVivo)meseVivo();if(!I||SEZ!=="home"){SPORCO.add("home");return;}
  oggiRender();meseHome();visRender(I.periodi);if(I.periodi&&I.periodi.tipi)azRender(I.periodi.tipi);if(I.periodi&&I.periodi.modi)mRender(I.periodi.modi);
  const bl=(t,L,f)=>'<div><h4>'+t+'</h4>'+(L&&L.length?righe(L.slice(0,8).map(x=>[esc(f(x)),x.n])):'<span class="leg">Ancora niente.</span>')+'</div>';
  $("driep").innerHTML='<div class="rgr">'+bl("Da dove arrivano (visite)",I.fonti,x=>x.fonte)+bl("Città, circa (persone)",I.citta,x=>x.citta)+bl("Pagine più aperte",I.pagine,x=>x.pag==="/"||!x.pag?"Home del sito":x.pag)+bl("Ricerche, ultimi 7 giorni",I.ricerche,x=>x.cosa)+'</div>'+(I.agg?'<p class="leg" style="margin-top:12px">Aggiornato alle '+hhmm(I.agg)+', si rifà ogni ora.</p>':"");
}
async function diario(){
  if(DPOLL||document.hidden||$("app").hidden)return;DPOLL=true;
  try{const o=await api("GET",null,"?diario=1&n=300"+(DMAX?"&dopo="+DMAX:""));
    if(o.manca){DOK=false;$("feed").innerHTML='<li class="vu"><span class="leg">Il diario delle visite non è attivo.</span></li>';return;}
    DOK=true;nuoveRighe(o.righe||[]);if(o.riep)DRI=o.riep;diarioRender();diarioNumeri();
  }catch(_){}finally{DPOLL=false;}
}
$("dfil").onclick=e=>{const b=e.target.closest("[data-f]");if(!b)return;DF=b.dataset.f;FN=60;scegli($("dfil"),b);$("feed").scrollTop=0;diarioRender();};
$("dchi").onclick=e=>{if(e.target.closest("#dchix")){DCHI="";FN=60;diarioRender();}};
$("feed").onclick=e=>{const b=e.target.closest(".vis");if(b){DCHI=b.dataset.v;FN=60;diarioRender();$("feed").scrollTop=0;return;}
  if(e.target.closest(".al")){FN+=100;diarioRender();return;}
  const l=e.target.closest("li[data-id]");if(!l)return;const v=l.querySelector(".dx");if(v){v.remove();return;}const r=DR.find(x=>x.id===+l.dataset.id);if(r)l.querySelector(".dtx").insertAdjacentHTML("beforeend",'<div class="dx">'+dDett(r)+'</div>');};
$("dora").onclick=e=>{const b=e.target.closest(".vis");if(!b)return;DCHI=DCHI===b.dataset.v?"":b.dataset.v;FN=60;diarioRender();$("feed").scrollTop=0;};
setInterval(()=>{if(!WSOK)diario();},5000);
setInterval(()=>{if(DOK&&SEZ==="home"&&!document.hidden&&!$("app").hidden){dOra();oggiRender();}},20000);

/* ===== azioni di ogni tipo ===== */
const AZTN={pagina:"📄 Pagine aperte",scorri:"↕️ Scorrimenti",esci:"🚪 Uscite (tempo sulla pagina)",app:"📲 App installata",locandina:"🖼️ Locandine aperte",zoom:"🔍 Zoom sulla locandina",chiudi:"✖️ Locandine chiuse",vetrina:"🎠 Viste in vetrina",portami:"📍 Portami lì",condividi:"📤 Condivisioni",salva:"⭐ Salvati",calendario:"📅 Aggiunti al calendario",instagram:"📸 Instagram",scarica:"⬇️ Scaricati",cerca:"🔎 Ricerche",filtro:"🏷️ Filtri categoria",data:"📆 Ricerche per data",zona:"🗺️ Filtri zona",clic:"👆 Pulsanti",link:"🔗 Link",mappa:"🗺️ Mappa",modulo:"📝 Modulo Pubblica evento",banner:"📣 Banner",errore:"⚠️ Errori"};
const AZTG=[["Pagine e navigazione",["pagina","scorri","esci","app"]],["Locandine",["locandina","zoom","chiudi","vetrina"]],["Azioni sugli eventi",["portami","condividi","salva","calendario","instagram","scarica"]],["Ricerche e filtri",["cerca","filtro","data","zona"]],["Pulsanti e altro",null]];
let AZTK="oggi",AZTD=null;
$("aztab").onclick=e=>{const b=e.target.closest("[data-k]");if(!b)return;AZTK=b.dataset.k;scegli($("aztab"),b);azRender(AZTD);};
function azRender(T){
  if(!T)return;AZTD=T;const L=(T[AZTK]||[]).slice().sort((a,b)=>b.n-a.n),M={},usati=new Set(),ap=$("azbox").querySelector("details[open]");L.forEach(r=>M[r.tipo]=+r.n);
  const tot=L.reduce((a,r)=>a+(+r.n),0),R=[];
  AZTG.forEach(([tit,ks])=>{const K=(ks||Object.keys(M).filter(k=>!usati.has(k))).filter(k=>M[k]);K.forEach(k=>usati.add(k));if(K.length){R.push([tit]);K.sort((a,b)=>M[b]-M[a]).forEach(k=>R.push([esc(AZTN[k]||k),M[k]]));}});
  $("azbox").innerHTML=tot?'<div class="azn">'+nf(tot)+'<small>azioni '+({oggi:"oggi",sett:"negli ultimi 7 giorni",trenta:"negli ultimi 30 giorni",tot:"da sempre"})[AZTK]+'</small></div>'+righe(L.slice(0,8).map(r=>[esc(AZTN[r.tipo]||r.tipo),+r.n,"",pc(r.n,tot)]))+(L.length>8?'<details class="tutte"'+(ap?" open":"")+'><summary>Tutte le '+L.length+' voci, divise per tipo</summary>'+righe(R)+'</details>':""):'<p class="leg">Nessuna azione in questo periodo.</p>';
  $("azdal").textContent=T.dal?"dal "+fmtG(T.dal):"";
}

/* ===== app o browser ===== */
let MTK="oggi",MTD=null;
$("mtab").onclick=e=>{const b=e.target.closest("[data-k]");if(!b)return;MTK=b.dataset.k;scegli($("mtab"),b);mRender(MTD);};
const MIC={"App installata":"📲","Safari":"🧭","Chrome":"🌐","Instagram (app)":"📸","Facebook (app)":"📘","TikTok (app)":"🎵","WhatsApp":"💬","Samsung Internet":"🌐","Firefox":"🦊","Edge":"🌐","Opera":"🌐"};
const modiRighe=L=>{const tot=L.reduce((a,r)=>a+r.n,0);return righe(L.map(r=>[(MIC[r.k]||"❔")+" "+esc(r.k),r.n,r.k==="App installata"?"g":"",pc(r.n,tot)]));};
function mRender(D){
  if(!D)return;MTD=D;const L=D[MTK]||[],tot=L.reduce((a,r)=>a+r.n,0),AT=D.appTot||{n:0},app=(L.find(r=>r.k==="App installata")||{n:0}).n;
  $("mbox").innerHTML='<div class="mtot"><div><b>'+nf(AT.n)+'</b><span>'+(AT.n===1?"persona ha":"persone hanno")+' l’app<br><small>in tutto'+(AT.dal?', dal '+fmtG(AT.dal):'')+'</small></span></div><div><b>'+nf(app)+'</b><span>l’'+(app===1?"ha usata ":"hanno usata ")+({oggi:"oggi",sett:"in 7 giorni",trenta:"in 30 giorni"})[MTK]+'<br><small>'+(tot?pc(app,tot)+" di "+pl(tot,"persona","persone"):"nessuna visita")+'</small></span></div></div>'+(tot?modiRighe(L):"")+'<p class="leg" style="margin-top:12px">Persone diverse, per come aprono il sito. Chi ha usato anche una sola volta l’app conta come app.</p>';
}

/* ===== visite: periodi, ore del giorno, giorni della settimana ===== */
function visRender(P){
  if(!P)return;const I=(P.giorni||[]).filter(d=>d.g<gRoma()),med=I.length?I.reduce((a,d)=>a+d.visite,0)/I.length:0;
  const C=[["Ieri",P.ieri,""],["Ultimi 7 giorni",P.sett,""],["Questo mese",P.mese,P.mesePrima&&P.mesePrima.visite?"mese scorso: "+nf(P.mesePrima.visite)+" visite":""],["Ultimi 30 giorni",P.trenta,P.nuovi30?nf(P.nuovi30)+" persone nuove":""],["Da sempre",P.tot,""]];
  $("visg").innerHTML=C.map(([t,x,e])=>'<div class="vc"><div class="t">'+t+'</div><div class="n">'+nf(x.visite)+'</div><small>visite · <b>'+nf(x.persone)+'</b> persone<br>'+nf(x.pagine)+' pagine viste'+(e?'<br>'+e:'')+'</small></div>').join("")+'<div class="vc"><div class="t">Media al giorno</div><div class="n">'+nf(med>=20?Math.round(med):med)+'</div><small>visite<br>'+(I.length?"ultimi "+pl(I.length,"giorno intero","giorni interi"):"da domani")+'</small></div>';
  oreRender(P.ore);settRender(P.settimana,P.tot&&P.tot.dal);if(P.tot&&P.tot.dal)$("visdal").textContent="dal "+new Date(P.tot.dal+"T12:00").toLocaleDateString("it-IT",{day:"numeric",month:"long",year:"numeric"});
  $("visl").textContent="Visita = una persona che apre il sito (se torna dopo aver chiuso il browser conta come nuova visita). Persone = telefoni o computer diversi.";
}
const FASCE=[["notte (0–6)",0,6],["mattina (6–12)",6,12],["pomeriggio (12–18)",12,18],["sera (18–24)",18,24]],due=n=>String(n).padStart(2,"0");
let VORE="oggi",VOREP=null;
function oreRender(O){
  if(O)VOREP=O;O=VOREP;if(!O)return;const M={},V=[],me=VORE==="media";(O[VORE]||[]).forEach(x=>M[x.h]=+x.visite);for(let h=0;h<24;h++)V.push(M[h]||0);const tot=V.reduce((a,b)=>a+b,0);
  graf($("vob"),V.map((v,h)=>({v,l:h,og:VORE==="oggi"&&h===O.ora,fu:VORE==="oggi"&&h>O.ora,t:"<b>Dalle "+h+":00 alle "+(h+1)%24+":00</b>: "+(VORE==="oggi"&&h>O.ora?"deve ancora arrivare":nf(v)+(me?" visite in media":v===1?" visita":" visite")+(VORE==="oggi"&&h===O.ora?" fino a ora":""))})),{h:110,nome:"Visite per ora"});
  if(!tot){$("vop").textContent=VORE==="oggi"?"Ancora nessuna visita oggi.":"Nessun dato.";return;}
  const top=V.map((v,h)=>[v,h]).sort((a,b)=>b[0]-a[0]).filter(x=>x[0]>0).slice(0,3),fm=FASCE.map(([n,a,b])=>[n,V.slice(a,b).reduce((x,y)=>x+y,0)]).sort((a,b)=>b[1]-a[1])[0];
  $("vop").innerHTML='Ore di punta: '+top.map(x=>'<b>'+x[1]+":00</b> ("+nf(x[0])+")").join(", ")+'<br>Fascia con più visite: <b>'+fm[0]+'</b>, '+pc(fm[1],tot)+(me?" (media degli ultimi 30 giorni)":"");
}
$("vot").onclick=e=>{const b=e.target.closest("[data-o]");if(!b)return;VORE=b.dataset.o;scegli($("vot"),b);oreRender();};
const GIOL=["lunedì","martedì","mercoledì","giovedì","venerdì","sabato","domenica"],GIOB=["Lun","Mar","Mer","Gio","Ven","Sab","Dom"];
let VSET="corrente",VSETP=null,VSETDAL=null;
function settRender(S,dal){
  if(S)VSETP=S;if(dal)VSETDAL=dal;S=VSETP;if(!S)return;const media=VSET==="media",dec=v=>nf(Math.round(v*10)/10);
  const D=GIOB.map((b,i)=>{
    if(media){const m=S.media[i];return {v:m.visite==null?0:Math.round(m.visite*10)/10,l:b,fe:i>4,fu:m.visite==null,t:"<b>"+cap(GIOL[i])+"</b>: "+(m.visite==null?"ancora nessun dato":dec(m.visite)+" visite in media ("+pl(m.giorni,"giorno","giorni")+")")};}
    const x=(VSET==="corrente"?S.corrente:S.scorsa)[i],dopo_=VSET==="corrente"&&i>S.oggi,nd=!dopo_&&VSETDAL&&x.g<VSETDAL;
    return {v:x.visite,l:b,l2:new Date(x.g+"T12:00").getDate(),fe:i>4,fu:dopo_||nd,og:VSET==="corrente"&&i===S.oggi,t:"<b>"+cap(gLungo(x.g))+"</b>: "+(dopo_?"deve ancora arrivare":nd?"il conteggio non era ancora attivo":pl(x.visite,"visita","visite")+", "+pl(x.persone,"persona","persone"))};});
  graf($("vsb"),D,{h:110,nome:"Visite per giorno della settimana"});
  const V=D.map(d=>d.fu?0:d.v),mx=Math.max(...V),iM=mx>0?V.indexOf(mx):-1,tot=V.reduce((a,b)=>a+b,0),we=V[4]+V[5]+V[6],mig=iM>=0?'Giorno con più visite'+(media?", in media":"")+': <b>'+GIOL[iM]+'</b> ('+dec(mx)+')':"",wk=tot?'Venerdì, sabato e domenica: <b>'+pc(we,tot)+'</b> delle visite':"";
  let h="";
  if(VSET==="corrente"){const prima=S.scorsa.slice(0,S.oggi+1).reduce((a,x)=>a+x.visite,0),v=var_(tot,prima);
    h='Finora questa settimana: <b>'+pl(tot,"visita","visite")+'</b>'+(prima?'<br>'+(v?v+' rispetto alla':'La')+' settimana scorsa, stessi giorni: '+nf(prima):VSETDAL&&VSETDAL>=S.corrente[0].g?'<br>Il confronto con la settimana scorsa arriva dalla prossima (il conteggio è partito il '+fmtG(VSETDAL)+')':"")+(mig?'<br>'+mig:"");}
  else if(VSET==="scorsa")h=!tot?(VSETDAL&&VSETDAL>S.scorsa[6].g?"La settimana scorsa il conteggio non era ancora attivo: è partito il "+fmtG(VSETDAL)+".":"Nessuna visita la settimana scorsa."):'Dal '+fmtG(S.scorsa[0].g)+' al '+fmtG(S.scorsa[6].g)+': <b>'+pl(tot,"visita","visite")+'</b><br>'+mig+'<br>'+wk;
  else{const g=S.media.reduce((a,m)=>a+m.giorni,0);h=!g?"La media si calcola sui giorni interi: è pronta da domani e diventa più precisa ogni settimana.":(mig||"Ancora nessuna visita nei giorni interi.")+(wk?'<br>'+wk:'')+'<br>Calcolata su '+pl(g,"giorno intero","giorni interi")+(VSETDAL?', dal '+fmtG(VSETDAL):'')+'.';}
  $("vsp").innerHTML=h;
}
$("vst").onclick=e=>{const b=e.target.closest("[data-s]");if(!b)return;VSET=b.dataset.s;scegli($("vst"),b);settRender();};

/* ===== NOTIFICHE E APP ===== */
let NT=null,NTW=null;
const ntApi=async(c)=>{const r=await fetch("/api/admin/push",{method:c?"POST":"GET",headers:Object.assign({authorization:"Bearer "+PW},c?{"content-type":"application/json"}:{}),body:c?JSON.stringify(c):undefined});const o=await r.json().catch(()=>({}));if(!r.ok)throw new Error(o.errore||"Errore");return o;};
const NTGG=["lun","mar","mer","gio","ven","sab","dom"],NTGL=["lunedì","martedì","mercoledì","giovedì","venerdì","sabato","domenica"];let NTED=null,NTANT={};
const ntQuando=r=>r.rip==="una"?"Una volta: "+(r.data?new Date(r.data+"T12:00").toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long"}):"?")+" alle "+r.ora+":00":(r.giorni.length===7?"Ogni giorno":"Ogni "+r.giorni.map(g=>NTGL[g]).join(", "))+" alle "+r.ora+":00";
const NTTIPO={weekend:"🎉 Programma del weekend",stasera:"🌙 Serate di stasera",libera:"✏️ Messaggio mio"};
function ntRegRender(){
  const R=(NT&&NT.regole)||[];
  $("ntreg").innerHTML=R.length?R.map(r=>{const a=NTANT[r.id];
    return '<div class="ntreg'+(r.attiva?"":" off")+'"><div class="tt"><b>'+NTTIPO[r.tipo]+'</b><label class="ntck" style="margin:0"><input type="checkbox" data-ra="'+esc(r.id)+'"'+(r.attiva?" checked":"")+'> '+(r.attiva?"Attiva":"Spenta")+'</label></div>'+
      '<div class="q">⏰ '+ntQuando(r)+(r.ultimo?" · ultima volta: "+new Date(r.ultimo+"T12:00").toLocaleDateString("it-IT",{day:"numeric",month:"short"}):"")+'</div>'+
      (a?'<div class="ntprev">'+ntAnte(a.titolo,a.testo,a.img,r.rip==="una"?"":NTGG[r.giorni[0]]||"")+'</div>':'<p class="leg">'+(r.tipo==="libera"?"":"Adesso non ci sono eventi: se resta così quel giorno non parte niente.")+'</p>')+
      '<div class="ntb"><button type="button" class="btn o" data-re="'+esc(r.id)+'">✏️ Modifica</button><button type="button" class="btn o" data-rp="'+esc(r.id)+'">📱 Prova sul mio telefono</button></div></div>';}).join(""):'<p class="leg">Nessuna notifica automatica.</p>';
  $("ntreg").querySelectorAll("[data-re]").forEach(b=>b.onclick=()=>ntForm(R.find(r=>r.id===b.dataset.re)));
  $("ntreg").querySelectorAll("[data-rp]").forEach(b=>b.onclick=async()=>{try{const o=await ntApi({azione:"regolaOra",id:b.dataset.rp,prova:true});if(!o.ok)throw new Error(o.errore||"Non inviata");toast("🧪 Prova inviata a "+o.dest+(o.dest===1?" telefono":" telefoni"));ntCarica();}catch(e){toast("⚠️ "+e.message);}});
  $("ntreg").querySelectorAll("[data-ra]").forEach(c=>c.onchange=async()=>{const r=Object.assign({},R.find(x=>x.id===c.dataset.ra),{attiva:c.checked});try{await ntApi({azione:"regola",regola:r});ntCarica();toast(c.checked?"Attivata":"Spenta");}catch(e){toast("⚠️ "+e.message);}});
}
function ntFormTipo(){const t=$("ntftipo").value,au=t!=="libera";
  $("ntfth").textContent=au?"(vuoto = scritto in automatico con gli eventi)":"";$("ntfteh").textContent=au?"(vuoto = in automatico)":"";
  $("ntfti").placeholder=au?(t==="weekend"?"🎉 Il weekend in Irpinia: 27 eventi":"🌙 Stasera in Irpinia: 5 eventi"):"Es. 🎄 Stasera tutti in piazza!";
  $("ntfte").placeholder=au?"I nomi dei primi eventi, scritti da soli":"Il testo della notifica";
  if(!NTED)$("ntfur").value=t==="stasera"?"/stasera":t==="weekend"?"/weekend":"/";}
function ntForm(r){
  NTED=r?r.id:null;$("ntform").hidden=false;$("ntft").textContent=r?"Modifica: "+NTTIPO[r.tipo]:"Nuova notifica automatica";$("ntfvia").hidden=!r;$("ntfmsg").textContent="";
  $("ntftipo").value=r?r.tipo:"libera";$("ntfrip").value=r?r.rip:"settimana";$("ntfora").value=String(r?r.ora:18);$("ntfdata").value=r&&r.data||"";
  $("ntfgg").querySelectorAll("input").forEach(c=>c.checked=!!(r&&r.giorni.includes(+c.value)));
  $("ntfti").value=r?r.titolo:"";$("ntfte").value=r?r.testo:"";$("ntfat").checked=r?r.attiva:true;$("ntfim").checked=r?!!r.img:true;$("ntfim").dataset.img=r&&r.img&&r.img!=="auto"?r.img:"";
  ntFormTipo();if(r)$("ntfur").value=r.url||"/";$("ntfrip").onchange();$("ntform").scrollIntoView({behavior:"smooth",block:"start"});
}
async function ntFormSalva(){
  const t=$("ntftipo").value,img=$("ntfim").checked?(t==="libera"?($("ntfim").dataset.img||""):"auto"):"";
  const r={id:NTED||undefined,tipo:t,rip:$("ntfrip").value,giorni:[...$("ntfgg").querySelectorAll("input:checked")].map(c=>+c.value),data:$("ntfdata").value,ora:+$("ntfora").value,
    titolo:$("ntfti").value.trim(),testo:$("ntfte").value.trim(),url:$("ntfur").value,img,attiva:$("ntfat").checked};
  try{await ntApi({azione:"regola",regola:r});$("ntform").hidden=true;toast("Salvata ✓");ntCarica();}catch(e){$("ntfmsg").textContent="⚠️ "+e.message;}
}
/* le preferenze (report inviati, ordine, schede della Home) stanno anche sul server: così le ritrovi su ogni dispositivo */
let PREFOK=false;
function prefUnisci(P){if(PREFOK||!P)return;PREFOK=true;
  try{const loc=repInv(),srv=P.rep||{},U=Object.assign({},srv,loc);if(JSON.stringify(U)!==JSON.stringify(loc)){localStorage.setItem(REPK,JSON.stringify(U));rifai("rep","home");badge();}
    if(Object.keys(loc).some(k=>!srv[k]))prefSalva("rep",U);}catch(_){}
  try{if(P.repo&&!localStorage.getItem("si_repo")){localStorage.setItem("si_repo",P.repo);$("repo").value=P.repo;rifai("rep");}}catch(_){}
  try{const KH="si_home_layout";if(P.home&&!localStorage.getItem(KH)){localStorage.setItem(KH,JSON.stringify(P.home));homeRileggi();}
    else if(!P.home&&localStorage.getItem(KH))prefSalva("home",JSON.parse(localStorage.getItem(KH)));}catch(_){}}
async function ntCarica(){try{const o=await ntApi();prefUnisci(o.prefs);NT=o.stat;NTW=o.weekend;NTANT=o.anteprime||{};if(SEZ==="noti")ntRender();else SPORCO.add("noti");if(SEZ==="home")oggiRender();else SPORCO.add("home");avvRender();titolo();}catch(e){}}
const ntPiu=()=>presto("nt",ntCarica,1200);
const ntV=k=>(NT&&NT.voci&&NT.voci[k])||{oggi:0,sett:0,trenta:0,tot:0,persone:0};
const ntQ=t=>new Date(t).toLocaleString("it-IT",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"});
const NTINV={manuale:"✉️ Scritta da te",weekend:"🎉 Programma del weekend",stasera:"🌙 Serate di stasera",auto:"⏰ Automatica",prova:"🧪 Prova"};
/* barre degli ultimi 30 giorni a partire da un elenco {giorno: numero} */
function barre30(G,uno,tanti,dal){return barreGiorni([...Array(30)].map((_,i)=>gRoma(29-i)).map(g=>({g,n:G[g]||0})),"n",uno,tanti,dal);}
function ntRender(){
  if(!NT)return;const S=NT,A=S.app||{},T=S.tolti||{},N=S.nuovi||{};
  const scar=ntV("app:clic Scarica l’app"),istr=ntV("app:istruzioni mostrate"),link=ntV("app:link app aperto"),inst=ntV("app:app installata"),acc=ntV("app:installazione accettata"),
    nsi=ntV("notifiche:attivate"),nno=ntV("notifiche:rifiutate"),psi=ntV("app:posizione attivata"),pno=ntV("app:posizione rifiutata"),benv=ntV("app:benvenuto mostrato");
  const card=(t,n,sub)=>'<div class="vc"><div class="t">'+t+'</div><div class="n">'+nf(n)+'</div><small>'+sub+'</small></div>',box=(i,t,h,x)=>'<div class="ntc"'+(x||"")+'><h3>'+ic(i)+t+'</h3>'+h+'</div>',leg=t=>'<p class="leg" style="margin-top:12px">'+t+'</p>';
  const F=[["Hanno toccato «Scarica l’app»",scar.persone+link.persone],["Hanno visto le istruzioni",istr.persone],["Hanno aperto l’app",A.tot,"g",A.tot&&scar.persone+link.persone>=A.tot?pc(A.tot,scar.persone+link.persone):null],["Hanno attivato le notifiche",S.iscritti,"g",A.tot?pc(S.iscritti,A.tot):null]];
  const D=S.perDisp||[],ND={iPhone:"🍏 iPhone",iPad:"🍏 iPad",Android:"🤖 Android",Mac:"💻 Mac",Windows:"💻 Windows"};
  const O=S.orari||{ore:[],gg:[],vis:[],not:[],tot:0},src=O.tot>=5?O.ore:O.vis,best=[...src.keys()].sort((a,b)=>src[b]-src[a]).filter(i=>src[i]).slice(0,3).sort((a,b)=>a-b);
  $("ntnum").innerHTML='<div class="visg" style="margin-bottom:14px">'
    +card("📲 Persone con l’app",A.tot,"+"+nf(A.oggi)+" oggi · +"+nf(A.sett)+" in 7 giorni"+(A.dal?"<br>dal "+fmtG(A.dal):""))
    +card("🔔 Notifiche attive",S.iscritti,"+"+nf(N.oggi)+" oggi · +"+nf(N.sett)+" in 7 giorni"+(A.tot?"<br>"+pc(S.iscritti,A.tot)+" di chi ha l’app":""))
    +card("⬇️ Clic su «Scarica l’app»",scar.tot,pl(scar.persone,"persona","persone")+"<br>"+nf(scar.oggi)+" oggi")
    +card("✅ Installazioni confermate",Math.max(inst.persone,acc.persone),"lo comunica solo Android:<br>su iPhone si conta alla prima apertura")
    +card("🔗 Aperture del link /app",link.tot,pl(link.persone,"persona","persone")+"<br>"+nf(link.oggi)+" oggi")
    +card("🚫 Notifiche tolte",T.tot,nf(T.sett)+" in 7 giorni<br>app cancellata o notifiche spente")+'</div>';
  $("ntgra").innerHTML='<div class="ntg2">'
   +box("app","Dal clic all’app",righe(F)+leg("Persone diverse, compreso chi ha aperto il link /app. Chi aveva già l’app prima del conteggio viene contato la prima volta che la riapre."))
   +box("live","Chi riceve le notifiche",(D.length?righe(D.map(r=>[ND[r.disp]||esc(r.disp),r.n,"",pc(r.n,S.iscritti)])):'<p class="leg">Ancora nessuno.</p>')+leg("Dall’app: <b>"+nf(S.daApp)+"</b> · dal browser: <b>"+nf(S.iscritti-S.daApp)+"</b>"))
   +box("ok","Permessi alla prima apertura",righe([["Finestra di benvenuto vista",benv.persone],["🔔 Notifiche: sì",nsi.persone,"g"],["🔔 Notifiche: no",nno.persone],["📍 Posizione: sì",psi.persone,"g"],["📍 Posizione: no",pno.persone]])+leg("La finestra compare solo nell’app e torna a ogni apertura finché non attivano notifiche e posizione."))
   +'</div><div class="ntg2">'
   +box("utenti","Persone nuove con l’app, ultimi 30 giorni",'<div id="ntg1"></div>')
   +box("noti","Notifiche attivate, ultimi 30 giorni",'<div id="ntg3"></div>')
   +'</div><div class="ntg2">'
   +box("orologio",O.tot>=5?"A che ora aprono l’app":"A che ora aprono il sito",'<div id="ntg4"></div>'+(O.tot>=5?'':leg("Le aperture dall’app sono ancora poche: per ora il grafico mostra le visite al sito, che seguono le stesse abitudini.")))
   +(O.tot>=5?box("eventi","In che giorno aprono l’app",'<div id="ntg5"></div>'):"")
   +((O.not||[]).some(x=>x)?box("tocco","A che ora toccano le notifiche",'<div id="ntg6"></div>'):"")+'</div>';
  const G1={},G2={};(S.appGiorni||[]).forEach(r=>G1[r.g]=r.n);(S.giorni||[]).forEach(r=>{if(r.k==="notifiche:attivate")G2[r.g]=r.n;});
  let b=barre30(G1,"persona nuova","persone nuove",A.dal);graf($("ntg1"),b[0],b[1]);b=barre30(G2,"attivazione","attivazioni",A.dal);graf($("ntg3"),b[0],b[1]);
  const ore=(L,uno,tanti,B)=>L.map((n,i)=>({v:n,l:i,bs:B&&B.includes(i),t:"<b>Dalle "+i+":00 alle "+(i+1)%24+":00</b>: "+pl(n,uno,tanti)}));
  graf($("ntg4"),ore([...src],O.tot>=5?"apertura":"visita",O.tot>=5?"aperture":"visite",best),{c:"gr",nome:"Per ora del giorno",nota:best.length?"💡 Orari migliori per una notifica: <b>"+best.map(i=>i+":00").join(", ")+"</b>. Mandala poco prima.":""});
  if($("ntg5"))graf($("ntg5"),O.gg.map((n,i)=>({v:n,l:cap(NTGG[i]),fe:i>4,t:"<b>"+cap(NTGL[i])+"</b>: "+pl(n,"apertura","aperture")})),{nome:"Per giorno della settimana"});
  if($("ntg6"))graf($("ntg6"),ore([...O.not],"notifica aperta","notifiche aperte"),{c:"v",nome:"Notifiche aperte per ora"});
  $("ntinvia").textContent="🚀 Invia a tutti ("+nf(S.iscritti)+")";
  ntRegRender();ntProve();
  const apInv=$("ntinv").querySelector("details[open]"),INV=(S.invii||[]).map(x=>{let e="";try{const E=Object.entries(JSON.parse(x.err||"{}"));if(E.length)e='<p class="leg" style="color:var(--r);margin-top:6px">⚠️ Non consegnate: '+E.map(([k,n])=>n+' (errore '+esc(k)+')').join(', ')+'</p>';}catch(_){}
    const q=(t,n,b)=>'<div class="scn"><span>'+t+'</span><b>'+nf(n)+(b?' <small>'+pc(n,b)+'</small>':'')+'</b></div>';
    return '<div class="ntinv"><b>'+esc(x.titolo)+'</b><span class="leg">'+(NTINV[x.tipo]||"⏰ Automatica")+" · "+cap(new Date(x.t).toLocaleString("it-IT",{weekday:"short",day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}))+(x.fine?"":" · ⏳ in invio…")+'</span>'+(x.testo?'<div class="leg" style="margin-top:2px">'+esc(x.testo)+'</div>':'')+'<div class="q">'+q("👥 Destinatari",x.dest)+q("📬 Consegnate",x.ok,x.dest)+q("👀 Arrivate",x.viste,x.ok)+q("👆 Aperte",x.aperte,x.ok)+'</div>'+e+'</div>';});
  $("ntinv").innerHTML=INV.length?INV.slice(0,4).join("")+(INV.length>4?'<details class="tutte"'+(apInv?" open":"")+'><summary>'+(INV.length===5?"Un’altra":"Le altre "+(INV.length-4))+'</summary>'+INV.slice(4).join("")+'</details>':""):'<p class="leg">Ancora nessuna notifica inviata.</p>';
  ntPrev();
}
/* telefoni di prova: ci finiscono solo quelli scelti da te */
let NTMT="";
function ntProve(){
  const S=NT,R=u=>'<div class="ntu" data-id="'+esc(u.id)+'"><span>'+(u.app?'📱 App del sito':'🌐 Pannello o browser')+' · '+esc(u.disp||"?")+'<small>Notifiche attivate il '+ntQ(u.creato)+'<br>'+(avvEsito(u)||'Nessuna notifica ancora')+'</small></span><div class="bt2">'
    +(u.adm?'<button type="button" class="btn p" data-a="una">Manda una prova</button><button type="button" class="btn o p" data-a="no">Togli dalle prove</button>':'<button type="button" class="btn o p" data-a="si">Usa per le prove</button><button type="button" class="btn o p" data-a="una">Manda una prova</button><button type="button" class="btn r p" data-a="via" title="Sparisce da questo elenco, ma resta iscritto alle notifiche">Nascondi</button>')+'</div></div>';
  const ap=$("ntprvb").querySelector("details[open]");
  $("ntprvb").innerHTML='<p class="leg">Le prove arrivano <b>solo</b> ai telefoni che scegli tu qui. Toglierli dalle prove non li cancella: restano iscritti e ricevono le notifiche per tutti.</p><div class="ntul">'+((S.ultimi||[]).map(R).join("")||'<p class="vuoto">Nessun telefono di prova.</p>')+'</div>'
    +'<div class="ntb"><button type="button" class="btn o" id="ntme">'+ic("noti")+'Usa questo dispositivo per le prove</button></div><p class="leg" id="ntmel" role="status" style="margin-top:8px">'+esc(NTMT)+'</p>'
    +((S.recenti||[]).length?'<details class="ntrec"'+(ap?" open":"")+'><summary>Scegli tra gli ultimi iscritti ('+S.recenti.length+')</summary><p class="leg" style="margin-top:8px">Sono persone normali iscritte alle notifiche: diventano di prova solo se premi «Usa per le prove».</p><div class="ntul">'+S.recenti.map(R).join("")+'</div></details>':'')
    +'<details class="aiuto" style="margin:12px 0 0"><summary>Come la provo come la vedono le persone?</summary><p>Una notifica si apre nell’app da cui è stata attivata: se la attivi da qui, arriva all’app del pannello. Per provarla come i tuoi utenti: apri l’app <b>Serate Irpinia</b> dalla schermata Home, attiva lì le notifiche, poi qui apri «Scegli tra gli ultimi iscritti» e premi «Usa per le prove» sulla riga «App del sito».</p></details>';
  $("ntme").onclick=ntMe;
}
$("ntprvb").onclick=async ev=>{const b=ev.target.closest("[data-a]"),r=b&&b.closest("[data-id]");if(!r)return;const id=r.dataset.id,a=b.dataset.a;
  if(a==="via"&&!confirm("Nascondere questo telefono dall’elenco? Resta iscritto e continua a ricevere le notifiche per tutti."))return;b.disabled=true;
  try{
    if(a==="una"){const o=await ntApi({azione:"provaUno",id});if(!o.ok)throw new Error(o.errore||"Non inviata");toast("📨 Prova mandata a questo telefono");setTimeout(ntCarica,4000);}
    else if(a==="via"){await ntApi({azione:"rimuovi",id});toast("Nascosto: resta iscritto alle notifiche");}
    else{await ntApi({azione:"provaSi",id,on:a==="si"});toast(a==="si"?"Ora le prove arrivano qui ✓":"Tolto dalle prove: resta iscritto");}
    await ntCarica();
  }catch(e){ko(e);}b.disabled=false;};
const ntAnte=(t,b,img,quando)=>'<img class="ic" src="/icon-192.png" alt=""><div><b>'+esc(t||"Titolo")+'<small>'+(quando||"adesso")+'</small></b><span>'+esc(b||"")+'</span>'+(img?'<img class="big" src="'+esc(img)+'" alt="">':'')+'</div>';
function ntEvSel(){const era=$("ntev").value,V=vivi().filter(e=>(e.e||e.s)>=gRoma()).sort((a,b)=>a.s<b.s?-1:1);
  $("ntev").innerHTML=V.map(e=>'<option value="'+esc(e.im)+'">'+esc(fmtG(e.s)+" · "+e.n+" ("+e.z+")")+'</option>').join("");if(era&&V.some(e=>e.im===era))$("ntev").value=era;}
const ntEv=()=>vivi().find(e=>e.im===$("ntev").value);
const ntLink=e=>e?(e.src?"/?e="+encodeURIComponent(e.id||e.im):"/eventi/"+e.im):"/";
function ntUrl(){const v=$("ntur").value;return v==="ev"?ntLink(ntEv()):v;}
function ntImg(){if(!$("ntim").checked)return "";const v=$("ntmod").value;if(v==="weekend"&&NTW)return NTW.img;const e=$("ntur").value==="ev"||v==="evento"?ntEv():null;return e?img(e):"";}
function ntPrev(){$("ntprev").innerHTML=ntAnte($("ntti").value,$("ntte").value,ntImg());$("ntcti").textContent=$("ntti").value.length+"/80";$("ntcte").textContent=$("ntte").value.length+"/220";}
function ntModello(){
  const v=$("ntmod").value;$("ntevl").hidden=v!=="evento";
  if(v==="weekend"){if(NTW){$("ntti").value=NTW.titolo;$("ntte").value=NTW.testo;$("ntim").checked=true;}else{$("ntti").value="🎉 Il weekend in Irpinia";$("ntte").value="";}$("ntur").value="/weekend";}
  else if(v==="stasera"){const oggi=new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Rome"});const L=vivi().filter(e=>e.s<=oggi&&(e.e||e.s)>=oggi);
    $("ntti").value="🌙 Stasera in Irpinia: "+L.length+(L.length===1?" evento":" eventi");$("ntte").value=L.slice(0,3).map(e=>e.n).join(" · ")+(L.length>3?" e altri "+(L.length-3):"")+". Tocca per vederli 👉";$("ntur").value="/stasera";$("ntim").checked=false;}
  else if(v==="evento"){ntEvSel();const e=ntEv();if(e){$("ntti").value="📌 "+e.n;$("ntte").value=new Date(e.s+"T12:00").toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long"})+(e.h?" · "+e.h:"")+" · "+e.z+". Tocca per vedere la locandina 👉";}$("ntur").value="ev";$("ntim").checked=true;}
  ntPrev();
}
async function ntManda(prova){
  const t=$("ntti").value.trim();if(!t){$("ntmsg").textContent="Scrivi il titolo.";return;}
  if(!prova&&!confirm("Mandare la notifica a "+(NT?NT.iscritti:0)+" persone?\n\n"+t))return;
  $("ntmsg").textContent="Invio…";
  try{const o=await ntApi({azione:prova?"prova":"invia",titolo:t,testo:$("ntte").value.trim(),url:ntUrl(),img:ntImg(),tipo:$("ntmod").value==="weekend"?"weekend":"manuale"});
    if(!o.ok)throw new Error(o.errore||"Non inviata");
    $("ntmsg").textContent=prova?"🧪 Prova inviata a "+o.dest+(o.dest===1?" telefono":" telefoni")+": deve arrivare tra pochi secondi.":"🚀 Notifica in invio a "+o.dest+" persone. Sotto, in «Notifiche inviate», vedi quante arrivano e quante la aprono.";ntCarica();}
  catch(e){$("ntmsg").textContent="⚠️ "+e.message;}
}
async function ntMe(){
  const dici=t=>{NTMT=t;$("ntmel").textContent=t;};
  try{
    if(!("serviceWorker" in navigator)||!("PushManager" in window)){dici(/iPhone|iPad/.test(navigator.userAgent)?"Su iPhone apri il pannello dall’icona sulla schermata Home (Condividi › Aggiungi alla schermata Home), poi riprova da lì.":"Questo browser non supporta le notifiche.");return;}
    const p=await Notification.requestPermission();if(p!=="granted"){dici("Notifiche non permesse: riattivale dalle impostazioni del telefono.");return;}
    const sub=await pushIscrivi("/sw.js","/");
    await ntApi({azione:"iscrivi",sub:sub.toJSON(),app:inApp()?1:0});
    dici("✅ Fatto: "+QUESTO+" riceve le prove. Premi «Prova solo sul mio telefono».");ntCarica();
  }catch(e){dici("⚠️ Non è stato possibile: "+(e.message||e));}
}
(function(){
  for(let h=8;h<=22;h++)$("ntfora").insertAdjacentHTML("beforeend",'<option value="'+h+'">'+h+':00</option>');
  $("ntfgg").innerHTML=NTGG.map((g,i)=>'<label><input type="checkbox" value="'+i+'"> '+g+'</label>').join("");
  $("ntnuova").onclick=()=>ntForm(null);$("ntfannulla").onclick=()=>{$("ntform").hidden=true;};
  $("ntftipo").onchange=ntFormTipo;$("ntfrip").onchange=()=>{const u=$("ntfrip").value==="una";$("ntfgg").hidden=u;$("ntfdl").hidden=!u;};
  $("ntfsalva").onclick=ntFormSalva;$("ntfvia").onclick=async()=>{if(!confirm("Eliminare questa notifica automatica?"))return;try{await ntApi({azione:"regolaVia",id:NTED});$("ntform").hidden=true;ntCarica();toast("Eliminata");}catch(e){$("ntfmsg").textContent="⚠️ "+e.message;}};
  $("ntprog").onclick=()=>{ntForm(null);$("ntftipo").value="libera";ntFormTipo();$("ntfrip").value="una";$("ntfrip").onchange();$("ntfdata").value=new Date().toLocaleDateString("sv-SE",{timeZone:"Europe/Rome"});
    $("ntfti").value=$("ntti").value;$("ntfte").value=$("ntte").value;const u=ntUrl();if(![...$("ntfur").options].some(o=>o.value===u))$("ntfur").insertAdjacentHTML("beforeend",'<option value="'+esc(u)+'">L’evento scelto</option>');$("ntfur").value=u;$("ntfim").checked=!!ntImg();$("ntfim").dataset.img=ntImg();};
  ["ntti","ntte"].forEach(i=>$(i).addEventListener("input",ntPrev));["ntur","ntim"].forEach(i=>$(i).addEventListener("change",ntPrev));
  $("ntmod").onchange=ntModello;$("ntev").onchange=()=>{if($("ntmod").value==="evento")ntModello();else ntPrev();};
  $("ntur").addEventListener("change",()=>{if($("ntur").value==="ev"){$("ntevl").hidden=false;if(!$("ntev").options.length)ntEvSel();}});
  $("ntprova").onclick=()=>ntManda(true);$("ntinvia").onclick=()=>ntManda(false);
  $("ntcp").onclick=async()=>{try{await navigator.clipboard.writeText("https://serateirpinia.it/app");toast("Link copiato");}catch(e){prompt("Copia il link:","https://serateirpinia.it/app");}};
  const NTTX="Scarica l’app di Serate Irpinia 🎉 Tutte le serate, sagre e DJ set dell’Irpinia, quelle vicino a te e le notifiche del weekend: https://serateirpinia.it/app";
  $("ntwa").href="https://wa.me/?text="+encodeURIComponent(NTTX);
  $("ntsh").onclick=()=>{if(navigator.share)navigator.share({title:"Serate Irpinia",text:"Scarica l’app di Serate Irpinia 🎉 Tutte le serate dell’Irpinia, con le notifiche del weekend.",url:"https://serateirpinia.it/app"}).catch(()=>{});else window.open($("ntwa").href,"_blank");};
})();
$("ntvai").onclick=e=>{const b=e.target.closest("[data-v]");if(b)$(b.dataset.v).scrollIntoView({behavior:"smooth",block:"start"});};

/* ===== AVVISI PER CHI GESTISCE IL SITO: una notifica su questo dispositivo appena arriva un evento da approvare =====
   Elenco a parte da quello del pubblico (worker/diario.js, pushadm) e service worker a parte (admin-sw.js).
   AVV: "on" accesi qui · "off" si possono accendere · "no" bloccati dal telefono · "app" serve l'app (iPhone aperto dal browser)
        · "ios" iPhone da aggiornare · "mai" browser che non può */
let AVV="",AVID=localStorage.getItem("si_avvid")||"",PROPVAI="",AVCHIEDE=false;
const inApp=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
const IPAD=/iPad/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1),IOS=IPAD||/iPhone|iPod/.test(navigator.userAgent);
const QUESTO=IPAD?"questo iPad":IOS?"questo iPhone":/Android/.test(navigator.userAgent)?"questo telefono":"questo computer";
/* iscrizione di questo dispositivo, sempre con la chiave attuale del sito; nuova = butta via quella di prima */
async function pushIscrivi(js,scope,nuova){
  const reg=await navigator.serviceWorker.register(js,{scope}),w=reg.active?null:reg.installing||reg.waiting;
  if(w&&w.state!=="activated")await new Promise((si,no)=>{const t=setTimeout(()=>no(new Error("il dispositivo non risponde, riprova")),12000);
    w.addEventListener("statechange",()=>{if(w.state==="activated"){clearTimeout(t);si();}else if(w.state==="redundant"){clearTimeout(t);no(new Error("installazione non riuscita, riprova"));}});});
  const k=(await (await fetch("/api/push/chiave",{cache:"no-store"})).json()).k,r=atob(k.replace(/-/g,"+").replace(/_/g,"/")+"===".slice((k.length+3)%4)),u=new Uint8Array([...r].map(c=>c.charCodeAt(0)));
  let s=await reg.pushManager.getSubscription();
  if(s){const v=s.options&&s.options.applicationServerKey?new Uint8Array(s.options.applicationServerKey):null;if(nuova||!v||v.length!==u.length||v.some((x,i)=>x!==u[i])){try{await s.unsubscribe();}catch(_){}s=null;}}
  return s||reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u});
}
function avvLeggi(){
  if(!("serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window))return IOS?(inApp()?"ios":"app"):"mai";
  return Notification.permission==="denied"?"no":Notification.permission==="granted"&&localStorage.getItem("si_avvisi")==="1"?"on":"off";
}
const avvReg=async()=>{const r=await navigator.serviceWorker.getRegistration("/admin");return r&&/\/admin$/.test(r.scope)?r:null;};
async function avvManda(auto,rifatta){
  const s=await pushIscrivi("/admin-sw.js","/admin",rifatta);
  return ntApi({azione:"avvisi",sub:s.toJSON(),app:inApp()?1:0,era:AVID,auto:auto?1:0,rifatta:rifatta?1:0});
}
function avvSegna(id){if(id){localStorage.setItem("si_avvisi","1");localStorage.setItem("si_avvid",AVID=id);AVV="on";}else{localStorage.removeItem("si_avvisi");AVV=avvLeggi();}}
async function avvStacca(){try{const r=await avvReg(),s=r&&await r.pushManager.getSubscription();if(s)await s.unsubscribe();}catch(_){}}
/* premuto «Attiva gli avvisi»: chiede il permesso, iscrive il dispositivo e manda subito una prova */
async function avvAttiva(){
  AVV=avvLeggi();if(AVV!=="off"&&AVV!=="on")return avvRender();if(AVCHIEDE)return;AVCHIEDE=true;avvRender();
  // su qualche telefono la domanda non compare: dopo un po' spiega dove accenderla, ma continua ad aspettare la risposta
  const t=setTimeout(()=>{AVCHIEDE=false;avvRender();toast("Il telefono non te lo chiede? "+(IOS?"Apri Impostazioni › Notifiche › SI Pannello e accendi «Consenti notifiche», poi torna qui.":"Tocca l’icona accanto all’indirizzo › Notifiche › Consenti, poi torna qui."),null,12000);},9000);
  try{
    const p=Notification.permission==="granted"?"granted":await Notification.requestPermission();clearTimeout(t);
    if(p==="granted"){const o=await avvManda();avvSegna(o.id);avvRender();
      const q=await ntApi({azione:"avvisiProva",id:AVID,primo:1}).catch(()=>({}));toast(q.ok?"🔔 Avvisi accesi: tra pochi secondi ti arriva una notifica di conferma":"🔔 Avvisi accesi",null,6000);setTimeout(ntCarica,4000);}
    else{if(p==="denied")localStorage.setItem("si_avvisi","1");AVV=avvLeggi();if(p!=="denied")toast("Non hai ancora scelto: premi di nuovo e poi «Consenti».",null,6000);}
  }catch(e){clearTimeout(t);AVV=avvLeggi();toast("⚠️ Avvisi non accesi: "+(e.message||e),null,8000);}
  AVCHIEDE=false;avvRender();avvHome(true);
}
async function avvSpegni(id){
  await ntApi({azione:"avvisiVia",id});if(NT&&NT.avvisi)NT.avvisi=NT.avvisi.filter(x=>x.id!==id);
  if(id===AVID){localStorage.setItem("si_avvno","1");await avvStacca();avvSegna("");}
  avvRender();
}
/* a ogni apertura del pannello il dispositivo riconferma l'iscrizione, perché ogni tanto Apple e Google la cambiano */
async function avvSveglia(){
  AVV=avvLeggi();
  if(AVV==="on")try{let o=await avvManda(true);if(o.rifai)o=await avvManda(true,true);if(o.attivo)avvSegna(o.id);else{await avvStacca();avvSegna("");}}catch(_){}
  avvRender();avvHome();
}
/* invito in cima alla Home, finché non li accendi o non lo chiudi */
function avvHome(provato){
  const no=()=>localStorage.setItem("si_avvno","1");
  if(AVV==="off"&&!localStorage.getItem("si_avvno"))avviso("avvisi","🔔 <b>Vuoi saperlo subito?</b> Una notifica su "+QUESTO+" appena arriva un evento da approvare.",[["Attiva",avvAttiva]],no);
  else if(AVV==="no"&&provato)avviso("avvisi","🔕 "+avvTesto()[1],[],no);
  else avviso("avvisi","");
}
const avvEsito=x=>!x||!x.st_t?"":x.stato>=200&&x.stato<300?"✅ Ultima notifica consegnata il "+ntQ(x.st_t):"⚠️ Ultima notifica non consegnata il "+ntQ(x.st_t)+(x.stato?" (errore "+esc(x.stato)+")":": nessuna risposta");
function avvTesto(){
  const u=NT&&(NT.avvisi||[]).find(x=>x.id===AVID),come="Una notifica su "+QUESTO+" appena un organizzatore invia una locandina, e quando la ricerca del mattino trova eventi nuovi, anche con il pannello chiuso. La tocchi e si apre già su quelli da approvare.";
  return {off:["Avvisami quando arriva un evento da approvare",come],
    on:["Avvisi accesi su "+QUESTO,avvEsito(u)||"Ti scrivo appena un organizzatore invia un evento o la ricerca del mattino ne trova di nuovi."],
    no:["Le notifiche del pannello sono bloccate",IOS?"Apri Impostazioni › Notifiche › SI Pannello e accendi «Consenti notifiche», poi torna qui: gli avvisi si attivano da soli.":"Tocca l’icona accanto all’indirizzo › Notifiche › Consenti, poi torna qui: gli avvisi si attivano da soli."],
    app:["Avvisami quando arriva un evento da approvare","Su iPhone le notifiche arrivano solo all’app: apri il pannello dall’icona <b>SI Pannello</b> sulla schermata Home e accendile da lì. Se l’icona non c’è, in Safari premi Condividi › Aggiungi alla schermata Home."],
    ios:["Per gli avvisi serve iOS 16.4 o più recente","Aggiorna da Impostazioni › Generali › Aggiornamento software, poi torna qui."],
    mai:["Questo browser non riceve notifiche","Apri il pannello dal telefono o con un altro browser aggiornato."]}[AVV]||["",""];
}
function avvBlocco(tutto){
  if(!AVV||(!tutto&&AVV!=="on"&&(AVV==="mai"||localStorage.getItem("si_avvno"))))return "";const [t,x]=avvTesto(),b=(a,n,c)=>'<button type="button" class="btn '+c+'" data-avv="'+a+'" data-id="'+esc(AVID)+'"'+(a==="si"&&AVCHIEDE?' disabled':'')+'>'+n+'</button>';
  return '<div class="avvc '+(AVV==="on"||AVV==="no"?AVV:"")+'"><span class="cp">'+ic("noti")+'</span><div><b>'+t+'</b><p>'+x+'</p></div>'
    +(AVV==="off"?'<div class="bt">'+b("si",AVCHIEDE?"Un attimo…":"Attiva gli avvisi","")+(tutto?"":b("dopo","Non ora","o"))+'</div>':AVV!=="on"&&!tutto?'<div class="bt">'+b("dopo","Ho capito","o")+'</div>':AVV==="on"?'<div class="bt">'+b("prova",tutto?"Manda una prova":"Prova","o p")+(tutto?b("via","Spegni","o p"):"")+'</div>':"")+'</div>';
}
function avvRender(){
  const L=(NT&&NT.avvisi||[]).filter(x=>x.id!==AVID||AVV!=="on"),R=x=>'<div class="ntu"><span>'+(x.app?"📱 App del pannello":"🌐 Pannello nel browser")+' · '+esc(x.disp||"?")+'<small>Avvisi accesi il '+ntQ(x.creato)+'<br>'+(avvEsito(x)||"Nessuna notifica ancora")+'</small></span><div class="bt2"><button type="button" class="btn o p" data-avv="prova" data-id="'+esc(x.id)+'">Manda una prova</button><button type="button" class="btn r p" data-avv="via" data-id="'+esc(x.id)+'">Togli</button></div></div>';
  const metti=(id,h)=>{const e=$(id);if(e._h!==h){e._h=h;e.innerHTML=h;}};
  metti("avvp",avvBlocco());
  metti("avvb",avvBlocco(true)+(L.length?'<p class="leg" style="margin:14px 0 0">'+(AVV==="on"?"Anche qui":"Avvisi accesi su")+'</p><div class="ntul">'+L.map(R).join("")+'</div>':"")+'<p class="leg" style="margin-top:12px">Questi avvisi arrivano solo ai dispositivi dove sei entrato con la password: il pubblico non li vede, e le notifiche per tutti non passano da qui.</p>');
}
document.addEventListener("click",async e=>{const b=e.target.closest&&e.target.closest("[data-avv]");if(!b)return;const a=b.dataset.avv,id=b.dataset.id;
  if(a==="si")return avvAttiva();
  if(a==="dopo"){localStorage.setItem("si_avvno","1");avvRender();avvHome();return toast("Li trovi quando vuoi in Notifiche e app",null,4000);}
  if(a==="via"&&!confirm(id===AVID&&AVV==="on"?"Spegnere gli avvisi su "+QUESTO+"?":"Togliere questo dispositivo dagli avvisi?"))return;
  b.disabled=true;
  try{if(a==="prova"){const o=await ntApi({azione:"avvisiProva",id});if(!o.ok)throw new Error(o.errore||"Non inviata");toast("📨 Prova mandata: arriva tra pochi secondi");setTimeout(ntCarica,4000);}
    else{await avvSpegni(id);toast("Avvisi spenti");}}
  catch(x){ko(x);}
  b.disabled=false;});
/* tornando dalle impostazioni del telefono: se ora le notifiche sono permesse (o bloccate) se ne accorge da solo */
document.addEventListener("visibilitychange",()=>{if(document.hidden||$("app").hidden||!AVV)return;const s=avvLeggi();if(s===AVV)return;if(s==="on")avvSveglia();else{AVV=s;avvRender();avvHome();}});
/* numero sull'icona del pannello: quanti eventi aspettano; la notifica di un evento già gestito sparisce */
function avvNumero(){if(inApp()&&"setAppBadge" in navigator)(NPROP?navigator.setAppBadge(NPROP):navigator.clearAppBadge()).catch(()=>{});}
async function avvChiudi(id){try{const r=await avvReg();if(r)(await r.getNotifications({tag:"prop-"+id})).forEach(n=>n.close());}catch(_){}}
/* aperto da una notifica (/admin?vai=prop&p=codice): va alla sezione giusta, trova l'evento e lo illumina */
function vaiDa(q){const u=new URLSearchParams(q),t=u.get("vai"),p=u.get("p")||"";if(!t||!Object.keys(DIS).includes(t))return false;localStorage.setItem("si_tab",t);PROPVAI=/^[a-z0-9]{4,40}$/i.test(p)?p:"";return true;}
function propMostra(n){
  if(!PROPVAI||SEZ!=="prop")return;n=n||0;
  const d=$("prop").querySelector('[data-id="'+PROPVAI+'"]'),e=NOMI["u"+PROPVAI];
  if(d){PROPVAI="";d.classList.add("qui");setTimeout(()=>d.scrollIntoView({block:"start",behavior:"smooth"}),60);setTimeout(()=>d.classList.remove("qui"),4200);}
  else if(e){PROPVAI="";toast("“"+e.n+"” è già sul sito ✓",null,5000);}
  else if(n<2)setTimeout(()=>{if(PROPVAI&&SEZ==="prop")carica().then(()=>propMostra(n+1)).catch(()=>{});},n?4000:1500); // appena inviato: la rete può metterci qualche secondo
  else{PROPVAI="";toast("Questo evento non è più tra quelli in attesa: forse l’hai già gestito",null,6000);}
}
if("serviceWorker" in navigator)navigator.serviceWorker.addEventListener("message",e=>{const d=e.data||{};
  if(d.tipo!=="vai"||!vaiDa(String(d.u||"").split("?")[1]||"")||$("app").hidden)return;
  document.querySelectorAll("dialog[open]").forEach(x=>x.close());vai(localStorage.getItem("si_tab"));carica().then(()=>propMostra()).catch(()=>propMostra());});
if(vaiDa(location.search))history.replaceState(null,"",location.pathname);

/* ===== collegamento in diretta: ogni azione arriva nell'istante in cui succede ===== */
let WSOK=false,WS=null,WSRIT=1500,WSPING=0,SSERVER={},PEND=[];const SEEN=new Set();
const AK={locandina:"v",portami:"nav",condividi:"shr",calendario:"cal",instagram:"ig",salva:"sv",scarica:"dl"};
function statUnisci(S){
  // toglie dalle azioni "in attesa" quelle che il server ora conta già
  const conta={};PEND=PEND.filter(p=>Date.now()-p.t<40*60e3);
  PEND.forEach(p=>{const k=p.im+"|"+p.k;conta[k]=(conta[k]||0)+1;});
  for(const k in conta){const [im,a]=k.split("|"),d=((S[im]||{})[a]||0)-((SSERVER[im]||{})[a]||0);let tog=Math.min(Math.max(0,d),conta[k]);
    if(tog)PEND=PEND.filter(p=>!(p.im===im&&p.k===a&&tog-->0));}
  SSERVER=JSON.parse(JSON.stringify(S));const T=JSON.parse(JSON.stringify(S));
  PEND.forEach(p=>{const c=T[p.im]||(T[p.im]={});c[p.k]=(c[p.k]||0)+1;});return T;
}
function statLive(R,soloSegna){
  let cambia=false;if(SEEN.size>30000)SEEN.clear();
  R.forEach(r=>{const k=AK[r.tipo];if(!k||!r.im)return;const key=r.s+"|"+r.im+"|"+k;if(SEEN.has(key))return;SEEN.add(key);if(soloSegna)return;
    PEND.push({im:r.im,k,t:Date.now()});const c=STAT[r.im]||(STAT[r.im]={});c[k]=(c[k]||0)+1;cambia=true;});
  if(cambia)statNuovi();
}
function nuoveRighe(N){
  const gia=new Set(DR.map(r=>r.id));N=N.filter(r=>!gia.has(r.id));if(!N.length)return 0;
  N.forEach(r=>{if(DMAX)r._n=1;if(r.info&&!INFO[r.v])try{INFO[r.v]=JSON.parse(r.info);}catch(_){}});
  statLive(N,!DMAX);DR=N.concat(DR).sort((a,b)=>b.id-a.id).slice(0,1500);DMAX=Math.max(DMAX,...N.map(r=>r.id));return N.length;
}
async function wsConnetti(){
  if(WS&&(WS.readyState===0||WS.readyState===1))return;if($("app").hidden||document.hidden)return;
  const riprova=()=>{setTimeout(wsConnetti,WSRIT);WSRIT=Math.min(WSRIT*2,30000);};
  try{
    const {b}=await api("GET",null,"?biglietto=1");
    WS=new WebSocket((location.protocol==="https:"?"wss://":"ws://")+location.host+"/api/diretta?b="+encodeURIComponent(b));
    WS.onopen=()=>{WSOK=true;WSRIT=1500;vivoStato(true,"In diretta");diario();clearInterval(WSPING);WSPING=setInterval(()=>{try{WS.send("ping");}catch(_){}},25000);};
    WS.onmessage=ev=>{if(ev.data==="pong")return;let m;try{m=JSON.parse(ev.data);}catch(_){return;}
      if(m.righe){DOK=true;if(nuoveRighe(m.righe))presto("diario",diarioRender,350);}
      if(m.riep){DRI=m.riep;presto("riep",diarioNumeri,600);}
      const a=m.avviso;if(!a)return;
      if(a.banner)bannerBump(a.banner);
      if(Array.isArray(a.vt)){a.vt.forEach(im=>{const c=STAT[im]||(STAT[im]={});c.vt=(c.vt||0)+1;});statNuovi();}
      if(a.pushstat||a.push){if(a.push)toast(a.push);ntPiu();}
      if(a.proposta){toast("📥 Nuova proposta: "+a.proposta,null,6000);if(!occupato())carica();}
    };
    WS.onclose=()=>{WSOK=false;clearInterval(WSPING);WS=null;if(!$("app").hidden)riprova();};
    WS.onerror=()=>{try{WS.close();}catch(_){}};
  }catch(e){WSOK=false;riprova();}
}
addEventListener("online",()=>{if($("app").hidden){if(PW)entra();}else{wsConnetti();vivo();}});
addEventListener("offline",()=>vivoStato(false,"Senza connessione"));

/* ===== cerca veloce: sezioni, azioni, eventi, eventi finiti, contatti ===== */
const PALS=[["home","home","Home","oggi diretta visite"],["mese","mese","Il mese","statistiche mensili mese report confronto"],["stat","stat","Statistiche delle locandine","numeri aperture condivisioni"],["prop","prop","Proposte da controllare","approva rifiuta ricerca"],["eventi","eventi","Eventi","modifica togli fissa nascondi"],["nuovo","nuovo","Aggiungi locandine","carica nuova pubblica"],["ric","ric","Ricerca del mattino","rapporto novita"],["rep","rep","Report per gli organizzatori","eventi finiti invia"],["rub","rub","Contatti","organizzatori telefono rubrica whatsapp"],["ban","ban","Banner sponsor","pubblicita viste clic"],["noti","noti","Notifiche e app","invia iscritti telefoni prova"],["social","social","Social","instagram storie didascalie follower"],["link","link","Link utili","pagine strumenti"]];
const PALA=[["lettera","Invia una notifica","messaggio push",()=>{vai("noti");setTimeout(()=>$("ntinvio").scrollIntoView({block:"start"}),60);}],["noti","Avvisi quando arriva un evento da approvare","notifica avvisami proposta telefono",()=>{vai("noti");setTimeout(()=>$("avvn").scrollIntoView({block:"start"}),60);}],["foto","Storia di stasera","instagram immagine scarica",()=>window.open("/storia.html","_blank")],["copia","Copia la didascalia di stasera","instagram testo",()=>copia(didascaliaGiorno("stasera")).then(()=>toast("Didascalia copiata ✓"))],["home","Apri il sito","serateirpinia",()=>window.open("/","_blank")],["sposta","Sposta le schede della Home","ordina personalizza",()=>{vai("home");$("hsis").click();}],["pieno","Schermo intero","televisore",()=>fsToggle()]];
let PALL=[],PALI=0;
function palApri(){if($("app").hidden||document.querySelector("dialog[open]"))return;$("sheet").classList.remove("on");$("palq").value="";palRender();$("pal").showModal();$("palq").focus();}
function palRender(){
  const q=norm($("palq").value),W=q.split(" ").filter(Boolean),ok=t=>{const n=norm(t);return W.every(w=>n.includes(w));},G=[],foto=e=>{const f=fotina(e);return f.startsWith("<img")?f:ic("eventi");};PALL=[];
  const add=(t,L)=>{if(L.length)G.push("<h4>"+t+"</h4>"+L.map(x=>{PALL.push(x.f);return '<button type="button" data-i="'+(PALL.length-1)+'">'+x.i+'<div><b>'+esc(x.t)+'</b>'+(x.s?'<small>'+esc(x.s)+'</small>':'')+'</div></button>';}).join(""));};
  if(q){
    add("Eventi",TUTTI.filter(e=>ok([e.n,e.z,e.l].join(" "))).sort((a,b)=>a.s<b.s?-1:1).slice(0,7).map(e=>({i:foto(e),t:e.n,s:cap(gLungo(e.s))+" · "+e.z,f:()=>cercaEvento(e.n)})));
    add("Contatti",RUB.filter(r=>ok(JSON.stringify([r.nome,r.contatto,r.tel,r.ig,r.eventi]))).slice(0,5).map(r=>({i:ic("rub"),t:r.nome||r.contatto,s:(r.eventi||[]).map(x=>x.n).slice(0,2).join(", "),f:()=>{$("rubq").value=r.nome||r.contatto;SPORCO.add("rub");vai("rub");}})));
    add("Eventi finiti",ARCH.filter(e=>ok([e.n,e.z,e.l].join(" "))).slice(0,5).map(e=>({i:foto(e),t:e.n,s:cap(repData(e))+" · "+e.z,f:()=>{$("repq").value=e.n;REPF="tutti";scegli($("repf"),$("repf").querySelector('[data-f="tutti"]'));SPORCO.add("rep");vai("rep");}})));
  }
  add("Sezioni",PALS.filter(x=>!q||ok(x[2]+" "+x[3])).map(x=>({i:ic(x[1]),t:x[2],f:()=>vai(x[0])})));
  add("Fai subito",PALA.filter(x=>!q||ok(x[1]+" "+x[2])).map(x=>({i:ic(x[0]),t:x[1],f:x[3]})));
  $("palr").innerHTML=G.join("")||"<p>Non trovo niente con «"+esc($("palq").value)+"».</p>";palSel(0);
}
function palSel(i){const B=$("palr").querySelectorAll("button");if(!B.length)return;PALI=(i+B.length)%B.length;B.forEach((b,k)=>b.classList.toggle("on",k===PALI));B[PALI].scrollIntoView({block:"nearest"});}
const palVai=i=>{const f=PALL[i];$("pal").close();if(f)f();};
$("palq").oninput=palRender;
$("pal").querySelector("form").onsubmit=e=>{e.preventDefault();palVai(PALI);};
$("pal").onkeydown=e=>{if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();palSel(PALI+(e.key==="ArrowDown"?1:-1));}};
$("palr").onclick=e=>{const b=e.target.closest("[data-i]");if(b)palVai(+b.dataset.i);};
$("pal").onclick=e=>{if(e.target===$("pal"))$("pal").close();};
document.querySelectorAll("[data-cerca]").forEach(b=>b.onclick=palApri);
$("kbd").textContent=/Mac|iPhone|iPad/.test(navigator.platform||"")?"⌘ K":"Ctrl K";
document.addEventListener("keydown",e=>{const scrive=/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);if(((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k")||(e.key==="/"&&!scrive&&!e.ctrlKey&&!e.metaKey)){if($("app").hidden)return;e.preventDefault();palApri();}});

/* ===== Home: schede spostabili e ridimensionabili (salvate, le ritrovi su ogni dispositivo) ===== */
const homeRileggi=(function(){
  const H=document.querySelector(".home"),K="si_home_layout",DEF=["oggi","fare","mese","feed","vis","top","sera","gg","kpi","az","app","ban","ric"];
  const P=()=>[...H.querySelectorAll(":scope>[data-p]")];
  // numero di colonne vere (senza quelle aggiunte da sole dalla griglia): misurato su una griglia vuota gemella
  const sonda=document.createElement("div");sonda.className="home";sonda.setAttribute("aria-hidden","true");sonda.style.cssText="position:absolute;left:0;right:0;visibility:hidden;height:0;overflow:hidden;pointer-events:none";
  H.parentNode.insertBefore(sonda,H);sonda.style.width=H.offsetWidth+"px";
  const cols=()=>{sonda.style.width=H.offsetWidth+"px";return getComputedStyle(sonda).gridTemplateColumns.split(" ").filter(Boolean).length||1;};
  const gap=()=>parseFloat(getComputedStyle(H).columnGap)||16;
  let L=null;
  function leggiL(){
    L=null;try{L=JSON.parse(localStorage.getItem(K)||"null");}catch(_){}
    if(!L)return;L.s=L.s||{};L.h=L.h||[];L.c=L.c||{};L.a=L.a||{};
    // disposizione salvata con il pannello di prima: restano ordine, larghezze e schede nascoste; «Oggi» va in cima, «Il mese» dopo «Da fare», le altezze tornano automatiche
    if(L.v!==2){const o=(L.o||[]).filter(x=>x!=="oggi"&&x!=="mese"),i=o.indexOf("fare");o.splice(i<0?0:i+1,0,"mese");o.unshift("oggi");L.o=o;L.s.oggi=3;L.a={};L.c={};L.v=2;localStorage.setItem(K,JSON.stringify(L));}
  }
  leggiL();
  const ed=()=>H.classList.contains("ed");
  function posiz(x){const id=x.dataset.p,c=cols(),w=Math.min(c,L.s[id]||1),st=L.c[id];
    x.style.gridColumn=(st&&st+w-1<=c)?st+" / span "+w:"span "+w;
    const a=L.a[id];if(a){x.style.height=a+"px";x.style.overflow="auto";}else{x.style.height="";x.style.overflow="";}
    const hh=x.classList.contains("via")&&!ed()?0:(a||x.offsetHeight);x._h=hh;
    x.style.gridRow=hh?"span "+Math.max(1,Math.ceil((hh+16)/8)):"";
    const b=x.querySelector(".pctl [data-w]");if(b)b.textContent="⇔ "+w;}
  function applica(){
    if(!L){H.classList.remove("cus");P().forEach(x=>{x.classList.remove("via");x.style.gridColumn="";x.style.gridRow="";x.style.gridArea=x.dataset.p;x.style.height="";x.style.overflow="";});return;}
    H.classList.add("cus");
    (L.o||[]).forEach(id=>{const x=H.querySelector(':scope>[data-p="'+id+'"]');if(x)H.appendChild(x);});P().filter(x=>!(L.o||[]).includes(x.dataset.p)).forEach(x=>H.appendChild(x));
    P().forEach(x=>{x.classList.toggle("via",L.h.includes(x.dataset.p));posiz(x);});riempi();
  }
  function salva(){L.o=P().map(x=>x.dataset.p);L.h=P().filter(x=>x.classList.contains("via")).map(x=>x.dataset.p);localStorage.setItem(K,JSON.stringify(L));window.prefSalva&&prefSalva("home",L);}
  function colDa(px){const r=H.getBoundingClientRect(),c=cols(),w=(r.width-gap()*(c-1))/c;return Math.max(1,Math.min(c,Math.floor((px-r.left)/(w+gap()))+1));}
  function larg(){const r=H.getBoundingClientRect(),c=cols();return (r.width-gap()*(c-1))/c;}
  // trascinamento: maniglia ⠿ oppure tenendo premuta la scheda
  let D=null;
  function inizioDrag(x,ev){
    D={x,id:x.dataset.p};x.classList.add("drag");if(navigator.vibrate)navigator.vibrate(15);
    document.addEventListener("pointermove",muovi);document.addEventListener("pointerup",fineDrag);document.addEventListener("pointercancel",fineDrag);
    muovi(ev);
  }
  function muovi(m){
    if(!D)return;const x=D.x;
    const t=document.elementsFromPoint(m.clientX,m.clientY).map(el=>el.closest&&el.closest(".home>[data-p]")).find(el=>el&&el!==x);
    if(t){const r=t.getBoundingClientRect(),dopo=(m.clientY-r.top)/r.height>.5;H.insertBefore(x,dopo?t.nextSibling:t);}
    const c=cols(),w=Math.min(c,L.s[D.id]||1);let st=colDa(m.clientX)-Math.floor((w-1)/2);st=Math.max(1,Math.min(c-w+1,st));
    if(c>1)L.c[D.id]=st;else delete L.c[D.id];posiz(x);
    if(m.clientY<70)scrollBy(0,-16);else if(m.clientY>innerHeight-90)scrollBy(0,16);
  }
  function fineDrag(){if(!D)return;D.x.classList.remove("drag");D=null;
    document.removeEventListener("pointermove",muovi);document.removeEventListener("pointerup",fineDrag);document.removeEventListener("pointercancel",fineDrag);salva();tutto();}
  // ridimensionamento: angolo ◢ in basso a destra
  let R=null;
  function inizioRz(x,ev){ev.preventDefault();ev.stopPropagation();const r=x.getBoundingClientRect();R={x,id:x.dataset.p,top:r.top+scrollY,left:r.left};
    document.addEventListener("pointermove",rz);document.addEventListener("pointerup",fineRz);document.addEventListener("pointercancel",fineRz);}
  function rz(m){if(!R)return;const c=cols(),cw=larg(),g=gap();
    let w=Math.round((m.clientX-R.left+g)/(cw+g));w=Math.max(1,Math.min(c,w));
    const st=L.c[R.id];if(st&&st+w-1>c)L.c[R.id]=c-w+1;
    L.s[R.id]=w;L.a[R.id]=Math.max(140,Math.round(m.clientY+scrollY-R.top));posiz(R.x);
    if(m.clientY>innerHeight-60)scrollBy(0,14);}
  function fineRz(){if(!R)return;R=null;document.removeEventListener("pointermove",rz);document.removeEventListener("pointerup",fineRz);document.removeEventListener("pointercancel",fineRz);salva();tutto();}
  // durante drag/ridimensionamento su iPhone la pagina non deve scorrere col dito
  document.addEventListener("touchmove",e=>{if(D||R)e.preventDefault();},{passive:false});
  // tieni premuto (mezzo secondo) su una scheda: entra in modifica e la prendi
  let lp=null,lpXY=null,blocca=false;
  H.addEventListener("pointerdown",ev=>{
    const x=ev.target.closest(".home>[data-p]");if(!x||ev.target.closest(".pctl,.rz"))return;
    if(ev.pointerType==="mouse"&&!ed())return; // col mouse si usa la maniglia o il pulsante
    lpXY=[ev.clientX,ev.clientY];clearTimeout(lp);
    lp=setTimeout(()=>{lp=null;blocca=true;if(!ed())inizia();inizioDrag(x,{clientX:lpXY[0],clientY:lpXY[1]});},ev.pointerType==="mouse"?250:480);
  });
  H.addEventListener("pointermove",ev=>{if(lp&&lpXY&&Math.hypot(ev.clientX-lpXY[0],ev.clientY-lpXY[1])>10){clearTimeout(lp);lp=null;}});
  ["pointerup","pointercancel"].forEach(t=>H.addEventListener(t,()=>{clearTimeout(lp);lp=null;}));
  H.addEventListener("click",e=>{if(blocca){e.preventDefault();e.stopPropagation();blocca=false;}},true);
  H.addEventListener("contextmenu",e=>{if(e.target.closest(".home>[data-p]"))e.preventDefault();});
  function inizia(){
    if(!L)L={o:P().map(x=>x.dataset.p),s:{oggi:3,vis:cols()>2?2:cols(),ban:cols()>2?2:1},h:[],c:{},a:{},v:2};
    applica();H.classList.add("ed");["hhelp","hrip","hfin"].forEach(i=>$(i).hidden=false);$("hsis").hidden=true;
    P().forEach(x=>{
      const d=document.createElement("div");d.className="pctl";
      d.innerHTML='<button type="button" class="mh" title="Trascina">⠿</button><button type="button" data-m="-1" title="Prima">◀</button><button type="button" data-m="1" title="Dopo">▶</button><button type="button" class="sp" data-w title="Larghezza">⇔ 1</button><button type="button" data-hh title="Altezza automatica">↕</button><button type="button" data-v title="Nascondi o mostra">'+(x.classList.contains("via")?"👁":"🙈")+'</button>';
      x.prepend(d);
      const z=document.createElement("div");z.className="rz";z.title="Trascina per ingrandire o rimpicciolire";x.appendChild(z);
      z.onpointerdown=ev=>inizioRz(x,ev);
      d.querySelectorAll("[data-m]").forEach(b=>b.onclick=()=>{const L2=P(),i=L2.indexOf(x),j=i+ +b.dataset.m;if(j<0||j>=L2.length)return;if(+b.dataset.m<0)H.insertBefore(x,L2[j]);else H.insertBefore(x,L2[j].nextSibling);salva();tutto();});
      d.querySelector("[data-w]").onclick=()=>{const c=cols(),id=x.dataset.p;let w=Math.min(c,L.s[id]||1)+1;if(w>c)w=1;L.s[id]=w;salva();tutto();};
      d.querySelector("[data-hh]").onclick=()=>{delete L.a[x.dataset.p];salva();tutto();};
      d.querySelector("[data-v]").onclick=e=>{x.classList.toggle("via");e.currentTarget.textContent=x.classList.contains("via")?"👁":"🙈";salva();tutto();};
      d.querySelector(".mh").onpointerdown=ev=>{ev.preventDefault();inizioDrag(x,ev);};
      posiz(x);
    });
    tutto();
  }
  function fine(){H.classList.remove("ed");H.querySelectorAll(".pctl,.rz").forEach(d=>d.remove());["hhelp","hrip","hfin"].forEach(i=>$(i).hidden=true);$("hsis").hidden=false;applica();}
  $("hsis").onclick=inizia;$("hfin").onclick=fine;
  $("hrip").onclick=()=>{if(!confirm("Rimettere le schede della Home come all’inizio?"))return;localStorage.removeItem(K);window.prefSalva&&prefSalva("home",null);L=null;
    DEF.forEach(id=>H.appendChild(H.querySelector(':scope>[data-p="'+id+'"]')));fine();};
  addEventListener("resize",()=>{if(L)tutto();});
  // allunga le schede fino a coprire lo spazio vuoto sotto di loro
  function riempi(){
    const V=P().filter(x=>!x.classList.contains("via")||ed()).map(x=>{const r=x.getBoundingClientRect();return {x,l:r.left,r:r.right,t:r.top,b:r.top+(x._h||r.height)};});
    if(!V.length)return;const fondo=Math.max(...V.map(v=>v.b));
    V.forEach(v=>{if(L.a[v.x.dataset.p])return;
      const sotto=V.filter(o=>o!==v&&o.l<v.r-1&&o.r>v.l+1&&o.t>v.t+1).map(o=>o.t-16);
      const fine=sotto.length?Math.min(...sotto):fondo;const h=Math.round(fine-v.t);
      if(h>(v.x._h||0)+4)v.x.style.height=h+"px";});
  }
  function tutto(){P().forEach(posiz);riempi();presto("graf",graficiRifai,200);}
  let rq=0;const ro=new ResizeObserver(()=>{if(!L||rq)return;rq=requestAnimationFrame(()=>{rq=0;tutto();});});
  P().forEach(x=>{[...x.children].forEach(ch=>ro.observe(ch));});
  applica();
  return ()=>{if(ed())return;leggiL();applica();presto("graf",graficiRifai,200);};
})();
if(PW)entra();
