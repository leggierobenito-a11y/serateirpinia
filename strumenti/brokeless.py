# Ricerca del mattino: eventi FUTURI in provincia di Avellino pubblicati su brokeless.it.
# Uso: python3 -I strumenti/brokeless.py AAAA-MM-GG file_uscita.json
# Legge la sitemap e, per ogni evento, i dati schema.org della sua pagina: data (ora italiana), luogo, paese, CAP,
# descrizione e "img", cioè la locandina caricata dall'organizzatore (è la locandina ufficiale).
# Tiene solo i CAP 83xxx (provincia di Avellino): Benevento, Salerno, Puglia e Basilicata restano fuori.
import re, json, sys, urllib.request, concurrent.futures, datetime
from zoneinfo import ZoneInfo
UA={'User-Agent':'Mozilla/5.0'}
def get(u):
    return urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=30).read().decode('utf-8','ignore')
sm=get('https://brokeless.it/sitemap.xml')
urls=[u for u in re.findall(r'<loc>(.*?)</loc>',sm) if '/events/' in u]
oggi=sys.argv[1] if len(sys.argv)>1 else datetime.date.today().isoformat()
def uno(u):
    try:
        t=get(u)
        for m in re.findall(r'<script type="application/ld\+json"[^>]*>(.*?)</script>',t,re.S):
            d=json.loads(m)
            if d.get('@type')=='Event':
                def loc(x):
                    if not x:return None
                    return datetime.datetime.fromisoformat(x.replace('Z','+00:00')).astimezone(ZoneInfo('Europe/Rome')).strftime('%Y-%m-%d %H:%M')
                L=d.get('location') or {};A=L.get('address') or {}
                return {'u':u,'n':d.get('name'),'inizio':loc(d.get('startDate')),'fine':loc(d.get('endDate')),'luogo':L.get('name'),'via':A.get('streetAddress'),'paese':A.get('addressLocality'),'cap':A.get('postalCode'),'img':(d.get('image') or [None])[0],'x':d.get('description'),'org':(d.get('organizer') or {}).get('name')}
    except Exception as e:
        return {'u':u,'err':str(e)}
with concurrent.futures.ThreadPoolExecutor(8) as ex:
    R=[r for r in ex.map(uno,urls) if r]
fut=[r for r in R if r.get('inizio') and (r.get('fine') or r['inizio'])[:10]>=oggi and str(r.get('cap') or '').startswith('83')]
json.dump(fut,open(sys.argv[2] if len(sys.argv)>2 else 'brokeless.json','w'),ensure_ascii=False,indent=1)
print(len(urls),'eventi letti,',len(fut),'futuri,',sum(1 for r in R if 'err' in r),'errori')
for r in sorted(fut,key=lambda r:r['inizio']):print(r['inizio'],'|',r['paese'],r.get('cap'),'|',r['n'],'|',r['luogo'],'|',r['u'])
