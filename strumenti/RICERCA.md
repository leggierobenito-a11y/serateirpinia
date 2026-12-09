# Ricerca automatica degli eventi (ogni mattina)

Istruzioni per la sessione automatica che ogni mattina cerca in rete gli eventi nuovi in Irpinia e li aggiunge al sito.

## 1. Preparazione
- `git pull -q origin main` (l'Action notturna fa commit su main).
- Oggi = data di oggi (`date +%F`, ora italiana).
- Elenca gli eventi già presenti: righe `{s:"...",...,im:"..."}` dentro `const EVENTI` in `index.html` (nome `n`, paese `z`, data `s`/`e`).

## 2. Ricerca
Fai più ricerche web, modalità "extended" per quelle generali e "standard" per le verifiche. Copri:
- eventi della settimana e dei prossimi 30 giorni in provincia di Avellino: sagre, concerti, feste di piazza, DJ set, teatro, presepi viventi, mercatini, tradizioni;
- i paesi principali: Avellino, Ariano Irpino, Atripalda, Montella, Mercogliano, Solofra, Lioni, Grottaminarda, Sant'Angelo dei Lombardi, Nusco, Bagnoli Irpino, Calitri, Montoro, Cervinara, Monteforte Irpino;
- fonte principale: il portale eventi della Provincia https://sistemairpinia.provincia.avellino.it/it/eventi (pagine 0-3, ogni evento ha la locandina ufficiale nella Foto Gallery, file in /sites/default/files/AAAA-MM/, scegli la locandina e non la foto di copertina);
- altre fonti buone: avellinotoday.it, ottopagine.it, irpinianews.it, orticalab.it, ilmattino.it (Avellino), siti dei Comuni e delle Pro Loco, sagr.it, eventiesagre.it.

## 3. Cosa aggiungere
Solo eventi:
- in provincia di Avellino (il paese deve esistere in `comuni.json`, altrimenti non compare sulla mappa: scarta o usa il comune giusto);
- con data certa da oggi in poi;
- non già presenti (stesso paese + stessa data + nome simile = doppione: salta);
- confermati da almeno una fonte affidabile (giornale locale o sito ufficiale). Se due fonti danno orari diversi, non mettere l'orario oppure scrivi "orario da confermare".

Massimo 12 eventi per mattina, i più rilevanti.

## 4. Locandina
- SOLO locandine ufficiali: il manifesto dell'evento pubblicato dall'organizzatore, dal Comune o dalla Pro Loco (anche ripreso da un giornale). Mai foto generiche, mai locandine create da noi.
- Se non trovi la locandina ufficiale, l'evento NON si aggiunge: segnalalo nel resoconto finale.
- Scaricala, ritaglia bordi, scritte e loghi di altri siti e salvala in `locandine/<im>.webp` (PIL, quality 85).
- Poi `python3 strumenti/miniature.py`.
- `im` = nome breve, solo lettere minuscole e numeri, unico (controlla che non esista già in `locandine/`).

## 5. Inserimento in index.html
- Aggiungi in `const AR={` la voce `"<im>": <larghezza/altezza con 4 decimali>,` .
- Aggiungi le righe nella lista `EVENTI`, dopo l'ultima riga di evento, nello stesso formato:
  `{s:"AAAA-MM-GG",e:"AAAA-MM-GG"(solo se dura più giorni),h:"Ore 21:00",n:"Titolo",l:"Luogo",z:"Comune",c:"Categoria",p:0(solo se gratis certo),pt:"testo prezzo"(se noto),im:"nome",x:"Descrizione di 1-3 frasi in italiano, con giorno della settimana, luogo e cosa succede."},`
- Categorie ammesse: "Sagre", "Concerti", "DJ set", "Serate e feste", "Natale e mercatini", "Tradizioni e cultura".
- Usa l'apostrofo tipografico ’ nei testi. Niente numeri di telefono privati (vanno bene quelli scritti sulla locandina ufficiale).

## 6. Pubblicazione
- `node strumenti/aggiorna-agenda.js <oggi>` (rigenera agenda e pagine, toglie eventi passati).
- Controlla che `index.html` non abbia errori: `node -e` non basta; apri la pagina con Playwright (`python3 -m http.server`) e verifica che non ci siano errori in console e che gli eventi nuovi compaiano.
- Commit su main con messaggio "Ricerca automatica: N eventi nuovi" e push su `main` (Cloudflare pubblica da main). In caso di rifiuto: `git pull --no-edit origin main` e ripeti il push.
- Se non trovi niente di nuovo, non fare commit.

## 7. Resoconto
Alla fine scrivi un breve riassunto in italiano: eventi aggiunti (titolo, paese, data, fonte) ed eventi trovati ma scartati con il motivo.
