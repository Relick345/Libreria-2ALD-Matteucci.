# Email di recupero password + un solo account per email

Guida da fare **a mano in Firebase Console** (l'app non può applicare
queste impostazioni da sola). Finché non le fai, restano attivi i testi
predefiniti di Firebase: questa guida non significa che sia già tutto
impostato.

Progetto: `libreria-2ald`.

---

## 1. Un solo account per email (da fare per prima)

Serve a impedire che la stessa email crei due account diversi (uno con
Google e uno con email+password, con due profili separati in app).

1. Apri [Firebase Console](https://console.firebase.google.com/) e
   seleziona il progetto **libreria-2ald**.
2. Vai in **Authentication** (sotto "Security"/"Sicurezza" o "Build",
   a seconda della versione della console).
3. Apri la scheda **Settings** (Impostazioni).
4. Nella sezione **User account linking** (Collegamento account utente)
   scegli l'opzione che collega gli account con la stessa email, cioè
   **"Link accounts that use the same email"** / impedisci la creazione
   di più account con la stessa email.
   - NON scegliere l'opzione che crea un account separato per ogni
     metodo di accesso: è quella che genera i profili duplicati.
5. Salva.

Effetto: chi si è iscritto con email+password e poi prova Google con la
stessa email non crea un secondo account; l'app gli chiede la password
esistente e collega Google allo stesso profilo. Chi si iscrive con
Google viene invitato a impostare anche una password sullo stesso
account.

> Nota: se due accessi con la stessa email esistono già, l'app li porta
> allo stesso profilo (campo `alias_di`, vedi [sicurezza.md](sicurezza.md)).
> I profili doppi si uniscono da Admin → "Profili duplicati".
> Se con Google appare "Google non ci dice la tua email confermata",
> dopo aver salvato l'impostazione elimina in **Authentication → Users**
> solo la riga Google **senza email**: il profilo e i libri restano, e al
> prossimo accesso Google si collega all'account giusto.

---

## 2. Email "Password dimenticata?" in italiano

1. Firebase Console → progetto **libreria-2ald** → **Authentication**.
2. Apri la scheda **Templates** (Modelli).
3. Seleziona **Password reset** (Reimpostazione password) e clicca
   l'icona a matita per modificarlo.
4. Imposta i campi come sotto e salva.

### Nome mittente

```text
Reset password Libreria di classe
```

### Oggetto

```text
Reimposta la password della tua Libreria di classe
```

### Corpo del messaggio (pronto da incollare)

```text
Ciao,

abbiamo ricevuto una richiesta per reimpostare la password
dell'account %EMAIL% della Libreria di classe.

Per scegliere una nuova password apri questo link:
%LINK%

Se non hai richiesto tu il recupero, ignora questa email:
la tua password resta quella di prima.

Il link scade dopo poco tempo per sicurezza. Se è scaduto,
torna nell'app e richiedi una nuova email da "Password dimenticata?".

Buona lettura!
Libreria di classe
```

Segnaposto Firebase usati (li sostituisce Firebase prima dell'invio,
non vanno modificati):

| Segnaposto | Significato |
| --- | --- |
| `%LINK%` | Link per scegliere la nuova password (**obbligatorio** nel corpo) |
| `%EMAIL%` | Email dell'account |
| `%APP_NAME%` | Nome pubblico del progetto (facoltativo, non usato sopra) |
| `%DISPLAY_NAME%` | Nome dell'utente, se presente (facoltativo, non usato sopra: può essere vuoto) |

### Indirizzo mittente: cosa aspettarsi

- Il **nome** mittente si può cambiare come sopra.
- L'**indirizzo** resta quello predefinito di Firebase, di solito
  `noreply@libreria-2ald.firebaseapp.com`, finché non configuri un
  dominio personalizzato (Templates → "Customize domain") o un server
  SMTP tuo. Per la libreria di classe non è necessario: basta che i
  compagni sappiano che l'email arriva da "Reset password Libreria di
  classe" e controllino anche Spam/Posta indesiderata.

### Verifica finale

1. Esci dall'app, vai su **Accedi → Password dimenticata?** e invia il
   recupero alla tua email.
2. Controlla nome mittente, oggetto e testo; apri il link e imposta una
   nuova password.
3. Accedi con email + nuova password e poi anche con Google: deve
   aprirsi **lo stesso profilo** (stesso nome, stessi prestiti).

---

## 3. Se qualcuno non riceve l'email

- Controllare Spam / Posta indesiderata e cercare "Libreria di classe".
- Verificare di aver scritto l'email giusta (l'app la normalizza in
  minuscolo, ma un errore di battitura resta un errore).
- Se l'account è nato solo con Google e non ha ancora una password,
  il recupero crea la password per quello stesso account: dopo, si
  potrà accedere in entrambi i modi.
- Troppe richieste ravvicinate: Firebase blocca temporaneamente gli
  invii; aspettare qualche minuto.
