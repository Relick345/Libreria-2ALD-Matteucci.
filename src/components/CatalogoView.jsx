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
  LayoutGrid,
  List,
  Shuffle,
  UserRound,
  ArrowRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../hooks/useLibrary';
import {
  DAY_MS,
  computeBookStats,
  isScaduto,
  resolveUser,
  tempoRimanente,
  toMillis,
} from '../lib/utils';
import { Avatar } from './Avatar';
import { BookAuraStage, BookCover } from './BookCover';
import { StarDisplay } from './StarRating';

function loadCatalogViewMode() {
  try {
    return localStorage.getItem('libreria_catalog_view') === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

export function CatalogoView({ onSelectBook, onGoLoans }) {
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
  const [publisherFilter, setPublisherFilter] = useState(null); // { key, name }
  const [sortBy, setSortBy] = useState('titolo');
  const [viewMode, setViewMode] = useState(loadCatalogViewMode);
  const [requestingId, setRequestingId] = useState(null);

  const searchInputRef = useRef(null);
  const carouselRef = useRef(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const handleSetViewMode = (next) => {
    setViewMode(next);
    try {
      localStorage.setItem('libreria_catalog_view', next);
    } catch {
      // ignore storage errors
    }
  };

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

  const ownersMap = useMemo(() => {
    const map = new Map();
    for (const b of books) {
      if (b.caricato_da_uid || b.caricato_da) {
        const resolved = resolveUser(b.caricato_da_uid, b.caricato_da, null, null, usersMap);
        map.set(b.id, {
          ...resolved,
          key: b.caricato_da_uid || `name:${(resolved.nome || '').toLowerCase()}`,
        });
      }
    }
    return map;
  }, [books, usersMap]);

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
    let publishedByMe = 0;
    for (const b of books) {
      if (b.stato === 'disponibile') available++;
      else {
        loaned++;
        if (isScaduto(b.scadenza, now)) expired++;
      }
      if (wishlist.includes(b.id)) saved++;
      if (user?.uid && b.caricato_da_uid === user.uid) publishedByMe++;
    }
    return { total: books.length, available, loaned, expired, saved, publishedByMe };
  }, [books, now, wishlist, user?.uid]);

  // Urgent reminder for user's own expired or soon-expiring (<= 3 days) loans
  const urgentMyLoans = useMemo(() => {
    if (!user?.uid) return { expired: [], soon: [] };
    const mine = books.filter((b) => b.stato === 'noleggiato' && b.noleggiato_da_uid === user.uid);
    const expired = mine.filter((b) => isScaduto(b.scadenza, now));
    const soon = mine.filter((b) => {
      if (!b.scadenza || isScaduto(b.scadenza, now)) return false;
      return toMillis(b.scadenza) - now <= 3 * DAY_MS;
    });
    return { expired, soon };
  }, [books, user?.uid, now]);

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

  const handleSurpriseMe = () => {
    const readIds = new Set(userData.libri_letti || []);
    const unreadAvailable = books.filter((b) => b.stato === 'disponibile' && !readIds.has(b.id));
    const anyAvailable = books.filter((b) => b.stato === 'disponibile');
    const pool = unreadAvailable.length > 0 ? unreadAvailable : anyAvailable.length > 0 ? anyAvailable : books;
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    toast.success(`Consiglio per te: "${pick.titolo}"`);
    onSelectBook(pick.id);
  };

  const filteredBooks = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = books.filter((b) => {
      const owner = ownersMap.get(b.id);
      if (publisherFilter && owner?.key !== publisherFilter.key) return false;

      const matchText =
        !q ||
        (b.titolo || '').toLowerCase().includes(q) ||
        (b.autore || '').toLowerCase().includes(q) ||
        (owner?.nome || '').toLowerCase().includes(q);
      if (!matchText) return false;
      if (filterStato === 'disponibili') return b.stato === 'disponibile';
      if (filterStato === 'prestito') return b.stato === 'noleggiato';
      if (filterStato === 'scaduti') return b.stato === 'noleggiato' && isScaduto(b.scadenza, now);
      if (filterStato === 'salvati') return wishlist.includes(b.id);
      if (filterStato === 'miei') return Boolean(user?.uid && b.caricato_da_uid === user.uid);
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'disponibili') {
        const avA = a.stato === 'disponibile' ? 0 : 1;
        const avB = b.stato === 'disponibile' ? 0 : 1;
        if (avA !== avB) return avA - avB;
      } else if (sortBy === 'recenti') {
        const ta = toMillis(a.data_aggiunta);
        const tb = toMillis(b.data_aggiunta);
        if (tb !== ta) return tb - ta;
      } else if (sortBy === 'voto') {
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
  }, [books, ownersMap, publisherFilter, searchQuery, filterStato, sortBy, now, wishlist, statsMap, user?.uid]);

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
  const showTopRated = !searchQuery.trim() && filterStato === 'tutti' && !publisherFilter && topRatedBooks.length >= 2;

  const filterChips = [
    { id: 'tutti', label: 'Tutti', count: counts.total },
    { id: 'disponibili', label: 'Disponibili', count: counts.available },
    { id: 'prestito', label: 'In prestito', count: counts.loaned },
    ...(counts.expired > 0 ? [{ id: 'scaduti', label: 'Scaduti', count: counts.expired, danger: true }] : []),
    ...(counts.saved > 0 ? [{ id: 'salvati', label: 'Da leggere', count: counts.saved }] : []),
    ...(counts.publishedByMe > 0 ? [{ id: 'miei', label: 'Pubblicati da me', count: counts.publishedByMe }] : []),
  ];

  const handleSelectPublisher = (e, owner) => {
    e.stopPropagation();
    if (!owner) return;
    setPublisherFilter((prev) => (prev?.key === owner.key ? null : { key: owner.key, name: owner.nome }));
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Greeting + Clean Metrics & Quick Surprise CTA */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)] text-balance">
            {timeGreeting}, {firstName}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs sm:text-sm text-[var(--ink-secondary)] tabular-nums">
            <span>
              <strong className="font-bold text-[var(--ok-text)]">{counts.available}</strong>{' '}
              {counts.available === 1 ? 'disponibile' : 'disponibili'}
            </span>
            <span aria-hidden="true" className="text-[var(--ink-muted)]">·</span>
            <span>
              <strong className="font-semibold text-[var(--ink-primary)]">{counts.loaned}</strong> in prestito
            </span>
            <span aria-hidden="true" className="text-[var(--ink-muted)]">·</span>
            <span>{counts.total} totali</span>
            {counts.saved > 0 && (
              <>
                <span aria-hidden="true" className="text-[var(--ink-muted)] hidden sm:inline">·</span>
                <span className="hidden sm:inline text-[var(--brand-soft-text)] font-semibold">
                  {counts.saved} da leggere
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            onClick={handleSurpriseMe}
            className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-[var(--bg-card-solid)] text-[var(--brand-soft-text)] hover:bg-[var(--brand-soft)] shadow-[var(--shadow-card)] text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors"
          >
            <Shuffle size={14} strokeWidth={2} />
            <span>Consigliami un libro</span>
          </motion.button>
        </div>
      </div>

      {/* Urgent Personal Loan Reminder Banner (only when user has expired or soon-expiring loans) */}
      {(urgentMyLoans.expired.length > 0 || urgentMyLoans.soon.length > 0) && (
        <div
          className={`rounded-2xl px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
            urgentMyLoans.expired.length > 0
              ? 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
              : 'bg-[var(--warn-soft)] text-[var(--warn-text)]'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            {urgentMyLoans.expired.length > 0 ? (
              <AlertTriangle size={16} strokeWidth={2.2} className="shrink-0" />
            ) : (
              <Clock size={16} strokeWidth={2.1} className="shrink-0" />
            )}
            <p className="text-xs sm:text-sm font-semibold leading-snug">
              {urgentMyLoans.expired.length > 0
                ? urgentMyLoans.expired.length === 1
                  ? `Il prestito di "${urgentMyLoans.expired[0].titolo}" è scaduto.`
                  : `Hai ${urgentMyLoans.expired.length} prestiti scaduti da restituire.`
                : urgentMyLoans.soon.length === 1
                ? `"${urgentMyLoans.soon[0].titolo}" scade tra ${tempoRimanente(urgentMyLoans.soon[0].scadenza, now)}.`
                : `Hai ${urgentMyLoans.soon.length} prestiti in scadenza nei prossimi 3 giorni.`}
            </p>
          </div>
          {onGoLoans && (
            <button
              type="button"
              onClick={onGoLoans}
              className="inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap shrink-0 underline underline-offset-2 self-start sm:self-center"
            >
              <span>Vai ai miei libri</span>
              <ArrowRight size={13} strokeWidth={2.2} />
            </button>
          )}
        </div>
      )}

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
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[var(--bg-card-solid)] text-[var(--ink-primary)] shadow-[var(--shadow-card)] flex items-center justify-center disabled:opacity-35 btn-press"
              >
                <ChevronLeft size={16} strokeWidth={2} />
              </button>
              <button
                type="button"
                aria-label="Scorri a destra"
                disabled={!canScrollRight}
                onClick={() => scrollCarousel(1)}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-[var(--bg-card-solid)] text-[var(--ink-primary)] shadow-[var(--shadow-card)] flex items-center justify-center disabled:opacity-35 btn-press"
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
                const owner = ownersMap.get(b.id);
                return (
                  <div
                    key={b.id}
                    onClick={() => onSelectBook(b.id)}
                    className="snap-start shrink-0 w-[238px] sm:w-[335px] lg:w-[365px] surface-card-interactive overflow-hidden flex items-center gap-2.5 sm:gap-3.5 p-2.5 sm:p-3.5 cursor-pointer group"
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
                      <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] font-bold mb-1 tabular-nums">
                        {rankIdx < 3 && (
                          <span className="text-[var(--brand-soft-text)]">#{rankIdx + 1}</span>
                        )}
                        {rankIdx < 3 && <span aria-hidden="true" className="text-[var(--ink-muted)]">·</span>}
                        <span
                          className={
                            b.stato === 'disponibile' ? 'text-[var(--ok-text)]' : 'text-[var(--warn-text)]'
                          }
                        >
                          {b.stato === 'disponibile' ? 'Disponibile' : 'In prestito'}
                        </span>
                      </div>
                      <h3
                        title={b.titolo}
                        className="font-display text-[13px] sm:text-base font-bold text-[var(--ink-primary)] leading-snug line-clamp-2"
                      >
                        {b.titolo}
                      </h3>
                      <p
                        title={b.autore}
                        className="text-[11px] sm:text-xs text-[var(--ink-secondary)] truncate mt-0.5"
                      >
                        {b.autore}
                      </p>
                      <div className="mt-1.5 flex items-center justify-between gap-2">
                        <StarDisplay rating={stats.average} count={stats.count} size="xs" />
                      </div>
                      {owner && (
                        <div className="mt-1.5 flex items-center gap-1.5 text-[10.5px] sm:text-[11px] text-[var(--ink-muted)] min-w-0">
                          <Avatar src={owner.avatar} name={owner.nome} size="2xs" />
                          <span className="truncate">
                            di <span className="font-semibold text-[var(--ink-secondary)]">{owner.nome}</span>
                          </span>
                        </div>
                      )}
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

      {/* Search + Sort + View Mode + Filter Bar */}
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
              placeholder="Cerca titolo, autore o chi l'ha pubblicato..."
              className="w-full rounded-xl sm:rounded-2xl bg-[var(--bg-card-solid)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] shadow-[var(--shadow-card)] pl-9 sm:pl-10 pr-8 sm:pr-12 py-2 sm:py-2.5 text-sm sm:text-base font-medium focus:outline-2 focus:outline-[var(--brand)]"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Cancella ricerca"
                className="absolute right-1.5 sm:right-2 top-1/2 -translate-y-1/2 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <X size={15} strokeWidth={1.75} />
              </button>
            ) : (
              <kbd className="hidden lg:inline-flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-muted)] text-[11px] font-bold pointer-events-none">
                /
              </kbd>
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
              className="w-[122px] sm:w-48 appearance-none rounded-xl sm:rounded-2xl bg-[var(--bg-card-solid)] text-[var(--ink-primary)] shadow-[var(--shadow-card)] pl-8 sm:pl-9 pr-6 sm:pr-9 py-2 sm:py-2.5 text-xs sm:text-sm font-semibold focus:outline-2 focus:outline-[var(--brand)]"
            >
              <option value="titolo">Ordine alfabetico</option>
              <option value="disponibili">Disponibili prima</option>
              <option value="recenti">Aggiunti di recente</option>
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

          {/* Grid / List View Switcher */}
          <div
            role="group"
            aria-label="Modalità visualizzazione"
            className="hidden sm:flex items-center p-1 rounded-2xl bg-[var(--bg-card-solid)] shadow-[var(--shadow-card)] shrink-0"
          >
            <button
              type="button"
              onClick={() => handleSetViewMode('grid')}
              aria-label="Vista a griglia"
              aria-pressed={viewMode === 'grid'}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors btn-press ${
                viewMode === 'grid'
                  ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <LayoutGrid size={16} strokeWidth={1.9} />
            </button>
            <button
              type="button"
              onClick={() => handleSetViewMode('list')}
              aria-label="Vista a lista"
              aria-pressed={viewMode === 'list'}
              className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors btn-press ${
                viewMode === 'list'
                  ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <List size={16} strokeWidth={1.9} />
            </button>
          </div>
        </div>

        {/* Filter Buttons + Mobile View Switcher */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar pb-0.5 sm:pb-1 flex-1">
            {filterChips.map((chip) => {
              const active = filterStato === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilterStato(chip.id)}
                  className={`relative z-10 inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl text-[11.5px] sm:text-sm font-semibold shrink-0 whitespace-nowrap transition-colors btn-press ${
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
                      className="absolute inset-0 rounded-xl -z-10 shadow-xs"
                    />
                  )}
                  {chip.danger && <AlertTriangle size={12} strokeWidth={2} />}
                  <span>{chip.label}</span>
                  <span
                    className={`tabular-nums text-[10.5px] sm:text-xs font-bold ${
                      active ? 'text-white/85' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {chip.count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Mobile compact Grid/List toggle */}
          <button
            type="button"
            onClick={() => handleSetViewMode(viewMode === 'grid' ? 'list' : 'grid')}
            aria-label={viewMode === 'grid' ? 'Passa a vista lista' : 'Passa a vista griglia'}
            className="sm:hidden w-9 h-9 rounded-xl bg-[var(--bg-card-solid)] text-[var(--ink-secondary)] shadow-[var(--shadow-card)] flex items-center justify-center shrink-0 btn-press"
          >
            {viewMode === 'grid' ? <List size={16} strokeWidth={1.9} /> : <LayoutGrid size={16} strokeWidth={1.9} />}
          </button>
        </div>

        {/* Active Publisher Filter Indicator */}
        {publisherFilter && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-soft-text)] px-3.5 py-2 text-xs sm:text-sm font-semibold">
            <div className="inline-flex items-center gap-2 min-w-0">
              <UserRound size={15} strokeWidth={2} className="shrink-0" />
              <span className="truncate">
                Pubblicati da <strong>{publisherFilter.name}</strong> ({filteredBooks.length})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPublisherFilter(null)}
              className="inline-flex items-center gap-1 text-xs font-bold whitespace-nowrap shrink-0 hover:underline"
            >
              <X size={13} strokeWidth={2.2} />
              <span>Mostra tutti</span>
            </button>
          </div>
        )}
      </div>

      {/* Books Grid / List */}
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
              setPublisherFilter(null);
            }}
            className="mt-4 px-4 py-2 rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-primary)] text-xs font-semibold btn-press"
          >
            Ripristina filtri
          </button>
        </div>
      ) : viewMode === 'list' ? (
        <div className="space-y-2.5 sm:space-y-3">
          {filteredBooks.map((b) => {
            const stats = statsMap.get(b.id) || { average: 0, count: 0 };
            const owner = ownersMap.get(b.id);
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
                className={`surface-card-interactive p-3 sm:p-4 flex items-center gap-3 sm:gap-4 cursor-pointer group ${
                  scaduto ? 'ring-1 ring-[var(--danger)]/55' : ''
                }`}
              >
                <BookCover
                  src={b.copertina}
                  title={b.titolo}
                  author={b.autore}
                  compact
                  className="w-12 sm:w-14 aspect-[2/3] rounded-lg sm:rounded-xl shrink-0"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] sm:text-xs font-bold mb-0.5">
                    {b.stato === 'disponibile' ? (
                      <span className="text-[var(--ok-text)] inline-flex items-center gap-1">
                        <Check size={11} strokeWidth={2.5} />
                        Disponibile
                      </span>
                    ) : scaduto ? (
                      <span className="text-[var(--danger-text)] inline-flex items-center gap-1">
                        <AlertTriangle size={11} strokeWidth={2.3} />
                        Scaduto · {tempoRimanente(b.scadenza, now)}
                      </span>
                    ) : (
                      <span className="text-[var(--warn-text)] inline-flex items-center gap-1 tabular-nums">
                        <Clock size={11} strokeWidth={2.1} />
                        In prestito a {borrower?.nome || 'compagno'} · {tempoRimanente(b.scadenza, now)}
                      </span>
                    )}
                  </div>

                  <h2
                    title={b.titolo}
                    className="font-display text-sm sm:text-base font-bold text-[var(--ink-primary)] leading-snug line-clamp-1"
                  >
                    {b.titolo}
                  </h2>

                  <p className="text-[11px] sm:text-xs text-[var(--ink-secondary)] truncate mt-0.5">
                    {b.autore}
                    {b.data_pubblicazione ? ` · ${b.data_pubblicazione}` : ''}
                  </p>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <StarDisplay rating={stats.average} count={stats.count} size="xs" />
                    {owner && (
                      <button
                        type="button"
                        onClick={(e) => handleSelectPublisher(e, owner)}
                        title={`Mostra i libri pubblicati da ${owner.nome}`}
                        className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs text-[var(--ink-muted)] hover:text-[var(--brand-soft-text)] transition-colors min-w-0"
                      >
                        <Avatar src={owner.avatar} name={owner.nome} size="2xs" />
                        <span className="truncate">
                          Pubblicato da <strong className="font-semibold text-[var(--ink-secondary)]">{owner.nome}</strong>
                        </span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                  <button
                    type="button"
                    aria-label={isSaved ? 'Rimuovi da Da leggere' : 'Salva in Da leggere'}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleWishlist(b.id);
                    }}
                    className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors btn-press ${
                      isSaved
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[#E11D48]'
                    }`}
                  >
                    <Heart size={15} strokeWidth={2} className={isSaved ? 'fill-current' : ''} />
                  </button>

                  {b.stato === 'disponibile' && (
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
                      className={`px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap ${
                        giaRichiesto
                          ? 'bg-[var(--bg-subtle)] text-[var(--ink-muted)] cursor-not-allowed'
                          : 'btn-brand'
                      }`}
                    >
                      {giaRichiesto ? 'In attesa' : requestingId === b.id ? 'Invio...' : 'Richiedi'}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-5">
          {filteredBooks.map((b, idx) => {
            const stats = statsMap.get(b.id) || { average: 0, count: 0 };
            const owner = ownersMap.get(b.id);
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
                    className={`absolute top-2 left-2 sm:top-2.5 sm:left-2.5 z-20 w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center transition-colors shadow-xs ${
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

                  {/* Publisher attribution row (visible on mobile & desktop, clickable to filter) */}
                  {owner && (
                    <button
                      type="button"
                      onClick={(e) => handleSelectPublisher(e, owner)}
                      title={`Pubblicato da ${owner.nome} — clicca per filtrare`}
                      className="mt-1.5 sm:mt-2 inline-flex items-center gap-1.5 text-left max-w-full group/pub hover:text-[var(--brand-soft-text)] transition-colors"
                    >
                      <Avatar src={owner.avatar} name={owner.nome} size="2xs" />
                      <span className="text-[10.5px] sm:text-[11.5px] text-[var(--ink-muted)] truncate">
                        <span className="hidden sm:inline">Pubblicato da </span>
                        <span className="sm:hidden">di </span>
                        <strong className="font-semibold text-[var(--ink-secondary)] group-hover/pub:text-[var(--brand-soft-text)]">
                          {owner.nome}
                        </strong>
                      </span>
                    </button>
                  )}

                  <div className="mt-1.5 sm:mt-2.5">
                    <StarDisplay rating={stats.average} count={stats.count} size="xs" />
                  </div>

                  {b.trama && (
                    <p className="hidden sm:line-clamp-2 lg:line-clamp-3 mt-2.5 text-xs text-[var(--ink-muted)] leading-relaxed text-pretty">
                      {b.trama}
                    </p>
                  )}

                  <div className="mt-auto pt-2.5 sm:pt-4">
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
