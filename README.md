# Libreria 2ALD

Applicazione web della biblioteca di classe **2ALD**, costruita con React, Vite, Tailwind CSS e Firebase (Authentication & Cloud Firestore), installabile come Progressive Web App su Android e iPhone.

## Funzionalità principali
- **Catalogo**: ricerca istantanea (scorciatoia `/` su desktop), filtri per stato (`Disponibili`, `In prestito`, `Scaduti`, `Da leggere`), ordinamento e copertine editoriali automatiche in caso di URL mancante.
- **I Miei Libri**: prestiti attivi con timer in tempo reale, scadenza da salvare nel calendario (Google, Apple o Outlook), richieste in attesa, lista *Da leggere* e storico libri letti. Chi ha un libro può segnare *L'ho restituito*: torna libero quando l'admin conferma. Chi ha portato un libro può ricordare la scadenza a chi lo ha, con un messaggio pronto da mandare con l'app che preferisce.
- **Consigliami**: lo scaffale scorre e si ferma su un libro disponibile che non hai ancora letto.
- **Scheda libro**: libro 3D da inclinare e aprire, si passa al libro vicino scorrendo col dito; link condivisibile, il tasto Indietro la chiude.
- **Recensioni & Social**: voti a stelle con distribuzione, commenti annidati con GIF e foto, classifica lettori.
- **Proponi un Libro**: codice a barre letto con la fotocamera (il riconoscimento avviene sul telefono), ricerca automatica da catalogo internazionale (Open Library) o inserimento manuale con anteprima copertina.
- **Admin & L'Olimpo**: approvazione richieste, gestione prestiti e utenti (anche dal telefono), promemoria per chi è in ritardo, pannello di controllo supremo.
- **PWA iOS & Android**: installabile dalla schermata Home su iPhone (*Safari → Condividi → Aggiungi alla schermata Home*) e tramite prompt nativo su Android.

## Link live
https://relick345.github.io/Libreria-2ALD-Matteucci./

## Sviluppo locale
```bash
npm install
npm run dev
```

## Build produzione
```bash
npm run build
```
