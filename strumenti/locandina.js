/* Crea una locandina pulita, nello stile di Serate Irpinia, per gli eventi trovati in rete senza locandina originale.
   Uso: node strumenti/locandina.js dati.json
   dati.json = [{ "im": "nomefile", "c": "Concerti", "data": "13 dicembre", "giorno": "Domenica", "n": "Titolo", "h": "Ore 20:00", "l": "Duomo", "z": "Avellino" }, ...]
   Crea locandine/<im>.webp (1080×1440, rapporto 0.75). Poi lancia python3 strumenti/miniature.py. */
const fs = require("fs"), path = require("path"), { execFileSync } = require("child_process");
const { chromium } = require("playwright");
const R = path.resolve(__dirname, ".."), F = "file://" + path.join(__dirname, "font") + "/";
const esc = s => String(s ?? "").replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
const pagina = e => `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
@font-face{font-family:BC;font-style:italic;font-weight:800;src:url(${F}barlow-condensed-latin-800-italic.woff2)}
@font-face{font-family:BC;font-weight:700;src:url(${F}barlow-condensed-latin-700-normal.woff2)}
@font-face{font-family:B;font-weight:600;src:url(${F}barlow-latin-600-normal.woff2)}
@font-face{font-family:B;font-weight:700;src:url(${F}barlow-latin-700-normal.woff2)}
*{box-sizing:border-box}html,body{margin:0}
.c{position:relative;width:540px;height:720px;overflow:hidden;background:#0B0F17;color:#F4F1E8;font-family:B,sans-serif}
.c::before{content:"";position:absolute;inset:-60px;background:repeating-linear-gradient(0deg,rgba(255,255,255,.06) 0 1px,transparent 1px 28px),repeating-linear-gradient(90deg,rgba(255,255,255,.06) 0 1px,transparent 1px 28px);transform:perspective(520px) rotateX(42deg) translateY(170px);transform-origin:50% 100%}
.c::after{content:"";position:absolute;inset:0;background:radial-gradient(ellipse 70% 45% at 50% 30%,rgba(245,184,46,.30),transparent 70%),radial-gradient(ellipse 80% 40% at 50% 110%,rgba(245,184,46,.22),transparent 60%)}
.in{position:absolute;inset:0;z-index:2;display:flex;flex-direction:column;padding:44px 40px 0}
.cat{align-self:flex-start;font:700 15px B;letter-spacing:.16em;text-transform:uppercase;color:#0B0F17;background:#F5B82E;padding:7px 14px;border-radius:99px}
.gg{margin-top:34px;font:700 22px B;letter-spacing:.2em;text-transform:uppercase;color:#F5B82E}
.dt{font:italic 800 76px/0.92 BC;text-transform:uppercase;margin-top:4px}
.ln{width:90px;height:4px;background:#F5B82E;margin:26px 0 24px;border-radius:2px}
.t{font:italic 800 ${e.n.length > 46 ? 50 : e.n.length > 30 ? 58 : 66}px/0.98 BC;text-transform:uppercase;text-wrap:balance}
.dv{margin-top:auto;padding-bottom:26px;font:600 22px/1.35 B}
.dv b{display:block;font:700 26px B;color:#F5B82E}
.band{position:absolute;left:0;right:0;bottom:0;z-index:3;display:flex;align-items:center;gap:14px;padding:16px 40px;background:#0B0F17;border-top:4px solid #F5B82E}
.band img{width:52px;height:52px}
.band span{display:flex;flex-direction:column;line-height:1.1}
.band b{font:italic 800 26px BC}
.band small{font:600 14px B;color:#F5B82E}
.sp{height:84px;flex:none}
</style></head><body><div class="c"><div class="in">
<span class="cat">${esc(e.c)}</span>
${e.giorno ? `<div class="gg">${esc(e.giorno)}</div>` : '<div class="gg">&nbsp;</div>'}
<div class="dt">${esc(e.data)}</div>
<div class="ln"></div>
<div class="t">${esc(e.n)}</div>
<div class="dv">${e.h ? `<b>${esc(e.h)}</b>` : ""}${esc(e.l)}${e.l && e.z && e.l !== e.z ? " · " : ""}${e.l !== e.z ? esc(e.z) : ""}</div>
<div class="sp"></div></div>
<div class="band"><img src="file://${R}/logo.webp"><span><b>SERATE IRPINIA</b><small>serateirpinia.it · tutti gli eventi in Irpinia</small></span></div>
</div></body></html>`;
(async () => {
  const L = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 540, height: 720 }, deviceScaleFactor: 2 });
  for (const e of L) {
    const tmp = path.join(require("os").tmpdir(), e.im + ".png");
    const h = tmp.replace(/\.png$/, ".html"); fs.writeFileSync(h, pagina(e));
    await p.goto("file://" + h, { waitUntil: "load" }); await p.evaluate(() => document.fonts.ready); fs.unlinkSync(h);
    await p.screenshot({ path: tmp });
    execFileSync("python3", ["-c", "import sys;from PIL import Image;Image.open(sys.argv[1]).convert('RGB').save(sys.argv[2],'WEBP',quality=86)", tmp, path.join(R, "locandine", e.im + ".webp")]);
    fs.unlinkSync(tmp); console.log("locandine/" + e.im + ".webp");
  }
  await b.close();
})();
