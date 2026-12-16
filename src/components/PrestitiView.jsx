import React from 'react';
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
        <div className="w-12 h-12 rounded-2xl bg-[#EBF0FC] text-[#2B457E] flex items-center justify-center mx-auto mb-4">
          <Backpack size={24} strokeWidth={1.75} />
        </div>
        <h2 className="font-serif-book text-xl font-bold text-[#171A21]">Il tuo scaffale è vuoto</h2>
        <p className="mt-1.5 text-sm text-[#535A66] text-pretty">
          Richiedi un libro in prestito oppure salva con il cuore quelli che vuoi leggere prossimamente.
        </p>
        <button
          type="button"
          onClick={onGoCatalog}
          className="mt-5 px-5 py-2.5 rounded-xl bg-[#2B457E] hover:bg-[#213766] text-white text-sm font-semibold btn-press"
        >
          Esplora il catalogo
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-9">
      <div>
        <h1 className="font-serif-book text-2xl sm:text-3xl font-bold tracking-tight text-[#171A21]">
          I Miei Libri
        </h1>
        <p className="text-sm text-[#535A66]">
          Prestiti attivi, richieste in attesa, lista da leggere e storico
        </p>
      </div>

      {/* 1. In lettura */}
      {inPrestito.length > 0 && (
        <section className="space-y-3.5">
          <h2 className="text-lg font-bold text-[#171A21] flex items-center gap-2">
            <Clock size={18} strokeWidth={1.75} className="text-[#2B457E]" />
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
                    scaduto ? 'ring-1 ring-[#D63E3E]/45' : ''
                  }`}
                >
                  <div className="flex gap-3.5 items-start">
                    <BookCover
                      src={b.copertina}
                      title={b.titolo}
                      author={b.autore}
                      compact
                      className="w-16 aspect-[2/3] rounded-xl shrink-0"
                    />
                    <div className="min-w-0">
                      <h3 className="font-serif-book text-base font-bold text-[#171A21] leading-snug line-clamp-2">
                        {b.titolo}
                      </h3>
                      <p className="text-xs font-medium text-[#535A66] mt-0.5 truncate">{b.autore}</p>
                      <p className="text-[11px] text-[#828894] mt-2 tabular-nums">
                        Scadenza: {formatShortDate(b.scadenza)}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`rounded-xl px-3.5 py-2.5 flex items-center justify-between ${
                      scaduto ? 'bg-[#FEECEC] text-[#D63E3E]' : 'bg-[#FAF7F2] text-[#171A21]'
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
          <h2 className="text-lg font-bold text-[#171A21]">
            Richieste in attesa ({myPendingRequests.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {myPendingRequests.map((r) => (
              <div key={r.id} className="surface-card p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span
                    className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold uppercase mb-1.5 ${
                      r.tipo === 'nuovo_libro'
                        ? 'bg-[#EBF0FC] text-[#2B457E]'
                        : 'bg-[#FEF4E4] text-[#C57811]'
                    }`}
                  >
                    {r.tipo === 'nuovo_libro' ? 'Proposta libro' : 'Richiesta prestito'}
                  </span>
                  <p className="font-bold text-sm text-[#171A21] truncate">
                    {r.tipo === 'nuovo_libro' ? r.dati?.titolo : r.titolo}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-[#F1ECE3] text-[#535A66] text-xs font-semibold shrink-0">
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
          <h2 className="text-lg font-bold text-[#171A21] flex items-center gap-2">
            <Heart size={18} strokeWidth={1.75} className="text-[#DF4848]" />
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
                  className="w-12 aspect-[2/3] rounded-lg shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="font-serif-book font-bold text-sm text-[#171A21] truncate">{b.titolo}</p>
                  <p className="text-xs text-[#535A66] truncate">{b.autore}</p>
                  <span
                    className={`inline-block mt-1 text-[11px] font-bold ${
                      b.stato === 'disponibile' ? 'text-[#148660]' : 'text-[#C57811]'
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
                  className="w-9 h-9 rounded-full bg-[#FEECEC] text-[#DF4848] flex items-center justify-center shrink-0 btn-press"
                >
                  <Heart size={15} className="fill-current" />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 4. Storico libri letti */}
      {readBooks.length > 0 && (
        <section className="space-y-3.5">
          <h2 className="text-lg font-bold text-[#171A21] flex items-center gap-2">
            <CheckCircle2 size={18} strokeWidth={1.75} className="text-[#148660]" />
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
                    className="w-12 aspect-[2/3] rounded-lg shrink-0 cursor-pointer"
                  />
                  <div className="min-w-0 flex-1">
                    <button
                      type="button"
                      onClick={() => onSelectBook(b.id)}
                      className="text-left font-serif-book font-bold text-sm text-[#171A21] hover:text-[#2B457E] truncate block w-full"
                    >
                      {b.titolo}
                    </button>
                    <p className="text-xs text-[#535A66] truncate">{b.autore}</p>
                  </div>
                  {!reviewed ? (
                    <button
                      type="button"
                      onClick={() => onOpenReview(b.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#FEF4E4] text-[#9A5509] text-xs font-bold shrink-0 btn-press"
                    >
                      <PenSquare size={13} />
                      Vota
                    </button>
                  ) : (
                    <span className="text-[11px] font-semibold text-[#148660] shrink-0">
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
          <h2 className="text-lg font-bold text-[#171A21] flex items-center gap-2">
            <Upload size={18} strokeWidth={1.75} className="text-[#2B457E]" />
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
                      className="w-14 aspect-[2/3] rounded-xl shrink-0 cursor-pointer"
                    />
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onSelectBook(b.id)}
                        className="font-serif-book font-bold text-sm text-[#171A21] hover:text-[#2B457E] text-left line-clamp-2"
                      >
                        {b.titolo}
                      </button>
                      <p className="text-xs text-[#535A66] truncate mt-0.5">{b.autore}</p>
                      <span
                        className={`inline-block mt-2 px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          b.stato === 'disponibile'
                            ? 'bg-[#E6F6EF] text-[#148660]'
                            : scaduto
                            ? 'bg-[#FEECEC] text-[#D63E3E]'
                            : 'bg-[#FEF4E4] text-[#C57811]'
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
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#F1ECE3] hover:bg-[#E7E0D4] text-[#171A21] text-xs font-semibold btn-press"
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
