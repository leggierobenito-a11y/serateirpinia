#!/usr/bin/env python3
"""Cerca i possibili doppioni fra eventi del sito, del pannello e in attesa. Non cambia niente: elenca le coppie da guardare.
Uso: curl -s https://serateirpinia.it/api/eventi > /tmp/api.json && python3 -I strumenti/controlla-doppioni.py /tmp/api.json [AAAA-MM-GG]
Una coppia esce se la locandina è uguale (o quasi), oppure se paese e giorni coincidono e il nome o il locale hanno una parola particolare in comune."""
import json, re, sys, unicodedata
from datetime import date, timedelta
from pathlib import Path
from PIL import Image

QUI = Path(__file__).resolve().parent.parent
OGGI = sys.argv[2] if len(sys.argv) > 2 else date.today().isoformat()
lista = lambda a: a if isinstance(a, list) else a['eventi']
leggi = lambda p: json.loads(Path(p).read_text(encoding='utf-8'))
# parole troppo comuni per dire che due eventi sono lo stesso
COMUNI = set('''aperitivo vigilia natale natalizio natalizia natalizi christmas xmas night party capodanno anno nuovo befana epifania dicembre gennaio febbraio marzo
aprile maggio giugno luglio agosto settembre ottobre novembre evento eventi serata serate festa feste musica live concerto concerti tombola tombolata tombolate presepe vivente
presepi mercatini mercatino spettacolo teatro comunale centro storico piazza piazzetta corso viale contrada parco chiesa madre municipio comune sala museo borgo villa winebar
caffe cafe risto ristorante pizzeria pasticceria della delle dello degli dalla alla allo alle nella nello nelle sotto sopra dopo prima fino tutti tutta giorno giorni edizione
irpinia irpino irpina avellino vittorio emanuele roma italia_ show special guest dance dinner dell nell sull all con per san santa sant'''.split())

def parole(e):
    t = unicodedata.normalize('NFD', (e['n'] + ' ' + (e.get('l') or '')).lower()).encode('ascii', 'ignore').decode()
    z = set(re.findall(r'[a-z]{3,}', unicodedata.normalize('NFD', e['z'].lower()).encode('ascii', 'ignore').decode()))
    return {w for w in re.findall(r'[a-z0-9]{4,}', t) if w not in COMUNI and w not in z and not re.fullmatch(r'20\d\d', w)}

def giorni(e):
    o = set()
    for a, b in e.get('r') or [[e['s'], e.get('e') or e['s']]]:
        g, f = date.fromisoformat(a), date.fromisoformat(b)
        while g <= f and len(o) < 400:
            if g.isoformat() >= OGGI: o.add(g)
            g += timedelta(days=1)
    return o

def impronta(e):
    f = QUI / 'locandine' / (e['im'] + '.webp')
    if str(e.get('src', '')).startswith('/api/') or not f.exists(): return None
    p = Image.open(f).convert('L').resize((17, 16)).tobytes()
    return [p[y * 17 + x] > p[y * 17 + x + 1] for y in range(16) for x in range(16)]

pannello = lista(leggi(sys.argv[1])); sito = lista(leggi(QUI / 'eventi.json')); gia = {e.get('id') for e in pannello} | {e['im'] for e in sito} | set(leggi(QUI / 'dati/correzioni.json').get('togli') or [])  # i nascosti non contano
T = [('pannello', e) for e in pannello] + [('sito', e) for e in sito] + [('in attesa', c) for c in leggi(QUI / 'dati/candidati.json')['candidati'] if c['im'] not in gia]
T = [(d, e, parole(e), giorni(e), impronta(e)) for d, e in T if (e.get('e') or e['s']) >= OGGI]
n = 0
for i, (d1, a, p1, g1, h1) in enumerate(T):
    for d2, b, p2, g2, h2 in T[i + 1:]:
        dist = sum(x != y for x, y in zip(h1, h2)) if h1 and h2 else 999
        comuni = p1 & p2; motivo = ''
        if dist <= 24: motivo = 'STESSA LOCANDINA'
        elif a['z'] == b['z'] and g1 & g2 and comuni and min(len(g1), len(g2)) <= 6: motivo = 'stesso paese e stessi giorni, in comune: ' + ', '.join(sorted(comuni))
        if motivo:
            n += 1; print(f"{motivo}\n   {d1:9} {a.get('id') or a['im']} · {a['n'][:60]} · {a['z']} · {a['s']}\n   {d2:9} {b.get('id') or b['im']} · {b['n'][:60]} · {b['z']} · {b['s']}")
print(f'{len(T)} eventi confrontati, {n} coppie da guardare')
