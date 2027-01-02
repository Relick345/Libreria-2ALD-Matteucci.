# Design system — Libreria 2ALD

L'app si usa quasi solo dal telefono: si progetta a 360px e si allarga dopo.

## Regole

| Tema | Regola |
| --- | --- |
| Testo | Minimo 11px. `text-micro` (11px) per badge e contatori, `text-caption` (12px) per il testo secondario, poi la scala Tailwind da `text-sm` in su. Niente `text-[Npx]` sotto i 13px. |
| Campi | 16px e 48px di altezza sul telefono (sotto i 16px l'iPhone ingrandisce la pagina). Classe `field-input`. Su ogni campo `inputMode` ed `enterKeyHint` adatti. |
| Tocco | Almeno 44px. Se il pulsante deve restare piccolo da vedere, `tap-area` allarga solo la zona sensibile (non insieme a `truncate`, che la ritaglia). |
| Colori | Solo variabili CSS (`--brand`, `--ok-soft`, `--ink-secondary`…): gli hex a mano non seguono tema scuro e accento. Eccezioni: dorsi dei libri e timbro. |
| Testo bianco | Solo su `--brand-fill` (o `btn-brand`), mai su `--brand`: con gli accenti chiari non si legge. Testo nel colore dell'app: `--brand-soft-text`. Contrasto minimo 4,5:1. |
| Tabelle | Sul telefono diventano schede: classe `admin-table`, pulsanti in `admin-actions` con etichetta visibile. Niente scorrimento di lato per arrivare a un pulsante. |
| Raggi | `rounded-xl` campi e pulsanti, `rounded-2xl` riquadri, `rounded-full` chip. Le schede dal basso usano 28px. |
| Barre | L'header si ritira scorrendo in giu' (`html[data-compact]`). Nessun pulsante fluttuante sopra il contenuto: per tornare in cima si ritocca la sezione attiva. |
| Finestre | Il tasto Indietro le chiude: `useBackToClose`. Le foto si scelgono sempre con `PhotoPicker`, mai con il campo file del browser. |

## Movimento

Si muove il libro, non la pagina. Ogni animazione risponde a un gesto e mostra che cosa e' cambiato.

| Gesto | Movimento | Dove |
| --- | --- | --- |
| Apri un libro | La copertina vola nella scheda | `Book3D`, `coverFlight.js` |
| Scorri nella scheda | Il libro esce, il vicino prende il posto | `BookDetailSheet` (`goTo`) |
| Salva o richiedi | Il libro salta nello zaino della dock | `flyToBackpack` |
| Scansiona un codice | Il libro cade nell'anteprima | `ProponiView` |
| Invia la proposta | Il libro salta nello zaino | `flyToBackpack` |
| Richiedi | Timbro sulla copertina | `LoanStamp` |
| Gestisci una richiesta (admin) | Timbro, poi la scheda esce di lato | `RequestCard` |
| Dichiari un libro restituito | Timbro "Reso" sulla copertina | `LoanStamp`, `.returned-stamp` |
| Segna un libro restituito | Il libro torna sullo scaffale della dock | `flyToShelf` |
| Confermi l'email | Timbro "Confermata" sulla tessera lettore | `EmailScreens` |
| Scorri i più amati | I libri seguono il dito, uno per gesto | `ShelfHero` |
| Cambi ordine | Menu dell'app, mai quello del browser | `SortMenu` |
| Consigliami | Lo scaffale scorre e si ferma | `BookRoulette` |
| Inclina il telefono | Il libro 3D lo segue (Android) | `Book3D` |

Solo `transform` e `opacity`. Con "riduci movimento" voli e corse spariscono e la funzione resta.

## Ancora da sistemare

- Circa 190 colori hex scritti nei componenti, i piu' in `OlimpoView` e `ChaosEngine`.
- `src/index.css` e' cresciuto a strati ("giri"): piu' regole per la stessa classe, vince l'ultima.
