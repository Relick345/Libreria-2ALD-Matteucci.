import React from 'react';
import { motion } from 'motion/react';
import {
  Backpack,
  Heart,
  CheckCircle2,
  Clock,
  AlertTriangle,
  PenSquare,
  Pencil,
  Upload,
} from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary';
import { DAY_MS, formatShortDate, isScaduto, tempoRimanente, toMillis } from '../lib/utils';
import { BookAuraStage, BookCover } from './BookCover';

export function PrestitiView({ onSelectBook, onOpenReview, onOpenEditBook, onGoCatalog }) {
  const {
    user,
    userData,
    isAdmin,
    books,
    requests,
    reviews,
    wishlist,
    toggleWishlist,
    now,
  } = useLibrary();

  const inPrestito = books.filter((b) => b.noleggiato_da_uid === user?.uid);
  const myPendingRequests = requests.filter((r) => r.richiedente_uid === user?.uid);
  const savedBooks = books.filter((b) => wishlist.includes(b.id));
  const readBookIds = userData.libri_letti || [];
  const readBooks = books.filter((b) => readBookIds.includes(b.id));
  const reviewedBookIds = new Set(reviews.filter((r) => r.uid === user?.uid).map((r) => r.libroId));
  const mieiCaricati = books.filter((b) => b.caricato_da_uid === user?.uid);

  const hasAnything =
    inPrestito.length > 0 ||
    myPendingRequests.length > 0 ||
    savedBooks.length > 0 ||
    readBooks.length > 0 ||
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
          className="mt-5 px-5 py-2.5 rounded-xl btn-brand text-sm font-semibold"
        >
          Esplora il catalogo
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 sm:space-y-8">
      <div>
        <h1 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
          I Miei Libri
        </h1>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
          Prestiti attivi, richieste in attesa, lista da leggere e storico
        </p>
      </div>

      {inPrestito.length > 0 && (
        <section className="space-y-2.5 sm:space-y-3.5">
          <h2 className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)] flex items-center gap-2">
            <Clock size={16} strokeWidth={1.75} className="text-[var(--brand-soft-text)]" />
            <span>In lettura ({inPrestito.length})</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            {inPrestito.map((b) => {
              const scaduto = isScaduto(b.scadenza, now);
              const remainingMs = Math.max(0, toMillis(b.scadenza) - now);
              const remainingDays = remainingMs / DAY_MS;
              const progressRatio = scaduto ? 1 : Math.min(1, Math.max(0.05, remainingDays / 45));
              const urgent = !scaduto && remainingDays <= 5;
              return (
                <div
                  key={b.id}
                  onClick={() => onSelectBook(b.id)}
                  className={`surface-card-interactive p-3 sm:p-4 flex flex-col gap-2.5 sm:gap-3.5 cursor-pointer group ${
                    scaduto ? 'ring-1 ring-[var(--danger)]/50' : ''
                  }`}
                >
                  <div className="flex gap-2.5 sm:gap-3.5 items-center">
                    <BookAuraStage
                      src={b.copertina}
                      title={b.titolo}
                      author={b.autore}
                      className="w-15 h-22 sm:w-20 sm:h-28 rounded-xl sm:rounded-2xl shrink-0"
                      coverClassName="w-12 sm:w-15 aspect-[2/3] rounded-md sm:rounded-lg"
                    />
                    <div className="min-w-0 flex-1">
                      <h3
                        title={b.titolo}
                        className="font-display text-sm sm:text-base font-bold text-[var(--ink-primary)] leading-snug line-clamp-2 md:line-clamp-3"
                      >
                        {b.titolo}
                      </h3>
                      <p
                        title={b.autore}
                        className="text-[11px] sm:text-xs font-medium text-[var(--ink-secondary)] mt-0.5 truncate md:whitespace-normal md:line-clamp-2"
                      >
                        {b.autore}
                      </p>
                      <p className="text-[10.5px] sm:text-[11px] text-[var(--ink-muted)] mt-1.5 sm:mt-2 tabular-nums">
                        Scadenza: {formatShortDate(b.scadenza)}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`rounded-xl sm:rounded-2xl px-3 py-2 sm:px-3.5 sm:py-2.5 space-y-1.5 sm:space-y-2 ${
                      scaduto
                        ? 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] sm:text-xs font-semibold inline-flex items-center gap-1.5">
                        {scaduto ? (
                          <>
                            <AlertTriangle size={13} strokeWidth={2} />
                            Prestito scaduto
                          </>
                        ) : (
                          'Tempo rimanente'
                        )}
                      </span>
                      <span className="text-xs sm:text-sm font-extrabold tabular-nums">
                        {tempoRimanente(b.scadenza, now)}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--bg-card-solid)] overflow-hidden">
                      <motion.div
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: progressRatio }}
                        transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
                        style={{
                          transformOrigin: 'left',
                          backgroundColor: scaduto
                            ? 'var(--danger)'
                            : urgent
                            ? 'var(--warn)'
                            : 'var(--brand)',
                        }}
                        className="w-full h-full rounded-full"
                      />
                    </div>
                  </div>
                </div>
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
                    className={`inline-block px-2 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-bold uppercase mb-1 ${
                      r.tipo === 'nuovo_libro'
                        ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                        : 'bg-[var(--warn-soft)] text-[var(--warn-text)]'
                    }`}
                  >
                    {r.tipo === 'nuovo_libro' ? 'Proposta libro' : 'Richiesta prestito'}
                  </span>
                  <p
                    title={r.tipo === 'nuovo_libro' ? r.dati?.titolo : r.titolo}
                    className="font-bold text-xs sm:text-sm text-[var(--ink-primary)] truncate md:whitespace-normal md:line-clamp-2"
                  >
                    {r.tipo === 'nuovo_libro' ? r.dati?.titolo : r.titolo}
                  </p>
                </div>
                <span className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-secondary)] text-[11px] sm:text-xs font-semibold shrink-0">
                  In revisione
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
                  compact
                  className="w-11 sm:w-12 aspect-[2/3] rounded-lg shrink-0"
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
                    className="text-[11px] sm:text-xs text-[var(--ink-secondary)] truncate md:whitespace-normal md:line-clamp-1"
                  >
                    {b.autore}
                  </p>
                  <span
                    className={`inline-block mt-0.5 sm:mt-1 text-[10.5px] sm:text-[11px] font-bold ${
                      b.stato === 'disponibile' ? 'text-[var(--ok-text)]' : 'text-[var(--warn-text)]'
                    }`}
                  >
                    {b.stato === 'disponibile' ? 'Disponibile' : 'In prestito'}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Rimuovi dai salvati"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleWishlist(b.id);
                  }}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[var(--danger-soft)] text-[#E11D48] flex items-center justify-center shrink-0 btn-press"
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
                      compact
                      className="w-11 sm:w-12 aspect-[2/3] rounded-lg"
                    />
                  </button>
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      title={b.titolo}
                      onClick={() => onSelectBook(b.id)}
                      className="text-left font-display font-bold text-xs sm:text-sm text-[var(--ink-primary)] hover:text-[var(--brand-soft-text)] truncate md:whitespace-normal md:line-clamp-2 block w-full"
                    >
                      {b.titolo}
                    </button>
                    <p
                      title={b.autore}
                      className="text-[11px] sm:text-xs text-[var(--ink-secondary)] truncate md:whitespace-normal md:line-clamp-1"
                    >
                      {b.autore}
                    </p>
                  </div>
                  {!reviewed ? (
                    <button
                      type="button"
                      onClick={() => onOpenReview(b.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl bg-[var(--warn-soft)] text-[var(--warn-text)] text-[11px] sm:text-xs font-bold shrink-0 btn-press"
                    >
                      <PenSquare size={12} />
                      Vota
                    </button>
                  ) : (
                    <span className="text-[10.5px] sm:text-[11px] font-semibold text-[var(--ok-text)] shrink-0">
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
                        compact
                        className="w-12 sm:w-14 aspect-[2/3] rounded-lg sm:rounded-xl"
                      />
                    </button>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        title={b.titolo}
                        onClick={() => onSelectBook(b.id)}
                        className="font-display font-bold text-xs sm:text-sm text-[var(--ink-primary)] hover:text-[var(--brand-soft-text)] text-left line-clamp-2 md:line-clamp-3"
                      >
                        {b.titolo}
                      </button>
                      <p
                        title={b.autore}
                        className="text-[11px] sm:text-xs text-[var(--ink-secondary)] truncate md:whitespace-normal md:line-clamp-2 mt-0.5"
                      >
                        {b.autore}
                      </p>
                      <span
                        className={`inline-block mt-1.5 sm:mt-2 px-2 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-bold uppercase ${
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
                          ? `Scaduto (${tempoRimanente(b.scadenza, now)})`
                          : 'In prestito'}
                      </span>
                    </div>
                  </div>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onOpenEditBook(b.id)}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-primary)] text-xs font-semibold btn-press"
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
}
