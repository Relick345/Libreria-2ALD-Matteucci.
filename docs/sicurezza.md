# Accessi e sicurezza

## Un profilo per email

- L'app si apre solo dopo aver trovato il profilo: mai "dentro e poi fuori".
- Ordine: profilo proprio, profilo a cui si è collegati, profilo con la stessa email, profilo nuovo.
- Se il profilo con la stessa email è nato da un altro accesso, `utenti/{uid di accesso}` diventa un rimando: `alias_di` = id del profilo vero. Serve l'email confermata, altrimenti chiunque potrebbe prendersi il profilo di un altro.
- `user.uid` nell'app è l'id del **profilo**; `user.authUid` quello dell'accesso.
- Il codice non elimina mai un accesso Firebase.
- Chi si iscrive con email e password vede "Conferma la tua email": il profilo nasce solo dopo il clic sul link.
- Chi era già iscritto senza aver mai confermato l'email vede "Il tuo account è già creato": controlla l'indirizzo, lo cambia se serve ("Cambia email collegata all'account": password, email nuova) e conferma. Profilo, prestiti e recensioni restano.
- L'email cambia davvero solo dopo il clic sul link arrivato al **nuovo** indirizzo (`verifyBeforeUpdateEmail`).
- Chi entra con Google ha l'email già confermata. Se non ha una password l'app gli propone di aggiungerla: obbligatoria per i nuovi, rimandabile di un giorno per chi c'era già.
- Il link dell'email passa dalla pagina di Firebase, che poi mostra "Continua" e riporta al sito (`?confermata=1`). La schermata di attesa controlla anche da sola.
- Il sito sa aprire direttamente i link (`?mode=verifyEmail&oobCode=…`, `resetPassword`): serve solo se in Authentication → Modelli si imposta l'URL di azione sul sito.
- Google toglie la password a un account con email mai confermata: l'app lo spiega e la fa rimettere.

## Regole del database

Il file è `firestore.rules`. Si pubblica a mano: Firebase Console → Firestore Database → Regole.
Prima di incollarlo sostituisci i due segnaposto in `isGod()` con le email vere. Non scriverle qui: il repository è pubblico.

Chi può fare cosa:

| | Utente | Admin | Proprietario |
|---|---|---|---|
| Proprio nome e foto | sì | sì | sì |
| Ruoli | no | no | sì |
| Recensioni e commenti | i propri, più il proprio voto | modera | tutto |
| Richieste | crea, annulla, rifà le proprie | decide | tutto |
| Libri | legge | gestisce | tutto |
| Email dei compagni | solo la propria | sì | sì |
| Accendere o spegnere il server | no | no | sì |

Chi non ha confermato l'email non legge e non scrive niente, a parte il proprio profilo.
Il proprietario vale solo con email confermata (con Google lo è sempre).
`bloccato: true` sul profilo impedisce di scrivere, anche cambiando telefono.

## Email private

Email e id del telefono stanno in `utenti_privati/{uid}`, non in `utenti`: le leggono solo il diretto interessato e gli admin. `utenti` lo legge tutta la classe.

- I profili nuovi nascono già così, nella stessa scrittura.
- Quelli vecchi li sposta l'app: ognuno il proprio quando entra, tutti gli altri quando entra un admin.
- Finché le regole nuove non sono pubblicate l'app nasconde le email, ma restano nel documento pubblico.
- Le password non le vede nessuno, nemmeno il proprietario: le conserva Firebase, cifrate.
- Email sbagliata e password persa: il proprietario corregge l'email del profilo dalla scheda dell'utente (Olimpo) e la persona si iscrive di nuovo con quella giusta. Ritrova il suo profilo.

## Letture e scritture

- "Visto di recente" si scrive al massimo ogni 5 minuti: ogni scrittura in `utenti` viene riletta da tutti i collegati.
- Richieste e coda usano un solo ascolto; il registro di sicurezza lo ascoltano solo gli admin.

## Prova in locale

`VITE_EMULATOR=1 npm run build` collega l'app agli emulatori Firebase (Auth 9099, Firestore 8088, progetto `demo-libreria`). Senza quella variabile il codice di prova non si attiva.
