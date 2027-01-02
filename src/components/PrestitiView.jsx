import React, { memo, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Backpack,
  Heart,
  CheckCircle2,
  Clock,
  AlertTriangle,
  PenSquare,
  Pencil,
  Upload,
  ListChecks,
  CalendarPlus,
  ChevronDown,
  BookOpen,
  Bookmark,
  BookCheck,
  Star,
  CalendarClock,
  AlarmClock,
  Send,
  Undo2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../hooks/useLibrary';
import { DAY_MS, formatShortDate, giorniAllaScadenza, isProroga, isRestituzione, isScaduto, restituzioneInAttesa, scadenzaLabel, toMillis, waitlistPosition } from '../lib/utils';
import { sendReminder } from '../lib/remind';
import { downloadLoanIcs, googleCalendarUrl } from '../lib/calendar';
import { BookAuraStage, BookCover } from './BookCover';
import { LoanStamp } from './Book3D';
import { AnimatedNumber } from './AnimatedNumber';

const plural = (n, singolare, plurale) => (n === 1 ? singolare : plurale);

const GIORNI_PROROGA = 14;

/** Promemoria vero: la scadenza finisce nel calendario di chi ha il libro. */
function CalendarReminder({ book }) {
  const [open, setOpen] = useState(false);
  const option =
    'min-h-[44px] px-3 rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-primary)] text-xs font-semibold inline-flex items-center justify-center text-center btn-press';
  return (
    <div onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 rounded-xl text-xs sm:text-sm font-semibold text-[var(--ink-secondary)] btn-press"
      >
        <CalendarPlus size={15} strokeWidth={2} aria-hidden="true" />
        Segna la scadenza in calendario
        <ChevronDown
          size={14}
          strokeWidth={2}
          aria-hidden="true"
          className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
            className="overflow-hidden"
          >
            <div className="grid grid-cols-2 gap-2 pt-1">
              <a href={googleCalendarUrl(book)} target="_blank" rel="noopener noreferrer" className={option}>
                Google Calendar
              </a>
              <button type="button" onClick={() => downloadLoanIcs(book)} className={option}>
                Apple o Outlook
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export const PrestitiView = memo(function PrestitiView({ onSelectBook, onOpenReview, onOpenEditBook, onGoCatalog }) {
  const {
    user,
    userData,
    isAdmin,
    books,
    requests,
    reviews,
    wishlist,
    toggleWishlist,
    waitlist,
    myRequests,
    now,
    richiediProroga,
    richiediRestituzione,
    annullaRichiesta,
    toggleWaitlist,
  } = useLibrary();
  const reduceMotion = useReducedMotion();
  const [prorogaInInvio, setProrogaInInvio] = useState(null);
  const [resoInInvio, setResoInInvio] = useState(null);
  // Il timbro cade solo su chi ha appena premuto, non a ogni visita.
  const [appenaResi, setAppenaResi] = useState(() => new Set());
  const [prorogheInviate, setProrogheInviate] = useState(() => new Set());

  const inPrestito = books.filter((b) => b.noleggiato_da_uid === user?.uid);
  const myPendingRequests = requests.filter((r) => r.richiedente_uid === user?.uid);
  const savedBooks = books.filter((b) => wishlist.includes(b.id));
  const readBookIds = userData.libri_letti || [];
  const readBooks = books.filter((b) => readBookIds.includes(b.id));
  const reviewedBookIds = new Set(reviews.filter((r) => r.uid === user?.uid).map((r) => r.libroId));
  const mieiCaricati = books.filter((b) => b.caricato_da_uid === user?.uid);
  const myWaitlist = (Array.isArray(waitlist) ? waitlist : []).filter(
    (w) => w.richiedente_uid === user?.uid
  );
  const waitlistBooks = myWaitlist
    .map((w) => books.find((b) => b.id === w.libroId))
    .filter(Boolean);
  const myReviewsCount = reviews.filter((r) => r.uid === user?.uid).length;
  const esitiRecenti = (Array.isArray(myRequests) ? myRequests : [])
    .filter((r) => r.stato === 'approvato' || r.stato === 'rifiutato')
    .slice(0, 5);

  const prorogaGiaChiesta = (libroId) =>
    prorogheInviate.has(libroId) ||
    requests.some(
      (r) =>
        isProroga(r) &&
        r.libroId === libroId &&
        r.richiedente_uid === user?.uid &&
        r.stato === 'in_attesa'
    );

  const handleChiediProroga = async (book) => {
    if (!book || prorogaGiaChiesta(book.id) || prorogaInInvio === book.id) return;
    setProrogaInInvio(book.id);
    try {
      // ID deterministico + guardie in useLibrary (demo: solo memoria).
      await richiediProroga(book.id, GIORNI_PROROGA);
      setProrogheInviate((prev) => new Set(prev).add(book.id));
    } catch (err) {
      toast.error(err.message || "Errore durante l'invio della richiesta di proroga. Riprova.");
    } finally {
      setProrogaInInvio(null);
    }
  };

  const handleReso = async (book) => {
    if (resoInInvio) return;
    setResoInInvio(book.id);
    try {
      await richiediRestituzione(book.id);
      setAppenaResi((prev) => new Set(prev).add(book.id));
      // La proroga in attesa decade: se la restituzione viene annullata si puo' richiedere.
      setProrogheInviate((prev) => {
        const next = new Set(prev);
        next.delete(book.id);
        return next;
      });
    } catch (err) {
      toast.error(err.message || 'Non sono riuscito a segnarlo. Riprova.');
    } finally {
      setResoInInvio(null);
    }
  };

  const handleAnnulla = async (reqId) => {
    try {
      await annullaRichiesta(reqId);
    } catch (err) {
      toast.error(err.message || 'Impossibile annullare la richiesta.');
    }
  };

  const scadenzeUrgenti = inPrestito.filter((b) => {
    const g = giorniAllaScadenza(b.scadenza, now);
    return g !== null && g <= 3 && !restituzioneInAttesa(requests, b);
  }).length;

  const hasAnything =
    inPrestito.length > 0 ||
    myPendingRequests.length > 0 ||
    savedBooks.length > 0 ||
    waitlistBooks.length > 0 ||
    readBooks.length > 0 ||
    esitiRecenti.length > 0 ||
    mieiCaricati.length > 0;

  if (!hasAnything) {
    return (
      <div className="surface-card p-10 sm:p-14 text-center max-w-lg mx-auto">
        <div className="w-12 h-12 rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-soft-text)] flex items-center justify-center mx-auto mb-4">
          <Backpack size={24} strokeWidth={1.75} />
        </div>
        <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">Il tuo scaffale è vuoto</h2>
        <p className="mt-1.5 text-sm text-[var(--ink-secondary)] text-pretty">
          Richiedi un libro in prestito oppure salva con il cuore quelli che vuoi leggere prossimamente.
        </p>
        <button
          type="button"
          onClick={onGoCatalog}
          className="mt-5 px-5 min-h-[48px] py-3 rounded-2xl btn-brand text-sm font-semibold"
        >
          Esplora il catalogo
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
          I miei libri
        </h1>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
          Prestiti attivi, richieste in attesa, lista da leggere e storico
        </p>
      </div>

      {/* KPI: numero grande, etichetta leggibile, icona sensata, dettaglio utile */}
      <div className="grid grid-cols-4 gap-2 sm:gap-3" role="list" aria-label="Riepilogo personale">
        {[
          {
            label: 'In lettura',
            value: inPrestito.length,
            icon: BookOpen,
            detail: 'prestiti attivi',
          },
          {
            label: 'Da leggere',
            value: savedBooks.length,
            icon: Bookmark,
            detail: savedBooks.length === 1 ? 'libro salvato' : 'libri salvati',
          },
          {
            label: 'Letti',
            value: readBooks.length,
            icon: BookCheck,
            detail: readBooks.length === 1 ? 'libro finito' : 'libri finiti',
          },
          {
            label: 'Recensioni',
            value: myReviewsCount,
            icon: Star,
            detail: myReviewsCount === 1 ? 'scritta da te' : 'scritte da te',
          },
        ].map(({ label, value, icon: Icon, detail, detailClass = '' }, i) => (
          <motion.div
            key={label}
            role="listitem"
            aria-label={`${label}: ${value}`}
            initial={reduceMotion ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduceMotion ? 0 : i * 0.06, duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
            className="kpi-card px-1 py-2.5 sm:px-4 sm:py-4 text-center min-w-0"
          >
            <span aria-hidden="true" className="hidden sm:flex mx-auto mb-1.5 w-8 h-8 rounded-full bg-[var(--brand-soft)] items-center justify-center">
              <Icon size={16} strokeWidth={2} className="text-[var(--brand-soft-text)]" />
            </span>
            <p className="font-display text-[22px] sm:text-[32px] font-extrabold text-[var(--ink-primary)] leading-none tabular-nums">
              <AnimatedNumber value={value} />
            </p>
            <p className="mt-1 text-caption sm:text-xs font-bold text-[var(--ink-primary)] leading-tight">{label}</p>
            <p className={`hidden sm:block text-caption leading-tight truncate ${detailClass || 'text-[var(--ink-muted)]'}`}>
              {detail}
            </p>
          </motion.div>
        ))}
      </div>

      {inPrestito.length > 0 && (
        <section aria-label="Libri in lettura" className="space-y-2.5 sm:space-y-3.5">
          <h2 className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)] flex items-center gap-2">
            <Clock size={16} strokeWidth={1.75} className="text-[var(--brand-soft-text)]" aria-hidden="true" />
            <span>In lettura ({inPrestito.length})</span>
            {scadenzeUrgenti > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--warn-soft)] text-[var(--warn-text)] text-micro font-extrabold">
                <AlarmClock size={11} strokeWidth={2.2} aria-hidden="true" />
                {scadenzeUrgenti} {plural(scadenzeUrgenti, 'scade presto', 'scadono presto')}
              </span>
            )}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {inPrestito.map((b) => {
              const reso = restituzioneInAttesa(requests, b);
              const scaduto = !reso && isScaduto(b.scadenza, now);
              const giorni = giorniAllaScadenza(b.scadenza, now);
              const scadePresto = !reso && !scaduto && giorni !== null && giorni <= 3;
              const remainingDays = Math.max(0, (toMillis(b.scadenza) - now) / DAY_MS);
              const progressRatio = scaduto ? 1 : Math.min(1, Math.max(0.05, remainingDays / 45));
              const puoChiedereProroga = !reso && (scaduto || (giorni !== null && giorni <= 7));
              const prorogaChiesta = prorogaGiaChiesta(b.id);
              const prorogaInvio = prorogaInInvio === b.id;
              return (
                <motion.div
                  key={b.id}
                  initial={reduceMotion ? false : { opacity: 0, y: 14 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: '-30px' }}
                  transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                  onClick={() => onSelectBook(b.id)}
                  className={`surface-card-interactive draw-near [--near:307px] p-3 sm:p-4 flex flex-col gap-2.5 sm:gap-3.5 cursor-pointer group ${
                    scaduto
                      ? 'ring-2 ring-[var(--danger)]/60'
                      : scadePresto
                      ? 'ring-2 ring-[var(--warn)]/70'
                      : ''
                  }`}
                >
                  <div className="relative flex gap-2.5 sm:gap-3.5 items-center">
                    {reso && <LoanStamp label="Reso" fresh={appenaResi.has(b.id)} className="returned-stamp" />}
                    <BookAuraStage
                      src={b.copertina}
                      title={b.titolo}
                      author={b.autore}
                      genre={b.genere || b.categoria || ''}
                      className="w-15 h-22 sm:w-20 sm:h-28 rounded-xl sm:rounded-2xl shrink-0"
                      coverClassName="w-[52px] sm:w-15 aspect-[2/3] rounded-md sm:rounded-lg"
                    />
                    <div className="min-w-0 flex-1">
                      {scaduto && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-micro font-extrabold uppercase tracking-wide mb-1 bg-[#DC2626] text-white">
                          <AlertTriangle size={11} strokeWidth={2.4} aria-hidden="true" />
                          Scaduto
                        </span>
                      )}
                      <h3
                        title={b.titolo}
                        className="font-display text-sm sm:text-base font-bold text-[var(--ink-primary)] leading-snug line-clamp-2 md:line-clamp-3"
                      >
                        {b.titolo}
                      </h3>
                      <p
                        title={b.autore}
                        className="text-caption sm:text-xs font-medium text-[var(--ink-secondary)] mt-0.5 truncate md:whitespace-normal md:line-clamp-2"
                      >
                        {b.autore}
                      </p>
                      <p className="text-micro sm:text-caption text-[var(--ink-muted)] mt-1.5 sm:mt-2 tabular-nums">
                        Scadenza: {formatShortDate(b.scadenza)}
                      </p>
                    </div>
                  </div>

                  {!reso && <div
                    className={`rounded-xl sm:rounded-2xl px-3 py-2 sm:px-3.5 sm:py-2.5 space-y-1.5 sm:space-y-2 ${
                      scaduto
                        ? 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
                        : scadePresto
                        ? 'bg-[var(--warn-soft)] text-[var(--warn-text)]'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-caption sm:text-xs font-semibold inline-flex items-center gap-1.5">
                        {scaduto ? (
                          <>
                            <AlertTriangle size={13} strokeWidth={2} aria-hidden="true" />
                            Prestito scaduto
                          </>
                        ) : (
                          'Tempo rimanente'
                        )}
                      </span>
                      <span className="text-xs sm:text-sm font-extrabold tabular-nums text-right">
                        {scadenzaLabel(b.scadenza, now)}
                      </span>
                    </div>
                    <div
                      role="progressbar"
                      aria-label={`Tempo rimanente per ${b.titolo}: ${scadenzaLabel(b.scadenza, now)}`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(progressRatio * 100)}
                      className="h-2.5 rounded-full bg-[var(--bg-card-solid)] overflow-hidden"
                    >
                      <motion.div
                        initial={reduceMotion ? false : { scaleX: 0 }}
                        animate={{ scaleX: progressRatio }}
                        transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 160, damping: 24 }}
                        style={{
                          transformOrigin: 'left',
                          backgroundColor: scaduto
                            ? 'var(--danger)'
                            : scadePresto
                            ? 'var(--warn)'
                            : 'var(--brand)',
                        }}
                        className="w-full h-full rounded-full"
                      />
                    </div>
                  </div>}

                  {!reso && !scaduto && giorni !== null && <CalendarReminder book={b} />}

                  {puoChiedereProroga && (
                    <button
                      type="button"
                      disabled={prorogaChiesta || prorogaInvio}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleChiediProroga(b);
                      }}
                      aria-label={
                        prorogaChiesta
                          ? `Proroga già richiesta per ${b.titolo}`
                          : `Chiedi una proroga di ${GIORNI_PROROGA} giorni per ${b.titolo}`
                      }
                      className={`w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold btn-press ${
                        prorogaChiesta
                          ? 'bg-[var(--bg-subtle)] text-[var(--ink-muted)] cursor-not-allowed'
                          : scadePresto || scaduto
                          ? 'btn-brand'
                          : 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                      }`}
                    >
                      {prorogaChiesta ? (
                        <>
                          <CheckCircle2 size={15} strokeWidth={2.1} aria-hidden="true" />
                          Proroga richiesta, in attesa
                        </>
                      ) : prorogaInvio ? (
                        'Invio richiesta…'
                      ) : (
                        <>
                          <CalendarClock size={15} strokeWidth={2.1} aria-hidden="true" />
                          Chiedi proroga ({GIORNI_PROROGA} giorni)
                        </>
                      )}
                    </button>
                  )}

                  {reso ? (
                    <div onClick={(e) => e.stopPropagation()} className="cursor-default space-y-2">
                      <p role="status" className="rounded-xl bg-[var(--ok-soft)] text-[var(--ok-text)] px-3 py-2.5 text-xs sm:text-sm font-semibold text-pretty">
                        Hai detto di averlo restituito. Manca la conferma dell’admin.
                      </p>
                      <button
                        type="button"
                        onClick={() => handleAnnulla(reso.id)}
                        aria-label={`Ce l’ho ancora: ${b.titolo}`}
                        className="w-full min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold text-[var(--ink-secondary)] btn-press"
                      >
                        Ce l’ho ancora
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={resoInInvio === b.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleReso(b);
                      }}
                      aria-label={`L’ho restituito: ${b.titolo}`}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-primary)] text-xs sm:text-sm font-bold btn-press"
                    >
                      <Undo2 size={15} strokeWidth={2.1} aria-hidden="true" />
                      {resoInInvio === b.id ? 'Un attimo…' : 'L’ho restituito'}
                    </button>
                  )}
                </motion.div>
              );
            })}
          </div>
        </section>
      )}

      {myPendingRequests.length > 0 && (
        <section className="space-y-2.5 sm:space-y-3.5">
          <h2 className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)]">
            Richieste in attesa ({myPendingRequests.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
            {myPendingRequests.map((r) => (
              <div key={r.id} className="surface-card p-3 sm:p-4 flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-micro sm:text-micro font-bold uppercase mb-1 ${
                      r.tipo === 'nuovo_libro'
                        ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                        : r.tipo === 'proroga'
                        ? 'bg-[var(--ok-soft)] text-[var(--ok-text)]'
                        : 'bg-[var(--warn-soft)] text-[var(--warn-text)]'
                    }`}
                  >
                    {r.tipo === 'nuovo_libro'
                      ? 'Proposta libro'
                      : isRestituzione(r)
                      ? 'Restituzione'
                      : r.tipo === 'proroga'
                      ? `Richiesta proroga${r.giorni_richiesti ? ` · +${r.giorni_richiesti} giorni` : ''}`
                      : 'Richiesta prestito'}
                  </span>
                  <p
                    title={r.tipo === 'nuovo_libro' ? r.dati?.titolo : r.titolo}
                    className="font-bold text-xs sm:text-sm text-[var(--ink-primary)] truncate md:whitespace-normal md:line-clamp-2"
                  >
                    {r.tipo === 'nuovo_libro' ? r.dati?.titolo : r.titolo}
                  </p>
                </div>
                <span className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-secondary)] text-caption sm:text-xs font-semibold">
                    In revisione
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAnnulla(r.id)}
                    className="min-h-[44px] px-3 py-1 rounded-xl bg-[var(--danger-soft)] text-[var(--danger-text)] text-caption font-bold btn-press"
                  >
                    Annulla richiesta
                  </button>
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {waitlistBooks.length > 0 && (
        <section className="space-y-2.5 sm:space-y-3.5">
          <h2 className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)] flex items-center gap-2">
            <ListChecks size={16} strokeWidth={1.75} className="text-[var(--brand-soft-text)]" />
            <span>In coda ({waitlistBooks.length})</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
            {waitlistBooks.map((b) => {
              const posizione = waitlistPosition(waitlist, b.id, user?.uid);
              return (
              <div
                key={b.id}
                onClick={() => onSelectBook(b.id)}
                className="surface-card-interactive p-2.5 sm:p-3.5 flex items-center gap-2.5 sm:gap-3.5 cursor-pointer"
              >
                <BookCover src={b.copertina} title={b.titolo} author={b.autore} genre={b.genere || b.categoria || ''} compact className="w-12 aspect-[2/3] rounded-lg shrink-0" />
                <div className="min-w-0 flex-1">
                  <p title={b.titolo} className="font-display font-bold text-xs sm:text-sm text-[var(--ink-primary)] truncate">{b.titolo}</p>
                  <p className="text-caption sm:text-xs text-[var(--ink-muted)] tabular-nums">
                    {posizione ? `Posizione ${posizione} in coda · ` : ''}
                    {b.stato === 'disponibile'
                      ? posizione === 1
                        ? 'Tornato disponibile, tocca a te!'
                        : 'Tornato disponibile, ma c’è chi è in coda prima di te'
                      : `In prestito, ${scadenzaLabel(b.scadenza, now)}`}
                  </p>
                </div>
                <span className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className={`px-2 py-0.5 rounded-full text-micro font-bold ${b.stato === 'disponibile' && posizione === 1 ? 'bg-[var(--ok-soft)] text-[var(--ok-text)]' : 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'}`}>
                    {b.stato === 'disponibile' && posizione === 1 ? 'Libero' : `Posizione ${posizione ?? '—'}`}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleWaitlist(b.id);
                    }}
                    className="min-h-[44px] px-3 py-1 rounded-xl bg-[var(--danger-soft)] text-[var(--danger-text)] text-caption font-bold btn-press"
                  >
                    Esci dalla coda
                  </button>
                </span>
              </div>
              );
            })}
          </div>
        </section>
      )}

      {esitiRecenti.length > 0 && (
        <section className="space-y-2.5 sm:space-y-3.5">
          <h2 className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)]">
            Esiti recenti
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
            {esitiRecenti.map((r) => (
              <div key={r.id} className="surface-card p-3 sm:p-4 flex items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-full text-micro sm:text-micro font-bold uppercase mb-1 ${
                      r.stato === 'approvato'
                        ? 'bg-[var(--ok-soft)] text-[var(--ok-text)]'
                        : 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
                    }`}
                  >
                    {r.tipo === 'nuovo_libro'
                      ? 'Proposta'
                      : r.tipo === 'proroga'
                        ? isRestituzione(r)
                          ? 'Restituzione'
                          : 'Proroga'
                        : 'Prestito'}{' '}
                    {isRestituzione(r)
                      ? r.stato === 'approvato' ? 'confermata' : 'non confermata'
                      : r.stato === 'approvato' ? 'approvata' : 'rifiutata'}
                  </span>
                  <p
                    title={r.tipo === 'nuovo_libro' ? r.dati?.titolo : r.titolo}
                    className="font-bold text-xs sm:text-sm text-[var(--ink-primary)] truncate md:whitespace-normal md:line-clamp-2"
                  >
                    {r.tipo === 'nuovo_libro' ? r.dati?.titolo : r.titolo}
                  </p>
                  {r.data && (
                    <p className="text-caption text-[var(--ink-muted)] tabular-nums">
                      {formatShortDate(r.data)}
                    </p>
                  )}
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-caption font-bold shrink-0 ${
                    r.stato === 'approvato'
                      ? 'bg-[var(--ok-soft)] text-[var(--ok-text)]'
                      : 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
                  }`}
                >
                  {r.stato === 'approvato' ? 'Sì' : 'No'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {savedBooks.length > 0 && (
        <section className="space-y-2.5 sm:space-y-3.5">
          <h2 className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)] flex items-center gap-2">
            <Heart size={16} strokeWidth={1.75} className="text-[#E11D48]" />
            <span>Lista Da leggere ({savedBooks.length})</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
            {savedBooks.map((b) => (
              <div
                key={b.id}
                onClick={() => onSelectBook(b.id)}
                className="surface-card-interactive p-2.5 sm:p-3.5 flex items-center gap-2.5 sm:gap-3.5 cursor-pointer"
              >
                <BookCover
                  src={b.copertina}
                  title={b.titolo}
                  author={b.autore}
                  genre={b.genere || b.categoria || ''}
                  compact
                  className="w-12 aspect-[2/3] rounded-lg shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p
                    title={b.titolo}
                    className="font-display font-bold text-xs sm:text-sm text-[var(--ink-primary)] truncate md:whitespace-normal md:line-clamp-2"
                  >
                    {b.titolo}
                  </p>
                  <p
                    title={b.autore}
                    className="text-caption sm:text-xs text-[var(--ink-secondary)] truncate md:whitespace-normal md:line-clamp-1"
                  >
                    {b.autore}
                  </p>
                  <span
                    className={`inline-block mt-0.5 sm:mt-1 text-micro sm:text-caption font-bold ${
                      b.stato === 'disponibile' ? 'text-[var(--ok-text)]' : 'text-[var(--warn-text)]'
                    }`}
                  >
                    {b.stato === 'disponibile' ? 'Disponibile' : 'In prestito'}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label={`Rimuovi ${b.titolo} dalla lista Da leggere`}
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleWishlist(b.id);
                  }}
                  className="w-11 h-11 rounded-full bg-[var(--danger-soft)] text-[#E11D48] flex items-center justify-center shrink-0 btn-press"
                >
                  <Heart size={14} className="fill-current" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {readBooks.length > 0 && (
        <section className="space-y-2.5 sm:space-y-3.5">
          <h2 className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)] flex items-center gap-2">
            <CheckCircle2 size={16} strokeWidth={1.75} className="text-[var(--ok-text)]" />
            <span>Libri letti ({readBooks.length})</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5">
            {readBooks.map((b) => {
              const reviewed = reviewedBookIds.has(b.id);
              return (
                <div key={b.id} className="surface-card p-2.5 sm:p-3.5 flex items-center gap-2.5 sm:gap-3.5">
                  <button
                    type="button"
                    onClick={() => onSelectBook(b.id)}
                    aria-label={`Apri scheda di ${b.titolo}`}
                    className="shrink-0 btn-press"
                  >
                    <BookCover
                      src={b.copertina}
                      title={b.titolo}
                      author={b.autore}
                  genre={b.genere || b.categoria || ''}
                      compact
                      className="w-11 sm:w-12 aspect-[2/3] rounded-lg"
                    />
                  </button>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      title={b.titolo}
                      onClick={() => onSelectBook(b.id)}
                      className="py-3.5 -my-3.5 text-left font-display font-bold text-xs sm:text-sm text-[var(--ink-primary)] hover:text-[var(--brand-soft-text)] truncate md:whitespace-normal md:line-clamp-2 block w-full"
                    >
                      {b.titolo}
                    </button>
                    <p
                      title={b.autore}
                      className="text-caption sm:text-xs text-[var(--ink-secondary)] truncate md:whitespace-normal md:line-clamp-1"
                    >
                      {b.autore}
                    </p>
                  </div>
                  {!reviewed ? (
                    <button
                      type="button"
                      onClick={() => onOpenReview(b.id)}
                      className="inline-flex items-center justify-center gap-1 min-h-[44px] px-3 py-2 rounded-xl bg-[var(--warn-soft)] text-[var(--warn-text)] text-caption sm:text-xs font-bold shrink-0 btn-press"
                    >
                      <PenSquare size={12} aria-hidden="true" />
                      Recensisci
                    </button>
                  ) : (
                    <span className="text-micro sm:text-caption font-semibold text-[var(--ok-text)] shrink-0">
                      Recensito
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {mieiCaricati.length > 0 && (
        <section className="space-y-2.5 sm:space-y-3.5">
          <h2 className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)] flex items-center gap-2">
            <Upload size={16} strokeWidth={1.75} className="text-[var(--brand-soft-text)]" />
            <span>Libri che hai portato in catalogo ({mieiCaricati.length})</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {mieiCaricati.map((b) => {
              const scaduto = b.stato === 'noleggiato' && isScaduto(b.scadenza, now);
              return (
                <div key={b.id} className="surface-card p-3 sm:p-4 flex flex-col gap-2.5 sm:gap-3">
                  <div className="flex gap-2.5 sm:gap-3.5 items-start">
                    <button
                      type="button"
                      onClick={() => onSelectBook(b.id)}
                      aria-label={`Apri scheda di ${b.titolo}`}
                      className="shrink-0 btn-press"
                    >
                      <BookCover
                        src={b.copertina}
                        title={b.titolo}
                        author={b.autore}
                  genre={b.genere || b.categoria || ''}
                        compact
                        className="w-12 sm:w-14 aspect-[2/3] rounded-lg sm:rounded-xl"
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        title={b.titolo}
                        onClick={() => onSelectBook(b.id)}
                        className="py-3.5 -my-3.5 font-display font-bold text-xs sm:text-sm text-[var(--ink-primary)] hover:text-[var(--brand-soft-text)] text-left line-clamp-2 md:line-clamp-3"
                      >
                        {b.titolo}
                      </button>
                      <p
                        title={b.autore}
                        className="text-caption sm:text-xs text-[var(--ink-secondary)] truncate md:whitespace-normal md:line-clamp-2 mt-0.5"
                      >
                        {b.autore}
                      </p>
                      <span
                        className={`inline-block mt-1.5 sm:mt-2 px-2 py-0.5 rounded-full text-micro sm:text-micro font-bold uppercase ${
                          b.stato === 'disponibile'
                            ? 'bg-[var(--ok-soft)] text-[var(--ok-text)]'
                            : scaduto
                            ? 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
                            : 'bg-[var(--warn-soft)] text-[var(--warn-text)]'
                        }`}
                      >
                        {b.stato === 'disponibile'
                          ? 'Disponibile'
                          : scaduto
                          ? scadenzaLabel(b.scadenza, now)
                          : 'In prestito'}
                      </span>
                    </div>
                  </div>
                  {b.stato === 'noleggiato' && b.noleggiato_da_uid !== user?.uid && !restituzioneInAttesa(requests, b) && (
                    <button
                      type="button"
                      onClick={() => sendReminder(b, b.noleggiato_da, now)}
                      className={`w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold btn-press ${
                        scaduto
                          ? 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
                          : 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                      }`}
                    >
                      <Send size={15} strokeWidth={1.9} aria-hidden="true" />
                      Ricorda a {String(b.noleggiato_da || 'chi lo ha').split(' ')[0]}
                    </button>
                  )}
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onOpenEditBook(b.id)}
                      className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-primary)] text-xs font-semibold btn-press"
                    >
                      <Pencil size={12} strokeWidth={1.75} />
                      Modifica scheda
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
});
