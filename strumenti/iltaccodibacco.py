# Ricerca del mattino: eventi FUTURI in provincia di Avellino pubblicati su iltaccodibacco.it.
# Uso: python3 -I strumenti/iltaccodibacco.py AAAA-MM-GG file_uscita.json
# Legge la pagina di Avellino, le sue categorie e la pagina di ogni comune irpino; da ogni pagina prende i dati
# schema.org degli eventi (nome, date, luogo, paese, descrizione, immagine). Tiene solo i paesi di comuni.json.
# "img" è l'immagine caricata da chi ha segnalato l'evento: va guardata, perché a volte è una foto e non la locandina.
import re, json, sys, os, urllib.request, concurrent.futures, datetime, unicodedata
UA = {'User-Agent': 'Mozilla/5.0'}
B = 'https://iltaccodibacco.it/'
def get(u):
    try: return urllib.request.urlopen(urllib.request.Request(u, headers=UA), timeout=30).read().decode('utf-8', 'ignore')
    except Exception: return ''
def norm(s):
    s = unicodedata.normalize('NFD', str(s or '')).encode('ascii', 'ignore').decode().lower()
    return re.sub(r'[^a-z0-9]+', ' ', s).strip()
qui = os.path.dirname(os.path.abspath(__file__))
C = json.load(open(os.path.join(qui, '..', 'comuni.json')))
COMUNI = list(C.keys()) if isinstance(C, dict) else [x if isinstance(x, str) else (x.get('n') or x.get('nome')) for x in C]
NC = {norm(c): c for c in COMUNI}
def slug(c):
    s = norm(c).replace(' ', '-')
    return [s, s.replace('-san-', '-s-').replace('-santo-', '-s-').replace('-santa-', '-s-')]
cat = ['', 'concerti/', 'nightlife/', 'mercatini/', 'enogastronomia/', 'spettacoli/', 'jazz/', 'teatri/', 'danonperdere/', 'free/', 'musical/', 'cabaret/', 'danza/']
pagine = [B + 'avellino/' + c for c in cat]
for c in COMUNI:
    for s in dict.fromkeys(slug(c)):
        if s != 'avellino': pagine.append(B + s + '/')
oggi = sys.argv[1] if len(sys.argv) > 1 else datetime.date.today().isoformat()
def eventi(u):
    t = get(u); R = []
    for m in re.findall(r'<script type="application/ld\+json">\s*(\{.*?\})\s*</script>', t, re.S):
        try: d = json.loads(m)
        except Exception: continue
        if d.get('@type') != 'Event': continue
        L = d.get('location') or {}; A = L.get('address') or {}
        paese = NC.get(norm(A.get('addressLocality')))
        if not paese: continue
        n = re.sub(r'^[^|]*\|\s*', '', d.get('name') or '').strip()
        R.append({'u': d.get('url'), 'n': n, 'inizio': d.get('startDate'), 'fine': d.get('endDate'), 'luogo': L.get('name'),
                  'via': A.get('streetAddress'), 'paese': paese, 'img': d.get('image'), 'x': d.get('description')})
    return R
tutti = {}
with concurrent.futures.ThreadPoolExecutor(6) as ex:
    for R in ex.map(eventi, pagine):
        for r in R:
            if r['u'] and (r.get('fine') or r.get('inizio') or '')[:10] >= oggi: tutti[r['u']] = r
out = sorted(tutti.values(), key=lambda r: (r['inizio'] or '', r['paese']))
json.dump(out, open(sys.argv[2] if len(sys.argv) > 2 else 'iltaccodibacco.json', 'w'), ensure_ascii=False, indent=1)
print(len(out), 'eventi futuri in provincia di Avellino da', len(pagine), 'pagine')
