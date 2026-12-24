/* «Il mese»: tutte le statistiche di un mese, nel pannello di Serate Irpinia.
   Si carica solo quando apri la sezione e usa gli strumenti di admin.js. Se lo cambi, alza il numero ?v= in admin.js (DIS.mese) */
(()=>{
const C={},box=$("mese"),FRESCO=6e5;
let M="",D=null,MEDIA=0,ORD="tot",QUANTE=8,occ="",VISTA=localStorage.getItem("si_mese_vista")==="cal"?"cal":"barre";
const GG=["lun","mar","mer","gio","ven","sab","dom"],GGL=["lunedì","martedì","mercoledì","giovedì","venerdì","sabato","domenica"];
const nome=m=>MESI[+m.slice(5)-1],nomeA=m=>cap(nome(m))+" "+m.slice(0,4),lungo=m=>new Date(+m.slice(0,4),+m.slice(5),0).getDate();
const piu=(g,n)=>{const d=new Date(g+"T12:00");d.setDate(d.getDate()+n);return d.toLocaleDateString("sv-SE");};
const quanti=(a,b)=>Math.max(0,Math.round((new Date(b+"T12:00")-new Date(a+"T12:00"))/864e5)+1),sett=g=>(new Date(g+"T12:00").getDay()+6)%7;
const tondo=n=>nf(n>=20?Math.round(n):Math.round(n*10)/10),somma=(L,k)=>L.reduce((a,x)=>a+(+x[k]||0),0);
const durata=s=>{s=Math.round(s);return s<60?s+" secondi":Math.floor(s/60)+" min"+(s%60?" e "+s%60+" s":"");};
/* «dall’1 all’8», non «dal 1 al 8» */
const conv=n=>[1,8,11].includes(+n),dalN=n=>(conv(n)?"dall’":"dal ")+(+n),alN=n=>(conv(n)?"all’":"al ")+(+n),dalG=g=>(conv(g.slice(8))?"dall’":"dal ")+fmtG(g);
const tess=(v,t,s)=>'<div class="igt"><b>'+(v==null?"–":typeof v==="number"?nf(v):v)+'</b><span>'+t+'</span>'+(s?'<em>'+s+'</em>':"")+'</div>';
const vuoto=t=>'<p class="leg">'+t+'</p>';
/* i sei numeri del mese: chiave, icona, nome, uno, tanti, titolo del grafico */
const NUM=[["persone","utenti","Persone","persona","persone","Persone diverse"],["visite","occhio","Visite","visita","visite","Visite"],["pagine","rep","Pagine viste","pagina","pagine","Pagine viste"],["azioni","tocco","Azioni","azione","azioni","Azioni"],["nuove","stella","Persone nuove","persona nuova","persone nuove","Persone arrivate per la prima volta"],["app","app","App nuove","persona nuova","persone nuove","Persone nuove con l’app"]];

/* ===== i giorni del mese ===== */
/* da quando si conta: nel primo mese il conteggio è partito a mese iniziato */
const dalDi=k=>{const primo=D.mesi[0]&&D.mesi[0].m===D.m;if(k==="app"&&primo)return (D.appGiorni[0]||{}).g||D.fine;return D.tot.dal&&D.tot.dal>D.da?D.tot.dal:"";};
const finito=()=>D.inCorso?piu(D.oggi,-1):D.a;
function serie(k){
  const G={};(k==="nuove"?D.nuoveGiorni||[]:k==="app"?D.appGiorni||[]:D.giorni).forEach(x=>G[x.g]=+x[k==="nuove"||k==="app"?"n":k]||0);
  return [...Array(lungo(D.m))].map((_,i)=>D.m+"-"+String(i+1).padStart(2,"0")).map(g=>({g,n:G[g]||0}));
}
/* solo i giorni già finiti (oggi è a metà, abbasserebbe la media) */
const interi=k=>{const d=dalDi(k)||D.da,f=finito();return serie(k).filter(x=>x.g>=d&&x.g<=f);};
const media=k=>{const L=interi(k);return L.length>1?somma(L,"n")/L.length:0;};
/* confronto con il mese prima, sugli stessi giorni. Se allora il conteggio era partito a mese iniziato, si confrontano le medie al giorno */
function confronto(k){
  const p=D.prima;if(!p||!p.dal)return null;
  if(p.dal<=p.da)return {a:D.inCorso?(k==="persone"?(D.finora||{}).persone||0:somma(interi(k),"n")):D.tot[k],b:p[k]};
  if(!["visite","pagine","azioni"].includes(k))return null;
  return {a:media(k),b:p[k]/quanti(p.dal,p.a),med:1};
}
/* stima di fine mese, con la media dei giorni già finiti */
function stima(k){
  if(!D.inCorso||interi(k).length<3)return 0;const o=(serie(k).find(x=>x.g===D.oggi)||{n:0}).n,m=media(k),g=+D.oggi.slice(8);
  return Math.round(somma(interi(k),"n")+m*(lungo(D.m)-g)+Math.max(o,m));
}
const periodoPrima=()=>{const p=D.prima;return p.intero?nome(p.m):"i primi "+(+p.a.slice(8))+" giorni di "+nome(p.m);};

/* ===== numeri grandi e grafico (barre o calendario) ===== */
function numeri(){
  quadro($("m-num"),NUM.map(([k,i,t,uno,tanti,tit])=>{
    const c=confronto(k),v=c?var_(c.a,c.b):"",m=media(k);
    return {k,ic:i,t,v:D.tot[k]||0,d:(v?v+"<br>":"")+(c&&!c.med?"a "+nome(D.prima.m)+" <b>"+nf(c.b)+"</b><br>":"")+(m?"in media <b>"+tondo(m)+"</b> al giorno":"")+(c&&c.med?"<br>a "+nome(D.prima.m)+" <b>"+tondo(c.b)+"</b>":""),
      g:()=>{const [L,o]=barreGiorni(serie(k),"n",uno,tanti,dalDi(k));L.forEach((x,j)=>{if(!x.fu)x.t=giornoTesto(D.m+"-"+String(j+1).padStart(2,"0"));});return [L,o,tit+" giorno per giorno"];}};
  }));
  vista();
}
function giornoTesto(g){
  const x=D.giorni.find(y=>y.g===g)||{},a=(D.appGiorni.find(y=>y.g===g)||{}).n,n=((D.nuoveGiorni||[]).find(y=>y.g===g)||{}).n;
  return "<b>"+cap(gLungo(g))+"</b>"+(g===D.oggi?" (fino a ora)":"")+": "+[pl(x.persone||0,"persona","persone"),pl(x.visite||0,"visita","visite"),pl(x.pagine||0,"pagina","pagine"),pl(x.azioni||0,"azione","azioni")].join(", ")+(n?", "+pl(n,"persona nuova","persone nuove"):"")+(a?", "+pl(a,"app nuova","app nuove"):"");
}
function vista(){
  const q=$("m-num"),cal=VISTA==="cal",kg=q.querySelector(".kgg");if(!kg)return;kg.hidden=cal;$("m-cal").hidden=!cal;
  $("m-vista").querySelectorAll("button").forEach(b=>b.classList.toggle("on",b.dataset.v===VISTA));
  if(!cal){if(kg._g)graf(kg,...kg._g);return;}
  const k=q._s,S=serie(k),mx=Math.max(1,...S.map(x=>x.n)),dal=dalDi(k),n=sett(S[0].g);
  $("m-cal").innerHTML='<div class="mcal">'+GG.map(x=>'<i>'+x+'</i>').join("")+'<s></s>'.repeat(n)+S.map(x=>{const no=x.g>D.oggi||(dal&&x.g<dal),r=x.n/mx;
    return '<button type="button" data-g="'+x.g+'"'+(no?" disabled":"")+' class="'+(no?"no":r>.62?"s":!x.n?"z":"")+(x.g===D.oggi?" og":"")+'" style="--q:'+(no?0:(r*.95).toFixed(3))+'"><small>'+(+x.g.slice(8))+'</small><b>'+(no?"":nf(x.n))+'</b></button>';}).join("")+'</div><p class="gfd">'+(barreGiorni(S,"n","","",dal)[1].nota||"")+'</p>';
}

/* ===== in breve: le cose da sapere, scritte ===== */
function breveMese(){
  const L=[],add=(e,t)=>L.push('<li><span>'+e+'</span><div>'+t+'</div></li>'),V=interi("visite"),tot=D.tot,best=D.giorni.slice().sort((a,b)=>b.visite-a.visite)[0];
  if(best&&best.visite)add("🏆","Giorno migliore: <b>"+gLungo(best.g)+"</b>, "+pl(best.visite,"visita","visite")+" e "+pl(best.persone,"persona","persone"));
  const we=V.filter(x=>sett(x.g)>4),fe=V.filter(x=>sett(x.g)<5);
  if(we.length>1&&fe.length>1){const a=somma(we,"n")/we.length,b=somma(fe,"n")/fe.length;add("🎉","Sabato e domenica in media <b>"+tondo(a)+" visite</b> al giorno, dal lunedì al venerdì <b>"+tondo(b)+"</b>");}
  const o=D.ore.slice().sort((a,b)=>b.visite-a.visite)[0];if(o&&o.visite)add("⏰","L’ora più forte: <b>tra le "+o.h+" e le "+(o.h+1)%24+"</b>, "+pc(o.visite,tot.visite)+" delle visite del mese");
  const s=stima("visite");if(s)add("🔭","Di questo passo "+nome(D.m)+" chiude a circa <b>"+nf(s)+" visite</b> e <b>"+nf(stima("azioni"))+" azioni</b> (stima)");
  const T=locandine("tot")[0];if(T&&repTot(T.c))add("🖼️","Locandina più forte: <b>"+esc(T.e.n)+"</b>, "+nf(repTot(T.c))+" interazioni");
  const Z=gruppi("z")[0];if(Z)add("📍","Paese più seguito: <b>"+esc(Z[0])+"</b>, "+nf(Z[1])+" interazioni con le sue locandine");
  const f=D.fonti[0];if(f)add("📣","Arrivano soprattutto da <b>"+esc(f.k)+"</b>: "+nf(f.n)+" visite, "+pc(f.n,somma(D.fonti,"n")));
  const F=D.persone.fedeli,tor=F.filter(x=>x.g>1).reduce((a,x)=>a+x.n,0),tt=somma(F,"n");if(tor)add("🔁","<b>"+pl(tor,"persona è tornata","persone sono tornate")+"</b> in giorni diversi: "+pc(tor,tt)+" del totale");
  if(D.persone.attivo&&tot.visite)add("⏱️","Ogni visita dura in media <b>"+durata(D.persone.attivo/tot.visite)+"</b>");
  const EV=eventiMese();if(EV.n)add("🎟️","<b>"+pl(EV.n,"evento","eventi")+"</b> in programma nel mese, in "+pl(EV.z,"paese","paesi"));
  $("mb-breve").innerHTML=L.length?'<ul class="lst">'+L.join("")+'</ul>':vuoto("Il riassunto si scrive da solo appena arrivano le prime visite del mese.");
}
/* gli eventi con almeno un giorno nel mese (quelli sul sito più quelli finiti) */
function eventiMese(){const V=new Map();Object.values(ARCHM).concat(TUTTI.filter(e=>!tolto(e))).forEach(e=>{if(e&&e.im&&e.s&&e.s<=D.a&&(e.e||e.s)>=D.da)V.set(e.im,e.z||"");});return {n:V.size,z:new Set([...V.values()].filter(Boolean)).size};}

/* confronto con il mese prima, riga per riga */
function confrontoMese(){
  const p=D.prima,el=$("m-prima");el.hidden=!p||!p.dal;if(el.hidden)return;
  $("mb-prima").innerHTML='<table class="tcf"><thead><tr><th></th><th>'+cap(nome(D.m))+'</th><th>'+cap(nome(p.m))+'</th><th></th></tr></thead><tbody>'+NUM.map(([k,,t])=>{const c=confronto(k);if(!c)return "";const f=x=>c.med?tondo(x):nf(x);return '<tr><th>'+t+(c.med?"<small>al giorno</small>":"")+'</th><td><b>'+f(c.a)+'</b></td><td>'+f(c.b)+'</td><td>'+(var_(c.a,c.b)||"–")+'</td></tr>';}).join("")+'</tbody></table><p class="leg">'
    +(p.dal>p.da?"A "+nome(p.m)+" il conteggio è partito il "+fmtG(p.dal)+": per questo il confronto è sulla media al giorno.":D.inCorso?"Confronto alla pari: i primi "+(+finito().slice(8))+" giorni di "+nome(D.m)+" con "+periodoPrima()+". Oggi non conta, perché non è ancora finito.":"Tutto "+nome(D.m)+" con tutto "+nome(p.m)+".")+'</p>';
}

/* ===== quando vengono: giorni della settimana per ore ===== */
function calore(){
  const el=$("mb-ore"),w=el.clientWidth||320,p=w<560?3:w<900?2:1,n=24/p,R=D.calore.map(r=>[...Array(n)].map((_,i)=>r.slice(i*p,i*p+p).reduce((a,b)=>a+b,0)));
  if(!R.some(r=>r.some(Boolean))){el.innerHTML=vuoto("Si riempie da domani, con le visite dei giorni finiti.");return;}
  // ogni casella è la media: il totale diviso per quante volte c'è stato quel giorno della settimana (così chi ne ha uno in più non vince)
  const Q=Array(7).fill(0),d=dalDi("visite")||D.da;for(let g=d;g<=finito();g=piu(g,1))Q[sett(g)]++;
  const nG=Q.reduce((a,b)=>a+b,0)||1,T=R[0].map((_,i)=>R.reduce((a,r)=>a+r[i],0)/nG),X=R.map((r,s)=>r.map(v=>Q[s]?v/Q[s]:0)),mx=Math.max(.001,...X.flat()),q1=v=>nf(Math.round(v));
  let top=[0];X.forEach((r,s)=>r.forEach((v,i)=>{if(v>top[0])top=[v,s,i*p];}));
  el.innerHTML='<div class="cal" style="--c:'+(n+1)+'"><div class="h"><span></span>'+T.map((_,i)=>'<span>'+(p===1?i:i*p+"–"+(i*p+p))+'</span>').join("")+'<span title="in media in tutto il giorno">tot.</span></div>'
    +X.map((r,s)=>'<div><span>'+GG[s]+'</span>'+r.map((v,i)=>{const q=v/mx;return '<b class="'+(q>.62?"s":v>=.5?"":"n")+'" style="--q:'+(q*.95).toFixed(3)+'" title="'+cap(GGL[s])+', dalle '+i*p+' alle '+(i*p+p)+': in media '+tondo(v)+', in tutto '+nf(R[s][i])+'">'+q1(v)+'</b>';}).join("")+'<em>'+q1(r.reduce((a,b)=>a+b,0))+'</em></div>').join("")
    +'<div class="t"><span>tutti</span>'+T.map(v=>'<em>'+q1(v)+'</em>').join("")+'<em>'+q1(T.reduce((a,b)=>a+b,0))+'</em></div></div>'
    +'<p class="gfd">Quante visite arrivano di solito in ogni '+(p>1?"fascia di "+p+" ore":"ora")+' (media del mese). '+(top[0]?'Il momento migliore è <b>'+GGL[top[1]]+' tra le '+top[2]+' e le '+(top[2]+p)%24+'</b>, con '+tondo(top[0])+' visite: buono per una storia o una notifica.':'')+'</p>';
}
function fedeli(){
  const F=D.persone.fedeli,tt=somma(F,"n"),n=(a,b)=>F.filter(x=>x.g>=a&&x.g<=b).reduce((s,x)=>s+x.n,0),L=[["Un giorno solo",1,1],["2 giorni diversi",2,2],["3 giorni",3,3],["Da 4 a 6 giorni",4,6],["Da 7 a 14 giorni",7,14],["15 giorni o più",15,99]].map(([t,a,b])=>[t,n(a,b),a>1?"g":""]).filter((x,i)=>x[1]||i<3);
  if(!tt){$("mb-fed").innerHTML=vuoto("Ancora nessuna visita in questo mese.");return;}
  const nu=D.tot.nuove||0;
  $("mb-fed").innerHTML='<div class="igg due">'+tess(n(2,99),"tornate in giorni diversi",pc(n(2,99),tt)+" del totale")+(D.mesi[0].m===D.m?tess(D.persone.attivo&&D.tot.visite?durata(D.persone.attivo/D.tot.visite).replace(" e "," ").replace("secondi","s"):null,"dura in media una visita"):tess(Math.max(0,D.tot.persone-nu),"c’erano già prima di "+nome(D.m),pc(Math.max(0,D.tot.persone-nu),D.tot.persone)+" del totale"))+'</div>'+righe(L.map(x=>[x[0],x[1],x[2],pc(x[1],tt)]))+'<p class="leg" style="margin-top:12px">Persone = telefoni o computer diversi. In verde chi è tornato.</p>';
}

/* ===== locandine, paesi, categorie ===== */
const chi=im=>{const e=chiE(im);if(!e.manca)return e;const v=(D.nomi||{})[im];return v?{im,n:v[0]||im,z:v[1],c:v[2],s:v[3],manca:1}:e;};
const valore=(c,o)=>o==="tot"?repTot(c):o==="ape"?(c.v||0)+(c.pg||0):+c[o]||0;
const locandine=o=>Object.entries(D.loc||{}).map(([im,c])=>({im,c,e:chi(im),v:valore(c,o)})).sort((a,b)=>b.v-a.v||repTot(b.c)-repTot(a.c));
const gruppi=k=>{const G={};Object.entries(D.loc||{}).forEach(([im,c])=>{const x=chi(im)[k];if(x)(G[x]||(G[x]=[x,0,0]))[1]+=repTot(c),G[x][2]++;});return Object.values(G).sort((a,b)=>b[1]-a[1]);};
const ORDINI=[["tot","🔥 Interazioni"],["ape","👀 Aperture"],["vt","🏠 In vetrina"],["nav","📍 Portami lì"],["shr","📤 Condivisi"],["sv","♥ Salvati"],["cal","📅 Calendario"],["dl","⬇️ Scaricati"],["ig","📸 Instagram"]];
function locMese(){
  const L=locandine(ORD).filter(x=>x.v),mx=L.length?L[0].v:1,el=$("mb-loc"),tut=locandine("tot"),T={};SCK.forEach(([k])=>T[k]=tut.reduce((a,x)=>a+(x.c[k]||0),0));
  if(!tut.length){el.innerHTML=vuoto("Ancora nessuna locandina aperta in questo mese.");return;}
  el.innerHTML='<div class="azn">'+nf(repTot(T))+'<small>interazioni su '+pl(tut.length,"locandina","locandine")+'</small></div>'+celle(T)+'<div class="mloc">'
    +(L.length?L.slice(0,QUANTE).map((x,i)=>'<div class="rg" data-im="'+esc(x.im)+'" role="button" tabindex="0" aria-expanded="false"><span class="n0">'+(i+1)+'</span>'+fotina(x.e)+'<div style="min-width:0"><div class="nm">'+esc(x.e.n)+'</div><div class="ns nw">'+stSub(x.c)+'</div><div class="bar"><i style="width:'+Math.max(3,x.v/mx*100)+'%"></i></div></div><span class="v">'+nf(x.v)+'</span></div>').join(""):vuoto("Nessuna in questo mese."))
    +'</div>'+(L.length>QUANTE?'<div class="altre"><button type="button" class="btn o" data-a="piu">Mostra altre '+Math.min(20,L.length-QUANTE)+' (di '+nf(L.length)+')</button></div>':"");
}
function paesiMese(){
  const Z=gruppi("z"),K=gruppi("c"),tz=Z.reduce((a,x)=>a+x[1],0),tk=K.reduce((a,x)=>a+x[1],0),f=(L,t,n)=>righe(L.slice(0,n).map(x=>[esc(x[0]),x[1],"",pc(x[1],t)]));
  $("mb-pae").innerHTML=Z.length?f(Z,tz,8)+(Z.length>8?'<details class="tutte"><summary>Tutti i '+Z.length+' paesi</summary>'+f(Z,tz,200)+'</details>':""):vuoto("Ancora niente.");
  $("mb-cat").innerHTML=K.length?f(K,tk,9):vuoto("Ancora niente.");
}

/* ===== elenchi: azioni, provenienza, città, telefoni, ricerche, pagine ===== */
const pagNome=k=>{if(!k||k==="/")return "Home del sito";const p=k.split("/").filter(Boolean),t=s=>cap(String(s||"").replace(/-/g," "));if(p[0]==="eventi"&&p[1]){const e=chi(p[1].replace(/\.html$/,""));return "🎟️ "+e.n;}if(p[0]==="paesi"&&p[1])return "📍 "+t(p[1]);if(p[0]==="categorie"&&p[1])return "🏷️ "+(CAT.find(c=>norm(c).replace(/ /g,"-")===p[1])||t(p[1]));return ({mappa:"🗺️ Mappa",stasera:"🌙 Stasera",weekend:"🎉 Weekend",app:"📲 Scarica l’app",pubblicizza:"📣 Pubblicizza","come-pubblicare":"📝 Come pubblicare"})[p[0]]||k;};
const TEL={iPhone:"🍎","iPad":"🍎",Android:"🤖","PC Windows":"💻",Mac:"💻"},FON={Instagram:"📸",Google:"🔎",Diretto:"✍️",Facebook:"📘",App:"📲",WhatsApp:"💬","Altri motori":"🔎",TikTok:"🎵"};
const elenco=(id,L,f,vt,n)=>{const t=somma(L||[],"n"),el=$(id);el.innerHTML=t?righe(L.slice(0,n||9).map(x=>[f(x.k),x.n,"",pc(x.n,t)])):vuoto(vt||"Ancora niente.");};
function elenchi(){
  const P={},F={};if(D.prima&&D.prima.dal&&D.prima.dal<=D.prima.da){D.prima.tipi.forEach(x=>P[x.tipo]=x.n);(D.inCorso?(D.finora||{}).tipi||[]:D.tipi).forEach(x=>F[x.tipo]=x.n);}
  const T=D.tipi,tot=somma(T,"n"),mx=T.length?T[0].n:1,r=x=>[esc(AZTN[x.tipo]||x.tipo),x.n,"",var_(F[x.tipo],P[x.tipo])||pc(x.n,tot)];
  $("mb-az").innerHTML=T.length?righe(T.slice(0,9).map(r),{max:mx})+(T.length>9?'<details class="tutte"><summary>Tutte le '+T.length+' voci</summary>'+righe(T.slice(9).map(r),{max:mx})+'</details>':""):vuoto("Ancora nessuna azione.");
  elenco("mb-fon",D.fonti,k=>(FON[k]||"🌐")+" "+esc(k));elenco("mb-cit",D.citta,k=>esc(k));elenco("mb-pag",D.pagine,k=>esc(pagNome(k)),"",12);
  const td=somma(D.disp,"n");$("mb-tel").innerHTML=td?righe([["Telefono o computer"],...D.disp.slice(0,5).map(x=>[(TEL[x.k]||"📱")+" "+esc(x.k),x.n,"",pc(x.n,td)]),["Come aprono il sito"],...D.modi.slice(0,6).map(x=>[(MIC[x.k]||"❔")+" "+esc(x.k),x.n,x.k==="App installata"?"g":"",pc(x.n,somma(D.modi,"n"))])]):vuoto("Ancora niente.");
  $("mb-cer").innerHTML=D.ricerche.length||D.zone.length?righe([["Scrivono nella ricerca"],...D.ricerche.slice(0,7).map(x=>[esc(x.k),x.n]),["Zone che scelgono"],...D.zone.slice(0,5).map(x=>["📍 "+esc(x.k),x.n])].filter((x,i,A)=>x.length>1||(A[i+1]&&A[i+1].length>1))):vuoto("Ancora nessuna ricerca.");
}

/* ===== app e notifiche, banner, Instagram ===== */
function appMese(){
  const P=D.push,I=P.invii.filter(x=>x.tipo!=="prova"),s=k=>somma(I,k),d=s("dest"),ok=s("ok"),E={};D.ev.forEach(x=>E[x.k]=x.n);
  $("mb-app").innerHTML='<div class="igg">'+igt(D.tot.app,"persone nuove con l’app")+igt(P.nuovi,"nuovi iscritti alle notifiche")+igt(P.tolti,"notifiche tolte")+igt(I.length,I.length===1?"notifica mandata":"notifiche mandate")+'</div>'
    +(d?'<h4>Com’è andata</h4>'+righe([["📬 Consegnate",ok,"",pc(ok,d)],["👀 Arrivate sul telefono",s("viste"),"",pc(s("viste"),ok)],["👆 Aperte",s("aperte"),"g",pc(s("aperte"),ok)]],{max:Math.max(d,1)})+'<h4>Una per una</h4><div class="mno">'+I.slice(0,6).map(x=>'<div><div><b>'+esc(x.titolo)+'</b><small>'+cap(new Date(x.t).toLocaleDateString("it-IT",{weekday:"short",day:"numeric",month:"short"}))+' · '+esc((NTINV[x.tipo]||"⏰ Automatica").replace(/^\S+ /,"").toLowerCase())+'</small></div><span><b>'+pc(x.aperte,x.ok)+'</b><small>'+nf(x.aperte)+' su '+nf(x.ok)+'</small></span></div>').join("")+'</div>':vuoto("Nessuna notifica mandata in questo mese."))
    +(E["app:clic Scarica l’app"]||E["app:app installata"]?'<h4>Verso l’app</h4>'+righe([["⬇️ Hanno toccato «Scarica l’app»",E["app:clic Scarica l’app"]||0],["📖 Hanno visto le istruzioni",E["app:istruzioni mostrate"]||0],["✅ Installazioni confermate (Android)",E["app:app installata"]||0,"g"]]):"");
}
function banMese(){
  const L=D.banner,sp=L.filter(x=>x.sp);
  $("mb-ban").innerHTML=L.length?'<div class="mno">'+L.map(x=>'<div><div><b>'+esc(x.sp||"Il tuo invito «Aggiungi il tuo banner»")+'</b><small>'+(x.s==="vetrina"?"nella vetrina in alto":"tra gli eventi")+' · '+pl(x.c,"clic","clic")+' ('+bCTR(x.v,x.c)+')</small></div><span><b>'+nf(x.v)+'</b><small>viste</small></span></div>').join("")+'</div>'+(sp.length?"":'<p class="leg" style="margin-top:12px">Questi numeri servono per vendere lo spazio: uno sponsor al posto del tuo invito avrebbe avuto <b>'+nf(somma(L,"v"))+'</b> visualizzazioni.</p>'):vuoto("Nessun dato sui banner in questo mese.");
}
function igMese(){
  const S=IGM&&IGM.storico||{},K=Object.keys(S).sort(),G=K.filter(g=>g.slice(0,7)===D.m),el=$("mb-ig");
  if(!G.length){el.innerHTML=vuoto("Nessun dato di Instagram per questo mese: i numeri arrivano dal 19 dicembre 2026.");return;}
  const pr=K.filter(g=>g<D.da).pop(),U=(pr?[pr]:[]).concat(G),fin=S[G[G.length-1]],piuF=fin-S[U[0]],n=quanti(U[0],G[G.length-1])-1,X={};U.forEach(g=>X[g]=S[g]);
  el.innerHTML='<div class="igg tre">'+igt(fin,"follower"+(D.inCorso?"":" a fine mese"))+igt(piuF,"in più"+(pr?" nel mese":" "+dalG(U[0])))+igt(n>0?Math.round(piuF/n*10)/10:null,"al giorno")+'</div><h4>Follower in più ogni giorno</h4><div id="m-igg"></div>';
  igCrescita($("m-igg"),X);
}

/* ===== tutti i mesi ===== */
function tutti(){
  const L=D.mesi,k=$("m-num")._s||"visite",N=NUM.find(x=>x[0]===k),cor=D.oggi.slice(0,7),med=x=>x.m===cor&&MEDIA?MEDIA:x.visite/Math.max(1,quanti(x.dal>x.m+"-01"?x.dal:x.m+"-01",x.m===cor?D.oggi:x.m+"-"+lungo(x.m)));if(D.inCorso)MEDIA=media("visite");
  $("mb-mesi").innerHTML=(L.length>1?'<p class="kgt" style="margin-top:0">'+N[5]+', mese per mese</p><div id="m-gm"></div>':"")
    +'<table class="tme"><thead><tr><th>Mese</th>'+NUM.map(x=>'<th>'+x[2]+'</th>').join("")+'<th>Visite al giorno</th></tr></thead><tbody>'+L.slice().reverse().map(x=>'<tr data-m="'+x.m+'" class="'+(x.m===D.m?"on":"")+'"><th><button type="button">'+nomeA(x.m)+'</button>'+(x.m===D.oggi.slice(0,7)?'<small>in corso</small>':x.dal>x.m+"-01"?'<small>dal '+fmtG(x.dal)+'</small>':"")+'</th>'+NUM.map(y=>'<td data-l="'+y[2]+'">'+nf(x[y[0]])+'</td>').join("")+'<td data-l="Visite al giorno">'+tondo(med(x))+'</td></tr>').join("")+'</tbody></table><p class="leg" style="margin-top:10px">I mesi finiti restano salvati qui per sempre, anche quando le locandine non sono più sul sito.</p>';
  if(L.length>1)graf($("m-gm"),L.map(x=>({v:x[k],l:nome(x.m).slice(0,3),l2:"’"+x.m.slice(2,4),og:x.m===D.oggi.slice(0,7),bs:x.m===D.m,t:"<b>"+nomeA(x.m)+"</b>: "+pl(x[k],N[3],N[4])+(x.m===D.oggi.slice(0,7)?" fino a ora":"")})),{h:120,mw:44,nome:N[5]+" mese per mese"});
}

/* ===== la pagina ===== */
const card=(c,i,t,id,dx)=>'<div class="pn '+c+'" id="m-'+id+'"><h3>'+ic(i)+'<span>'+t+'</span>'+(dx||"")+'</h3><div id="mb-'+id+'"></div></div>';
function scheletro(){
  box.innerHTML='<div class="mtop"><div class="mnav"><button type="button" data-d="-1" aria-label="Mese prima">'+ic("sx")+'</button><select id="m-sel" aria-label="Scegli il mese"></select><button type="button" data-d="1" aria-label="Mese dopo">'+ic("dx")+'</button></div><span class="sp"></span><button type="button" class="btn p" data-a="img">'+ic("foto")+'Immagine</button><button type="button" class="btn o p" data-a="txt">'+ic("copia")+'Testo</button><button type="button" class="btn o p" data-a="csv">'+ic("scarica")+'Excel</button></div>'
   +'<div class="mnota" id="m-nota" hidden></div>'
   +'<div class="mg"><div class="pn c12"><h3>'+ic("mese")+'<span id="m-tit"></span><span class="vot" id="m-vista"><button type="button" data-v="barre">Barre</button><button type="button" data-v="cal">Calendario</button></span></h3><div id="m-num"></div><div id="m-cal" hidden></div></div>'
   +card("c7","fatto","In breve","breve")+card("c5","top","Confronto","prima")
   +card("c8","orologio","Quando ti guardano","ore")+card("c4","utenti","Chi torna","fed")
   +card("c7","stat","Locandine del mese","loc",'<select id="m-ord" aria-label="Ordina le locandine per">'+ORDINI.map(x=>'<option value="'+x[0]+'">'+x[1]+'</option>').join("")+'</select>')
   +'<div class="c5 mcol">'+card("","luogo","Paesi più seguiti","pae")+card("","eventi","Tipi di evento","cat")+'</div>'
   +card("c4","link","Da dove arrivano","fon")+card("c4","luogo","Da quale città","cit")+card("c4","app","Con cosa ti guardano","tel")
   +card("c4","tocco","Cosa fanno","az")+card("c4","cerca","Cosa cercano","cer")+card("c4","rep","Pagine più aperte","pag")
   +card("c6","noti","App e notifiche","app",'<button type="button" data-vai="noti">Apri</button>')
   +'<div class="c6 mcol">'+card("","social","Instagram","ig",'<button type="button" data-vai="social">Apri</button>')+card("","ban","Banner","ban",'<button type="button" data-vai="ban">Apri</button>')+'</div>'
   +card("c12","mese","Tutti i mesi","mesi")+'</div>';
  $("m-ord").value=ORD;$("m-ord").onchange=e=>{ORD=e.target.value;QUANTE=8;locMese();};
  $("m-sel").onchange=e=>apri(e.target.value);
  $("m-vista").onclick=e=>{const b=e.target.closest("[data-v]");if(!b)return;VISTA=b.dataset.v;localStorage.setItem("si_mese_vista",VISTA);vista();};
  // toccando un numero grande cambiano anche il calendario e il grafico di tutti i mesi
  $("m-num").addEventListener("click",()=>{vista();tutti();});
  $("m-cal").onclick=e=>{const b=e.target.closest("[data-g]");if(!b)return;$("m-cal").querySelectorAll(".sel").forEach(x=>x.classList.remove("sel"));b.classList.add("sel");$("m-cal").querySelector(".gfd").innerHTML=giornoTesto(b.dataset.g);};
}
function disegna(){
  if(!$("m-num"))scheletro();const p=D.prima,L=D.mesi.map(x=>x.m),i=L.indexOf(D.m),N=[];
  $("m-sel").innerHTML=L.slice().reverse().map(m=>'<option value="'+m+'"'+(m===D.m?" selected":"")+'>'+nomeA(m)+'</option>').join("");
  box.querySelector('[data-d="-1"]').disabled=i<=0;box.querySelector('[data-d="1"]').disabled=i>=L.length-1;
  if(D.tot.dal>D.da)N.push("Le visite si contano "+dalG(D.tot.dal)+(D.m==="2026-12"?", le locandine dall’8 dic":"")+": questo primo mese non è intero.");
  if(D.inCorso&&!(p&&p.dal))N.push(L.length>1?"Il confronto con "+nome(L[i-1])+" parte domani.":"Dal 2 "+nome(piu(D.a,1).slice(0,7))+" trovi qui anche il confronto con "+nome(D.m)+".");
  if(!D.persone.intero)N.push("Provenienza, città e ricerche coprono solo una parte del mese.");
  $("m-nota").hidden=!N.length;$("m-nota").innerHTML='<span>ℹ️</span><div>'+N.join(" ")+'</div>';
  $("m-tit").textContent=nomeA(D.m)+(D.inCorso?", fino a oggi":"");
  $("m-breve").classList.toggle("c12",!(p&&p.dal));$("m-breve").classList.toggle("c7",!!(p&&p.dal));
  numeri();breveMese();confrontoMese();calore();fedeli();locMese();paesiMese();elenchi();appMese();banMese();igMese();tutti();titolo();
}
async function apri(m){
  if(m!==undefined&&m!==M)QUANTE=8;if(m!==undefined)M=m;
  const c=C[M||"ora"],ora=Date.now();
  if(c){D=c.d;disegna();if(!D.inCorso||ora-c.t<FRESCO&&D.oggi===gRoma())return;}else if(D)box.classList.add("car");
  const q=M;if(occ===q+"!")return;occ=q+"!";
  try{const d=await api("GET",null,"?mese"+(q?"="+q:""));if(d.manca||!d.tot)throw new Error("Le statistiche non rispondono.");C[d.m]={d,t:Date.now()};if(d.inCorso)C.ora=C[d.m];if(M===q){D=d;M=d.inCorso?"":d.m;disegna();}}
  catch(e){if(M===q&&!c){if(D){M=D.inCorso?"":D.m;$("m-sel").value=D.m;ko("Non riesco a caricare il mese: "+e.message);}else box.innerHTML='<div class="vuoto">Non riesco a caricare i numeri del mese.<br><small>'+esc(e.message)+'</small><br><button type="button" class="btn o" data-a="ri" style="margin-top:12px">Riprova</button></div>';}}
  finally{if(occ===q+"!")occ="";box.classList.remove("car");}
}
box.onclick=async e=>{
  const b=e.target.closest("[data-d],[data-a],tr[data-m],.rg[data-im]");if(!b)return;
  if(b.dataset.d){const L=D.mesi.map(x=>x.m),m=L[L.indexOf(D.m)+ +b.dataset.d];if(m)apri(m);return;}
  if(b.dataset.m){if(b.dataset.m!==D.m){apri(b.dataset.m);scrollTo({top:0,behavior:"smooth"});}return;}
  if(b.dataset.im)return dettaglio(b);
  const a=b.dataset.a;
  if(a==="ri")return apri();
  if(a==="piu"){QUANTE+=20;return locMese();}
  if(a==="txt")return copia(testo(),b);
  if(a==="csv")return excel();
  if(a==="img"){b.disabled=true;try{await caratteri();await mandaImg(await immagine(),"serate-irpinia-"+D.m+".png",testo());}catch(x){ko("Immagine non riuscita");}b.disabled=false;}
};
function dettaglio(r){const n=r.nextElementSibling,ap=n&&n.classList.contains("rgd");if(ap)n.remove();else r.insertAdjacentHTML("afterend",'<div class="rgd">'+celle(D.loc[r.dataset.im]||{})+'</div>');r.setAttribute("aria-expanded",!ap);}
box.addEventListener("keydown",e=>{const r=e.target.closest(".rg[data-im]");if(r&&(e.key==="Enter"||e.key===" ")){e.preventDefault();dettaglio(r);}});
let LAR=innerWidth;addEventListener("resize",()=>{if(innerWidth===LAR)return;LAR=innerWidth;if(D&&SEZ==="mese")setTimeout(calore,260);});

/* ===== da mandare: testo, immagine, foglio Excel ===== */
const periodo=()=>{const d=dalDi("visite")||D.da,f=D.fine;return dalN(d.slice(8))+" "+alN(f.slice(8))+" "+nome(D.m)+" "+D.m.slice(0,4);};
function testo(){
  const L=locandine("tot").slice(0,5),Z=gruppi("z").slice(0,5);
  return "📊 Serate Irpinia, "+(D.inCorso||dalDi("visite")?periodo():nomeA(D.m).toLowerCase())+"\n\n👥 "+pl(D.tot.persone,"persona","persone")+"\n👁️ "+pl(D.tot.visite,"visita","visite")+"\n📄 "+pl(D.tot.pagine,"pagina vista","pagine viste")+"\n👆 "+pl(D.tot.azioni,"azione","azioni")+"\n📲 "+pl(D.tot.app,"persona nuova","persone nuove")+" con l’app"
    +(L.length?"\n\n🔥 Le locandine più seguite\n"+L.map((x,i)=>(i+1)+". "+x.e.n+(x.e.z?" ("+x.e.z+")":"")+": "+nf(repTot(x.c))+" interazioni").join("\n"):"")+(Z.length?"\n\n📍 I paesi più seguiti\n"+Z.map(x=>x[0]).join(", "):"")+"\n\nserateirpinia.it · @serateirpinia";
}
async function excel(){
  const q=v=>{v=v==null?"":String(v);return /[;"\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':/^[=+@-]/.test(v)&&isNaN(v)?"'"+v:v;},R=[],r=(...x)=>R.push(x.map(q).join(";")),it=g=>g.split("-").reverse().join("/"),S={};NUM.forEach(([k])=>S[k]=serie(k));
  r("Serate Irpinia",nomeA(D.m),periodo());r();r("Giorno",...NUM.map(x=>x[2]));S.visite.forEach((x,i)=>{if(x.g<=D.fine)r(it(x.g),...NUM.map(([k])=>S[k][i].n));});r("Totale del mese",...NUM.map(([k])=>D.tot[k]));
  r();r("Ora","Visite","Pagine viste","Azioni");D.ore.forEach(o=>r(o.h+":00",o.visite,o.pagine,o.azioni));
  r();r("Locandina","Paese","Tipo","Data",...SCK.map(x=>x[2]),"Totale");locandine("tot").forEach(x=>r(x.e.n,x.e.z,x.e.c,x.e.s?it(x.e.s):"",...SCK.map(([k])=>x.c[k]||0),repTot(x.c)));
  [["Da dove arrivano","Visite",D.fonti],["Città","Persone",D.citta],["Dispositivo","Persone",D.disp],["Come aprono il sito","Persone",D.modi],["Ricerche","Volte",D.ricerche],["Pagine","Aperture",D.pagine.map(x=>({k:pagNome(x.k),n:x.n}))],["Azioni","Volte",D.tipi.map(x=>({k:(AZTN[x.tipo]||x.tipo).replace(/^\S+ /,""),n:x.n}))]].forEach(([t,u,L])=>{r();r(t,u);L.forEach(x=>r(x.k,x.n));});
  r();r("Tutti i mesi",...NUM.map(x=>x[2]));D.mesi.forEach(x=>r(nomeA(x.m),...NUM.map(([k])=>x[k])));
  const n="serate-irpinia-"+D.m+".csv",f=new File(["\ufeff"+R.join("\r\n")],n,{type:"text/csv"});
  if(navigator.canShare&&navigator.canShare({files:[f]})&&matchMedia("(pointer:coarse)").matches){try{await navigator.share({files:[f]});return;}catch(x){if(x.name==="AbortError")return;}}
  const a=document.createElement("a");a.href=URL.createObjectURL(f);a.download=n;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast("File per Excel scaricato ✓");
}
const carica1=s=>new Promise(si=>{if(!s)return si(null);const i=new Image();i.onload=()=>si(i);i.onerror=()=>si(null);i.src=s;setTimeout(()=>si(null),6000);});
async function immagine(){
  const W=1080,H=1350,cv=document.createElement("canvas");cv.width=W;cv.height=H;const x=cv.getContext("2d"),F='"Barlow Condensed","Arial Narrow",system-ui,sans-serif',F2='system-ui,-apple-system,"Segoe UI",sans-serif',Y="#ffd23f";
  const rr=(X,Z,w,h,r)=>{x.beginPath();x.roundRect?x.roundRect(X,Z,w,h,r):x.rect(X,Z,w,h);x.fill();},tx=(t,X,Z,f,c,al)=>{x.font=f;x.fillStyle=c;x.textAlign=al||"left";x.fillText(t,X,Z);},corto=(t,w)=>{if(x.measureText(t).width<=w)return t;while(t.length>3&&x.measureText(t+"…").width>w)t=t.slice(0,-1);return t.trim()+"…";};
  const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,"#0b1226");g.addColorStop(1,"#141d3a");x.fillStyle=g;x.fillRect(0,0,W,H);
  tx("SERATE IRPINIA",64,104,"800 italic 46px "+F,Y);tx(nomeA(D.m).toUpperCase(),64,206,"800 104px "+F,"#fff");tx("I numeri del sito, "+periodo(),64,254,"500 30px "+F2,"rgba(255,255,255,.75)");
  const cw=(W-128-3*18)/4;[["persone","persone"],["visite","visite"],["pagine","pagine viste"],["azioni","azioni"]].forEach(([k,t],i)=>{const X=64+i*(cw+18);x.fillStyle="rgba(255,255,255,.07)";rr(X,292,cw,150,24);tx(nf(D.tot[k]),X+cw/2,376,"800 "+(String(D.tot[k]).length>5?58:70)+"px "+F,Y,"center");tx(t,X+cw/2,414,"500 25px "+F2,"rgba(255,255,255,.85)","center");});
  // visite giorno per giorno
  const S=serie("visite").filter(q=>q.g<=D.fine&&(!dalDi("visite")||q.g>=dalDi("visite"))),mx=Math.max(1,...S.map(q=>q.n)),bw=(W-128)/S.length,B=712,hh=170;tx("Visite giorno per giorno",64,496,"600 28px "+F2,"#fff");
  S.forEach((q,i)=>{const h=Math.max(3,q.n/mx*hh),X=64+i*bw,lar=Math.min(46,bw*.72);x.fillStyle=q.n===mx?Y:"rgba(255,210,63,.55)";rr(X+(bw-lar)/2,B-h,lar,h,[6,6,0,0]);const fs=S.length>20?17:21;tx(nf(q.n),X+bw/2,B-h-8,"700 "+fs+"px "+F2,"#fff","center");tx(+q.g.slice(8),X+bw/2,B+28,"500 "+fs+"px "+F2,"rgba(255,255,255,.65)","center");});
  // le tre locandine più seguite
  const T=locandine("tot").slice(0,3);if(T.length){tx("Le più seguite",64,806,"600 28px "+F2,"#fff");const I=await Promise.all(T.map(q=>carica1((fotina(q.e).match(/ data-f="([^"]+)"/)||fotina(q.e).match(/src="([^"]+)"/)||[])[1])));
    T.forEach((q,i)=>{const Z=830+i*124;x.fillStyle="rgba(255,255,255,.06)";rr(64,Z,W-128,110,20);const im=I[i];if(im){x.save();x.beginPath();x.roundRect?x.roundRect(76,Z+11,70,88,10):x.rect(76,Z+11,70,88);x.clip();const s=Math.max(70/im.width,88/im.height),w=im.width*s,h=im.height*s;x.drawImage(im,76+(70-w)/2,Z+11+(88-h)/2,w,h);x.restore();}
      x.font="700 40px "+F;tx(corto(q.e.n,600),168,Z+52,"700 40px "+F,"#fff");tx([q.e.z,nf((q.c.v||0)+(q.c.pg||0))+" aperture"].filter(Boolean).join(" · "),168,Z+86,"500 25px "+F2,"rgba(255,255,255,.7)");tx(nf(repTot(q.c)),W-88,Z+58,"800 54px "+F,Y,"right");tx("interazioni",W-88,Z+88,"500 21px "+F2,"rgba(255,255,255,.7)","right");});}
  x.fillStyle=Y;rr(64,H-124,W-128,80,40);tx("serateirpinia.it  ·  @serateirpinia",W/2,H-71,"800 38px "+F,"#111","center");
  return new Promise(r=>cv.toBlob(r,"image/png"));
}

/* ===== quello che usa il resto del pannello ===== */
window.meseApri=()=>apri();
window.meseSott=()=>D?periodo():"Tutti i numeri, mese per mese";
/* i numeri del mese in corso seguono la diretta, senza chiedere altro al server */
window.meseVivo=()=>{
  if(!D||!D.inCorso||SEZ!=="mese"||!DRI||!DRI.periodi||D.oggi!==gRoma())return;const P=DRI.periodi,k4=["visite","persone","pagine","azioni"];let t=D.giorni.find(x=>x.g===D.oggi),c=0;
  if(!t)D.giorni.push(t={g:D.oggi,visite:0,persone:0,pagine:0,azioni:0});
  k4.forEach(k=>{if(P.mese[k]>D.tot[k]){D.tot[k]=P.mese[k];c=1;}if(P.oggi[k]>t[k]){t[k]=P.oggi[k];c=1;}});if(c)numeri();
};
})();
