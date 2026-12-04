# serateirpinia
Portale eventi irpinia

## Aggiornare il calendario testuale
Dopo ogni modifica all'elenco `EVENTI` in `index.html`:

    node strumenti/aggiorna-agenda.js

Rigenera la sezione "Calendario eventi in Irpinia" (solo eventi non ancora finiti) e la data in `sitemap.xml`.

## Proposte di eventi ("Pubblica un evento")
Le proposte inviate dal modulo restano in attesa finché non le approvi su `/admin.html`.
Gli eventi approvati compaiono da soli nella griglia e nel "Calendario eventi in Irpinia".
Il sito è un Worker con file statici (`wrangler.jsonc`, codice in `worker/`). Servono:
- un namespace **KV** collegato come `SERATE` (l'ID va scritto in `wrangler.jsonc`);
- un segreto `ADMIN_PASSWORD` (almeno 8 caratteri) nelle impostazioni del Worker su Cloudflare.
