import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  Search,
  X,
  Heart,
  ArrowUpDown,
  AlertTriangle,
  Clock,
  Check,
  BookX,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../hooks/useLibrary';
import {
  computeBookStats,
  isScaduto,
  resolveUser,
  tempoRimanente,
} from '../lib/utils';
import { BookAuraStage, BookCover } from './BookCover';
import { StarDisplay } from './StarRating';

export function CatalogoView({ onSelectBook }) {
  const {
    books,
    reviews,
    requests,
    usersMap,
    user,
    userData,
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

  const featuredBooks = useMemo(() => {
    if (books.length < 3) return [];
    return [...books]
      .sort((a, b) => {
        const sa = statsMap.get(a.id) || { average: 0, count: 0 };
        const sb = statsMap.get(b.id) || { average: 0, count: 0 };
        if (sb.average !== sa.average) return sb.average - sa.average;
        if (sb.count !== sa.count) return sb.count - sa.count;
        return (a.stato === 'disponibile' ? 0 : 1) - (b.stato === 'disponibile' ? 0 : 1);
      })
      .slice(0, 6);
  }, [books, statsMap]);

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
        <BookX size={36} strokeWidth={1.5} className="mx-auto text-[#828894] mb-3" />
        <h2 className="font-serif-book text-xl font-bold text-[#171A21]">Il catalogo è vuoto</h2>
        <p className="text-sm text-[#535A66] mt-1">
          Proponi il primo libro dalla sezione Proponi per iniziare la raccolta della classe.
        </p>
      </div>
    );
  }

  const firstName = (userData.nome || user?.displayName || 'Lettore').split(' ')[0];
  const showFeatured = !searchQuery.trim() && filterStato === 'tutti' && featuredBooks.length >= 3;

  const filterChips = [
    { id: 'tutti', label: 'Tutti', count: counts.total },
    { id: 'disponibili', label: 'Disponibili', count: counts.available },
    { id: 'prestito', label: 'In prestito', count: counts.loaned },
    ...(counts.expired > 0 ? [{ id: 'scaduti', label: 'Scaduti', count: counts.expired, danger: true }] : []),
    ...(counts.saved > 0 ? [{ id: 'salvati', label: 'Da leggere', count: counts.saved }] : []),
  ];

  return (
    <div className="space-y-6">
      {/* Warm Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="font-serif-book text-2xl sm:text-3xl font-bold tracking-tight text-[#171A21]">
            Ciao, {firstName}
          </h1>
          <p className="text-sm text-[#535A66] mt-0.5 tabular-nums">
            {counts.available} {counts.available === 1 ? 'libro pronto' : 'libri pronti'} da prendere in prestito su {counts.total}
          </p>
        </div>
      </div>

      {/* Horizontal Swipe Carousel: In Evidenza */}
      {showFeatured && (
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm sm:text-base font-bold text-[#171A21] inline-flex items-center gap-1.5">
              <Sparkles size={15} strokeWidth={1.9} className="text-[#C57811]" />
              <span>Scelti dalla classe</span>
            </h2>
            <span className="text-[11px] font-medium text-[#828894] sm:hidden">Scorri →</span>
          </div>

          <div className="flex gap-3 sm:gap-4 overflow-x-auto snap-x snap-mandatory hide-scrollbar pb-2 -mx-3.5 px-3.5 sm:mx-0 sm:px-0">
            {featuredBooks.map((b) => {
              const stats = statsMap.get(b.id) || { average: 0, count: 0 };
              return (
                <div
                  key={b.id}
                  onClick={() => onSelectBook(b.id)}
                  className="snap-start shrink-0 w-[265px] sm:w-[290px] surface-card-interactive overflow-hidden flex items-center gap-3.5 p-3 cursor-pointer group"
                >
                  <BookAuraStage
                    src={b.copertina}
                    title={b.titolo}
                    author={b.autore}
                    eager
                    className="w-20 h-28 rounded-2xl shrink-0"
                    coverClassName="w-16 aspect-[2/3] rounded-lg"
                  />
                  <div className="min-w-0 flex-1 py-0.5">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-bold mb-1.5 ${
                        b.stato === 'disponibile'
                          ? 'bg-[#E6F6EF] text-[#148660]'
                          : 'bg-[#FEF4E4] text-[#C57811]'
                      }`}
                    >
                      {b.stato === 'disponibile' ? 'Disponibile' : 'In prestito'}
                    </span>
                    <h3 className="font-serif-book text-sm sm:text-base font-bold text-[#171A21] leading-snug line-clamp-2">
                      {b.titolo}
                    </h3>
                    <p className="text-xs text-[#535A66] truncate mt-0.5">{b.autore}</p>
                    <div className="mt-2">
                      <StarDisplay rating={stats.average} count={stats.count} size="sm" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Search + Sort + Filter Bar */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1">
            <Search
              size={17}
              strokeWidth={1.75}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#828894] pointer-events-none"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca titolo o autore..."
              className="w-full rounded-2xl bg-white/95 shadow-[var(--shadow-card)] pl-10 pr-10 py-2.5 text-base font-medium text-[#171A21] placeholder:text-[#828894] focus:outline-2 focus:outline-[#2B457E]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Cancella ricerca"
                className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-xl flex items-center justify-center text-[#535A66] hover:bg-[#F1ECE3]"
              >
                <X size={16} strokeWidth={1.75} />
              </button>
            )}
          </div>

          <div className="relative shrink-0">
            <ArrowUpDown
              size={15}
              strokeWidth={1.75}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#535A66] pointer-events-none"
            />
            <select
              aria-label="Ordina catalogo"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-full sm:w-48 appearance-none rounded-2xl bg-white/95 shadow-[var(--shadow-card)] pl-9 pr-8 py-2.5 text-sm font-semibold text-[#171A21] focus:outline-2 focus:outline-[#2B457E]"
            >
              <option value="titolo">Ordine alfabetico</option>
              <option value="voto">Valutazione più alta</option>
              <option value="recensioni">Più discussi</option>
              <option value="anno">Anno di uscita</option>
            </select>
          </div>
        </div>

        {/* Filter Chips with Sliding Spring Pill */}
        <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-1">
          {filterChips.map((chip) => {
            const active = filterStato === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilterStato(chip.id)}
                className={`relative z-10 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs sm:text-sm font-semibold shrink-0 transition-colors btn-press ${
                  active
                    ? 'text-white'
                    : chip.danger
                    ? 'bg-[#FEECEC] text-[#D63E3E]'
                    : 'bg-white/85 text-[#535A66] shadow-[var(--shadow-card)] hover:text-[#171A21]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="catalog-filter-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className={`absolute inset-0 rounded-full -z-10 shadow-xs ${
                      chip.danger
                        ? 'bg-[#D63E3E]'
                        : 'bg-gradient-to-r from-[#2B457E] to-[#3B57A8]'
                    }`}
                  />
                )}
                {chip.danger && <AlertTriangle size={13} strokeWidth={2} />}
                <span>{chip.label}</span>
                <span
                  className={`tabular-nums text-[11px] px-1.5 py-0.5 rounded-full ${
                    active ? 'bg-white/20 text-white' : 'bg-[#F1ECE3] text-[#535A66]'
                  }`}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Books Grid: 2 Columns on Phone for Rich Visual Shelf Feel */}
      {filteredBooks.length === 0 ? (
        <div className="surface-card p-10 text-center">
          <p className="text-base font-bold text-[#171A21]">Nessun libro trovato</p>
          <p className="text-sm text-[#535A66] mt-1">
            Prova a cambiare i filtri o la parola cercata.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setFilterStato('tutti');
            }}
            className="mt-4 px-4 py-2 rounded-xl bg-[#F1ECE3] text-[#171A21] text-xs font-semibold btn-press"
          >
            Ripristina filtri
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">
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
            const enterDelay = idx < 8 ? Math.min(idx * 0.035, 0.24) : 0;

            return (
              <motion.article
                key={b.id}
                initial={idx < 8 ? { opacity: 0, y: 12 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.28, delay: enterDelay, ease: [0.23, 1, 0.32, 1] }}
                onClick={() => onSelectBook(b.id)}
                className={`surface-card-interactive flex flex-col overflow-hidden cursor-pointer group ${
                  scaduto ? 'ring-1 ring-[#D63E3E]/45' : ''
                }`}
              >
                {/* Blurred Cover Aura Stage */}
                <BookAuraStage
                  src={b.copertina}
                  title={b.titolo}
                  author={b.autore}
                  eager={idx < 4}
                  className="pt-7 pb-4 px-3 sm:pt-8 sm:pb-5 sm:px-5"
                  coverClassName="w-24 sm:w-32 aspect-[2/3] rounded-xl"
                >
                  {/* Wishlist Heart */}
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.84 }}
                    aria-label={isSaved ? 'Rimuovi da Da leggere' : 'Salva in Da leggere'}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleWishlist(b.id);
                    }}
                    className={`absolute top-2.5 left-2.5 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-colors shadow-xs ${
                      isSaved
                        ? 'bg-[#DF4848] text-white'
                        : 'bg-white/90 backdrop-blur-xs text-[#535A66] hover:text-[#DF4848]'
                    }`}
                  >
                    <Heart size={14} strokeWidth={2} className={isSaved ? 'fill-current' : ''} />
                  </motion.button>

                  {/* Status Pill */}
                  <div className="absolute top-2.5 right-2.5 z-20">
                    {b.stato === 'disponibile' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[#E6F6EF]/95 text-[#148660] text-[10px] sm:text-[11px] font-bold shadow-xs backdrop-blur-xs">
                        <Check size={10} strokeWidth={2.5} />
                        <span className="hidden sm:inline">Disponibile</span>
                        <span className="sm:hidden">Libero</span>
                      </span>
                    ) : scaduto ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[#D63E3E] text-white text-[10px] sm:text-[11px] font-bold shadow-xs">
                        <AlertTriangle size={10} strokeWidth={2.3} />
                        Scaduto
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[#FEF4E4]/95 text-[#C57811] text-[10px] sm:text-[11px] font-bold shadow-xs backdrop-blur-xs">
                        <Clock size={10} strokeWidth={2.1} />
                        <span className="hidden sm:inline">In prestito</span>
                        <span className="sm:hidden">Prestato</span>
                      </span>
                    )}
                  </div>
                </BookAuraStage>

                {/* Card Body */}
                <div className="p-3 sm:p-5 pt-2 sm:pt-3 flex flex-col flex-1">
                  <h2 className="font-serif-book text-sm sm:text-lg font-bold text-[#171A21] leading-snug line-clamp-2">
                    {b.titolo}
                  </h2>
                  <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs font-medium text-[#535A66] truncate">
                    {b.autore}
                    {b.data_pubblicazione ? ` · ${b.data_pubblicazione}` : ''}
                  </p>

                  <div className="mt-1.5 sm:mt-2.5">
                    <StarDisplay rating={stats.average} count={stats.count} size="sm" />
                  </div>

                  {b.trama && (
                    <p className="hidden sm:line-clamp-2 mt-2.5 text-xs text-[#828894] leading-relaxed text-pretty">
                      {b.trama}
                    </p>
                  )}

                  <div className="mt-auto pt-3 sm:pt-4">
                    {b.stato === 'disponibile' ? (
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.96 }}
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
                        className={`w-full py-2 sm:py-2.5 px-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                          giaRichiesto
                            ? 'bg-[#F1ECE3] text-[#828894] cursor-not-allowed'
                            : 'bg-[#2B457E] hover:bg-[#213766] text-white shadow-xs'
                        }`}
                      >
                        {giaRichiesto ? (
                          'In attesa'
                        ) : requestingId === b.id ? (
                          'Invio...'
                        ) : (
                          <>
                            <span className="sm:hidden">Richiedi</span>
                            <span className="hidden sm:inline">Richiedi prestito</span>
                          </>
                        )}
                      </motion.button>
                    ) : (
                      <div
                        className={`rounded-xl px-2.5 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-0.5 sm:gap-2 text-[11px] sm:text-xs ${
                          scaduto ? 'bg-[#FEECEC] text-[#D63E3E]' : 'bg-[#F1ECE3]/80 text-[#535A66]'
                        }`}
                      >
                        <span className="font-semibold truncate">{borrower?.nome || 'In lettura'}</span>
                        <span className="font-extrabold tabular-nums shrink-0">
                          {tempoRimanente(b.scadenza, now)}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}
