import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  Star,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../hooks/useLibrary';
import {
  computeBookStats,
  isScaduto,
  resolveUser,
  tempoRimanente,
} from '../lib/utils';
import { BookAuraStage } from './BookCover';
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
  const carouselRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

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

  // Solo libri con almeno 1 recensione reale, ordinati oggettivamente per voti e numero recensioni
  const topRatedBooks = useMemo(() => {
    return books
      .filter((b) => (statsMap.get(b.id)?.count || 0) > 0)
      .sort((a, b) => {
        const sa = statsMap.get(a.id) || { average: 0, count: 0 };
        const sb = statsMap.get(b.id) || { average: 0, count: 0 };
        if (sb.average !== sa.average) return sb.average - sa.average;
        return sb.count - sa.count;
      })
      .slice(0, 10);
  }, [books, statsMap]);

  const updateCarouselButtons = useCallback(() => {
    const el = carouselRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    updateCarouselButtons();
    window.addEventListener('resize', updateCarouselButtons);
    return () => window.removeEventListener('resize', updateCarouselButtons);
  }, [updateCarouselButtons, topRatedBooks.length]);

  const scrollCarousel = (dir) => {
    const el = carouselRef.current;
    if (!el) return;
    const step = Math.max(280, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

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
        <BookX size={36} strokeWidth={1.5} className="mx-auto text-[var(--ink-muted)] mb-3" />
        <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">Il catalogo è vuoto</h2>
        <p className="text-sm text-[var(--ink-secondary)] mt-1">
          Proponi il primo libro dalla sezione Proponi per iniziare la raccolta della classe.
        </p>
      </div>
    );
  }

  const firstName = (userData.nome || user?.displayName || 'Lettore').split(' ')[0];
  const hour = new Date(now).getHours();
  const timeGreeting =
    hour >= 5 && hour < 13 ? 'Buongiorno' : hour >= 13 && hour < 18 ? 'Buon pomeriggio' : 'Buonasera';
  const showTopRated = !searchQuery.trim() && filterStato === 'tutti' && topRatedBooks.length >= 2;

  const filterChips = [
    { id: 'tutti', label: 'Tutti', count: counts.total },
    { id: 'disponibili', label: 'Disponibili', count: counts.available },
    { id: 'prestito', label: 'In prestito', count: counts.loaned },
    ...(counts.expired > 0 ? [{ id: 'scaduti', label: 'Scaduti', count: counts.expired, danger: true }] : []),
    ...(counts.saved > 0 ? [{ id: 'salvati', label: 'Da leggere', count: counts.saved }] : []),
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Friendly Greeting + Desktop Quick-Stats Strip */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
            {timeGreeting}, {firstName}
          </h1>
          <div className="mt-1 inline-flex items-center gap-2 text-xs sm:text-sm text-[var(--ink-secondary)] tabular-nums">
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              <span className="live-dot-pulse absolute inline-flex h-full w-full rounded-full bg-[#10B981]" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#10B981]" />
            </span>
            <span>
              <strong className="font-bold text-[var(--ink-primary)]">{counts.available}</strong>{' '}
              {counts.available === 1 ? 'libro disponibile ora' : 'libri disponibili ora'} su {counts.total}
            </span>
          </div>
        </div>

        <div className="hidden md:flex items-center gap-2 text-xs font-semibold tabular-nums shrink-0">
          <span className="px-3 py-1.5 rounded-xl bg-[var(--ok-soft)] text-[var(--ok-text)]">
            {counts.available} disponibili
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-[var(--bg-card-solid)] text-[var(--ink-secondary)] shadow-[var(--shadow-card)]">
            {counts.loaned} in prestito
          </span>
          {counts.saved > 0 && (
            <span className="px-3 py-1.5 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-soft-text)]">
              {counts.saved} da leggere
            </span>
          )}
        </div>
      </div>

      {/* Horizontal Carousel: I più votati dalle recensioni */}
      {showTopRated && (
        <section className="space-y-2 sm:space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm sm:text-base font-bold text-[var(--ink-primary)] inline-flex items-center gap-1.5">
                <Star size={15} strokeWidth={2} className="text-[#F59E0B] fill-[#F59E0B]" />
                <span>I più votati dalle recensioni</span>
              </h2>
              <p className="text-[11px] sm:text-xs text-[var(--ink-muted)]">
                Ordine automatico in base ai voti e alle recensioni della classe
              </p>
            </div>

            <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                aria-label="Scorri a sinistra"
                disabled={!canScrollLeft}
                onClick={() => scrollCarousel(-1)}
                className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-[var(--bg-card-solid)] text-[var(--ink-primary)] shadow-[var(--shadow-card)] flex items-center justify-center disabled:opacity-35 btn-press"
              >
                <ChevronLeft size={16} strokeWidth={2} />
              </button>
              <button
                type="button"
                aria-label="Scorri a destra"
                disabled={!canScrollRight}
                onClick={() => scrollCarousel(1)}
                className="w-7 h-7 sm:w-9 sm:h-9 rounded-full bg-[var(--bg-card-solid)] text-[var(--ink-primary)] shadow-[var(--shadow-card)] flex items-center justify-center disabled:opacity-35 btn-press"
              >
                <ChevronRight size={16} strokeWidth={2} />
              </button>
            </div>
          </div>

          <div className="relative">
            <div
              ref={carouselRef}
              onScroll={updateCarouselButtons}
              className="flex gap-2.5 sm:gap-4 overflow-x-auto snap-x snap-mandatory hide-scrollbar pb-1.5 sm:pb-2 -mx-3 px-3 sm:mx-0 sm:px-0"
            >
              {topRatedBooks.map((b, rankIdx) => {
                const stats = statsMap.get(b.id) || { average: 0, count: 0 };
                const rankBadgeCls =
                  rankIdx === 0
                    ? 'bg-[#FEF3C7] text-[#B45309]'
                    : rankIdx === 1
                    ? 'bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
                    : rankIdx === 2
                    ? 'bg-[#FFEDD5] text-[#C2410C]'
                    : '';
                return (
                  <div
                    key={b.id}
                    onClick={() => onSelectBook(b.id)}
                    className="snap-start shrink-0 w-[218px] sm:w-[325px] lg:w-[355px] surface-card-interactive overflow-hidden flex items-center gap-2.5 sm:gap-3.5 p-2.5 sm:p-3.5 cursor-pointer group"
                  >
                    <BookAuraStage
                      src={b.copertina}
                      title={b.titolo}
                      author={b.autore}
                      eager
                      className="w-15 h-22 sm:w-20 sm:h-28 rounded-xl sm:rounded-2xl shrink-0"
                      coverClassName="w-12 sm:w-16 aspect-[2/3] rounded-md sm:rounded-lg"
                    />
                    <div className="min-w-0 flex-1 py-0.5">
                      <div className="flex items-center gap-1 mb-1 sm:mb-1.5">
                        {rankIdx < 3 && (
                          <span
                            className={`px-1.5 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-extrabold tabular-nums ${rankBadgeCls}`}
                          >
                            #{rankIdx + 1}
                          </span>
                        )}
                        <span
                          className={`inline-block px-1.5 py-0.5 rounded-full text-[9.5px] sm:text-[10px] font-bold ${
                            b.stato === 'disponibile'
                              ? 'bg-[var(--ok-soft)] text-[var(--ok-text)]'
                              : 'bg-[var(--warn-soft)] text-[var(--warn-text)]'
                          }`}
                        >
                          {b.stato === 'disponibile' ? 'Disponibile' : 'In prestito'}
                        </span>
                      </div>
                      <h3
                        title={b.titolo}
                        className="font-display text-[13px] sm:text-base font-bold text-[var(--ink-primary)] leading-snug line-clamp-2 md:line-clamp-3"
                      >
                        {b.titolo}
                      </h3>
                      <p
                        title={b.autore}
                        className="text-[11px] sm:text-xs text-[var(--ink-secondary)] truncate md:whitespace-normal md:line-clamp-2 mt-0.5"
                      >
                        {b.autore}
                      </p>
                      <div className="mt-1.5 sm:mt-2">
                        <StarDisplay rating={stats.average} count={stats.count} size="xs" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {canScrollLeft && (
              <div
                aria-hidden="true"
                style={{ backgroundImage: 'linear-gradient(to right, var(--bg-ground), transparent)' }}
                className="hidden sm:block pointer-events-none absolute inset-y-0 left-0 w-10 z-10"
              />
            )}
            {canScrollRight && (
              <div
                aria-hidden="true"
                style={{ backgroundImage: 'linear-gradient(to left, var(--bg-ground), transparent)' }}
                className="hidden sm:block pointer-events-none absolute inset-y-0 right-0 w-12 z-10"
              />
            )}
          </div>
        </section>
      )}

      {/* Search + Sort + Filter Bar */}
      <div className="space-y-2.5 sm:space-y-3">
        <div className="flex flex-row gap-2 sm:gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search
              size={15}
              strokeWidth={1.75}
              className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cerca titolo o autore..."
              className="w-full rounded-xl sm:rounded-2xl bg-[var(--bg-card-solid)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] shadow-[var(--shadow-card)] pl-9 sm:pl-10 pr-8 sm:pr-10 py-2 sm:py-2.5 text-sm sm:text-base font-medium focus:outline-2 focus:outline-[var(--brand)]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Cancella ricerca"
                className="absolute right-1.5 sm:right-2 top-1/2 -translate-y-1/2 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <X size={15} strokeWidth={1.75} />
              </button>
            )}
          </div>

          <div className="relative shrink-0">
            <ArrowUpDown
              size={14}
              strokeWidth={1.75}
              className="absolute left-2.5 sm:left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-secondary)] pointer-events-none"
            />
            <select
              aria-label="Ordina catalogo"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="w-[122px] sm:w-52 appearance-none rounded-xl sm:rounded-2xl bg-[var(--bg-card-solid)] text-[var(--ink-primary)] shadow-[var(--shadow-card)] pl-8 sm:pl-9 pr-6 sm:pr-9 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold focus:outline-2 focus:outline-[var(--brand)]"
            >
              <option value="titolo">Ordine alfabetico</option>
              <option value="voto">Valutazione più alta</option>
              <option value="recensioni">Più discussi</option>
              <option value="anno">Anno di uscita</option>
            </select>
            <ChevronDown
              size={14}
              strokeWidth={1.75}
              className="hidden sm:block absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none"
            />
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5 sm:pb-1">
          {filterChips.map((chip) => {
            const active = filterStato === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setFilterStato(chip.id)}
                className={`relative z-10 inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-full text-[11.5px] sm:text-sm font-semibold shrink-0 transition-colors btn-press ${
                  active
                    ? 'text-white'
                    : chip.danger
                    ? 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
                    : 'bg-[var(--bg-card-solid)] text-[var(--ink-secondary)] shadow-[var(--shadow-card)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="catalog-filter-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    style={
                      chip.danger
                        ? { backgroundColor: '#DC2626' }
                        : { backgroundImage: 'linear-gradient(135deg, var(--brand), var(--brand-to))' }
                    }
                    className="absolute inset-0 rounded-full -z-10 shadow-xs"
                  />
                )}
                {chip.danger && <AlertTriangle size={12} strokeWidth={2} />}
                <span>{chip.label}</span>
                <span
                  className={`tabular-nums text-[10px] sm:text-[11px] px-1.5 py-0.5 rounded-full ${
                    active ? 'bg-white/20 text-white' : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Books Grid */}
      {filteredBooks.length === 0 ? (
        <div className="surface-card p-8 sm:p-10 text-center">
          <p className="text-sm sm:text-base font-bold text-[var(--ink-primary)]">Nessun libro trovato</p>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-1">
            Prova a cambiare i filtri o la parola cercata.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setFilterStato('tutti');
            }}
            className="mt-4 px-4 py-2 rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-primary)] text-xs font-semibold btn-press"
          >
            Ripristina filtri
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-5">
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
                  scaduto ? 'ring-1 ring-[var(--danger)]/55' : ''
                }`}
              >
                <BookAuraStage
                  src={b.copertina}
                  title={b.titolo}
                  author={b.autore}
                  eager={idx < 4}
                  className="pt-4 pb-3 px-2.5 sm:pt-8 sm:pb-5 sm:px-5"
                  coverClassName="w-[78px] sm:w-32 aspect-[2/3] rounded-lg sm:rounded-xl"
                >
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.84 }}
                    aria-label={isSaved ? 'Rimuovi da Da leggere' : 'Salva in Da leggere'}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleWishlist(b.id);
                    }}
                    className={`absolute top-2 left-2 sm:top-2.5 sm:left-2.5 z-20 w-7 h-7 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-colors shadow-xs ${
                      isSaved
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-[var(--bg-card-solid)]/90 backdrop-blur-xs text-[var(--ink-secondary)] hover:text-[#E11D48]'
                    }`}
                  >
                    <motion.span
                      animate={isSaved ? { scale: [1, 1.32, 0.94, 1] } : { scale: 1 }}
                      transition={{ duration: 0.3 }}
                      className="inline-flex"
                    >
                      <Heart size={13} strokeWidth={2} className={isSaved ? 'fill-current' : ''} />
                    </motion.span>
                  </motion.button>

                  <div className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 z-20">
                    {b.stato === 'disponibile' ? (
                      <span className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[var(--ok-soft)] text-[var(--ok-text)] text-[9.5px] sm:text-[11px] font-bold shadow-xs backdrop-blur-xs">
                        <Check size={9} strokeWidth={2.5} />
                        <span className="hidden sm:inline">Disponibile</span>
                        <span className="sm:hidden">Libero</span>
                      </span>
                    ) : scaduto ? (
                      <span className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[#DC2626] text-white text-[9.5px] sm:text-[11px] font-bold shadow-xs">
                        <AlertTriangle size={9} strokeWidth={2.3} />
                        Scaduto
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[var(--warn-soft)] text-[var(--warn-text)] text-[9.5px] sm:text-[11px] font-bold shadow-xs backdrop-blur-xs">
                        <Clock size={9} strokeWidth={2.1} />
                        <span className="hidden sm:inline">In prestito</span>
                        <span className="sm:hidden">Prestato</span>
                      </span>
                    )}
                  </div>
                </BookAuraStage>

                <div className="p-2.5 sm:p-5 pt-1.5 sm:pt-3 flex flex-col flex-1">
                  <h2
                    title={b.titolo}
                    className="font-display text-[13px] sm:text-base font-bold text-[var(--ink-primary)] leading-snug line-clamp-2 md:line-clamp-3"
                  >
                    {b.titolo}
                  </h2>
                  <p
                    title={b.autore}
                    className="mt-0.5 sm:mt-1 text-[10.5px] sm:text-xs font-medium text-[var(--ink-secondary)] truncate md:whitespace-normal md:line-clamp-2"
                  >
                    {b.autore}
                    {b.data_pubblicazione ? ` · ${b.data_pubblicazione}` : ''}
                  </p>

                  <div className="mt-1 sm:mt-2.5">
                    <StarDisplay rating={stats.average} count={stats.count} size="xs" />
                  </div>

                  {b.trama && (
                    <p className="hidden sm:line-clamp-2 lg:line-clamp-3 mt-2.5 text-xs text-[var(--ink-muted)] leading-relaxed text-pretty">
                      {b.trama}
                    </p>
                  )}

                  <div className="mt-auto pt-2 sm:pt-4">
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
                        className={`w-full py-1.5 sm:py-2.5 px-2.5 rounded-lg sm:rounded-xl text-[11.5px] sm:text-sm font-semibold ${
                          giaRichiesto
                            ? 'bg-[var(--bg-subtle)] text-[var(--ink-muted)] cursor-not-allowed'
                            : 'btn-brand'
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
                        className={`rounded-lg sm:rounded-xl px-2 py-1.5 sm:px-2.5 sm:py-2 flex flex-col sm:flex-row md:flex-wrap sm:items-center justify-between gap-0.5 sm:gap-2 text-[10.5px] sm:text-xs ${
                          scaduto
                            ? 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
                            : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                        }`}
                      >
                        <span title={borrower?.nome || 'In lettura'} className="font-semibold truncate md:whitespace-normal">
                          {borrower?.nome || 'In lettura'}
                        </span>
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
