# Crea le miniature leggere delle locandine (locandine/min/<nome>.webp, larghe 520 px) usate nelle griglie.
# Le locandine grandi restano per la finestra dell'evento e la pagina dell'evento.
# Uso: python3 strumenti/miniature.py   (crea solo quelle che mancano e cancella quelle di eventi tolti)
import os, glob
from PIL import Image
os.makedirs("locandine/min", exist_ok=True)
nomi = {os.path.basename(f) for f in glob.glob("locandine/*.webp")}
for f in sorted(nomi):
    d = "locandine/min/" + f
    if os.path.exists(d) and os.path.getmtime(d) >= os.path.getmtime("locandine/" + f): continue
    im = Image.open("locandine/" + f).convert("RGB")
    if im.width > 520: im = im.resize((520, round(im.height * 520 / im.width)), Image.LANCZOS)
    im.save(d, "WEBP", quality=68, method=6)
for f in glob.glob("locandine/min/*.webp"):
    if os.path.basename(f) not in nomi: os.remove(f)
