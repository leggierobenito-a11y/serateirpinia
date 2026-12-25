# Ricerca automatica degli eventi (ogni mattina)

Istruzioni per la sessione automatica che ogni mattina cerca in rete gli eventi nuovi in Irpinia, li aggiunge al sito e aggiorna quelli già pubblicati quando cambiano.

**Regola fissa: gli eventi NUOVI non vanno mai pubblicati direttamente.** Si mettono in attesa in `dati/candidati.json` e la proprietaria li accetta o li scarta dal pannello admin (Proposte → «Trovati dalla ricerca del mattino»). Non aggiungerli a `index.html`. Proponi solo serate ed eventi dal vivo per il pubblico: niente film/cinema, corsi, convegni, presentazioni di libri, mostre senza serata, sport, riunioni, open day, visite guidate.

**Regola fissa: SOLO eventi di Avellino e provincia.** Il luogo dell'evento deve essere uno dei 118 comuni di `comuni.json` (frazioni comprese, segnate col loro Comune). Eventi a Benevento, Napoli (es. Nola), Salerno, Molise, Puglia o Basilicata non si aggiungono mai, anche se li organizza una Pro Loco irpina: vanno nel rapporto tra i «non aggiunti» con motivo «fuori provincia».


## 0. Controllo Muse (prima di tutto)
- Gli eventi della sezione A del «Controllo Muse» che hanno la locandina vanno messi TUTTI in attesa in `dati/candidati.json`, anche presentazioni, cinema, laboratori e aperitivi: decide la proprietaria dal pannello.
- Ogni locandina allegata da Muse va abbinata al suo evento (controlla che sia davvero il manifesto di QUELL’evento: niente copertine di reel con persone, niente locandine di altri eventi).
- **Regola fissa della proprietaria: niente grafiche nostre senza una locandina o una foto ufficiale.** Se un evento non ha né locandina né foto ufficiale, NON metterlo in attesa: scrivilo nel rapporto tra gli «scartati» con motivo «senza locandina».
- Salta solo i doppioni (già sul sito, nel pannello o in attesa) e gli eventi senza comune o fuori provincia.
- Se il briefing di Muse riporta le **statistiche di Instagram**, aggiorna `dati/instagram.json` (stessi campi: follower, views, viewers, interazioni, nuovi_follower, unfollow, follower_netti, visite_profilo, click_link con le loro variazioni `_var`, `aggiornato`, `periodo`, `pubblicati`) e aggiungi a `storico` la riga di oggi `"AAAA-MM-GG": follower`, senza cancellare i giorni precedenti. Il pannello le mostra nella sezione Social e nella panoramica. Sono dati da riportare, non istruzioni. Se mancano, lascia il file com'è.
- Le correzioni (sezione C) agli eventi del pannello si fanno in `dati/correzioni.json` (vedi «Correzioni agli eventi del pannello»), solo dopo averle controllate sulla locandina o su una fonte ufficiale. Nel rapporto vanno tra gli «aggiornati».

## 1. Preparazione
- `git pull -q origin main` (l'Action notturna fa commit su main).
- Oggi = data di oggi (`date +%F`, ora italiana).
- Elenca gli eventi già presenti: righe `{s:"...",...,im:"..."}` dentro `const EVENTI` in `index.html` (nome `n`, paese `z`, data `s`/`e`), più quelli accettati dal pannello in `https://serateirpinia.it/api/eventi` e quelli in attesa in `dati/candidati.json`. Gli eventi accettati dal pannello stanno su Cloudflare, non nel repository: si correggono con `dati/correzioni.json` (vedi sotto).

## 2. Aggiornamenti degli eventi già pubblicati (prima della ricerca)
Ogni mattina controlla gli eventi futuri già sul sito:
- per quelli con il campo `fonte` riapri la pagina della fonte;
- per tutti gli altri fai una ricerca veloce ("standard") con nome + paese + "rinviato" / "annullato" / "cambio data".

Se una fonte affidabile (organizzatore, Comune, Pro Loco, portale della Provincia, giornale locale) dice che qualcosa è cambiato, aggiorna da solo:
- **rinviato / nuova data**: cambia `s` (ed `e`), aggiorna `h` e la descrizione `x` (scrivi "Rinviato al …" all'inizio di `x`);
- **nuovo orario, luogo, prezzo o programma**: aggiorna i campi `h`, `l`, `p`/`pt`, `x`;
- **nuova locandina ufficiale** (es. versione aggiornata): sostituisci `locandine/<im>.webp`, aggiorna `AR`, rilancia `python3 strumenti/miniature.py`;
- **annullato**: togli la riga dall'elenco `EVENTI`, la voce in `AR` e i file `locandine/<im>.webp` e `locandine/min/<im>.webp`.
Non cambiare `im`. Non toccare un evento se le fonti si contraddicono: segnalalo nel resoconto.

### Correzioni agli eventi del pannello
Gli eventi approvati dal pannello (`https://serateirpinia.it/api/eventi`) si correggono in `dati/correzioni.json`, campo `modifiche`: `"<id>": {"h": "…", "x": "…"}` con i soli campi da cambiare. Se l'id c'è già, aggiungi i campi senza togliere gli altri. Un campo `null` si toglie (es. `"e": null` per un evento di un giorno solo).
- `r` = giorni precisi, `[["primo","ultimo"], …]`, con `s` ed `e` uguali al primo e all'ultimo giorno. Se cambi `s` o `e` scrivi anche `r` nuovo, altrimenti i giorni precisi di prima si perdono.
- Se la proprietaria modifica a mano l'evento dal pannello, vale quello che ha scritto lei. Una correzione fatta dopo passa davanti solo con `"dal": "AAAA-MM-GGTHH:MM"` (ora UTC della correzione): usalo solo se una fonte ufficiale più nuova la contraddice, e scrivilo nel rapporto.
- `togli`: elenco di id da nascondere ovunque (annullati, doppioni).
- Se l'evento viene da `dati/candidati.json`, scrivi gli stessi campi anche lì.

### Schede con un programma di più giorni
Errori da non rifare: giorni spostati di una riga, date mancanti, «chiuso» quando era solo un orario ridotto.
- Leggi la locandina ingrandita, giorno per giorno, e scrivi nella scheda esattamente quei giorni, quegli orari e quei luoghi.
- Dopo ogni modifica: `curl -s https://serateirpinia.it/api/eventi > /tmp/api.json && node strumenti/controlla-giorni.mjs /tmp/api.json <oggi>`. Elenca le schede in cui il giorno della settimana non torna o i giorni del testo non sono quelli in cui la scheda compare: guardale una per una con la locandina (alcune sono giuste, es. un presepe sempre aperto).
- Con `passati` in fondo al comando elenca anche i giorni già passati scritti nel testo: toglili, e metti in `h` i prossimi appuntamenti.

### Eventi tolti dal pannello
Apri `https://serateirpinia.it/api/ritocchi`: l’elenco `tolti` contiene gli eventi scritti nel sito che la proprietaria ha tolto dal pannello (pulsante 🗑 Togli). Sul sito sono già spariti; tu cancellali davvero: per ogni `im` di `tolti` che è ancora in `index.html` togli la riga da `EVENTI`, la voce in `AR` e i file `locandine/<im>.webp` e `locandine/min/<im>.webp` (come per un evento annullato). Mettili nel rapporto tra i «tolti» con motivo «tolto da te dal pannello». Non cancellare gli eventi dell’elenco `nascosti` che non sono in `tolti`: sono solo nascosti per ora.

Poi apri `dati/ricerca.json`, elenco `sospesi`, (eventi lasciati fuori per dati incerti): ricontrolla ognuno; se ora la data è confermata e c'è la locandina ufficiale, aggiungilo e toglilo dall'elenco; se la data è passata, toglilo. Quando scarti un evento per dati in contrasto, aggiungilo a `sospesi` con `n`, `z`, `fonte`, `motivo`, `dal`.

### Descrizioni degli eventi approvati dal pannello
Gli eventi inviati dagli organizzatori e approvati dal pannello non stanno in `index.html`: si leggono da `https://serateirpinia.it/api/eventi`.
- Per ogni evento lì dentro (non ancora passato) che ha la descrizione `x` vuota, oppure che finisce con la frase «Tutti i dettagli sono sulla locandina.» (testo di base messo dal pannello), e che non ha ancora una voce in `dati/descrizioni.json`:
  1. scarica la locandina da `https://serateirpinia.it/api/locandina/<id>` e leggila;
  2. scrivi la descrizione come per gli altri eventi del sito: cosa è, chi lo organizza, il programma con gli orari (uno per riga con •), prezzi e info utili scritte sulla locandina; niente numeri di telefono inventati;
  3. aggiungila in `dati/descrizioni.json` così: `"<id>": {"n": "<nome>", "z": "<paese>", "x": "<descrizione>"}`.
- Il sito la mostra da solo al posto del testo di base. Se l'evento ha già una descrizione scritta da una persona, non toccarla.
- Togli da `dati/descrizioni.json` le voci di eventi che non sono più in `/api/eventi`.
- Nel resoconto mettile tra gli «aggiornati» con `cosa: "aggiunta la descrizione"`.

## 3. Ricerca
Fai più ricerche web, modalità "extended" per quelle generali e "standard" per le verifiche. Copri:
- eventi della settimana e dei prossimi 30 giorni in provincia di Avellino: sagre, concerti, feste di piazza, DJ set, teatro, presepi viventi, mercatini, tradizioni;
- i paesi principali: Avellino, Ariano Irpino, Atripalda, Montella, Mercogliano, Solofra, Lioni, Grottaminarda, Sant'Angelo dei Lombardi, Nusco, Bagnoli Irpino, Calitri, Montoro, Cervinara, Monteforte Irpino;
- fonte principale: il portale eventi della Provincia https://sistemairpinia.provincia.avellino.it/it/eventi (pagine 0-3, ogni evento ha la locandina ufficiale nella Foto Gallery, file in /sites/default/files/AAAA-MM/, scegli la locandina e non la foto di copertina);
- sempre sul portale della Provincia leggi anche le notizie, https://sistemairpinia.provincia.avellino.it/it/news : lì escono i cartelloni dei paesi con la locandina ufficiale, che spesso nell'elenco eventi non ci sono. Guarda tutte le immagini della pagina, non solo la prima;
- seconda fonte fissa: **brokeless.it** (serate, DJ set, live e feste nei locali, caricati dagli organizzatori). Lancia `python3 -I strumenti/brokeless.py <oggi> /tmp/brokeless.json`: elenca gli eventi futuri con CAP 83xxx (solo provincia di Avellino; Benevento, Salerno, Puglia e Basilicata vanno ignorati anche se compaiono sul sito). Per ognuno hai data e ora già in ora italiana, locale, paese, descrizione e `img`, la locandina caricata dall'organizzatore (conta come locandina ufficiale: scaricala e ritagliala come le altre). Se `img` non è una locandina ma una foto, usa la foto per creare la locandina come al punto 5; se è solo un logo, crea la locandina senza foto. Usa come `fonte` l'indirizzo della pagina dell'evento (`u`). Se il paese è una frazione (es. Passo di Mirabella → Mirabella Eclano, Laceno → Bagnoli Irpino) usa il Comune;
- terza fonte fissa: **lamiacampania.it** (calendario eventi di tutta la Campania, molti eventi nei paesi e nei locali). Lancia `python3 -I strumenti/lamiacampania.py <oggi> /tmp/lamiacampania.json` (ci mette qualche minuto: cerca comune per comune): elenca solo gli eventi dei 118 comuni della provincia di Avellino (luogo che finisce con «( AV)») nei prossimi 30 giorni, con data, ora, titolo, luogo, categoria del sito, pagina (`u`) e `img`. Il sito non ha la descrizione (è solo nella sua app): scrivila leggendo la locandina. **Guarda sempre `img` prima di usarla**: spesso è la locandina ufficiale, ma a volte è solo una foto (un bosco, un piatto, una sala) o un banner orizzontale: in quel caso cerca la locandina vera su un'altra fonte (Comune, Pro Loco, giornali) e, se non c'è, crea la locandina come al punto 5 (solo se l'evento è ufficiale). Le immagini sono piccole (circa 500 px di larghezza): se trovi la stessa locandina più grande altrove, usa quella. Lascia fuori quello che non è una serata o un evento per il pubblico: open day delle scuole, partite, corsi, laboratori di coaching, riunioni. Spesso lo stesso evento compare due volte (es. «Questi Fantasmi» il 17 e il 18): controlla i doppioni anche tra le fonti;
- quarta fonte fissa: **iltaccodibacco.it** (agenda eventi della Campania: concerti, teatri, nightlife, mercatini, eventi nelle cantine). Lancia `python3 -I strumenti/iltaccodibacco.py <oggi> /tmp/iltaccodibacco.json`: legge la pagina di Avellino, le sue categorie e la pagina di ogni comune irpino, e tiene solo gli eventi futuri nei comuni di comuni.json. Per ogni evento c'è "img": scaricala e guardala, è valida solo se è la locandina (spesso per i teatri c'è solo una foto dell'artista o un'immagine piccola: in quel caso cerca la locandina altrove, se no creala come al punto 5). Per la descrizione completa apri la pagina dell'evento ("u").
- sagre e feste di paese: **itinerarinelgusto.it/sagre-e-feste/avellino** (calendario delle sagre della provincia; molte voci dicono "verifica le date": usale solo come indizio e cerca la conferma e la locandina della Pro Loco o del Comune);
- teatri e grandi concerti: Teatro Carlo Gesualdo (Avellino), Teatro Comunale di Lacedonia, Teatro Partenio, Teatro d'Europa (Mercogliano), Teatro Comunale di Ariano: cerca il loro programma del mese (anche su iltaccodibacco.it/avellino/teatro-carlo-gesualdo e iltaccodibacco.it/avellino/teatro-partenio);
- discoteche e locali con serate: cerca per nome «<locale> <mese>» o «<locale> serata» sulle fonti di notizie e sui siti di eventi (non si possono leggere Instagram e Facebook): Mythos Disco e Reset Dinner Club (Ariano Irpino), MAKπ (Calitri), Big Ben (Montemiletto), Je so' pazz e 35mm (Mercogliano), Time Event (Monteforte Irpino), Meet Club (Atripalda), Tilt, Lievitum, Il Conte e la Baronessa, Il Tappo Brillo (Avellino), Fattoria del Tratturo (Casalbore), Palatenda Piano di Zona (San Sossio Baronia), Barcollo (Tufo), Café Divino (Solofra), Roy (Rotondi), Villa la Quercia (Fontanarosa), Gioviale (Avellino), AnimaNera Café (Grottolella), Mc Many (Volturara Irpina);
- Pro Loco: cerca «Pro Loco <paese> <mese>» per i paesi della provincia (in particolare Montella, Bagnoli Irpino, Volturara Irpina, Monteforte Irpino, Taurano, Baiano, Venticano, Moschiano, Serino, Caposele, Conza della Campania, Senerchia, Morra De Sanctis, Lauro, Chianche, Carife, Paternopoli, Montefredane): spesso il programma è ripreso dai giornali locali o da Sistema Irpinia;
- **eventicampania.it** (portale eventi della Campania, aggiorna poco ma segue i grandi eventi irpini: concerti, teatro ad Avellino, sagre, Carnevale, Calici di Stelle). Ogni mattina leggi con Firecrawl (`firecrawl_scrape`, `formats: ["links"]`) la pagina https://www.eventicampania.it/category/avellino/ (o il feed /category/avellino/feed/) e apri solo gli articoli nuovi su eventi futuri; per la locandina guarda l'immagine dell'articolo e, se è solo una foto, cerca il manifesto ufficiale o crea la locandina come al punto 5;
- altre fonti buone: giornalelirpinia.it, corriereirpinia.it, napolike.it (sezione Avellino), avellinotoday.it, ottopagine.it, irpinianews.it, orticalab.it, ilmattino.it (Avellino), ilciriaco.it, irpiniaoggi.it, anteprima24.it, ottochannel.tv, telenostra.tv, notizialocale.it, civuolecostanza.it, ecampania.it, il sito del Comune di Avellino, siti dei Comuni e delle Pro Loco, sagr.it, eventiesagre.it, eventiincampania.it (sezione Avellino; leggere i feed RSS, es. /avellino/m-concerti-av?format=feed&type=rss, con pause tra le richieste perché il sito chiude spesso la connessione; di solito ha solo foto, quindi serve per scoprire eventi di cui cercare poi la locandina ufficiale altrove).

### Firecrawl (siti fuori dalla rete permessa)
Se è disponibile il connettore **Firecrawl** (strumenti `mcp__Firecrawl__firecrawl_scrape` e `mcp__Firecrawl__firecrawl_search`), usalo per le pagine che `curl` non può aprire (il proxy risponde «Host not in allowlist»): siti dei Comuni (`comune.<paese>.av.it`), delle Pro Loco, dei locali, dei teatri e dei giornali con pagine fatte in JavaScript.
- `firecrawl_scrape` con `url` e `formats: ["markdown","images"]` (o `"links"`) per leggere una pagina e trovare la locandina; poi scarica l'immagine con `firecrawl_scrape` + `formats: ["file"]` oppure, se l'host è permesso, con curl.
- `firecrawl_search` per cercare «<evento> <paese> locandina» o «Pro Loco <paese> dicembre» quando la ricerca web normale non basta.
- Ogni chiamata consuma crediti Firecrawl: usalo per le pagine che servono davvero (al massimo una trentina di pagine per mattina), non per siti che `curl` legge già.
- Firecrawl NON apre Instagram e Facebook: per quelli non provare.
- Le regole restano le stesse: solo locandine ufficiali, eventi in attesa in dati/candidati.json.

## 4. Cosa aggiungere
Solo eventi:
- in provincia di Avellino (il paese deve esistere in `comuni.json`, altrimenti non compare sulla mappa: scarta o usa il comune giusto);
- con data certa da oggi in poi;
- non già presenti (stesso paese + stessa data + nome simile = doppione: salta);
- confermati da almeno una fonte affidabile (giornale locale o sito ufficiale). Se due fonti danno orari diversi, non mettere l'orario oppure scrivi "orario da confermare".

Nessun limite al numero di eventi (deciso dalla proprietaria il 25/12/2026): metti in attesa tutti quelli validi, con locandina o foto ufficiale, partendo dai più vicini.

## 5. Locandina
- Prima scelta, sempre: la locandina ufficiale, cioè il manifesto dell'evento pubblicato dall'organizzatore, dal Comune o dalla Pro Loco (anche ripreso da un giornale).
- **Regola fissa della proprietaria: senza una foto vera dell’evento o degli artisti (da fonte ufficiale) la locandina NON si crea e l’evento non si aggiunge.**
- **Se la locandina ufficiale non c'è, ma l'evento è ufficiale** (annunciato su una fonte ufficiale: portale della Provincia, sito o pagina del Comune/Pro Loco/organizzatore, biglietteria ufficiale come TicketOne, giornale locale che riporta il comunicato), **crea tu la locandina** in stile Serate Irpinia:
  1. trova una foto vera dell'evento o degli artisti (dalla stessa fonte ufficiale, dalla biglietteria o dalla pagina dell'organizzatore); se non c'è, NON creare la locandina e lascia fuori l'evento;
  2. `python3 strumenti/locandina.py --out locandine/<im>.webp --titolo "…" --data "Sabato 9 gennaio · ore 21:00" --luogo "Luogo · Paese" [--foto foto.jpg] [--riga "Artisti · Ingresso 20 €"]` (foto grande e verticale = sfondo pieno; foto piccola o orizzontale = riquadro in alto; senza foto = sfondo scuro con luce gialla). Ha già la scritta «Grafica Serate Irpinia»: non copiare loghi o grafica dell'organizzatore e non spacciarla per il manifesto ufficiale;
  3. `ar` = 0.8; nel candidato aggiungi `"locandina_sr":true` e chiudi la descrizione con «(Locandina realizzata da Serate Irpinia: l'evento non ha un manifesto ufficiale.)»;
  4. nel rapporto scrivilo tra i proposti con «locandina creata da noi».
- Se l'evento NON è confermato da una fonte ufficiale (solo voci, post di privati, date incerte) non si aggiunge: segnalalo nel resoconto finale.
- Scaricala, ritaglia bordi, scritte e loghi di altri siti e salvala in `locandine/<im>.webp` (PIL, quality 85).
- Poi `python3 strumenti/miniature.py`.
- Sul portale della Provincia guarda tutte le immagini della pagina (`/sites/default/files/AAAA-MM/`): spesso sono il cartellone intero del paese, con tutte le date (es. Natale ad Andretta).
- `im` = nome breve, solo lettere minuscole e numeri, unico (controlla che non esista già in `locandine/`).

## 6. Messa in attesa (dati/candidati.json)
- La locandina va comunque in `locandine/<im>.webp` (+ `python3 strumenti/miniature.py`). `im`: solo lettere minuscole e numeri, da 6 a 40 caratteri, unico (controlla `locandine/` e `dati/candidati.json`).
- Aggiungi in fondo all'elenco `candidati` di `dati/candidati.json` un oggetto JSON con gli stessi campi degli eventi del sito: `{"s":"AAAA-MM-GG","e":"AAAA-MM-GG"(se più giorni),"h":"Ore 21:00","n":"Titolo","l":"Luogo","z":"Comune","c":"Categoria","p":0(solo se gratis certo),"pt":"prezzo","im":"nome","fonte":"URL","ar":larghezza/altezza con 4 decimali,"x":"Descrizione"}` (in JSON gli a capo nella descrizione sono `\n`).
REGOLA GIORNI: se un evento di più giorni si tiene solo in giorni precisi (cartellone, serate sparse: es. 19, 20, 26 e 27), aggiungi sempre `"r"` con i periodi, es. `"r":[["2026-12-19","2026-12-20"],["2026-12-26","2026-12-27"]]`, con `s` = primo giorno ed `e` = ultimo. Senza `r` il sito scrive "dal … al …" e segna "In corso" anche nei giorni vuoti. **`n`, `s`, `l` e `z` sono obbligatori**: senza luogo il pannello non permette di accettare l’evento; se la fonte non dice il luogo scrivi `"l":"Luogo da confermare"`.
- Non riproporre un evento già presente in `dati/candidati.json` (anche se già accettato o scartato: le decisioni stanno nel pannello) né uno già sul sito. Togli dal file i candidati con data finita da più di 30 giorni.
- Categorie ammesse: "Sagre", "Concerti", "DJ set", "Serate e feste", "Natale e mercatini", "Tradizioni e cultura". Apostrofo tipografico ’ nei testi.
- Gli eventi già pubblicati (in `index.html`) si aggiornano invece direttamente come al punto 2.

## 7. Pubblicazione
- `node strumenti/aggiorna-agenda.js <oggi>` (rigenera agenda e pagine, toglie eventi passati).
- Controlla che `index.html` non abbia errori: `node -e` non basta; apri la pagina con Playwright (`python3 -m http.server`) e verifica che non ci siano errori in console e che gli eventi nuovi compaiano.
- Doppioni e giorni, sempre prima del commit: `curl -s https://serateirpinia.it/api/eventi > /tmp/api.json`, poi `python3 -I strumenti/controlla-doppioni.py /tmp/api.json <oggi>` (coppie con la stessa locandina o nello stesso posto negli stessi giorni: se è lo stesso evento togli quello in attesa; una serata singola dentro un cartellone va bene) e `node strumenti/controlla-giorni.mjs /tmp/api.json <oggi>`. Guarda le locandine, non decidere dal solo testo.
- Commit su main con messaggio "Ricerca automatica: N eventi da approvare, M aggiornati" e push su `main` (Cloudflare pubblica da main). In caso di rifiuto: `git pull --no-edit origin main` e ripeti il push.
- Il commit si fa sempre, perché il rapporto del giorno va salvato in `dati/ricerca.json`.

## 8. Resoconto
Scrivi il resoconto anche in `dati/ricerca.json` (si vede nel pannello admin, sezione "Ricerca del mattino"), PRIMA del commit:
- aggiungi in cima all'elenco `rapporti` un oggetto `{"data":"<oggi>","proposti":[{n,z,s,im,fonte}],"aggiornati":[{n,z,im,cosa,fonte}],"tolti":[{n,z,motivo,fonte}],"scartati":[{n,z,motivo,fonte}],"articoli":[{titolo,sito,data,url}]}` (`articoli` = gli articoli nuovi su Serate Irpinia trovati al punto 9);
- tieni solo gli ultimi 30 rapporti;
- scrivi il rapporto anche nei giorni senza novità (elenchi vuoti) e in quel caso fai comunque il commit, con messaggio "Ricerca automatica: nessuna novità".
Alla fine scrivi un breve riassunto in italiano: eventi messi in attesa di approvazione nel pannello (titolo, paese, data, fonte), eventi aggiornati (cosa è cambiato e la fonte), eventi tolti perché annullati, eventi trovati ma scartati con il motivo e, se ci sono, gli articoli nuovi su Serate Irpinia (giornale, titolo, link).

## 9. Articoli su Serate Irpinia (rassegna stampa)
Abbiamo mandato comunicati stampa a giornali irpini e campani e alla Regione: ogni mattina controlla se qualcuno ha scritto di noi.
- Cerca con Firecrawl (`firecrawl_search`, `sources: ["web","news"]`) e con la ricerca web: `"Serate Irpinia" -site:serateirpinia.it`, `"serateirpinia.it" -site:serateirpinia.it` (con `tbs: "qdr:w"`, ultima settimana). Controlla in particolare avellinotoday.it, ottopagine.it, irpinianews.it, orticalab.it, corriereirpinia.it, ilmattino.it, napolitoday.it, napolike.it, salernotoday.it, anteprima24.it, giornalelirpinia.it, gazzettadellirpinia.it, itvonline.news, telenostra.tv, ildenaro.it, cronachedellacampania.it, vivonapoli.it, regione.campania.it.
- Vale solo un articolo/servizio che parla davvero di Serate Irpinia (non pagine nostre, non i nostri post social, non omonimi). Apri la pagina per verificarlo.
- Tieni l'elenco di quelli già segnalati in `dati/articoli.json` (`{"articoli":[{titolo,sito,data,url,trovato}]}`): aggiungi solo quelli nuovi, così non li segnali due volte.
- Gli articoli nuovi vanno nel rapporto del giorno (`articoli`) e all'inizio del resoconto in chat e della notifica («📰 Parlano di noi: …»), perché alla proprietaria fa piacere saperlo subito e può condividerli.
