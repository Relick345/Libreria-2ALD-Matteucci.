import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Search,
  X,
  Heart,
  AlertTriangle,
  Clock,
  Check,
  BookX,
  Star,
  LayoutGrid,
  List,
  Shuffle,
  UserRound,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  BookCheck,
  ListPlus,
  ListChecks,
  Sparkles,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../hooks/useLibrary';
import {
  DAY_MS,
  computeBookStats,
  isScaduto,
  normalizeText,
  resolveUser,
  toMillis,
  joinMeta,
  waitlistPosition,
  restituzioneInAttesa,
  scadenzaLabel,
} from '../lib/utils';
import { Avatar } from './Avatar';
import { BookAuraStage, BookCover } from './BookCover';
import { StarDisplay } from './StarRating';
import { BookRoulette } from './BookRoulette';
import { ShelfHero } from './ShelfHero';
import { SortMenu } from './SortMenu';
import { LoanStamp } from './Book3D';
import { coverNear, flyToBackpack } from '../lib/coverFlight';

function loadCatalogViewMode() {
  try {
    return localStorage.getItem('libreria_catalog_view') === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
}

/* --- Formattazione italiana condivisa da questa vista --- */
const voteFormatter = new Intl.NumberFormat('it-IT', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
/** Voto con virgola decimale: 5,0 (mai 5.0). */
const fmtVote = (n) => voteFormatter.format(Number(n) || 0);
/** Singolare/plurale: plural(1, 'recensione', 'recensioni') -> 'recensione'. */
const plural = (n, singolare, plurale) => (n === 1 ? singolare : plurale);
/** Genere del libro, se presente nei dati (campo `genere` o `categoria`). */
const bookGenre = (b) => (b?.genere || b?.categoria || '').trim();

const GENRE_COLORS = ['#7C3AED', '#0EA5E9', '#F59E0B', '#10B981', '#E11D48', '#6366F1', '#D97706', '#0891B2'];
const genreColor = (name) => {
  let hash = 0;
  for (const ch of String(name)) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return GENRE_COLORS[hash % GENRE_COLORS.length];
};

/** Versione breve per le card: "scade tra 2g", "scaduto da 3g". */
function scadenzaBreve(scadenza, now) {
  const ms = toMillis(scadenza);
  if (!ms) return '';
  const startOfDay = (t) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const giorni = Math.round((startOfDay(ms) - startOfDay(now)) / DAY_MS);
  if (giorni < 0) return `scaduto da ${-giorni}g`;
  if (giorni === 0) return ms <= now ? 'scaduto oggi' : 'scade oggi';
  if (giorni === 1) return 'scade domani';
  return `scade tra ${giorni}g`;
}

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/* Cuore con burst di particelle (solo transform/opacity) quando si salva. */
function WishlistHeart({ saved, onToggle, className = '', iconSize = 13 }) {
  const reduce = useReducedMotion();
  const [burst, setBurst] = useState(0);
  return (
    <motion.button
      type="button"
      whileTap={reduce ? undefined : { scale: 0.84 }}
      aria-label={saved ? 'Rimuovi da Da leggere' : 'Salva in Da leggere'}
      aria-pressed={saved}
      onClick={(e) => {
        e.stopPropagation();
        if (!saved && !reduce) setBurst((b) => b + 1);
        if (!saved) flyToBackpack(coverNear(e.currentTarget));
        onToggle();
      }}
      className={className}
    >
      <motion.span
        animate={saved ? { scale: [1, 1.35, 0.92, 1] } : { scale: 1 }}
        transition={{ duration: 0.32, ease: [0.23, 1, 0.32, 1] }}
        className="inline-flex"
      >
        <Heart size={iconSize} strokeWidth={2} className={saved ? 'fill-current' : ''} />
      </motion.span>
      {burst > 0 &&
        [0, 60, 120, 180, 240, 300].map((deg) => {
          const rad = (deg * Math.PI) / 180;
          return (
            <motion.span
              key={`${burst}-${deg}`}
              aria-hidden="true"
              className="heart-particle"
              style={{ backgroundColor: deg % 120 === 0 ? '#FBBF24' : '#E11D48' }}
              initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
              animate={{ x: Math.cos(rad) * 20, y: Math.sin(rad) * 20, scale: 0.2, opacity: 0 }}
              transition={{ duration: 0.45, ease: [0.23, 1, 0.32, 1] }}
              onAnimationComplete={deg === 0 ? () => setBurst(0) : undefined}
            />
          );
        })}
    </motion.button>
  );
}

function GroupHeading({ label, count }) {
  return (
    <h2 className="col-span-full flex items-baseline gap-2 px-1 pt-3 first:pt-0 font-display text-sm sm:text-base font-bold text-[var(--ink-primary)]">
      {label}
      <span className="text-xs font-semibold text-[var(--ink-muted)] tabular-nums">{count}</span>
    </h2>
  );
}

/* Ordini del catalogo. "Disponibili" mette in fila anche il resto: prima
   chi si puo' prendere ora, poi chi torna prima, in fondo gli scaduti. */
const SORTS = [
  { id: 'titolo', label: 'Dalla A alla Z' },
  { id: 'disponibili', label: 'Disponibili', hint: 'Poi in prestito, poi scaduti' },
  { id: 'recenti', label: 'Più recenti' },
  { id: 'voto', label: 'Voto più alto' },
  { id: 'recensioni', label: 'Più discussi' },
  { id: 'anno', label: 'Anno di uscita' },
];
const STATUS_GROUPS = ['Disponibili', 'In prestito', 'Scaduti'];
const statusRank = (b, now) => (b.stato === 'disponibile' ? 0 : isScaduto(b.scadenza, now) ? 2 : 1);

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
    waitlist,
    toggleWaitlist,
    isLoaded,
    dataError,
  } = useLibrary();

  const [searchQuery, setSearchQuery] = useState('');
  const [filterStato, setFilterStato] = useState('tutti');
  const [publisherFilter, setPublisherFilter] = useState(null); // { key, name }
  const [genreFilter, setGenreFilter] = useState(null);
  const reduceMotion = useReducedMotion();
  const [sortBy, setSortBy] = useState('titolo');
  const [viewMode, setViewMode] = useState(loadCatalogViewMode);
  const [requestingId, setRequestingId] = useState(null);

  const searchInputRef = useRef(null);
  const markRef = useRef(null);
  // La barra prende lo sfondo solo quando e' ferma sotto l'intestazione.
  const [stuck, setStuck] = useState(false);
  const stuckRef = useCallback((el) => {
    markRef.current = el;
    if (!el) return undefined;
    const seen = new IntersectionObserver(([e]) => setStuck(!e.isIntersecting && e.boundingClientRect.top < 200), {
      rootMargin: '-72px 0px 0px 0px',
    });
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  const [roulette, setRoulette] = useState(null); // { pool, pick }
  // Libri richiesti in questa visita: solo su questi il timbro "cade".
  const [stampedIds, setStampedIds] = useState(() => new Set());

  // Cambiata la scelta, si riparte dal primo risultato e non da meta' lista.
  const choice = [filterStato, sortBy, genreFilter, publisherFilter?.key].join('|');
  const lastChoice = useRef(choice);
  useEffect(() => {
    if (lastChoice.current === choice) return;
    lastChoice.current = choice;
    const mark = markRef.current;
    if (!mark) return;
    const top = mark.getBoundingClientRect().top - document.querySelector('.app-header').offsetHeight;
    if (top < 0) window.scrollBy({ top, behavior: 'instant' });
  }, [choice]);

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
    const mine = books.filter(
      (b) => b.stato === 'noleggiato' && b.noleggiato_da_uid === user.uid && !restituzioneInAttesa(requests, b)
    );
    const expired = mine.filter((b) => isScaduto(b.scadenza, now));
    const soon = mine.filter((b) => {
      if (!b.scadenza || isScaduto(b.scadenza, now)) return false;
      return toMillis(b.scadenza) - now <= 3 * DAY_MS;
    });
    return { expired, soon };
  }, [books, requests, user?.uid, now]);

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

  // Consigliati per te: disponibili, non ancora letti, ordinati per voto della classe
  const consigliati = useMemo(() => {
    const readIds = new Set(userData.libri_letti || []);
    return books
      .filter((b) => b.stato === 'disponibile' && !readIds.has(b.id))
      .map((b) => ({ book: b, stats: statsMap.get(b.id) || { average: 0, count: 0 } }))
      .filter((x) => x.stats.count > 0)
      .sort((a, b) => b.stats.average * Math.log2(b.stats.count + 1) - a.stats.average * Math.log2(a.stats.count + 1))
      .slice(0, 4);
  }, [books, statsMap, userData.libri_letti]);

  // Libri tornati disponibili per cui sei il PRIMO in coda: avviso in
  // cima al catalogo solo a chi tocca, lo stesso ordine della coda.
  const waitlistReturned = useMemo(() => {
    if (!user?.uid || !Array.isArray(waitlist)) return [];
    const myIds = new Set(
      waitlist.filter((w) => w.richiedente_uid === user.uid).map((w) => w.libroId)
    );
    return books.filter(
      (b) =>
        myIds.has(b.id) &&
        b.stato === 'disponibile' &&
        waitlistPosition(waitlist, b.id, user.uid) === 1
    );
  }, [books, waitlist, user?.uid]);

  // Generi presenti in catalogo (solo se i dati li hanno): chip colorate.
  const genres = useMemo(() => {
    const countsByGenre = new Map();
    for (const b of books) {
      const g = bookGenre(b);
      if (g) countsByGenre.set(g, (countsByGenre.get(g) || 0) + 1);
    }
    return [...countsByGenre.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'it'));
  }, [books]);

  // Libro del giorno: scelta stabile per data tra i più votati (o tutto il catalogo).
  const libroDelGiorno = useMemo(() => {
    const pool = topRatedBooks.length > 0 ? topRatedBooks : books;
    if (pool.length === 0) return null;
    const d = new Date(now);
    const dayIndex = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
    return pool[dayIndex % pool.length];
  }, [books, topRatedBooks, now]);

  const inWaitlist = (bookId) =>
    Array.isArray(waitlist) &&
    waitlist.some((w) => w.libroId === bookId && w.richiedente_uid === user?.uid);

  const handleSurpriseMe = () => {
    const readIds = new Set(userData.libri_letti || []);
    const unreadAvailable = books.filter((b) => b.stato === 'disponibile' && !readIds.has(b.id));
    const anyAvailable = books.filter((b) => b.stato === 'disponibile');
    const pool = unreadAvailable.length > 0 ? unreadAvailable : anyAvailable.length > 0 ? anyAvailable : books;
    if (pool.length === 0) return;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length < 2 || prefersReducedMotion()) {
      onSelectBook(pick.id);
      return;
    }
    setRoulette({ pool, pick });
  };

  const filteredBooks = useMemo(() => {
    const q = normalizeText(searchQuery);
    const list = books.filter((b) => {
      const owner = ownersMap.get(b.id);
      if (publisherFilter && owner?.key !== publisherFilter.key) return false;

      if (genreFilter && bookGenre(b) !== genreFilter) return false;
      const matchText =
        !q ||
        normalizeText(b.titolo).includes(q) ||
        normalizeText(b.autore).includes(q) ||
        normalizeText(bookGenre(b)).includes(q) ||
        normalizeText(owner?.nome).includes(q);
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
        const ra = statusRank(a, now);
        const rb = statusRank(b, now);
        if (ra !== rb) return ra - rb;
        const da = toMillis(a.scadenza);
        const db = toMillis(b.scadenza);
        // In prestito: prima chi torna prima. Scaduti: prima i piu' vecchi.
        if (ra > 0 && da !== db) return da - db;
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
  }, [books, ownersMap, publisherFilter, genreFilter, searchQuery, filterStato, sortBy, now, wishlist, statsMap, user?.uid]);
  // La scheda si sfoglia nello stesso ordine della griglia.
  // Ordinando per disponibilita', un titoletto apre ogni gruppo.
  const groupStart = useMemo(() => {
    const starts = new Map();
    if (sortBy !== 'disponibili') return starts;
    const counts = [0, 0, 0];
    filteredBooks.forEach((b) => (counts[statusRank(b, now)] += 1));
    let last = -1;
    for (const b of filteredBooks) {
      const rank = statusRank(b, now);
      if (rank !== last) starts.set(b.id, { label: STATUS_GROUPS[rank], count: counts[rank] });
      last = rank;
    }
    return starts.size > 1 ? starts : new Map();
  }, [filteredBooks, sortBy, now]);
  const browseIds = useMemo(() => filteredBooks.map((b) => b.id), [filteredBooks]);

  if (books.length === 0) {
    if (dataError) {
      return (
        <div className="surface-card p-12 text-center" role="alert">
          <AlertTriangle size={36} strokeWidth={1.5} className="mx-auto text-[var(--danger-text)] mb-3" />
          <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
            Catalogo non caricato
          </h2>
          <p className="text-sm text-[var(--ink-secondary)] mt-1">
            Qualcosa è andato storto nel caricamento dei libri. Controlla la connessione e riprova.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 px-5 min-h-[48px] py-3 rounded-2xl btn-brand text-sm font-semibold btn-press"
          >
            Riprova
          </button>
        </div>
      );
    }
    if (!isLoaded) {
      return (
        <div className="surface-card p-12 text-center" role="status" aria-label="Caricamento catalogo">
          <div className="skeleton skeleton-cover w-20 mx-auto mb-4" />
          <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
            Caricamento catalogo…
          </h2>
          <p className="text-sm text-[var(--ink-secondary)] mt-1">Un attimo, stiamo prendendo i libri.</p>
        </div>
      );
    }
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
  // Vetrina e consigli solo sfogliando: con una scelta fatta contano i risultati.
  const isBrowsing = !searchQuery.trim() && sortBy === 'titolo' && filterStato === 'tutti' && !publisherFilter && !genreFilter;
  const showTopRated = isBrowsing && topRatedBooks.length >= 3;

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
    <div className="space-y-3 sm:space-y-6">
      {/* Saluto + statistiche in una sola riga compatta */}
      <div className="flex items-baseline justify-between gap-3 min-w-0">
        <h1 className="font-display text-lg sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)] truncate">
          {timeGreeting}, {firstName}
        </h1>
        <p className="shrink-0 text-caption sm:text-sm text-[var(--ink-secondary)] tabular-nums whitespace-nowrap">
          <strong className="font-bold text-[var(--ok-text)]">{counts.available}</strong>{' '}
          {plural(counts.available, 'libero', 'liberi')}
          <span aria-hidden="true" className="text-[var(--ink-muted)]"> · </span>
          <strong className="font-semibold text-[var(--ink-primary)]">{counts.loaned}</strong> in prestito
          <span className="hidden sm:inline">
            <span aria-hidden="true" className="text-[var(--ink-muted)]"> · </span>
            {counts.total} {plural(counts.total, 'totale', 'totali')}
          </span>
        </p>
      </div>

      {/* Avviso scadenze personali: una riga sola, tutta tappabile */}
      {(urgentMyLoans.expired.length > 0 || urgentMyLoans.soon.length > 0) && (
        <button
          type="button"
          onClick={onGoLoans}
          disabled={!onGoLoans}
          aria-label="Vai ai miei libri per gestire le scadenze"
          className={`w-full min-h-[44px] rounded-2xl px-3.5 py-2 flex items-center gap-2 text-left btn-press ${
            urgentMyLoans.expired.length > 0
              ? 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
              : 'bg-[var(--warn-soft)] text-[var(--warn-text)]'
          }`}
        >
          {urgentMyLoans.expired.length > 0 ? (
            <AlertTriangle size={16} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />
          ) : (
            <Clock size={16} strokeWidth={2.1} className="shrink-0" aria-hidden="true" />
          )}
          <span className="flex-1 min-w-0 truncate text-xs sm:text-sm font-semibold">
            {urgentMyLoans.expired.length > 0
              ? urgentMyLoans.expired.length === 1
                ? `Prestito scaduto: «${urgentMyLoans.expired[0].titolo}»`
                : `Hai ${urgentMyLoans.expired.length} prestiti scaduti da restituire`
              : urgentMyLoans.soon.length === 1
              ? `«${urgentMyLoans.soon[0].titolo}» ${scadenzaLabel(urgentMyLoans.soon[0].scadenza, now)}`
              : `${urgentMyLoans.soon.length} prestiti in scadenza entro 3 giorni`}
          </span>
          <span className="inline-flex items-center gap-0.5 text-xs font-bold whitespace-nowrap shrink-0">
            <span className="hidden min-[400px]:inline">I miei libri</span>
            <ArrowRight size={14} strokeWidth={2.2} aria-hidden="true" />
          </span>
        </button>
      )}

      {waitlistReturned.length > 0 && (
        <button
          type="button"
          onClick={() => onSelectBook(waitlistReturned[0].id)}
          aria-label={`Apri ${waitlistReturned[0].titolo}, tornato disponibile`}
          className="w-full min-h-[44px] rounded-2xl px-3.5 py-2 bg-[var(--ok-soft)] text-[var(--ok-text)] flex items-center gap-2 text-left btn-press"
        >
          <BookCheck size={16} strokeWidth={2.1} className="shrink-0" aria-hidden="true" />
          <span className="flex-1 min-w-0 truncate text-xs sm:text-sm font-bold">
            {waitlistReturned.length === 1
              ? `«${waitlistReturned[0].titolo}» è tornato disponibile e sei il primo in coda: richiedilo ora!`
              : `«${waitlistReturned[0].titolo}» e ${waitlistReturned.length - 1 === 1 ? 'un altro libro' : `altri ${waitlistReturned.length - 1} libri`} per cui sei primo in coda sono tornati disponibili`}
          </span>
          <ArrowRight size={14} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />
        </button>
      )}

      {/* Ricerca sticky subito sotto l'header, con chip Consigliami accanto */}
      <div ref={stuckRef} className="stuck-mark" aria-hidden="true" />
      <div className="sticky-search space-y-2 py-2" data-stuck={stuck || undefined}>
        <div className="flex flex-row gap-2 sm:gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search
              size={15}
              strokeWidth={1.75}
              aria-hidden="true"
              className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none"
            />
            <input
              ref={searchInputRef}
              type="search"
              enterKeyHint="search"
              aria-label="Cerca nel catalogo"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Titolo o autore"
              className="w-full min-h-[44px] rounded-xl sm:rounded-2xl bg-[var(--bg-card-solid)] text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] shadow-[var(--shadow-card)] pl-9 sm:pl-10 pr-12 py-2 sm:py-2.5 text-sm sm:text-base font-medium focus:outline-2 focus:outline-[var(--brand)]"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Cancella ricerca"
                className="absolute right-0 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full flex items-center justify-center text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)]"
              >
                <X size={15} strokeWidth={1.75} />
              </button>
            ) : (
              <kbd aria-hidden="true" className="hidden lg:inline-flex items-center justify-center absolute right-3 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-md bg-[var(--bg-subtle)] text-[var(--ink-muted)] text-caption font-bold pointer-events-none">
                /
              </kbd>
            )}
          </div>

          <motion.button
            type="button"
            whileTap={reduceMotion ? undefined : { scale: 0.96 }}
            onClick={handleSurpriseMe}
            aria-label="Consigliami un libro a sorpresa"
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 sm:px-4 rounded-xl sm:rounded-2xl btn-brand text-xs sm:text-sm font-bold whitespace-nowrap shrink-0"
          >
            <Shuffle size={14} strokeWidth={2.1} aria-hidden="true" />
            <span>Consigliami</span>
          </motion.button>

          {/* Grid / List View Switcher (desktop) */}
          <div
            role="group"
            aria-label="Modalità visualizzazione"
            className="hidden sm:flex items-center p-0.5 rounded-2xl bg-[var(--bg-card-solid)] shadow-[var(--shadow-card)] shrink-0"
          >
            <button
              type="button"
              onClick={() => handleSetViewMode('grid')}
              aria-label="Vista a griglia"
              aria-pressed={viewMode === 'grid'}
              className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors btn-press ${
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
              className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors btn-press ${
                viewMode === 'list'
                  ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                  : 'text-[var(--ink-muted)] hover:text-[var(--ink-primary)]'
              }`}
            >
              <List size={16} strokeWidth={1.9} />
            </button>
          </div>
        </div>

        {/* Filtri stato + generi colorati, ordinamento e vista */}
        <div className="flex items-center gap-2">
          <div className="chip-scroll flex items-center gap-1.5 overflow-x-auto overscroll-x-contain hide-scrollbar flex-1 min-w-0 pr-1 [mask-image:linear-gradient(to_right,black_92%,transparent)]">
            {filterChips.map((chip) => {
              const active = filterStato === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilterStato(chip.id)}
                  aria-pressed={active}
                  className={`relative z-10 inline-flex items-center gap-1 sm:gap-1.5 min-h-[44px] px-3 sm:px-3.5 py-2 rounded-full text-caption sm:text-sm font-semibold shrink-0 whitespace-nowrap transition-colors btn-press ${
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
                      transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 450, damping: 32 }}
                      style={
                        chip.danger
                          ? { backgroundColor: '#DC2626' }
                          : { backgroundImage: 'linear-gradient(135deg, var(--brand), var(--brand-to))' }
                      }
                      className="absolute inset-0 rounded-full -z-10 shadow-xs"
                    />
                  )}
                  {chip.danger && <AlertTriangle size={12} strokeWidth={2} aria-hidden="true" />}
                  <span>{chip.label}</span>
                  <span
                    className={`tabular-nums text-micro sm:text-xs font-bold ${
                      active ? 'text-white/85' : 'text-[var(--ink-muted)]'
                    }`}
                  >
                    {chip.count}
                  </span>
                </button>
              );
            })}

            {genres.length >= 2 && (
              <>
                <span aria-hidden="true" className="w-px h-6 bg-[var(--border-subtle)] shrink-0 mx-0.5" />
                {genres.map(({ name, count }) => {
                  const active = genreFilter === name;
                  const color = genreColor(name);
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setGenreFilter(active ? null : name)}
                      aria-pressed={active}
                      aria-label={`Filtra per genere ${name}, ${count} ${plural(count, 'libro', 'libri')}`}
                      style={active ? { backgroundColor: color } : undefined}
                      className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 sm:px-3.5 py-2 rounded-full text-caption sm:text-sm font-semibold shrink-0 whitespace-nowrap transition-colors btn-press ${
                        active
                          ? 'text-white'
                          : 'bg-[var(--bg-card-solid)] text-[var(--ink-secondary)] shadow-[var(--shadow-card)]'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        style={{ backgroundColor: active ? '#fff' : color }}
                        className="w-2 h-2 rounded-full shrink-0"
                      />
                      <span>{name}</span>
                      <span className={`tabular-nums text-micro sm:text-xs font-bold ${active ? 'text-white/85' : 'text-[var(--ink-muted)]'}`}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </>
            )}
          </div>

          <SortMenu value={sortBy} options={SORTS} onChange={setSortBy} />

          {/* Mobile compact Grid/List toggle */}
          <button
            type="button"
            onClick={() => handleSetViewMode(viewMode === 'grid' ? 'list' : 'grid')}
            aria-label={viewMode === 'grid' ? 'Passa a vista lista' : 'Passa a vista griglia'}
            className="sm:hidden w-11 h-11 rounded-full bg-[var(--bg-card-solid)] text-[var(--ink-secondary)] shadow-[var(--shadow-card)] flex items-center justify-center shrink-0 btn-press"
          >
            {viewMode === 'grid' ? <List size={16} strokeWidth={1.9} /> : <LayoutGrid size={16} strokeWidth={1.9} />}
          </button>
        </div>

        {/* Active Publisher Filter Indicator */}
        {publisherFilter && (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-soft-text)] pl-3.5 pr-1.5 text-xs sm:text-sm font-semibold">
            <div className="inline-flex items-center gap-2 min-w-0">
              <UserRound size={15} strokeWidth={2} className="shrink-0" aria-hidden="true" />
              <span className="truncate">
                Pubblicati da <strong>{publisherFilter.name}</strong> ({filteredBooks.length})
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPublisherFilter(null)}
              className="inline-flex items-center gap-1 min-h-[44px] px-2.5 text-xs font-bold whitespace-nowrap shrink-0 hover:underline"
            >
              <X size={13} strokeWidth={2.2} aria-hidden="true" />
              <span>Mostra tutti</span>
            </button>
          </div>
        )}
      </div>

      {showTopRated && (
        <ShelfHero
          books={topRatedBooks}
          statsMap={statsMap}
          genreOf={bookGenre}
          genreColor={genreColor}
          formatVote={fmtVote}
          onSelectBook={onSelectBook}
        />
      )}

      {/* Libro del giorno: striscia compatta, scelta stabile per data */}
      {isBrowsing && libroDelGiorno && (
        <button
          type="button"
          onClick={() => onSelectBook(libroDelGiorno.id)}
          aria-label={`Libro del giorno: apri la scheda di ${libroDelGiorno.titolo}`}
          className="surface-card-interactive w-full min-h-[64px] p-2.5 sm:p-3 flex items-center gap-3 text-left cursor-pointer"
        >
          <span className="block w-12 sm:w-14 shrink-0"><BookCover src={libroDelGiorno.copertina} title={libroDelGiorno.titolo} author={libroDelGiorno.autore} genre={bookGenre(libroDelGiorno)} compact className="w-full aspect-[2/3] rounded-md" /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-micro font-extrabold uppercase tracking-[0.14em] text-[var(--brand-soft-text)]">
              Libro del giorno
            </span>
            <span title={libroDelGiorno.titolo} className="block font-display text-sm sm:text-base font-bold text-[var(--ink-primary)] leading-snug truncate">
              {libroDelGiorno.titolo}
            </span>
            <span className="block text-caption sm:text-xs text-[var(--ink-muted)] truncate">
              {joinMeta(
                libroDelGiorno.autore,
                statsMap.get(libroDelGiorno.id)?.count > 0 && `★ ${fmtVote(statsMap.get(libroDelGiorno.id).average)}`,
                libroDelGiorno.stato === 'disponibile' ? 'Disponibile' : 'In prestito'
              )}
            </span>
          </span>
          <ArrowRight size={16} strokeWidth={2} className="shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
        </button>
      )}

      {/* Consigliati per te: card uniformi, altezza fissa, voto + genere */}
      {isBrowsing && consigliati.length >= 2 && (
        <motion.section
          aria-label="Consigliati per te"
          initial={reduceMotion ? false : { opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ type: 'spring', stiffness: 320, damping: 30 }}
          className="space-y-2 sm:space-y-3"
        >
          <h2 className="font-display text-sm sm:text-base font-bold text-[var(--ink-primary)] inline-flex items-center gap-1.5">
            <Sparkles size={15} strokeWidth={2} className="text-[var(--brand-soft-text)]" aria-hidden="true" />
            <span>Consigliati per te</span>
          </h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
            {consigliati.map(({ book: b, stats }, i) => {
              const genere = bookGenre(b);
              return (
                <motion.button
                  key={b.id}
                  type="button"
                  initial={reduceMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: reduceMotion ? 0 : i * 0.06, duration: 0.3, ease: [0.23, 1, 0.32, 1] }}
                  onClick={() => onSelectBook(b.id)}
                  aria-label={`Apri la scheda di ${b.titolo}, votato ${fmtVote(stats.average)} dalla classe`}
                  className="surface-card-interactive h-[100px] sm:h-[112px] w-full min-w-0 p-2.5 sm:p-3.5 flex items-center gap-2.5 text-left cursor-pointer"
                >
                  <BookCover src={b.copertina} title={b.titolo} author={b.autore} genre={bookGenre(b)} compact className="w-12 aspect-[2/3] rounded-lg shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span title={b.titolo} className="block font-display text-xs sm:text-sm font-bold text-[var(--ink-primary)] leading-snug line-clamp-2">
                      {b.titolo}
                    </span>
                    <span className="mt-1 flex items-center gap-1.5 min-w-0 text-micro sm:text-caption font-semibold text-[var(--ink-secondary)]">
                      <span className="inline-flex items-center gap-1 shrink-0 tabular-nums">
                        <Star size={11} strokeWidth={2} className="text-[#F59E0B] fill-[#F59E0B]" aria-hidden="true" />
                        {fmtVote(stats.average)}
                        <span className="font-medium text-[var(--ink-muted)]">({stats.count})</span>
                      </span>
                    </span>
                    <span className="mt-1 flex items-center gap-1.5 text-micro sm:text-caption text-[var(--ink-secondary)]">
                      {genere && (
                        <span aria-hidden="true" style={{ backgroundColor: genreColor(genere) }} className="w-1.5 h-1.5 rounded-full shrink-0" />
                      )}
                      <span className="truncate">{genere || b.autore}</span>
                    </span>
                  </span>
                </motion.button>
              );
            })}
          </div>
        </motion.section>
      )}

      {/* Books Grid / List */}
      {!isBrowsing && filteredBooks.length > 0 && groupStart.size === 0 && (
        <p role="status" className="text-xs sm:text-sm text-[var(--ink-muted)] tabular-nums px-1 pt-1 pb-0.5">
          {filteredBooks.length} {plural(filteredBooks.length, 'libro trovato', 'libri trovati')}
          {searchQuery.trim() ? ` per «${searchQuery.trim()}»` : ''}
          {genreFilter ? ` · genere ${genreFilter}` : ''}
        </p>
      )}
      {filteredBooks.length === 0 ? (
        <div className="surface-card px-6 py-10 sm:p-12 text-center">
          <span className="mx-auto mb-3 w-12 h-12 rounded-2xl bg-[var(--brand-soft)] text-[var(--brand-soft-text)] flex items-center justify-center">
            <BookX size={22} strokeWidth={1.75} aria-hidden="true" />
          </span>
          <p className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)]">
            Nessun libro trovato
          </p>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-1 max-w-sm mx-auto text-pretty">
            {searchQuery.trim()
              ? `Nessun risultato per «${searchQuery.trim()}»${genreFilter ? ` nel genere ${genreFilter}` : ''}. Controlla l'ortografia o prova con il nome dell'autore.`
              : 'Con questi filtri non resta nessun libro. Prova ad allargarli un po\'.'}
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setFilterStato('tutti');
              setPublisherFilter(null);
              setGenreFilter(null);
            }}
            className="mt-4 px-5 min-h-[44px] py-2.5 rounded-xl btn-brand text-sm font-bold btn-press"
          >
            Mostra tutto il catalogo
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
              <React.Fragment key={b.id}>
              {groupStart.has(b.id) && <GroupHeading {...groupStart.get(b.id)} />}
              <article
                onClick={() => onSelectBook(b.id, browseIds)}
                className={`surface-card-interactive p-3 sm:p-4 flex items-center gap-3 sm:gap-4 cursor-pointer group ${
                  scaduto ? 'ring-1 ring-[var(--danger)]/55' : ''
                }`}
              >
                <BookCover
                  src={b.copertina}
                  title={b.titolo}
                  author={b.autore}
                  genre={bookGenre(b)}
                  compact
                  className="w-12 sm:w-14 aspect-[2/3] rounded-lg sm:rounded-xl shrink-0"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-micro sm:text-xs font-bold mb-0.5">
                    {b.stato === 'disponibile' ? (
                      <span className="text-[var(--ok-text)] inline-flex items-center gap-1">
                        <Check size={11} strokeWidth={2.5} />
                        Disponibile
                      </span>
                    ) : scaduto ? (
                      <span className="text-[var(--danger-text)] inline-flex items-center gap-1">
                        <AlertTriangle size={11} strokeWidth={2.3} />
                        {scadenzaLabel(b.scadenza, now)}
                      </span>
                    ) : (
                      <span className="text-[var(--warn-text)] inline-flex items-center gap-1 tabular-nums">
                        <Clock size={11} strokeWidth={2.1} />
                        In prestito a {borrower?.nome || 'compagno'} · {scadenzaLabel(b.scadenza, now)}
                      </span>
                    )}
                  </div>

                  <h2
                    title={b.titolo}
                    className="font-display text-sm sm:text-base font-bold text-[var(--ink-primary)] leading-snug line-clamp-1"
                  >
                    {b.titolo}
                  </h2>

                  <p className="text-caption sm:text-xs text-[var(--ink-secondary)] truncate mt-0.5">
                    {b.autore}
                    {bookGenre(b) ? ` · ${bookGenre(b)}` : ''}
                    {b.data_pubblicazione ? ` · ${b.data_pubblicazione}` : ''}
                  </p>

                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                    <StarDisplay rating={stats.average} count={stats.count} size="xs" />
                    {owner && (
                      <button
                        type="button"
                        onClick={(e) => handleSelectPublisher(e, owner)}
                        title={`Mostra i libri pubblicati da ${owner.nome}`}
                        className="inline-flex items-center gap-1.5 min-h-[44px] -my-2 text-caption sm:text-xs text-[var(--ink-muted)] hover:text-[var(--brand-soft-text)] transition-colors min-w-0"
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
                  <WishlistHeart
                    saved={isSaved}
                    onToggle={() => toggleWishlist(b.id)}
                    iconSize={15}
                    className={`relative w-11 h-11 rounded-xl flex items-center justify-center transition-colors ${
                      isSaved
                        ? 'bg-[#E11D48] text-white'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[#E11D48]'
                    }`}
                  />

                  {b.stato === 'disponibile' && (
                    <button
                      type="button"
                      disabled={giaRichiesto || requestingId === b.id}
                      onClick={async (e) => {
                        e.stopPropagation();
                        setRequestingId(b.id);
                        try {
                          await richiediPrestito(b.id);
                        } catch (err) {
                          toast.error(err.message || "Errore durante l'invio della richiesta.");
                        } finally {
                          setRequestingId(null);
                        }
                      }}
                      className={`min-h-[44px] px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap ${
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
              </React.Fragment>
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
              <React.Fragment key={b.id}>
              {groupStart.has(b.id) && <GroupHeading {...groupStart.get(b.id)} />}
              <motion.article
                initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={reduceMotion ? { duration: 0 } : { duration: 0.3, delay: enterDelay, ease: [0.23, 1, 0.32, 1] }}
                onClick={() => onSelectBook(b.id, browseIds)}
                className={`surface-card-interactive flex flex-col overflow-hidden cursor-pointer group ${
                  scaduto ? 'ring-1 ring-[var(--danger)]/55' : ''
                }`}
              >
                <BookAuraStage
                  src={b.copertina}
                  title={b.titolo}
                  author={b.autore}
                      genre={bookGenre(b)}
                  eager={idx < 4}
                  className="pt-9 pb-3.5 px-2.5 sm:pt-10 sm:pb-5 sm:px-5"
                  coverClassName="w-[96px] sm:w-32 aspect-[2/3] rounded-lg sm:rounded-xl"
                >
                  <WishlistHeart
                    saved={isSaved}
                    onToggle={() => toggleWishlist(b.id)}
                    iconSize={13}
                    className={`heart-chip absolute top-0.5 left-0.5 sm:top-1 sm:left-1 z-20 w-11 h-11 rounded-full flex items-center justify-center ${
                      isSaved ? 'text-white' : 'text-[var(--ink-secondary)] hover:text-[#E11D48]'
                    }`}
                  />

                  <motion.div
                    key={b.stato + (scaduto ? '-scaduto' : '')}
                    initial={reduceMotion ? false : { scale: 0.7, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 520, damping: 20 }}
                    className="absolute top-2 right-2 sm:top-2.5 sm:right-2.5 z-20"
                  >
                    {b.stato === 'disponibile' ? (
                      <span className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[var(--ok-soft)] text-[var(--ok-text)] text-micro sm:text-caption font-bold shadow-xs backdrop-blur-xs">
                        <Check size={9} strokeWidth={2.5} />
                        <span className="hidden sm:inline">Disponibile</span>
                        <span className="sm:hidden">Libero</span>
                      </span>
                    ) : scaduto ? (
                      <span className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[#DC2626] text-white text-micro sm:text-caption font-bold shadow-xs">
                        <AlertTriangle size={9} strokeWidth={2.3} />
                        Scaduto
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-0.5 sm:gap-1 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-[var(--warn-soft)] text-[var(--warn-text)] text-micro sm:text-caption font-bold shadow-xs backdrop-blur-xs">
                        <Clock size={9} strokeWidth={2.1} />
                        <span className="hidden sm:inline">In prestito</span>
                        <span className="sm:hidden">Prestato</span>
                      </span>
                    )}
                  </motion.div>
                  {giaRichiesto && (
                    <LoanStamp fresh={stampedIds.has(b.id)} className="loan-stamp-card" />
                  )}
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
                    className="mt-0.5 sm:mt-1 text-micro sm:text-xs font-medium text-[var(--ink-secondary)] truncate md:whitespace-normal md:line-clamp-2"
                  >
                    {joinMeta(b.autore, b.data_pubblicazione)}
                  </p>

                  {bookGenre(b) && (
                    <span className="mt-1.5 inline-flex items-center gap-1 self-start max-w-full px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-micro sm:text-micro font-bold text-[var(--ink-secondary)]">
                      <span aria-hidden="true" style={{ backgroundColor: genreColor(bookGenre(b)) }} className="w-1.5 h-1.5 rounded-full shrink-0" />
                      <span className="truncate">{bookGenre(b)}</span>
                    </span>
                  )}

                  {/* Publisher attribution row (visible on mobile & desktop, clickable to filter) */}
                  {owner && (
                    <button
                      type="button"
                      onClick={(e) => handleSelectPublisher(e, owner)}
                      title={`Pubblicato da ${owner.nome} — clicca per filtrare`}
                      className="-mt-1 -mb-2.5 inline-flex items-center gap-1.5 min-h-[44px] text-left max-w-full group/pub hover:text-[var(--brand-soft-text)] transition-colors"
                    >
                      <Avatar src={owner.avatar} name={owner.nome} size="2xs" />
                      <span className="text-micro sm:text-caption text-[var(--ink-muted)] truncate">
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
                        whileTap={reduceMotion ? undefined : { scale: 0.96 }}
                        disabled={giaRichiesto || requestingId === b.id}
                        onClick={async (e) => {
                          e.stopPropagation();
                          setRequestingId(b.id);
                          try {
                            const cover = coverNear(e.currentTarget);
                            await richiediPrestito(b.id);
                            setStampedIds((prev) => new Set(prev).add(b.id));
                            // Prima il timbro, poi il libro va nello zaino.
                            setTimeout(() => flyToBackpack(cover), 620);
                          } catch (err) {
                            toast.error(err.message || "Errore durante l'invio della richiesta.");
                          } finally {
                            setRequestingId(null);
                          }
                        }}
                        className={`w-full min-h-[44px] py-2 sm:py-2.5 px-2.5 rounded-xl sm:rounded-xl text-[12.5px] sm:text-sm font-semibold ${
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
                      <>
                      <div
                        className={`rounded-lg sm:rounded-xl px-2 py-1.5 sm:px-2.5 sm:py-2 flex flex-col sm:flex-row md:flex-wrap sm:items-center justify-between gap-0.5 sm:gap-2 text-micro sm:text-xs ${
                          scaduto
                            ? 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
                            : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                        }`}
                      >
                        <span title={borrower?.nome || 'In lettura'} className="font-semibold truncate md:whitespace-normal">
                          {borrower?.nome || 'In lettura'}
                        </span>
                        <span className="font-extrabold tabular-nums shrink-0 text-right leading-tight">
                          {scadenzaBreve(b.scadenza, now)}
                        </span>
                      </div>
                      {b.noleggiato_da_uid !== user?.uid && (
                        <motion.button
                          type="button"
                          whileTap={reduceMotion ? undefined : { scale: 0.96 }}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleWaitlist(b.id);
                          }}
                          className={`mt-2 w-full min-h-[44px] py-2 sm:py-2 px-2.5 rounded-xl sm:rounded-xl text-caption sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                            inWaitlist(b.id)
                              ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                              : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                          }`}
                        >
                          {inWaitlist(b.id) ? <ListChecks size={13} strokeWidth={2.1} /> : <ListPlus size={13} strokeWidth={2.1} />}
                          {inWaitlist(b.id) ? 'Sei in coda' : 'Mettiti in coda'}
                        </motion.button>
                      )}
                      </>
                    )}
                  </div>
                </div>
              </motion.article>
              </React.Fragment>
            );
          })}
        </div>
      )}
      <AnimatePresence>
        {roulette && (
          <BookRoulette
            key={roulette.pick.id}
            pool={roulette.pool}
            pick={roulette.pick}
            onCancel={() => setRoulette(null)}
            onDone={() => {
              onSelectBook(roulette.pick.id);
              setRoulette(null);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
