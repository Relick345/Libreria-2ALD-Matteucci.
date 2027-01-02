import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { isProroga, isRestituzione } from '../lib/utils';
import { toast } from 'sonner';
import { LibraryContext } from '../hooks/useLibrary';

/**
 * Modalita' DEMO per anteprima locale: attiva solo con ?demo=1 nell'URL.
 * Questo provider usa solo dati finti in memoria e non scrive nulla su
 * Firebase. ONESTA': non e' isolamento totale dal bundle — App importa
 * comunque il LibraryProvider vero (e quindi l'SDK Firebase, che si
 * inizializza a import) e le copertine demo arrivano da
 * covers.openlibrary.org. Il provider demo in se' e' caricato lazy
 * (vedi App.jsx), quindi i dati finti non pesano sul chunk principale.
 * Di default (senza ?demo=1) l'app usa il LibraryProvider vero.
 */

const DAY = 86_400_000;
// Tutte le date demo sono relative a oggi (mai date fisse nel futuro/passato):
// scadenze, recensioni e richieste si ricalcolano a ogni caricamento.
const now0 = Date.now();
const cover = (isbn) => `https://covers.openlibrary.org/b/isbn/${isbn}-L.jpg`;

// ?demo=1&ruolo=admin|god mostra i pannelli riservati, sempre con dati finti.
const DEMO_ROLE = new URLSearchParams(window.location.search).get('ruolo');

const DEMO_USERS = [
  { id: 'demo-riccardo', nome: 'Riccardo', email: 'riccardo@demo.local', ruolo: 'utente', badge: 'Lettore seriale', libri_letti: ['b3', 'b7', 'b10'], avatar: null },
  { id: 'demo-giulia', nome: 'Giulia', email: 'giulia@demo.local', ruolo: 'utente', badge: null, libri_letti: ['b1', 'b2', 'b5', 'b8', 'b11'], avatar: null },
  { id: 'demo-tommy', nome: 'Tommy', email: 'tommy@demo.local', ruolo: 'utente', badge: null, libri_letti: ['b4', 'b6', 'b9'], avatar: null },
  { id: 'demo-damiano', nome: 'Damiano', email: 'damiano@demo.local', ruolo: 'utente', badge: null, libri_letti: ['b2', 'b12'], avatar: null },
  { id: 'demo-sara', nome: 'Sara', email: 'sara@demo.local', ruolo: 'utente', badge: 'Critica ufficiale', libri_letti: ['b1', 'b3', 'b6', 'b7', 'b10', 'b12'], avatar: null },
  { id: 'demo-mattia', nome: 'Mattia', email: 'mattia@demo.local', ruolo: 'utente', badge: null, libri_letti: ['b5'], avatar: null },
  { id: 'demo-alessandro', nome: 'Alessandro Maria Santoro', email: 'alessandro@demo.local', ruolo: 'utente', badge: null, libri_letti: ['b9'], avatar: null },
];

const DEMO_BOOKS = [
  { id: 'b1', titolo: '1984', autore: 'George Orwell', genere: 'Distopia', data_pubblicazione: '1949', copertina: cover('9780451524935'), trama: 'Winston Smith vive in un mondo dove il Grande Fratello osserva ogni gesto e la verità viene riscritta ogni giorno.', stato: 'disponibile', caricato_da: 'Giulia', caricato_da_uid: 'demo-giulia', data_aggiunta: now0 - 40 * DAY },
  { id: 'b2', titolo: "Harry Potter e la pietra filosofale", autore: 'J.K. Rowling', genere: 'Fantasy', data_pubblicazione: '1997', copertina: cover('9780747532699'), trama: 'Un ragazzo scopre di essere un mago e inizia la scuola a Hogwarts, tra incantesimi, amicizie e un segreto da proteggere.', stato: 'noleggiato', noleggiato_da: 'Tommy', noleggiato_da_uid: 'demo-tommy', scadenza: now0 + 9 * DAY, caricato_da: 'Sara', caricato_da_uid: 'demo-sara', data_aggiunta: now0 - 38 * DAY },
  { id: 'b3', titolo: 'Il piccolo principe', autore: 'Antoine de Saint-Exupéry', genere: 'Favola', data_pubblicazione: '1943', copertina: cover('9780156012195'), trama: 'Un pilota incontra nel deserto un piccolo principe arrivato da un altro pianeta: una favola sull’amicizia e sul guardare col cuore.', stato: 'disponibile', caricato_da: 'Riccardo', caricato_da_uid: 'demo-riccardo', data_aggiunta: now0 - 35 * DAY },
  { id: 'b4', titolo: 'Lo Hobbit', autore: 'J.R.R. Tolkien', genere: 'Fantasy', data_pubblicazione: '1937', copertina: cover('9780547928227'), trama: 'Bilbo Baggins lascia la Contea con Gandalf e tredici nani per riconquistare un tesoro custodito dal drago Smaug.', stato: 'noleggiato', noleggiato_da: 'Riccardo', noleggiato_da_uid: 'demo-riccardo', scadenza: now0 + 2 * DAY + 5 * 3_600_000, caricato_da: 'Tommy', caricato_da_uid: 'demo-tommy', data_aggiunta: now0 - 33 * DAY },
  { id: 'b5', titolo: 'Dune', autore: 'Frank Herbert', genere: 'Fantascienza', data_pubblicazione: '1965', copertina: cover('9780441172719'), trama: 'Sul pianeta deserto Arrakis si raccoglie la spezia più preziosa dell’universo. Paul Atreides ne cambierà il destino.', stato: 'disponibile', caricato_da: 'Damiano', caricato_da_uid: 'demo-damiano', data_aggiunta: now0 - 30 * DAY },
  { id: 'b6', titolo: 'Il nome della rosa', autore: 'Umberto Eco', genere: 'Giallo', data_pubblicazione: '1980', copertina: '', trama: 'In un’abbazia medievale una serie di morti misteriose: frate Guglielmo indaga tra libri proibiti e segreti.', stato: 'noleggiato', noleggiato_da: 'Sara', noleggiato_da_uid: 'demo-sara', scadenza: now0 - 2 * DAY, caricato_da: 'Riccardo', caricato_da_uid: 'demo-riccardo', data_aggiunta: now0 - 28 * DAY },
  { id: 'b7', titolo: 'Orgoglio e pregiudizio', autore: 'Jane Austen', genere: 'Classico', data_pubblicazione: '1813', copertina: cover('9780141439518'), trama: 'Elizabeth Bennet e Mr Darcy: orgoglio, malintesi e uno dei romanzi d’amore più amati di sempre.', stato: 'disponibile', caricato_da: 'Sara', caricato_da_uid: 'demo-sara', data_aggiunta: now0 - 25 * DAY },
  { id: 'b8', titolo: 'Il grande Gatsby', autore: 'F. Scott Fitzgerald', genere: 'Classico', data_pubblicazione: '1925', copertina: cover('9780743273565'), trama: 'Feste sfarzose, sogni e illusioni nell’America degli anni Venti, raccontati da Nick Carraway.', stato: 'noleggiato', noleggiato_da: 'Riccardo', noleggiato_da_uid: 'demo-riccardo', scadenza: now0 + 16 * DAY, caricato_da: 'Mattia', caricato_da_uid: 'demo-mattia', data_aggiunta: now0 - 22 * DAY },
  { id: 'b9', titolo: 'Moby Dick', autore: 'Herman Melville', genere: 'Avventura', data_pubblicazione: '1851', copertina: cover('9780142437247'), trama: 'Il capitano Achab insegue la balena bianca in un viaggio che diventa ossessione.', stato: 'disponibile', caricato_da: 'Tommy', caricato_da_uid: 'demo-tommy', data_aggiunta: now0 - 20 * DAY },
  { id: 'b10', titolo: 'Io non ho paura', autore: 'Niccolò Ammaniti', genere: 'Romanzo', data_pubblicazione: '2001', copertina: '', trama: 'Estate 1978, un bambino scopre un segreto terribile nascosto in una buca nel grano.', stato: 'disponibile', caricato_da: 'Riccardo', caricato_da_uid: 'demo-riccardo', data_aggiunta: now0 - 15 * DAY },
  { id: 'b11', titolo: 'La solitudine dei numeri primi', autore: 'Paolo Giordano', genere: 'Romanzo', data_pubblicazione: '2008', copertina: '', trama: 'Alice e Mattia, due solitudini che si sfiorano per anni senza mai toccarsi davvero.', stato: 'noleggiato', noleggiato_da: 'Giulia', noleggiato_da_uid: 'demo-giulia', scadenza: now0 + 12 * DAY, caricato_da: 'Sara', caricato_da_uid: 'demo-sara', data_aggiunta: now0 - 12 * DAY },
  { id: 'b12', titolo: 'Se questo è un uomo', autore: 'Primo Levi', genere: 'Memoria', data_pubblicazione: '1947', copertina: '', trama: 'La testimonianza di Primo Levi sul lager di Auschwitz: un libro necessario, da leggere almeno una volta.', stato: 'disponibile', caricato_da: 'Giulia', caricato_da_uid: 'demo-giulia', data_aggiunta: now0 - 8 * DAY },
];

const DEMO_REVIEWS = [
  { id: 'r1', libroId: 'b1', uid: 'demo-sara', nomeUtente: 'Sara', voto: 5, testo: 'Fa paura perché sembra scritto ieri. Il finale mi ha lasciata senza parole.', data: now0 - 6 * DAY, upvotes: ['demo-giulia', 'demo-tommy'], downvotes: [] },
  { id: 'r2', libroId: 'b1', uid: 'demo-giulia', nomeUtente: 'Giulia', voto: 5, testo: 'Lento all’inizio, poi non riesci più a staccarti. Da leggere assolutamente.', data: now0 - 5 * DAY, upvotes: ['demo-sara'], downvotes: [] },
  { id: 'r3', libroId: 'b2', uid: 'demo-giulia', nomeUtente: 'Giulia', voto: 5, testo: 'Riletto per la terza volta, Hogwarts è sempre casa.', data: now0 - 9 * DAY, upvotes: ['demo-riccardo', 'demo-sara', 'demo-mattia'], downvotes: [] },
  { id: 'r4', libroId: 'b5', uid: 'demo-tommy', nomeUtente: 'Tommy', voto: 4, testo: 'Mondo incredibile, qualche pagina lenta ma ne vale la pena.', data: now0 - 4 * DAY, upvotes: ['demo-damiano'], downvotes: [] },
  { id: 'r5', libroId: 'b3', uid: 'demo-riccardo', nomeUtente: 'Riccardo', voto: 5, testo: 'Corto ma ti resta dentro. La volpe è il mio personaggio preferito.', data: now0 - 7 * DAY, upvotes: ['demo-giulia', 'demo-sara'], downvotes: [] },
  { id: 'r6', libroId: 'b12', uid: 'demo-sara', nomeUtente: 'Sara', voto: 5, testo: 'Duro, necessario. Lo consiglierei a tutta la classe.', data: now0 - 3 * DAY, upvotes: ['demo-giulia', 'demo-riccardo', 'demo-tommy'], downvotes: [] },
  { id: 'r7', libroId: 'b10', uid: 'demo-damiano', nomeUtente: 'Damiano', voto: 4, testo: 'Si legge in due giorni, tensione dall’inizio alla fine.', data: now0 - 2 * DAY, upvotes: ['demo-mattia'], downvotes: [] },
  { id: 'r9', libroId: 'b9', uid: 'demo-alessandro', nomeUtente: 'Alessandro Maria Santoro', voto: 4, testo: 'Lungo, ma il mare e Achab ti restano in testa per giorni.', data: now0 - 12 * 3_600_000, upvotes: ['demo-tommy'], downvotes: [] },
  { id: 'r10', libroId: 'b4', uid: 'demo-tommy', nomeUtente: 'Tommy', voto: 5, testo: 'Bilbo è uno di noi: vorrebbe solo stare a casa, poi parte lo stesso.', data: now0 - 8 * 3_600_000, upvotes: ['demo-riccardo', 'demo-giulia'], downvotes: [] },
  { id: 'r8', libroId: 'b7', uid: 'demo-giulia', nomeUtente: 'Giulia', voto: 4, testo: 'Dialoghi brillanti, Elizabeth è un mito.', data: now0 - 1 * DAY, upvotes: ['demo-sara'], downvotes: [] },
];

const DEMO_COMMENTS = [
  { id: 'c1', recensioneId: 'r1', parentId: null, uid: 'demo-tommy', nomeUtente: 'Tommy', testo: 'Confermo, il finale è devastante.', data: now0 - 5 * DAY, upvotes: ['demo-sara'], downvotes: [] },
  { id: 'c2', recensioneId: 'r3', parentId: null, uid: 'demo-riccardo', nomeUtente: 'Riccardo', testo: 'Io sono team Grifondoro per sempre.', data: now0 - 8 * DAY, upvotes: ['demo-giulia'], downvotes: [] },
];

export function DemoLibraryProvider({ children }) {
  const [books, setBooks] = useState(DEMO_BOOKS);
  const [reviews, setReviews] = useState(DEMO_REVIEWS);
  const [comments] = useState(DEMO_COMMENTS);
  const [requests, setRequests] = useState([
    { id: 'req1', tipo: 'prestito', stato: 'in_attesa', libroId: 'b5', titolo: 'Dune', richiedente: 'Riccardo', richiedente_uid: 'demo-riccardo', data: now0 - DAY },
    ...(DEMO_ROLE
      ? [
          { id: 'req2', tipo: 'nuovo_libro', stato: 'in_attesa', richiedente: 'Giulia', richiedente_uid: 'demo-giulia', data: now0 - 2 * DAY, dati: { titolo: 'Cuore', autore: 'Edmondo De Amicis', genere: 'Classico', trama: 'Un anno di scuola raccontato nel diario di Enrico.' } },
          { id: 'req3', tipo: 'prestito', stato: 'in_attesa', libroId: 'b9', titolo: DEMO_BOOKS[8].titolo, richiedente: 'Mattia', richiedente_uid: 'demo-mattia', data: now0 - 3 * DAY },
        ]
      : []),
  ]);
  const [waitlist, setWaitlist] = useState([
    { id: 'w1', tipo: 'coda', stato: 'in_coda', libroId: 'b2', titolo: DEMO_BOOKS[1].titolo, richiedente: 'Riccardo', richiedente_uid: 'demo-riccardo', data: now0 - 2 * DAY },
    { id: 'w2', tipo: 'coda', stato: 'in_coda', libroId: 'b11', titolo: DEMO_BOOKS[10].titolo, richiedente: 'Riccardo', richiedente_uid: 'demo-riccardo', data: now0 - DAY },
  ]);
  const [wishlist, setWishlist] = useState(['b5', 'b9']);
  const [now, setNow] = useState(Date.now());
  const [chaosEvent, setChaosEvent] = useState(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const user = useMemo(
    () => ({ uid: 'demo-riccardo', displayName: 'Riccardo', email: 'riccardo@demo.local', photoURL: null }),
    []
  );
  const userData = DEMO_USERS[0];
  const usersMap = useMemo(() => new Map(DEMO_USERS.map((u) => [u.id, u])), []);

  const toggleWishlist = useCallback((bookId) => {
    setWishlist((prev) => {
      const exists = prev.includes(bookId);
      toast.success(exists ? 'Rimosso dalla lista Da leggere' : 'Salvato nella lista Da leggere');
      return exists ? prev.filter((id) => id !== bookId) : [...prev, bookId];
    });
  }, []);

  const toggleWaitlist = useCallback(
    async (libroId) => {
      const book = books.find((b) => b.id === libroId);
      setWaitlist((prev) => {
        const mine = prev.find((w) => w.libroId === libroId && w.richiedente_uid === user.uid);
        if (mine) {
          toast.info(`Rimosso dalla coda per "${book?.titolo}"`);
          return prev.filter((w) => w.id !== mine.id);
        }
        toast.success(`Sei in coda per "${book?.titolo}": quando tocca a te lo vedi in cima al catalogo`);
        return [
          ...prev,
          { id: `w-${Date.now()}`, tipo: 'coda', stato: 'in_coda', libroId, titolo: book?.titolo, richiedente: 'Riccardo', richiedente_uid: user.uid, data: Date.now() },
        ];
      });
    },
    [books, user.uid]
  );

  const richiediPrestito = useCallback(
    async (libroId) => {
      const book = books.find((b) => b.id === libroId);
      setRequests((prev) => [
        ...prev,
        { id: `req-${Date.now()}`, tipo: 'prestito', stato: 'in_attesa', libroId, titolo: book?.titolo, richiedente: 'Riccardo', richiedente_uid: user.uid, data: Date.now() },
      ]);
      toast.success(`Richiesta inviata per "${book?.titolo}" (demo)`);
    },
    [books, user.uid]
  );

  // Proroga in demo: stessa forma della richiesta vera (tipo 'proroga'),
  // salvata solo in memoria: il pulsante in Prestiti si disabilita subito.
  const richiediProroga = useCallback(
    async (libroId, giorni = 14) => {
      const book = books.find((b) => b.id === libroId);
      let giaChiesta = false;
      setRequests((prev) => {
        giaChiesta = prev.some(
          (r) => isProroga(r) && r.libroId === libroId && r.richiedente_uid === user.uid && r.stato === 'in_attesa'
        );
        if (giaChiesta) return prev;
        return [
          ...prev,
          {
            id: `req-proroga-${Date.now()}`,
            tipo: 'proroga',
            stato: 'in_attesa',
            libroId,
            titolo: book?.titolo,
            richiedente: 'Riccardo',
            richiedente_uid: user.uid,
            scadenza_attuale: book?.scadenza || null,
            giorni_richiesti: giorni,
            data: Date.now(),
          },
        ];
      });
      toast.success(
        giaChiesta
          ? 'Hai già una proroga in attesa per questo libro (demo)'
          : `Proroga richiesta per «${book?.titolo}» (demo): decide l’amministratore`
      );
    },
    [books, user.uid]
  );

  const richiediRestituzione = async (libroId) => {
    const book = books.find((b) => b.id === libroId);
    setRequests((prev) => [
      ...prev.filter((r) => !(r.libroId === libroId && r.tipo === 'proroga' && r.richiedente_uid === user.uid)),
      { id: `req-reso-${Date.now()}`, tipo: 'proroga', restituzione: true, stato: 'in_attesa', libroId, titolo: book?.titolo, richiedente: 'Riccardo', richiedente_uid: user.uid, data: Date.now() },
    ]);
    toast.success("Segnato: appena l'admin conferma, il libro torna libero (demo)");
  };

  const chiudiRichiesta = async (reqId) => {
    setRequests((prev) => prev.filter((x) => x.id !== reqId));
    toast.success('Richiesta gestita (demo)');
  };

  const demoNoop = useCallback(async () => {
    toast.info('Modalità demo: azione non eseguita sui dati veri');
  }, []);

  const value = {
    authReady: true,
    user,
    userData,
    isLoaded: true,
    dataError: null,
    myRequests: [...requests, ...waitlist].filter((r) => r.richiedente_uid === user.uid),
    isAdmin: DEMO_ROLE === 'admin' || DEMO_ROLE === 'god',
    isGod: DEMO_ROLE === 'god',
    books,
    requests,
    waitlist,
    users: DEMO_USERS,
    usersMap,
    reviews,
    comments,
    allarmi: [],
    serverState: { attivo: true, last_force_reload: null },
    bannedDevices: [],
    serverBlockReason: null,
    isDeviceBanned: false,
    wishlist,
    toggleWishlist,
    isOffline: false,
    now,
    chaosEvent,
    setChaosEvent,
    touchActive: () => {},
    isDemo: true,
    login: demoNoop,
    register: demoNoop,
    loginWithGoogle: demoNoop,
    linkGoogleAccount: demoNoop,
    resetPassword: demoNoop,
    openPasswordSetup: demoNoop,
    correggiEmailProfilo: demoNoop,
    logout: demoNoop,
    saveProfile: demoNoop,
    richiediPrestito,
    richiediProroga,
    richiediRestituzione,
    annullaRichiesta: async (reqId) => {
      setRequests((prev) => prev.filter((r) => r.id !== reqId));
      setWaitlist((prev) => prev.filter((r) => r.id !== reqId));
      toast.info('Richiesta annullata (demo)');
    },
    toggleWaitlist,
    inviaProposta: demoNoop,
    inviaRecensione: async (payload) => {
      setReviews((prev) => [
        { id: `r-${Date.now()}`, uid: user.uid, nomeUtente: 'Riccardo', data: Date.now(), upvotes: [], downvotes: [], ...payload },
        ...prev,
      ]);
      toast.success('Recensione pubblicata (demo)');
    },
    eliminaRecensione: demoNoop,
    inviaCommento: demoNoop,
    eliminaCommento: demoNoop,
    vota: demoNoop,
    approvaProposta: chiudiRichiesta,
    approvaPrestito: async (reqId, giorni) => {
      const req = requests.find((x) => x.id === reqId);
      setBooks((prev) =>
        prev.map((b) =>
          b.id === req?.libroId
            ? { ...b, stato: 'noleggiato', noleggiato_da: req.richiedente, noleggiato_da_uid: req.richiedente_uid, scadenza: Date.now() + giorni * DAY }
            : b
        )
      );
      await chiudiRichiesta(reqId);
    },
    rifiutaRichiesta: chiudiRichiesta,
    confermaRestituzione: async (reqId) => {
      const req = requests.find((x) => x.id === reqId);
      setBooks((prev) =>
        prev.map((b) =>
          b.id === req?.libroId ? { ...b, stato: 'disponibile', noleggiato_da: null, noleggiato_da_uid: null, scadenza: null } : b
        )
      );
      await chiudiRichiesta(reqId);
    },
    restituisciLibro: async (libroId) => {
      setRequests((prev) => prev.filter((r) => !(isRestituzione(r) && r.libroId === libroId)));
      setBooks((prev) =>
        prev.map((b) =>
          b.id === libroId ? { ...b, stato: 'disponibile', noleggiato_da: null, noleggiato_da_uid: null, scadenza: null } : b
        )
      );
      toast.success('Libro restituito (demo)');
    },
    prolungaPrestito: demoNoop,
    salvaModificaLibro: demoNoop,
    eliminaLibro: demoNoop,
    modificaUtente: demoNoop,
    eliminaUtente: demoNoop,
    cambiaRuoloUtente: demoNoop,
    assegnaBadge: demoNoop,
    banDispositivo: demoNoop,
    pulisciAllarmi: demoNoop,
    toggleServer: demoNoop,
    chiudiAltreVersioni: demoNoop,
    invocaPotere: demoNoop,
    voceDiDio: demoNoop,
    miracoloApprovazione: demoNoop,
    amnistiaGenerale: demoNoop,
    apocalisse: demoNoop,
  };

  return (
    <LibraryContext.Provider value={value}>
      <div
        role="status"
        className="demo-badge fixed z-[90] rounded-full bg-[var(--brand-fill)] text-white font-bold shadow-lg pointer-events-none" title="Anteprima demo con dati finti"
      >
        DEMO
      </div>
      {children}
    </LibraryContext.Provider>
  );
}
