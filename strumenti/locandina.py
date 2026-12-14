#!/usr/bin/env python3
"""Crea una locandina in stile Serate Irpinia per un evento UFFICIALE che non ha
una locandina propria (es. annunciato solo sul portale della Provincia, del Comune
o da un giornale, con una foto ma senza manifesto).

Uso:
  python3 strumenti/locandina.py --out locandine/<im>.webp \
      --titolo "Lo Schiaccianoci" --data "Domenica 27 dicembre · ore 18:00" \
      --luogo "Teatro Partenio · Avellino" [--foto foto.jpg] [--riga "Ingresso 10 €"]

Senza --foto usa uno sfondo scuro con luce gialla. Stampa la proporzione (ar)
da mettere in candidati.json. La grafica porta sempre la scritta
"Grafica Serate Irpinia", così non si confonde con un manifesto dell'organizzatore.
"""
import argparse, os
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageOps

QUI = os.path.dirname(os.path.abspath(__file__))
F = os.path.join(QUI, "font")
W, H = 1080, 1350
GIALLO = (245, 184, 46)
CREMA = (244, 241, 232)
NOTTE = (7, 10, 16)


def font(nome, px):
    return ImageFont.truetype(os.path.join(F, nome), px)


def a_capo(d, testo, fnt, larg):
    righe, cur = [], ""
    for p in testo.split():
        prova = (cur + " " + p).strip()
        if d.textlength(prova, font=fnt) <= larg or not cur:
            cur = prova
        else:
            righe.append(cur)
            cur = p
    if cur:
        righe.append(cur)
    return righe


def sfondo(foto):
    if foto:
        im = Image.open(foto).convert("RGB")
        r = im.width / im.height
        if im.width >= 800 and 0.6 <= r <= 1.0:
            return ImageOps.fit(im, (W, H), Image.LANCZOS, centering=(0.5, 0.4))
        # foto piccola o orizzontale: sfondo sfocato + foto intera in un riquadro in alto
        bg = ImageOps.fit(im, (W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(40))
        bg = Image.blend(bg, Image.new("RGB", (W, H), NOTTE), 0.45)
        bw, bh = W - 128, 600
        card = ImageOps.contain(im, (bw, bh), Image.LANCZOS)
        if card.width < bw * 0.6 and im.width < bw:  # piccola: ingrandisci un po'
            card = ImageOps.contain(im.resize((im.width * 2, im.height * 2), Image.LANCZOS), (bw, bh), Image.LANCZOS)
        m = Image.new("L", card.size, 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, card.width - 1, card.height - 1), radius=28, fill=255)
        bg.paste(card, ((W - card.width) // 2, 190), m)
        return bg
    im = Image.new("RGB", (W, H), NOTTE)
    luce = Image.new("L", (W, H), 0)
    ImageDraw.Draw(luce).ellipse((-200, -300, W + 200, 700), fill=120)
    luce = luce.filter(ImageFilter.GaussianBlur(160))
    im.paste(Image.new("RGB", (W, H), (120, 80, 10)), (0, 0), luce)
    return im


def main():
    a = argparse.ArgumentParser()
    a.add_argument("--out", required=True)
    a.add_argument("--titolo", required=True)
    a.add_argument("--data", required=True)
    a.add_argument("--luogo", required=True)
    a.add_argument("--foto")
    a.add_argument("--riga", help="riga in più, es. prezzo o artista")
    o = a.parse_args()

    im = sfondo(o.foto).convert("RGBA")
    # sfumatura scura in basso e in alto, per leggere il testo
    ombra = Image.new("L", (W, H), 0)
    dd = ImageDraw.Draw(ombra)
    for y in range(H):
        t = max(0.0, (y - H * 0.5) / (H * 0.5))
        top = max(0.0, 1 - y / 260)
        dd.line([(0, y), (W, y)], fill=int(min(255, 235 * t ** 0.9 + 170 * top)))
    im.paste(Image.new("RGBA", (W, H), NOTTE + (255,)), (0, 0), ombra)
    d = ImageDraw.Draw(im)

    # testata: logo + SERATE IRPINIA
    x0 = 64
    try:
        logo = Image.open(os.path.join(QUI, "..", "logo.webp")).convert("RGBA")
        logo.thumbnail((96, 96))
        im.alpha_composite(logo, (x0, 52))
        x1 = x0 + logo.width + 20
    except Exception:
        x1 = x0
    d.text((x1, 60), "SERATE", font=font("BarlowCondensed-ExtraBoldItalic.ttf", 44), fill=CREMA)
    d.text((x1, 102), "IRPINIA", font=font("BarlowCondensed-ExtraBoldItalic.ttf", 44), fill=GIALLO)

    # blocco testi dal basso
    larg = W - 2 * x0
    ft = font("BarlowCondensed-ExtraBoldItalic.ttf", 132)
    titolo = a_capo(d, o.titolo.upper(), ft, larg)
    while len(titolo) > 3 and ft.size > 80:
        ft = font("BarlowCondensed-ExtraBoldItalic.ttf", ft.size - 10)
        titolo = a_capo(d, o.titolo.upper(), ft, larg)
    fd = font("BarlowCondensed-Bold.ttf", 58)
    fl = font("Barlow-SemiBold.ttf", 40)
    fr = font("Barlow-Regular.ttf", 34)
    fp = font("Barlow-Regular.ttf", 24)

    y = H - 70
    d.text((x0, y), "Grafica Serate Irpinia · serateirpinia.it", font=fp, fill=(170, 175, 190), anchor="ls")
    y -= 56
    if o.riga:
        for r in reversed(a_capo(d, o.riga, fr, larg)):
            d.text((x0, y), r, font=fr, fill=CREMA, anchor="ls")
            y -= 46
        y -= 6
    for r in reversed(a_capo(d, o.luogo, fl, larg)):
        d.text((x0, y), r, font=fl, fill=CREMA, anchor="ls")
        y -= 52
    y -= 4
    for r in reversed(a_capo(d, o.data.upper(), fd, larg)):
        d.text((x0, y), r, font=fd, fill=GIALLO, anchor="ls")
        y -= 66
    y -= 18
    lh = int(ft.size * 0.92)
    for r in reversed(titolo):
        d.text((x0 - 4, y), r, font=ft, fill=CREMA, anchor="ls")
        y -= lh
    # barretta gialla sopra il titolo
    d.rounded_rectangle((x0, y - 6, x0 + 120, y + 4), radius=5, fill=GIALLO)

    os.makedirs(os.path.dirname(os.path.abspath(o.out)), exist_ok=True)
    im.convert("RGB").save(o.out, "WEBP", quality=88)
    print("ok", o.out, "ar", round(W / H, 4))


if __name__ == "__main__":
    main()
