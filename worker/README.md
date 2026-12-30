# Notifiche push gratuite — Cloudflare Worker

> **STATO: ATTIVATO il 2026-12-30** sul piano Free dell'account
> Cloudflare di Riccardo. Worker: `libreria-2ald-push`
> URL: https://libreria-2ald-push.libreria2ald.workers.dev
> KV `PUSH_KV` creato, Cron giornaliero 06:00 UTC attivo, chiave
> privata VAPID salvata solo come secret del Worker, chiave pubblica
> e URL già impostati in `src/lib/notifications.js` e `wrangler.toml`.
> Manca solo: pubblicare il sito aggiornato su GitHub Pages (con ok
> di Riccardo) e la prova vera su telefono (Android ad app chiusa,
> iPhone da icona Home). La guida sotto resta come riferimento per
> rifare l'attivazione da zero.

Server mittente delle notifiche di Libreria 2ALD, **a costo zero**:
Web Push standard (VAPID) + Cloudflare Workers piano Free.
Niente Firebase Cloud Functions, niente piano Blaze, niente carta.

## Perché è gratis (e i limiti onesti)

- **Workers Free**: 100.000 richieste/giorno. Una classe intera ne usa
  qualche decina al giorno: siamo ordini di grandezza sotto.
- **Workers KV Free**: 100.000 letture/giorno e 1.000 scritture/giorno
  incluse. Ogni attivazione/notifica fa poche operazioni: abbondante
  per una classe.
- **Cron Trigger**: incluso nel piano Free (promemoria scadenze).
- Account Cloudflare gratuito **senza carta di credito**.
- Se un giorno i limiti free venissero superati, le notifiche **si
  fermano** fino al giorno dopo: sul piano Free non esiste fattura a
  sorpresa, perché non c'è nessun metodo di pagamento collegato.

## Cosa fa

- `POST /subscribe` / `/unsubscribe`: ogni utente (autenticato con
  Firebase) salva/rimuove la subscription del proprio dispositivo.
- `POST /notify`: solo admin/god (ruolo letto da Firestore). Eventi:
  prestito e proroga approvati/rifiutati, proposta approvata/rifiutata,
  libro restituito → avviso a chi è in coda.
- `POST /reminders` + Cron giornaliero 06:00 UTC: "scade domani /
  scade oggi" per i prestiti approvati. La proroga admin aggiorna il
  promemoria con la nuova scadenza (stesso endpoint).
- `POST /reminders/cancel` (solo admin/god): cancella il promemoria
  alla restituzione. **Richiede un redeploy del Worker**
  (`cd worker && wrangler deploy`): finché il Worker online è la
  versione precedente, la cancellazione riceve 404 e un promemoria
  già registrato potrebbe ancora arrivare una volta.
- Subscription morte (404/410) ripulite in automatico. CORS limitato
  all'origine del sito. Rate limit basilare.

Limiti dichiarati: le subscription vivono in KV (coerenza eventuale:
una notifica inviata pochi secondi dopo l'attivazione potrebbe non
vedere ancora il nuovo dispositivo); i promemoria esistono solo per
prestiti approvati dopo l'attivazione del Worker; su iPhone/iPad le
notifiche funzionano solo con l'app aggiunta alla Home (iOS 16.4+),
decide Apple e non si può aggirare.

## Attivazione una tantum (gratis, ~10 minuti)

1. **Account Cloudflare**: registrati su cloudflare.com (piano Free,
   nessuna carta richiesta).
2. **Genera le chiavi VAPID** in locale:
   ```bash
   cd worker
   node scripts/generate-vapid.mjs
   ```
   Conserva la chiave privata: non va nel repo né in chat.
3. **Installa Wrangler e fai login**:
   ```bash
   npm install -g wrangler   # oppure usa npx wrangler
   wrangler login
   ```
4. **Crea il KV** e incolla l'id restituito in `wrangler.toml`
   (campo `id` sotto `[[kv_namespaces]]`):
   ```bash
   wrangler kv namespace create PUSH_KV
   ```
5. **Completa `wrangler.toml`**: `VAPID_PUBLIC_KEY` = chiave pubblica
   del passo 2, `VAPID_SUBJECT` = `mailto:tua-email`.
6. **Salva la chiave privata come secret** (incollala quando chiesto):
   ```bash
   wrangler secret put VAPID_PRIVATE_KEY
   ```
7. **Pubblica il Worker** (gratis):
   ```bash
   wrangler deploy
   ```
   Annota l'URL restituito, tipo
   `https://libreria-2ald-push.<tuo-account>.workers.dev`.
8. **Collega l'app**: in `src/lib/notifications.js` imposta
   `PUSH_WORKER_URL` = URL del passo 7 e `VAPID_PUBLIC_KEY` = stessa
   chiave pubblica del passo 5, poi ripubblica il sito come sempre.
9. **Prova vera** (obbligatoria prima di annunciarlo alla classe):
   - Android/Chrome: apri l'app, profilo → Attiva notifiche, poi da
     admin approva un prestito di prova e chiudi l'app: la notifica
     deve arrivare ad app chiusa.
   - iPhone: aggiungi l'app alla Home, aprila dall'icona, attiva le
     notifiche dal profilo, ripeti la prova.

Finché i passi 5–8 non sono fatti, l'app mostra onestamente
"Notifiche non ancora attivate" e non promette nulla.

## Sicurezza

- La chiave privata VAPID esiste solo come secret del Worker.
- Ogni richiesta richiede un Firebase ID token valido del progetto
  `libreria-2ald`; `/notify`, `/reminders` e `/reminders/cancel`
  richiedono ruolo
  admin/god verificato su Firestore.
- Le subscription (endpoint + chiavi pubbliche del dispositivo) stanno
  in KV, non nel profilo Firestore leggibile dalla classe.
