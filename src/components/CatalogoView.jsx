import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  Bookmark,
  ArrowUpDown,
  AlertTriangle,
  Clock,
  Check,
  BookX,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../hooks/useLibrary';
import {
  computeBookStats,
  isScaduto,
  resolveUser,
  tempoRimanente,
} from '../lib/utils';
import { BookCover } from './BookCover';
import { StarDisplay } from './StarRating';

export function CatalogoView({ onSelectBook }) {
  const {
    books,
    reviews,
    requests,
    usersMap,
    user,
    now,
    wishlist,
    toggleWishlist,
    richiediPrestito,
  } = useLibrary();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterStato, setFilterStato] = useState('tutti');
  const [sortBy, setSortBy] = useState('titolo');
  const [requestingId, setRequestingId] = useState(null);
  const searchInputRef = useRef(null);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === '/' && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const statsMap = useMemo(() => {
    const map = new Map();
    for (const b of books) {
      map.set(b.id, computeBookStats(b.id, reviews, b));
    }
    return map;
  }, [books, reviews]);

  const counts = useMemo(() => {
    let available = 0;
    let loaned = 0;
    let expired = 0;
    let saved = 0;
    for (const b of books) {
      if (b.stato === 'disponibile') available++;
      else {
        loaned++;
        if (isScaduto(b.scadenza, now)) expired++;
      }
      if (wishlist.includes(b.id)) saved++;
    }
    return { total: books.length, available, loaned, expired, saved };
  }, [books, now, wishlist]);

  const filteredBooks = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = books.filter((b) => {
      const matchText =
        !q ||
        (b.titolo || '').toLowerCase().includes(q) ||
        (b.autore || '').toLowerCase().includes(q);
      if (!matchText) return false;
      if (filterStato === 'disponibili') return b.stato === 'disponibile';
      if (filterStato === 'prestito') return b.stato === 'noleggiato';
      if (filterStato === 'scaduti') return b.stato === 'noleggiato' && isScaduto(b.scadenza, now);
      if (filterStato === 'salvati') return wishlist.includes(b.id);
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'voto') {
        const sa = statsMap.get(a.id)?.average || 0;
        const sb = statsMap.get(b.id)?.average || 0;
        if (sb !== sa) return sb - sa;
      } else if (sortBy === 'recensioni') {
        const ca = statsMap.get(a.id)?.count || 0;
        const cb = statsMap.get(b.id)?.count || 0;
        if (cb !== ca) return cb - ca;
      } else if (sortBy === 'anno') {
        const ya = parseInt(a.data_pubblicazione, 10) || 0;
        const yb = parseInt(b.data_pubblicazione, 10) || 0;
        if (yb !== ya) return yb - ya;
      }
      return (a.titolo || '').localeCompare(b.titolo || '', 'it');
    });
  }, [books, searchQuery, filterStato, sortBy, now, wishlist, statsMap]);

  if (books.length === 0) {
    return (
      <div className="surface-card p-12 text-center">
        <BookX size={36} strokeWidth={1.5} className="mx-auto text-[#7C8590] mb-3" />
        <h2 className="text-lg font-bold text-[#14191F]">Il catalogo è vuoto</h2>
        <p className="text-sm text-[#525B66] mt-1">
          Proponi il primo libro dalla sezione Proponi per iniziare la raccolta della classe.
        </p>
      </div>
    );
  }

  const filterChips = [
    { id: 'tutti', label: 'Tutti', count: counts.total },
    { id: 'disponibili', label: 'Disponibili', count: counts.available },
    { id: 'prestito', label: 'In prestito', count: counts.loaned },
    ...(counts.expired > 0 ? [{ id: 'scaduti', label: 'Scaduti', count: counts.expired, danger: true }] : []),
    ...(counts.saved > 0 ? [{ id: 'salvati', label: 'Da leggere', count: counts.saved }] : []),
  ];

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14191F]">
              Catalogo
            </h1>
            <p className="text-sm text-[#525B66] tabular-nums">
              {counts.total} libri in archivio &middot; {counts.available} disponibili ora
            </p>
          </div>
        </div>

        {/* Search + Sort Bar */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              size={17}
              strokeWidth={1.75}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7C8590] pointer-events-none"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca per titolo o autore... (premi /)"
              className="w-full rounded-xl bg-white shadow-[var(--shadow-card)] pl-10 pr-10 py-2.5 text-base font-medium text-[#14191F] placeholder:text-[#7C8590] focus:outline-2 focus:outline-[#133B5C]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Cancella ricerca"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-[#525B66] hover:bg-[#ECEEEB]"
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            )}
          </div>

          <div className="relative shrink-0">
            <ArrowUpDown
              size={15}
              strokeWidth={1.75}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#525B66] pointer-events-none"
            />
            <select
              aria-label="Ordina catalogo"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full sm:w-48 appearance-none rounded-xl bg-white shadow-[var(--shadow-card)] pl-9 pr-8 py-2.5 text-sm font-semibold text-[#14191F] focus:outline-2 focus:outline-[#133B5C]"
            >
              <option value="titolo">Ordine alfabetico</option>
              <option value="voto">Valutazione più alta</option>
              <option value="recensioni">Più discussi</option>
              <option value="anno">Anno di uscita</option>
            </select>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto hide-scrollbar pb-1">
          {filterChips.map((chip) => {
            const active = filterStato === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilterStato(chip.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold shrink-0 transition-colors btn-press ${
                  active
                    ? chip.danger
                      ? 'bg-[#C8281D] text-white'
                      : 'bg-[#133B5C] text-white'
                    : chip.danger
                    ? 'bg-[#FDECEB] text-[#C8281D] hover:bg-[#FAD6D3]'
                    : 'bg-white text-[#525B66] shadow-[var(--shadow-card)] hover:bg-[#ECEEEB]'
                }`}
              >
                {chip.danger && <AlertTriangle size={13} strokeWidth={2} />}
                <span>{chip.label}</span>
                <span
                  className={`tabular-nums text-[11px] px-1.5 py-0.5 rounded-full ${
                    active ? 'bg-white/20 text-white' : 'bg-[#ECEEEB] text-[#525B66]'
                  }`}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Grid */}
      {filteredBooks.length === 0 ? (
        <div className="surface-card p-10 text-center">
          <p className="text-base font-bold text-[#14191F]">Nessun libro trovato</p>
          <p className="text-sm text-[#525B66] mt-1">
            Prova a cambiare i filtri o la parola cercata.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setFilterStato('tutti');
            }}
            className="mt-4 px-4 py-2 rounded-xl bg-[#ECEEEB] text-[#14191F] text-xs font-semibold btn-press"
          >
            Ripristina filtri
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {filteredBooks.map((b, idx) => {
            const stats = statsMap.get(b.id) || { average: 0, count: 0 };
            const borrower =
              b.stato === 'noleggiato'
                ? resolveUser(b.noleggiato_da_uid, b.noleggiato_da, null, null, usersMap)
                : null;
            const scaduto = b.stato === 'noleggiato' && isScaduto(b.scadenza, now);
            const giaRichiesto = requests.some(
              (r) =>
                r.tipo === 'prestito' &&
                r.libroId === b.id &&
                r.richiedente_uid === user?.uid &&
                r.stato === 'in_attesa'
            );
            const isSaved = wishlist.includes(b.id);

            return (
              <article
                key={b.id}
                onClick={() => onSelectBook(b.id)}
                className={`surface-card-interactive flex flex-col overflow-hidden cursor-pointer ${
                  scaduto ? 'ring-1 ring-[#C8281D]/40' : ''
                }`}
              >
                {/* Cover Area */}
                <div className="relative bg-[#ECEEEB]/70 px-5 pt-5 pb-4 flex items-center justify-center">
                  <button
                    type="button"
                    aria-label={isSaved ? 'Rimuovi da Da leggere' : 'Salva in Da leggere'}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleWishlist(b.id);
                    }}
                    className={`absolute top-3 left-3 z-10 w-9 h-9 rounded-xl flex items-center justify-center transition-colors btn-press ${
                      isSaved
                        ? 'bg-[#133B5C] text-white shadow-xs'
                        : 'bg-white/90 text-[#525B66] hover:text-[#14191F] shadow-xs'
                    }`}
                  >
                    <Bookmark size={16} strokeWidth={1.75} className={isSaved ? 'fill-current' : ''} />
                  </button>

                  {/* Status Pill */}
                  <div className="absolute top-3 right-3 z-10">
                    {b.stato === 'disponibile' ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E7F5EF] text-[#157A57] text-[11px] font-bold shadow-xs">
                        <Check size={11} strokeWidth={2.3} />
                        Disponibile
                      </span>
                    ) : scaduto ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#C8281D] text-white text-[11px] font-bold shadow-xs">
                        <AlertTriangle size={11} strokeWidth={2.2} />
                        Scaduto
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FEF5E6] text-[#B4690E] text-[11px] font-bold shadow-xs">
                        <Clock size={11} strokeWidth={2} />
                        In prestito
                      </span>
                    )}
                  </div>

                  <BookCover
                    src={b.copertina}
                    title={b.titolo}
                    author={b.autore}
                    eager={idx < 4}
                    className="w-32 sm:w-36 aspect-[2/3] rounded-lg shadow-md"
                  />
                </div>

                {/* Body */}
                <div className="p-4 sm:p-5 flex flex-col flex-1">
                  <h2 className="font-serif-book text-lg font-bold text-[#14191F] leading-snug line-clamp-2">
                    {b.titolo}
                  </h2>
                  <p className="mt-1 text-xs sm:text-sm font-medium text-[#525B66] truncate">
                    {b.autore}
                    {b.data_pubblicazione ? ` · ${b.data_pubblicazione}` : ''}
                  </p>

                  <div className="mt-2.5">
                    <StarDisplay rating={stats.average} count={stats.count} size="sm" />
                  </div>

                  {b.trama && (
                    <p className="mt-2.5 text-xs text-[#7C8590] line-clamp-2 leading-relaxed text-pretty">
                      {b.trama}
                    </p>
                  )}

                  <div className="mt-auto pt-4">
                    {b.stato === 'disponibile' ? (
                      <button
                        type="button"
                        disabled={giaRichiesto || requestingId === b.id}
                        onClick={async (e) => {
                          e.stopPropagation();
                          setRequestingId(b.id);
                          try {
                            await richiediPrestito(b.id);
                          } catch {
                            toast.error("Errore durante l'invio della richiesta.");
                          } finally {
                            setRequestingId(null);
                          }
                        }}
                        className={`w-full py-2.5 px-3 rounded-xl text-sm font-semibold btn-press ${
                          giaRichiesto
                            ? 'bg-[#ECEEEB] text-[#7C8590] cursor-not-allowed'
                            : 'bg-[#133B5C] hover:bg-[#0E2E49] text-white'
                        }`}
                      >
                        {giaRichiesto
                          ? 'Richiesta in attesa'
                          : requestingId === b.id
                          ? 'Invio...'
                          : 'Richiedi prestito'}
                      </button>
                    ) : (
                      <div
                        className={`rounded-xl px-3 py-2.5 flex items-center justify-between gap-2 text-xs ${
                          scaduto ? 'bg-[#FDECEB] text-[#C8281D]' : 'bg-[#F6F7F5] text-[#525B66]'
                        }`}
                      >
                        <span className="font-semibold truncate">
                          {borrower?.nome || 'In lettura'}
                        </span>
                        <span className="font-extrabold tabular-nums shrink-0">
                          {tempoRimanente(b.scadenza, now)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
