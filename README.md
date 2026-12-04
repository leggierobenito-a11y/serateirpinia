# serateirpinia
Portale eventi irpinia

## Aggiornare il calendario testuale
Dopo ogni modifica all'elenco `EVENTI` in `index.html`:

    node strumenti/aggiorna-agenda.js

Rigenera la sezione "Calendario eventi in Irpinia" (solo eventi non ancora finiti) e la data in `sitemap.xml`.

## Proposte di eventi ("Pubblica un evento")
Le proposte inviate dal modulo restano in attesa finché non le approvi su `/admin.html`.
Funziona con le Cloudflare Pages Functions (cartella `functions/`) e richiede, nelle impostazioni
del progetto Pages su Cloudflare:
- un namespace **KV** collegato con il nome `SERATE`;
- una variabile segreta `ADMIN_PASSWORD` (almeno 8 caratteri) per entrare in `/admin.html`.
Gli eventi approvati compaiono da soli sia nella griglia sia nel "Calendario eventi in Irpinia"
(lo fa `functions/_middleware.js` a ogni apertura della home).
