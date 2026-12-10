# Ricerca del mattino: eventi in provincia di Avellino pubblicati su lamiacampania.it.
# Uso: python3 -I strumenti/lamiacampania.py AAAA-MM-GG file_uscita.json [giorni, predefinito 30]
# Per ogni comune della provincia (comuni.json) cerca il suo codice sul sito, poi legge il calendario eventi
# di quel comune pagina per pagina. Per ogni evento: data, ora, titolo, luogo, pagina e "img" (l'immagine
# caricata con l'evento: può essere la locandina oppure solo una foto, va guardata prima di usarla).
# La descrizione completa sul sito non c'è (è solo nell'app): si scrive leggendo la locandina.
import re, json, sys, html, datetime, urllib.request, urllib.parse, concurrent.futures, os

UA = {"User-Agent": "Mozilla/5.0"}
MESI = {"gen": 1, "feb": 2, "mar": 3, "apr": 4, "mag": 5, "giu": 6, "lug": 7, "ago": 8, "set": 9, "ott": 10, "nov": 11, "dic": 12}
oggi = datetime.date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1 else datetime.date.today()
uscita = sys.argv[2] if len(sys.argv) > 2 else "lamiacampania.json"
fino = oggi + datetime.timedelta(days=int(sys.argv[3]) if len(sys.argv) > 3 else 30)
COMUNI = list(json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "comuni.json"))))

def leggi(u, dati=None):
    r = urllib.request.Request(u, data=urllib.parse.urlencode(dati).encode() if dati else None, headers=UA)
    return urllib.request.urlopen(r, timeout=40).read().decode("utf-8", "ignore")

norm = lambda s: re.sub(r"[^a-z]", "", s.lower().replace("’", "'"))

def codice(comune):
    try:
        L = json.loads(leggi("https://api.lamiacampania.it/api/v2/website/events/locations?search=" + urllib.parse.quote(comune)))
    except Exception:
        return None
    for x in L:
        if x.get("type") == "city" and norm(x["label"]) == norm(comune):
            return x
    return None

def data(s):
    m = re.match(r"(\d{1,2}) (\w{3}) (\d{4})", s.strip())
    return datetime.date(int(m.group(3)), MESI[m.group(2)], int(m.group(1))) if m else None

def eventi(comune):
    c = codice(comune)
    if not c:
        return []
    out, pagina = [], ""
    for _ in range(8):  # al massimo 8 pagine da 10 eventi per comune
        t = leggi("https://lamiacampania.it/eventi", {"itemId": c["id"], "itemLabel": c["label"], "itemType": "city", "itemSlug": c["slug"],
                                                     "whenValue": "", "pageTo": pagina, "categorySlugs": "", "search": "Cerca"})
        trovati = 0
        for m in re.finditer(r"class='image-container' style=\"background-image: url\('([^']*)'\).*?item-date\">(.*?)</span>.*?item-title\">(.*?)</span>.*?item-address\">(.*?)</span>.*?href=\"([^\"]+)\"(.*?)</div>\s*</div>", t, re.S):
            trovati += 1
            dt = " ".join(html.unescape(m.group(2)).split())
            d = data(dt)
            ind = " ".join(html.unescape(m.group(4)).split())
            if not d or "( AV)" not in ind or not (oggi <= d <= fino):
                continue
            cat = re.search(r'item-category">\s*(.*?)\s*<', t[m.end():m.end() + 400], re.S)
            out.append({"data": d.isoformat(), "ora": (dt.split("|") + [""])[1].strip(), "n": " ".join(html.unescape(m.group(3)).split()),
                        "luogo": ind, "comune": comune, "categoria": cat.group(1).strip() if cat else "",
                        "u": m.group(5).replace("/eventi?", "/eventi/?"), "img": m.group(1)})
        dopo = re.search(r"value='(\d+)' name='pageTo'", t)
        if not trovati or not dopo:
            break
        pagina = dopo.group(1)
    return out

with concurrent.futures.ThreadPoolExecutor(6) as ex:
    R = [e for L in ex.map(eventi, COMUNI) for e in L]
visti, finali = set(), []
for e in sorted(R, key=lambda e: (e["data"], e["ora"])):
    if e["u"] not in visti:
        visti.add(e["u"]); finali.append(e)
json.dump(finali, open(uscita, "w"), ensure_ascii=False, indent=1)
print(len(finali), "eventi in provincia di Avellino dal", oggi, "al", fino)
for e in finali:
    print(e["data"], e["ora"] or "--:--", "|", e["comune"], "|", e["n"], "|", e["luogo"], "|", e["categoria"])
