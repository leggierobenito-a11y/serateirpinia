/* Serate Irpinia: scheda della locandina e modulo "Pubblica" nelle pagine fuori dalla home
   (mappa, paesi, categorie, Stasera, Weekend, pagine degli eventi). Uguali a quelli della home. */
(()=>{
const FORM="<dialog id=\"pub\" aria-label=\"Pubblica un evento\"><button class=\"xb\" type=\"button\" data-chiudi aria-label=\"Chiudi\">\u2715</button>\n<form class=\"fm\" id=\"pubf\" novalidate>\n  <h3>Pubblica il tuo evento</h3>\n  <p class=\"lead\">Compila i dati e carica la locandina. Controlliamo ogni proposta prima di pubblicarla: di solito entro un giorno.</p>\n  <label>Nome dell\u2019evento<input name=\"n\" required maxlength=\"120\" placeholder=\"Es. Sagra della castagna\"></label>\n  <div class=\"two\"><label>Primo giorno<input name=\"s\" type=\"date\" required></label><label>Ultimo giorno <small>(se pi\u00f9 giorni)</small><input name=\"e\" type=\"date\"></label></div>\n  <label>Orari <small>(facoltativo)</small><input name=\"h\" maxlength=\"200\" placeholder=\"Es. Dalle 19:00\"></label>\n  <div class=\"two\"><label>Paese<select name=\"z\" required><option value=\"\">Scegli</option></select></label><label>Categoria<select name=\"c\" required><option>Sagre</option><option>Concerti</option><option>DJ set</option><option selected>Serate e feste</option><option>Natale e mercatini</option><option>Tradizioni e cultura</option></select></label></div>\n  <label>Luogo<input name=\"l\" required maxlength=\"120\" placeholder=\"Es. Piazza Roma, oppure il nome del locale\"></label>\n  <label class=\"chk\"><input type=\"checkbox\" name=\"gratis\"> Ingresso gratuito</label>\n  <div class=\"two\" id=\"przw\"><label>Prezzo in \u20ac <small>(facoltativo)</small><input name=\"p\" inputmode=\"decimal\" maxlength=\"8\" placeholder=\"Es. 10\"></label><label>Note sul prezzo <small>(facoltativo)</small><input name=\"pt\" maxlength=\"200\" placeholder=\"Es. Drink incluso\"></label></div>\n  <label>Descrizione <small>(facoltativa)</small><textarea name=\"x\" maxlength=\"1200\" placeholder=\"Programma, ospiti, cosa si mangia\u2026\"></textarea></label>\n  <label class=\"up\">Locandina<span class=\"upb\" id=\"upb\"><svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" aria-hidden=\"true\"><rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"3\"/><circle cx=\"9\" cy=\"9\" r=\"2\"/><path d=\"m21 15-5-5L5 21\"/></svg><span id=\"upt\">Scegli la locandina</span></span><input class=\"upi\" name=\"locandina\" type=\"file\" accept=\"image/*\" required><img class=\"prev\" id=\"pubprev\" alt=\"Anteprima della locandina\"></label>\n  <label>Il tuo contatto <small>(Instagram o telefono, non viene pubblicato)</small><input name=\"contatto\" required maxlength=\"160\" placeholder=\"@illocale oppure 333 1234567\"></label>\n  <input class=\"hp\" name=\"sito\" tabindex=\"-1\" autocomplete=\"off\" aria-hidden=\"true\">\n  <button class=\"btn\" type=\"submit\" id=\"pubsend\">Invia la proposta</button>\n  <p class=\"msg\" id=\"pubmsg\" role=\"status\" aria-live=\"polite\"></p>\n  <p class=\"lead\" style=\"margin:14px 0 0;font-size:.85rem\">Inviando accetti l\u2019<a href=\"/privacy.html\">informativa privacy</a>.</p>\n  <p class=\"spn2\">\u2728 <b>Pubblicare \u00e8 gratis.</b> Se vuoi pi\u00f9 visibilit\u00e0, puoi anche avere la locandina <b>fissata in prima posizione</b> nella vetrina o farla uscire nelle <b>storie Instagram</b> di Serate Irpinia: <a href=\"https://ig.me/m/serateirpinia\" target=\"_blank\" rel=\"noopener\">chiedici info</a>.</p>\n</form></dialog>",OKH="<div class=\"ok\"><h3>Grazie!</h3><p class=\"lead\" style=\"margin:10px auto 18px\">Abbiamo ricevuto il tuo evento. Lo controlliamo e, se va bene, lo pubblichiamo sul sito.</p><div class=\"spn\"><b>Vuoi che lo vedano ancora pi\u00f9 persone?</b><p>Oltre alla pubblicazione gratuita, possiamo spingere il tuo evento:</p><ul><li><span>\ud83d\udccc</span><div>Locandina <b>fissata in prima posizione</b> nella vetrina del sito, fino al giorno dell\u2019evento</div></li><li><span>\ud83d\udcf1</span><div>Locandina nelle <b>storie Instagram</b> di @serateirpinia, davanti a decine di migliaia di persone ogni mese</div></li></ul><a class=\"btn\" href=\"https://ig.me/m/serateirpinia\" target=\"_blank\" rel=\"noopener\">Chiedi info su Instagram</a></div><button class=\"btn alt\" type=\"button\" data-chiudi>No grazie, chiudi</button></div>";
const css=`
dialog.si{border:1px solid rgba(245,184,46,.5);padding:0;border-radius:22px;width:min(560px,calc(100% - 20px));max-height:92vh;max-height:92svh;overflow:auto;overscroll-behavior:contain;background:#0C111B;color:var(--ink);box-shadow:0 0 44px rgba(245,184,46,.2);font:400 1rem/1.5 "Barlow",system-ui,sans-serif}
dialog.si::backdrop{background:rgba(0,0,0,.7)}
dialog.si[open]{animation:si-su .35s cubic-bezier(.2,.8,.2,1)}
@keyframes si-su{from{transform:translateY(40px);opacity:0}}
.si .xb{position:sticky;top:10px;display:block;margin:10px 10px -50px auto;width:40px;height:40px;z-index:6;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:rgba(8,12,20,.7);color:#fff;font-size:18px;cursor:pointer}
.si .po{position:relative;background:#05070b;cursor:zoom-in;overflow:hidden}
.si .po>img{display:block;width:100%;max-height:44vh;max-height:44svh;object-fit:contain}
.si .band{display:flex;align-items:center;gap:10px;padding:8px 14px;background:#0B0F17;border-top:3px solid #F5B82E;animation:si-str .7s cubic-bezier(.2,.9,.25,1.15) .15s both}
.si .band img{width:36px;height:36px;flex:none;animation:si-rot .7s cubic-bezier(.2,.9,.25,1) .15s both}
.si .band span{display:flex;flex-direction:column;line-height:1.1;animation:si-ent .5s ease-out .55s both}
.si .band b{font:italic 800 1.15rem/1 "Barlow Condensed","Arial Narrow",sans-serif;color:var(--ink)}
.si .band small{font:600 .72rem/1.3 "Barlow",sans-serif;color:#F5B82E}
@keyframes si-str{from{transform:translateX(105%)}}@keyframes si-rot{from{transform:translateX(120px) rotate(360deg)}}@keyframes si-ent{from{opacity:0;transform:translateX(18px)}}
.si .db{padding:16px 20px 0}
.si h3.dh{font:italic 800 1.8rem/1.02 "Barlow Condensed","Arial Narrow",sans-serif;text-transform:uppercase;margin:4px 0 12px}
.si .r{margin:0 0 8px;display:grid;grid-template-columns:76px minmax(0,1fr);gap:0 10px;align-items:baseline}.si .r>b{color:var(--muted);font-weight:600}.si .tx p{margin:0 0 10px}.si .tx .pt{margin:0 0 10px;padding-left:1.15em}.si .tx .pt li{margin:0 0 4px}
.si .acts{position:sticky;bottom:0;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:14px -20px 0;padding:10px 16px calc(12px + env(safe-area-inset-bottom,0px));background:#0C111B;z-index:3}
.si .acts::before{content:"";position:absolute;left:0;right:0;top:-22px;height:22px;background:linear-gradient(rgba(12,17,27,0),#0C111B);pointer-events:none}
.si .acts .b{position:relative;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;font:600 .76rem/1.1 "Barlow",sans-serif;padding:7px 2px;min-height:40px;border-radius:99px;border:1.5px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);color:var(--ink);text-decoration:none;cursor:pointer;transition:transform .15s;animation:si-sali .45s cubic-bezier(.2,.8,.2,1) both}
.si .acts .b:active{transform:scale(.95)}
.si .acts .go{grid-column:1/-1;flex-direction:row;gap:7px;font-size:.95rem;background:#F5B82E;border-color:#F5B82E;color:#0B0F17;box-shadow:0 0 22px rgba(245,184,46,.35)}
.si .acts .go::after{content:"";position:absolute;inset:0;border-radius:inherit;background:linear-gradient(100deg,transparent 40%,rgba(255,255,255,.45) 50%,transparent 60%) no-repeat;background-size:250% 100%;animation:si-onda 3.6s ease-in-out infinite;pointer-events:none}
.si .acts .b:nth-child(2){animation-delay:.18s}.si .acts .b:nth-child(3){animation-delay:.25s}.si .acts .b:nth-child(4){animation-delay:.32s}
@keyframes si-sali{from{opacity:0;translate:0 14px}}
@keyframes si-onda{0%,60%{background-position:160% 0}90%,100%{background-position:-60% 0}}
.si .tgs{position:absolute;left:10px;top:10px;display:flex;flex-wrap:wrap;gap:6px;z-index:2}
.si .tg{font:600 .72rem/1 "Barlow",sans-serif;padding:4px 9px;border-radius:99px;background:rgba(0,0,0,.5);color:#fff}
.si .tg.y{background:#F5B82E;color:#0B0F17;box-shadow:0 0 10px rgba(245,184,46,.6)}
.si .sv{float:right;margin:2px 0 8px 10px;font:700 .9rem "Barlow",sans-serif;padding:7px 13px;border-radius:999px;border:1.5px solid #F5B82E;background:transparent;color:#F5B82E;cursor:pointer;min-height:38px}
.si .sv[aria-pressed="true"]{background:#F5B82E;color:#0B0F17}
.si h3.dh{font:italic 800 1.9rem/1 "Barlow Condensed","Arial Narrow",sans-serif;margin:0 0 10px}
.si .r{grid-template-columns:68px minmax(0,1fr)}
@media (max-width:640px){dialog.si{margin:auto 0 0 0;width:100%;max-width:100%;max-height:94vh;max-height:94svh;border-radius:22px 22px 0 0}}
.si .pag{display:block;text-align:center;margin:10px 0 4px;font-size:.88rem;color:var(--muted)}
dialog.siz{margin:0;padding:0;width:100vw;max-width:100vw;height:100vh;height:100dvh;max-height:none;border:0;background:#000}
dialog.siz::backdrop{background:#000}
dialog.siz img{display:block;width:100%;height:100%;object-fit:contain}
dialog.siz .xb{position:fixed;top:14px;right:14px;margin:0}
.si .fm{padding:22px 20px 24px}
.si .fm h3{font:800 1.7rem/1.05 "Barlow Condensed","Arial Narrow",sans-serif;font-style:italic;text-transform:uppercase;margin:0 0 6px}
.si .fm .lead{margin:0 0 16px;font-size:.95rem;color:var(--muted)}
.si .fm label{display:block;margin:0 0 12px;font-weight:600;font-size:.92rem}
.si .fm label small{font-weight:400;color:var(--muted)}
.si .fm input,.si .fm select,.si .fm textarea{display:block;width:100%;margin-top:6px;font:inherit;font-weight:400;color:var(--ink);background:rgba(255,255,255,.05);border:1.5px solid rgba(255,255,255,.14);border-radius:12px;padding:10px 14px;min-height:44px}
.si .fm textarea{min-height:96px;resize:vertical}
.si .fm select option{color:#111}
.si .fm .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;align-items:end}
.si .fm .two label{min-width:0}
.si .fm input[type=date]{-webkit-appearance:none;appearance:none;min-width:0;max-width:100%;height:48px;line-height:1.2;text-align:left}
.si .fm input[type=date]::-webkit-calendar-picker-indicator{filter:invert(1);opacity:.7}
.si .fm .chk{display:flex;gap:10px;align-items:center;font-weight:400}
.si .fm .chk input{width:22px;min-height:22px;margin:0;flex:none}
.si .fm .up{position:relative}
.si .fm .upb{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:6px;min-height:56px;border:2px dashed rgba(245,184,46,.6);border-radius:12px;color:#F5B82E;font-weight:600;cursor:pointer;background:rgba(245,184,46,.06)}
.si .fm .upi{position:absolute;left:0;top:0;width:1px;height:1px;opacity:0}
.si .fm .prev{display:none;max-height:220px;border-radius:12px;margin:8px 0 0}
.si .fm .msg{margin:12px 0 0;font-size:.95rem}.si .fm .msg.err{color:#ff8a7a}
.si .fm .hp{position:absolute;left:-9999px}
.si .fm .btn,.si .ok .btn{display:block;margin-top:8px;width:100%;font:600 1rem "Barlow",sans-serif;text-align:center;padding:11px 20px;border-radius:99px;border:1.5px solid #F5B82E;background:#F5B82E;color:#0B0F17;cursor:pointer;text-decoration:none}
.si .btn.alt{background:transparent;color:var(--ink);border-color:rgba(255,255,255,.25)}
.si .fm .ok{text-align:center;padding:30px 0 10px}
.si .spn{margin:0 0 16px;padding:16px;border:1.5px solid rgba(245,184,46,.55);border-radius:16px;background:rgba(245,184,46,.08);text-align:left}
.si .spn>b{display:block;font-size:1.05rem;margin-bottom:4px}.si .spn p{margin:0 0 8px;color:var(--muted);font-size:.92rem}
.si .spn ul{list-style:none;margin:0 0 14px;padding:0;display:grid;gap:8px}.si .spn li{display:flex;gap:10px;font-size:.92rem;line-height:1.35}
.si .spn2{margin:12px 0 0;padding:12px 14px;border:1px dashed rgba(245,184,46,.5);border-radius:12px;font-size:.86rem;color:var(--muted)}.si .spn2 b{color:var(--ink)}
@media (prefers-reduced-motion:reduce){dialog.si *,dialog.si{animation:none!important}}
`;
if(!document.querySelector('link[href*="Barlow+Condensed"]')){const f=document.createElement("link");f.rel="stylesheet";f.href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,700;1,800&family=Barlow:wght@400;600;700&display=swap";document.head.appendChild(f);}
const st=document.createElement("style");st.textContent=css;document.head.appendChild(st);
const $=id=>document.getElementById(id);
const esc=s=>String(s??"").replace(/[&<>"]/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[m]));
const testo=x=>{const L=String(x||"").split(/\n+/).map(s=>s.trim()).filter(Boolean);let h="",ul=[];const fl=()=>{if(ul.length){h+='<ul class="pt">'+ul.map(t=>'<li>'+esc(t)+'</li>').join("")+'</ul>';ul=[];}};for(const l of L){if(/^[•·▪-]\s+/.test(l))ul.push(l.replace(/^[•·▪-]\s+/,""));else{fl();h+='<p>'+esc(l)+'</p>';}}fl();return h;};
const IC={nav:'<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M21.7 2.3a1 1 0 0 0-1.1-.2l-18 8a1 1 0 0 0 .1 1.9l7.4 2 2 7.4a1 1 0 0 0 1.9.1l8-18a1 1 0 0 0-.3-1.2z"/></svg>',
 shr:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg>',
 dl:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 20h14"/></svg>',
 ig:'<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor"/></svg>'};
/* statistiche, come in home */
const Q=[],SIT={v:"locandina",pg:"locandina",nav:"portami",shr:"condividi",cal:"calendario",ig:"instagram",sv:"salva",dl:"scarica"};let SIN={};const tr=(im,a,muto)=>{if(window.siLog&&SIT[a]&&!muto)siLog(SIT[a],SIN[im]||im,a==="v"?"scheda aperta":"",im);if(!Q.some(x=>x[0]===im&&x[1]===a))Q.push([im,a]);};
const invia=()=>{if(Q.length&&navigator.sendBeacon)navigator.sendBeacon("/api/stat",JSON.stringify(Q.splice(0)));};
addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")invia();});addEventListener("pagehide",invia);
/* eventi */
let EV=null;
const get=async u=>{try{const r=await fetch(u,{cache:"no-cache"});return r.ok?await r.json():null;}catch(_){return null;}};
const carica=()=>EV||(EV=Promise.all([get("/eventi.json"),get("/api/eventi"),get("/api/ritocchi")]).then(([a,b,R])=>{
  const M=(R&&R.modifiche)||{},m={};
  (a||[]).concat(Array.isArray(b)?b:[]).forEach(e=>{if(!e||!e.im)return;const k=M[e.im];if(k){e=Object.assign({},e);for(const x in k)if(k[x]===null)delete e[x];else e[x]=k[x];}m[e.im]=e;});return m;}));
const MM=["gennaio","febbraio","marzo","aprile","maggio","giugno","luglio","agosto","settembre","ottobre","novembre","dicembre"];
const iso=s=>{const[y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d);};
const gg=d=>d.toLocaleDateString("it-IT",{weekday:"long",day:"numeric",month:"long"});
const quando=e=>e.e&&e.e!==e.s?"Dal "+iso(e.s).getDate()+" "+MM[iso(e.s).getMonth()]+" al "+iso(e.e).getDate()+" "+MM[iso(e.e).getMonth()]:gg(iso(e.s)).replace(/^./,c=>c.toUpperCase());
const oggi=new Date(Date.now()-216e5);oggi.setHours(0,0,0,0);
const fmt=d=>d.toLocaleDateString("it-IT",{day:"numeric",month:"short"}).replace(".","");
const dal=d=>([1,8,11].includes(d.getDate())?"dall’":"dal ");
const fmt2=(a,b)=>a-b===0?fmt(a):dal(a)+(a.getMonth()===b.getMonth()?a.getDate():fmt(a))+" al "+fmt(b);
const ranges=e=>(e.r||[[e.s,e.e||e.s]]).map(r=>[iso(r[0]),iso(r[1])]);
const fmtG=d=>d.toLocaleDateString("it-IT",{weekday:"short",day:"numeric",month:"short"}).replace(/\./g,"");
const lab=e=>{let R=ranges(e);const F=R.filter(r=>r[1]>=oggi);if(e.r&&F.length)R=F.map(r=>[r[0]<oggi?new Date(oggi):r[0],r[1]]);if(R.length===1&&Math.round((R[0][1]-R[0][0])/864e5)!==1){const s=R[0][0]-R[0][1]===0?fmtG(R[0][0]):fmt2(R[0][0],R[0][1]);return s.charAt(0).toUpperCase()+s.slice(1);}
const T=[];R.forEach(([a,b])=>{const n=Math.round((b-a)/864e5);if(n<=1){for(let x=new Date(a);x<=b;x.setDate(x.getDate()+1))T.push({m:fmt(x).split(" ")[1],t:x.getDate()});}else T.push({t:fmt2(a,b),m:a.getMonth()===b.getMonth()?null:"-"});});
const G=[];T.forEach(k=>{const u=G[G.length-1];if(u&&k.m&&k.m!=="-"&&u.m===k.m)u.d.push(k.t);else G.push(k.m&&k.m!=="-"?{m:k.m,d:[k.t]}:{t:k.t});});
const s=G.map(g=>g.d?(g.d.length>1?g.d.slice(0,-1).join(", ")+" e "+g.d[g.d.length-1]:g.d[0])+" "+g.m:g.t).join(", ");return s.charAt(0).toUpperCase()+s.slice(1);};
const inCorso=e=>ranges(e).some(r=>oggi>=r[0]&&oggi<=r[1]);
const tags=e=>'<span class="tgs">'+(e.org?'<span class="tg y">Organizza '+esc(e.org)+'</span>':e.top?'<span class="tg y">In evidenza</span>':'')+(inCorso(e)?'<span class="tg y">In corso</span>':'')+(e.c?'<span class="tg">'+esc(e.c)+'</span>':'')+'</span>';
let SAV=[];try{SAV=JSON.parse(localStorage.getItem("si_salvati")||"[]");}catch(_){}
const salva=im=>{SAV=SAV.includes(im)?SAV.filter(x=>x!==im):SAV.concat(im);try{localStorage.setItem("si_salvati",JSON.stringify(SAV));}catch(_){}};
const prz=e=>esc(e.pt||(e.p===0?"Ingresso gratuito":e.p>0?"Da "+e.p+" €":"Info in DM"));
const SRC=e=>e.src||"/locandine/"+e.im+".webp",MIN=e=>{const s=e.src;if(!s)return"/locandine/min/"+e.im+".webp";const m=s.match(/^\/locandine\/([a-z0-9]+)\.webp$/);if(m)return"/locandine/min/"+m[1]+".webp";return e.mini&&s.startsWith("/api/locandina/")?s+"?min=1":s;};
const img1=u=>new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=ko;i.src=u;});
const LOGO=new Image();
async function conLogo(e){
  if(!LOGO.src)LOGO.src="/logo.webp";
  const[im]=await Promise.all([img1(SRC(e)),LOGO.decode().catch(()=>{}),document.fonts?document.fonts.load('italic 800 60px "Barlow Condensed"').catch(()=>{}):0]);
  const W=Math.min(1400,im.naturalWidth),H=Math.round(im.naturalHeight*W/im.naturalWidth),B=Math.round(W*.13);
  const c=document.createElement("canvas");c.width=W;c.height=H+B;const x=c.getContext("2d");
  x.drawImage(im,0,0,W,H);x.fillStyle="#0B0F17";x.fillRect(0,H,W,B);x.fillStyle="#F5B82E";x.fillRect(0,H,W,Math.max(3,Math.round(B*.04)));
  const L=Math.round(B*.66),p=Math.round(B*.24),tx=p+L+Math.round(B*.2);
  if(LOGO.naturalWidth)x.drawImage(LOGO,p,H+Math.round((B-L)/2)+2,L,L);
  x.textBaseline="middle";x.fillStyle="#F4F1E8";x.font='italic 800 '+Math.round(B*.4)+'px "Barlow Condensed","Arial Narrow",sans-serif';x.fillText("SERATE IRPINIA",tx,H+B*.42);
  x.fillStyle="#F5B82E";x.font='600 '+Math.round(B*.21)+'px Barlow,system-ui,sans-serif';x.fillText("serateirpinia.it · tutti gli eventi in Irpinia",tx,H+B*.74);
  return new Promise(r=>c.toBlob(r,"image/jpeg",.9));
}
let D,Z;
function dialoghi(){
  if(D)return;
  document.body.insertAdjacentHTML("beforeend",'<dialog class="si" id="si-d" aria-label="Locandina"><div id="si-b"></div></dialog><dialog class="siz" id="si-z" aria-label="Locandina a schermo intero"><button class="xb" type="button" aria-label="Chiudi">✕</button><img alt=""></dialog>');
  D=$("si-d");Z=$("si-z");
  D.addEventListener("click",e=>{if(e.target===D)D.close();});
  Z.querySelector(".xb").onclick=()=>Z.close();
}
async function apri(im){
  const E=await carica(),e=E[im];if(!e)return false;
  dialoghi();SIN[e.im]=e.n+" · "+e.z;tr(e.im,"v");
  const url=location.origin+"/?e="+encodeURIComponent(e.im);
  $("si-b").innerHTML='<button class="xb" type="button" aria-label="Chiudi">✕</button><div class="po"><img src="'+esc(MIN(e))+'" alt="Locandina di '+esc(e.n)+'" style="aspect-ratio:'+(e.ar||.75)+'">'+tags(e)+'<div class="band"><img src="/logo.webp" alt=""><span><b>SERATE IRPINIA</b><small>serateirpinia.it · tutti gli eventi in Irpinia</small></span></div></div>'
   +'<div class="db"><button type="button" class="sv" aria-pressed="'+SAV.includes(e.im)+'">'+(SAV.includes(e.im)?"♥ Salvato":"♡ Salva")+'</button><h3 class="dh">'+esc(e.n)+'</h3><p class="r"><b>Quando</b><span>'+esc(lab(e))+(e.h?'<br>'+esc(e.h):'')+'</span></p><p class="r"><b>Dove</b><span>'+esc(e.l)+', '+esc(e.z)+'<i class="mt" data-mz="'+esc(e.z)+'"></i></span></p>'+(e.pt||e.p>=0?'<p class="r"><b>Prezzo</b><span>'+prz(e)+'</span></p>':'')+'<div class="tx">'+testo(e.x)+'</div>'
   +(e.src||location.pathname.startsWith("/mappa")?'':'<a class="pag" href="/eventi/'+esc(e.im)+'">Apri la pagina dell’evento</a>')
   +'<div class="acts"><a class="b go" href="https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(e.z+", AV, Italia")+'" target="_blank" rel="noopener">'+IC.nav+'Portami a '+esc(e.z)+'</a><button class="b" type="button" data-a="shr">'+IC.shr+'<span>Condividi</span></button><button class="b" type="button" data-a="dl">'+IC.dl+'<span>Scarica</span></button><a class="b" href="https://www.instagram.com/serateirpinia/" target="_blank" rel="noopener">'+IC.ig+'Instagram</a></div></div>';
  const B=$("si-b"),pi=B.querySelector(".po>img");
  if(MIN(e)!==SRC(e)){const g=new Image();g.onload=()=>{pi.src=g.src;};g.onerror=()=>{};g.src=SRC(e);}
  pi.onerror=()=>{pi.onerror=null;pi.src=SRC(e);};
  B.querySelector(".xb").onclick=()=>D.close();
  {const sv=B.querySelector(".sv");sv.onclick=()=>{salva(e.im);const on=SAV.includes(e.im);sv.textContent=on?"♥ Salvato":"♡ Salva";sv.setAttribute("aria-pressed",String(on));if(on)tr(e.im,"sv");};}
  B.querySelector(".go").addEventListener("click",()=>tr(e.im,"nav"));
  B.querySelector('a[href*="instagram.com"]').addEventListener("click",()=>tr(e.im,"ig"));
  let FILE=null,ZURL="";
  const pronto=conLogo(e).then(b=>{if(!b)throw 0;FILE=new File([b],e.im+"-serateirpinia.jpg",{type:"image/jpeg"});ZURL=URL.createObjectURL(b);return FILE;});pronto.catch(()=>{});
  B.querySelector(".po").onclick=()=>{Z.querySelector("img").src=ZURL||SRC(e);Z.showModal();};
  const puo=()=>FILE&&navigator.canShare&&navigator.canShare({files:[FILE]});
  B.querySelector('[data-a="shr"]').onclick=ev=>{tr(e.im,"shr");tr(e.im,"dl",1);const t=e.n+" · "+lab(e)+", "+e.z+" · Serate Irpinia";
    if(puo()){navigator.share({files:[FILE],text:t+"\n👉 "+url}).catch(()=>{});return;}
    if(navigator.share)navigator.share({title:e.n,text:t,url}).catch(()=>{});else if(navigator.clipboard)navigator.clipboard.writeText(t+" "+url).then(()=>{ev.currentTarget.querySelector("span").textContent="Link copiato";});};
  const bd=B.querySelector('[data-a="dl"]');
  bd.onclick=async()=>{tr(e.im,"dl");
    if(!FILE){bd.querySelector("span").textContent="Attendi…";try{await pronto;}catch(_){}bd.querySelector("span").textContent="Scarica";}
    if(!FILE){window.open(SRC(e),"_blank");return;}
    const ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
    if(/Instagram|FBAN|FBAV/.test(ua)){Z.querySelector("img").src=ZURL;Z.showModal();return;}
    if(ios&&puo()){navigator.share({files:[FILE]}).catch(()=>{});return;}
    const a=document.createElement("a");a.href=ZURL;a.download=FILE.name;document.body.appendChild(a);a.click();a.remove();};
  if(!D.open)D.showModal();D.scrollTop=0;
  return true;
}
/* modulo Pubblica */
let P=null;
async function pubblica(){
  if(!P){
    document.body.insertAdjacentHTML("beforeend",FORM.replace('<dialog id="pub"','<dialog class="si" id="pub"'));
    P=$("pub");P.addEventListener("click",e=>{if(e.target===P)P.close();});P.querySelector("[data-chiudi]").onclick=()=>P.close();
    const f=$("pubf"),msg=$("pubmsg"),send=$("pubsend"),prev=$("pubprev");let img=null;
    get("/comuni.json").then(c=>{if(c){const z=f.elements.z;Object.keys(c).sort((a,b)=>a.localeCompare(b,"it")).forEach(n=>z.add(new Option(n,n)));}});
    f.elements.gratis.onchange=e=>{$("przw").style.display=e.target.checked?"none":"";};
    f.elements.s.onchange=()=>{f.elements.e.min=f.elements.s.value;};
    f.elements.s.min=new Date(Date.now()-864e5).toISOString().slice(0,10);
    f.elements.locandina.onchange=async e=>{
      img=null;prev.style.display="none";const file=e.target.files[0];$("upt").textContent=file?"Cambia locandina":"Scegli la locandina";if(!file)return;
      try{const u=URL.createObjectURL(file),im=new Image();im.src=u;await im.decode();
        const k=Math.min(1,1000/im.naturalWidth,1500/im.naturalHeight),w=Math.round(im.naturalWidth*k),h=Math.round(im.naturalHeight*k);
        const c=document.createElement("canvas");c.width=w;c.height=h;c.getContext("2d").drawImage(im,0,0,w,h);URL.revokeObjectURL(u);
        let b=await new Promise(r=>c.toBlob(r,"image/webp",.85));if(!b||b.type!=="image/webp")b=await new Promise(r=>c.toBlob(r,"image/jpeg",.85));
        const mk=async c=>{const k=Math.min(1,520/c.width),m=document.createElement("canvas");m.width=Math.round(c.width*k);m.height=Math.round(c.height*k);m.getContext("2d").drawImage(c,0,0,m.width,m.height);let x=await new Promise(r=>m.toBlob(r,"image/webp",.72));if(!x||x.type!=="image/webp")x=await new Promise(r=>m.toBlob(r,"image/jpeg",.75));return x;};
        img={b,ar:w/h,m:await mk(c).catch(()=>null)};prev.src=URL.createObjectURL(b);prev.style.display="block";
      }catch(_){msg.className="msg err";msg.textContent="Non riesco a leggere questa immagine. Prova con una foto JPG o PNG.";}
    };
    f.onsubmit=async ev=>{
      ev.preventDefault();msg.className="msg";msg.textContent="";
      const E=f.elements,need=[["n","il nome dell’evento"],["s","il primo giorno"],["z","il paese"],["l","il luogo"],["contatto","un tuo contatto"]];
      for(const[k,t]of need)if(!E[k].value.trim()){msg.className="msg err";msg.textContent="Manca "+t+".";E[k].focus();return;}
      if(E.e.value&&E.e.value<E.s.value){msg.className="msg err";msg.textContent="L’ultimo giorno viene prima del primo.";E.e.focus();return;}
      if(!img){msg.className="msg err";msg.textContent="Carica la locandina.";E.locandina.focus();return;}
      const d=new FormData();["n","s","e","h","z","c","l","x","contatto","sito"].forEach(k=>d.append(k,E[k].value));
      if(E.gratis.checked)d.append("p","0");else{d.append("p",E.p.value.replace(",",".").replace(/[^\d.]/g,""));d.append("pt",E.pt.value);}
      d.append("ar",String(img.ar));d.append("locandina",img.b,"locandina."+(img.b.type==="image/webp"?"webp":"jpg"));
      if(img.m)d.append("mini",img.m,"mini."+(img.m.type==="image/webp"?"webp":"jpg"));
      send.disabled=true;send.textContent="Invio in corso…";
      try{const r=await fetch("/api/proposte",{method:"POST",body:d});const o=await r.json().catch(()=>({}));if(!r.ok||!o.ok)throw new Error(o.errore||"");
        f.innerHTML=OKH;f.querySelector("[data-chiudi]").onclick=()=>P.close();
      }catch(e){msg.className="msg err";msg.innerHTML=(e.message?e.message.replace(/[<>&]/g,""):"Non è stato possibile inviare la proposta.")+' Puoi anche mandarci la locandina su <a href="https://ig.me/m/serateirpinia" target="_blank" rel="noopener">Instagram</a>.';}
      finally{send.disabled=false;send.textContent="Invia la proposta";}
    };
  }
  P.showModal();
}
/* clic: locandine e pulsante Pubblica */
document.addEventListener("click",async v=>{
  if(v.defaultPrevented||v.metaKey||v.ctrlKey||v.shiftKey||v.button)return;
  const p=v.target.closest&&v.target.closest('a[href="/#pubblica"],a[data-pubblica]');
  if(p&&typeof HTMLDialogElement==="function"){v.preventDefault();pubblica();return;}
  const a=v.target.closest&&v.target.closest('a.ev[data-im],img.loc[data-im],a[href^="/?e="],.leaflet-popup a[href^="/eventi/"]');
  if(!a||typeof HTMLDialogElement!=="function")return;
  const h=a.getAttribute("href")||"";
  const im=a.getAttribute("data-im")||decodeURIComponent(h.startsWith("/eventi/")?h.slice(8).replace(/[?#].*$/,""):h.slice(4));
  v.preventDefault();
  if(!(await apri(im)))location.href="/?e="+encodeURIComponent(im);
});
carica();
})();
