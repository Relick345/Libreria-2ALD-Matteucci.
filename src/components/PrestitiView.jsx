import React from 'react';
import {
  Backpack,
  Bookmark,
  CheckCircle2,
  Clock,
  AlertTriangle,
  PenSquare,
  Pencil,
  Upload,
} from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary';
import { formatShortDate, isScaduto, tempoRimanente } from '../lib/utils';
import { BookCover } from './BookCover';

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
        <div className="w-12 h-12 rounded-2xl bg-[#E8F0F6] text-[#133B5C] flex items-center justify-center mx-auto mb-4">
          <Backpack size={24} strokeWidth={1.75} />
        </div>
        <h2 className="text-xl font-extrabold text-[#14191F]">Il tuo scaffale è vuoto</h2>
        <p className="mt-1.5 text-sm text-[#525B66] text-pretty">
          Richiedi un libro in prestito oppure salva con il segnalibro quelli che vuoi leggere prossimamente.
        </p>
        <button
          type="button"
          onClick={onGoCatalog}
          className="mt-5 px-5 py-2.5 rounded-xl bg-[#133B5C] hover:bg-[#0E2E49] text-white text-sm font-semibold btn-press"
        >
          Esplora il catalogo
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-9">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14191F]">
          I Miei Libri
        </h1>
        <p className="text-sm text-[#525B66]">
          Prestiti attivi, richieste in attesa, lista da leggere e storico
        </p>
      </div>

      {/* 1. In lettura */}
      {inPrestito.length > 0 && (
        <section className="space-y-3.5">
          <h2 className="text-lg font-bold text-[#14191F] flex items-center gap-2">
            <Clock size={18} strokeWidth={1.75} className="text-[#133B5C]" />
            <span>In lettura ({inPrestito.length})</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {inPrestito.map((b) => {
              const scaduto = isScaduto(b.scadenza, now);
              return (
                <div
                  key={b.id}
                  onClick={() => onSelectBook(b.id)}
                  className={`surface-card-interactive p-4 flex flex-col gap-4 cursor-pointer ${
                    scaduto ? 'ring-1 ring-[#C8281D]/45' : ''
                  }`}
                >
                  <div className="flex gap-3.5 items-start">
                    <BookCover
                      src={b.copertina}
                      title={b.titolo}
                      author={b.autore}
                      compact
                      className="w-16 aspect-[2/3] rounded-lg shrink-0"
                    />
                    <div className="min-w-0">
                      <h3 className="font-serif-book text-base font-bold text-[#14191F] leading-snug line-clamp-2">
                        {b.titolo}
                      </h3>
                      <p className="text-xs font-medium text-[#525B66] mt-0.5 truncate">{b.autore}</p>
                      <p className="text-[11px] text-[#7C8590] mt-2 tabular-nums">
                        Scadenza: {formatShortDate(b.scadenza)}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`rounded-xl px-3.5 py-2.5 flex items-center justify-between ${
                      scaduto ? 'bg-[#FDECEB] text-[#C8281D]' : 'bg-[#F6F7F5] text-[#14191F]'
                    }`}
                  >
                    <span className="text-xs font-semibold inline-flex items-center gap-1.5">
                      {scaduto ? (
                        <>
                          <AlertTriangle size={14} strokeWidth={2} />
                          Prestito scaduto
                        </>
                      ) : (
                        'Tempo rimanente'
                      )}
                    </span>
                    <span className="text-sm font-extrabold tabular-nums">
                      {tempoRimanente(b.scadenza, now)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Richieste in attesa */}
      {myPendingRequests.length > 0 && (
        <section className="space-y-3.5">
          <h2 className="text-lg font-bold text-[#14191F]">
            Richieste in attesa ({myPendingRequests.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {myPendingRequests.map((r) => (
              <div key={r.id} className="surface-card p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase mb-1.5 ${
                      r.tipo === 'nuovo_libro'
                        ? 'bg-[#E8F0F6] text-[#133B5C]'
                        : 'bg-[#FEF5E6] text-[#B4690E]'
                    }`}
                  >
                    {r.tipo === 'nuovo_libro' ? 'Proposta libro' : 'Richiesta prestito'}
                  </span>
                  <p className="font-bold text-sm text-[#14191F] truncate">
                    {r.tipo === 'nuovo_libro' ? r.dati?.titolo : r.titolo}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#ECEEEB] text-[#525B66] text-xs font-semibold shrink-0">
                  In revisione
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 3. Lista Da leggere */}
      {savedBooks.length > 0 && (
        <section className="space-y-3.5">
          <h2 className="text-lg font-bold text-[#14191F] flex items-center gap-2">
            <Bookmark size={18} strokeWidth={1.75} className="text-[#133B5C]" />
            <span>Lista Da leggere ({savedBooks.length})</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {savedBooks.map((b) => (
              <div
                key={b.id}
                onClick={() => onSelectBook(b.id)}
                className="surface-card-interactive p-3.5 flex items-center gap-3.5 cursor-pointer"
              >
                <BookCover
                  src={b.copertina}
                  title={b.titolo}
                  author={b.autore}
                  compact
                  className="w-12 aspect-[2/3] rounded-md shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-sm text-[#14191F] truncate">{b.titolo}</p>
                  <p className="text-xs text-[#525B66] truncate">{b.autore}</p>
                  <span
                    className={`inline-block mt-1 text-[11px] font-bold ${
                      b.stato === 'disponibile' ? 'text-[#157A57]' : 'text-[#B4690E]'
                    }`}
                  >
                    {b.stato === 'disponibile' ? 'Disponibile' : 'In prestito'}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Rimuovi segnalibro"
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleWishlist(b.id);
                  }}
                  className="w-9 h-9 rounded-xl bg-[#ECEEEB] text-[#133B5C] flex items-center justify-center shrink-0 btn-press"
                >
                  <Bookmark size={15} className="fill-current" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Storico libri letti */}
      {readBooks.length > 0 && (
        <section className="space-y-3.5">
          <h2 className="text-lg font-bold text-[#14191F] flex items-center gap-2">
            <CheckCircle2 size={18} strokeWidth={1.75} className="text-[#157A57]" />
            <span>Libri letti ({readBooks.length})</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {readBooks.map((b) => {
              const reviewed = reviewedBookIds.has(b.id);
              return (
                <div key={b.id} className="surface-card p-3.5 flex items-center gap-3.5">
                  <BookCover
                    src={b.copertina}
                    title={b.titolo}
                    author={b.autore}
                    compact
                    className="w-12 aspect-[2/3] rounded-md shrink-0 cursor-pointer"
                  />
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onSelectBook(b.id)}
                      className="text-left font-bold text-sm text-[#14191F] hover:text-[#133B5C] truncate block w-full"
                    >
                      {b.titolo}
                    </button>
                    <p className="text-xs text-[#525B66] truncate">{b.autore}</p>
                  </div>
                  {!reviewed ? (
                    <button
                      type="button"
                      onClick={() => onOpenReview(b.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FEF5E6] text-[#9A5509] text-xs font-bold shrink-0 btn-press"
                    >
                      <PenSquare size={13} />
                      Vota
                    </button>
                  ) : (
                    <span className="text-[11px] font-semibold text-[#157A57] shrink-0">
                      Recensito
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* 5. Libri proposti / caricati da te */}
      {mieiCaricati.length > 0 && (
        <section className="space-y-3.5">
          <h2 className="text-lg font-bold text-[#14191F] flex items-center gap-2">
            <Upload size={18} strokeWidth={1.75} className="text-[#133B5C]" />
            <span>Libri che hai portato in catalogo ({mieiCaricati.length})</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {mieiCaricati.map((b) => {
              const scaduto = b.stato === 'noleggiato' && isScaduto(b.scadenza, now);
              return (
                <div key={b.id} className="surface-card p-4 flex flex-col gap-3">
                  <div className="flex gap-3.5 items-start">
                    <BookCover
                      src={b.copertina}
                      title={b.titolo}
                      author={b.autore}
                      compact
                      className="w-14 aspect-[2/3] rounded-lg shrink-0 cursor-pointer"
                    />
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onSelectBook(b.id)}
                        className="font-bold text-sm text-[#14191F] hover:text-[#133B5C] text-left line-clamp-2"
                      >
                        {b.titolo}
                      </button>
                      <p className="text-xs text-[#525B66] truncate mt-0.5">{b.autore}</p>
                      <span
                        className={`inline-block mt-2 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          b.stato === 'disponibile'
                            ? 'bg-[#E7F5EF] text-[#157A57]'
                            : scaduto
                            ? 'bg-[#FDECEB] text-[#C8281D]'
                            : 'bg-[#FEF5E6] text-[#B4690E]'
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
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#ECEEEB] hover:bg-[#E1E4DF] text-[#14191F] text-xs font-semibold btn-press"
                    >
                      <Pencil size={13} strokeWidth={1.75} />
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
