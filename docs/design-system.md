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
| Premi la dock | Il vetro scivola sotto il dito e ingrandisce l'icona; correndo si tira come una goccia | `LiquidDock` |
| Apri una sezione | L'icona si anima a modo suo: il libro si sfoglia, lo zaino rimbalza, il cuore batte, il più gira | `dockBook`, `dockPack`, `dockBeat`, `dockSpin` |
| Apri la ricerca | Gli ultimi libri aperti, pronti da riprendere | `.recent-books` |
| Cambi ordine | Menu dell'app, mai quello del browser | `SortMenu` |
| Consigliami | Lo scaffale scorre e si ferma | `BookRoulette` |
| Inclina il telefono | Il libro 3D lo segue (Android) | `Book3D` |

Solo `transform` e `opacity`. Con "riduci movimento" voli e corse spariscono e la funzione resta.

## Ancora da sistemare

- Circa 190 colori hex scritti nei componenti, i piu' in `OlimpoView` e `ChaosEngine`.
- `src/index.css` e' cresciuto a strati ("giri"): piu' regole per la stessa classe, vince l'ultima.

## Fluidita' sui telefoni

Un'animazione che scatta e' come se non ci fosse. Regole:

- **Molle nella scheda grafica.** Posizione e forma del vetro usano `SpringTrack` (`src/lib/spring.js`): la molla e' campionata prima in keyframe e non dipende da React. `animate(motionValue, ...)` gira invece in JavaScript: evitarlo per cio' che si muove mentre la pagina si monta.
- **Prima il disegno, poi il lavoro.** `afterPaint` fa partire l'animazione e solo dopo costruisce la sezione nuova.
- **Solo transform e opacity.** Mai animare ombre, sfocature, larghezze: si prepara lo stato finale in uno pseudo-elemento e si sfuma quello.
- **Entrate in CSS** (`.card-enter`, `.status-pop`, `.stars-pop`) con le curve `--spring-pop` e `--spring-tap`, non un componente motion per card.
- **Si disegna cio' che si vede.** Le card fuori schermo usano `content-visibility`; oltre le prime 8 nascono a gruppi nei momenti liberi (`useGradualCount`).
- **Niente misure durante un gesto.** `getBoundingClientRect` si chiama quando il dito tocca, non a ogni movimento.
- **Card con `memo` e valori semplici**: se cambia un libro si ridisegna quello.
- **Niente sporge dallo schermo.** Un elemento che entra da destra, se sporge anche un istante, fa allargare tutta la pagina al telefono: la dock scende e risale. `main` taglia al bordo con `overflow-x: clip`.
- **Le sezioni restano costruite** (`TabStack`, con `Activity` di React). Si preparano a riposo; al tocco devono solo comparire, e ricerca, filtri e bozze restano.
- **Il dito sposta una testina.** Durante un trascinamento si muove `currentTime` di un'animazione in pausa (`SpringTrack.drag`): scrivere `style.transform` fa ricontrollare tutta la pagina a ogni fotogramma.
- **Liste lunghe:** `.draw-near` sulle card, con l'altezza tipica in `--near`.
