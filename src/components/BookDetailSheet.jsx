import React, { useEffect, useMemo, useRef, useState } from 'react';
import { animate, motion, useDragControls, useMotionValue, useReducedMotion } from 'motion/react';
import { Heart, Check, Clock, AlertTriangle, PenSquare, X, BookOpen, Share2, ListPlus, ListChecks } from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../hooks/useLibrary';
import {
  computeBookStats,
  fetchBookSynopsis,
  generateFallbackSynopsis,
  formatShortDate,
  isScaduto,
  resolveUser,
  tempoRimanente,
  toMillis,
} from '../lib/utils';
import { Avatar } from './Avatar';
import { BookAuraStage, BookCover } from './BookCover';
import { Book3D, LoanStamp } from './Book3D';
import { fetchFirstPage } from '../lib/firstPage';
import { flyAside, flyToBackpack, setFlightOrigin } from '../lib/coverFlight';
import { getBookSpineTheme } from '../lib/utils';
import { StarDisplay } from './StarRating';
import { ReviewList } from './ReviewThread';

const voteFormatter = new Intl.NumberFormat('it-IT', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const fmtVote = (n) => voteFormatter.format(Number(n) || 0);
const plural = (n, singolare, plurale) => (n === 1 ? singolare : plurale);

function useIsDesktop() {
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(min-width: 768px)').matches : true
  );
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)');
    const onChange = (e) => setIsDesktop(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return isDesktop;
}

export function BookDetailSheet({ bookId, browseIds, onNavigate, onClose, onReply, onOpenReview }) {
  const isDesktop = useIsDesktop();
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
    salvaTramaLibro,
  } = useLibrary();

  const [requesting, setRequesting] = useState(false);
  const [justRequested, setJustRequested] = useState(false);
  const [firstPage, setFirstPage] = useState(null); // {id, frase, anteprima}
  const closeTimerRef = useRef(0);
  const scrollRef = useRef(null);
  const heroRef = useRef(null);
  const swipeRef = useRef(null);
  const swipedAtRef = useRef(0);
  const swipeX = useMotionValue(0);
  // Cambiando libro la scheda resta aperta: si riparte da capo.
  useEffect(() => {
    setJustRequested(false);
    setRequesting(false);
    scrollRef.current?.scrollTo({ top: 0 });
    return () => clearTimeout(closeTimerRef.current);
  }, [bookId]);
  const dragControls = useDragControls();
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!bookId) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [bookId, onClose]);

  const book = books.find((b) => b.id === bookId);

  // Vicini da sfogliare: nell'ordine della griglia da cui si arriva,
  // altrimenti in ordine alfabetico.
  const { prev, next, place } = useMemo(() => {
    const byId = new Map(books.map((b) => [b.id, b]));
    let list = (browseIds || []).map((id) => byId.get(id)).filter(Boolean);
    let i = list.findIndex((b) => b.id === bookId);
    if (i < 0) {
      list = [...books].sort((a, b) => String(a.titolo).localeCompare(String(b.titolo), 'it'));
      i = list.findIndex((b) => b.id === bookId);
    }
    return { prev: list[i - 1], next: list[i + 1], place: i < 0 ? '' : `${i + 1} di ${list.length}` };
  }, [books, browseIds, bookId]);

  const goTo = (side) => {
    const target = side === 'next' ? next : prev;
    if (!target) return;
    const hero = heroRef.current;
    flyAside(hero?.querySelector('.book3d .book-cover'), side === 'next' ? 'left' : 'right');
    setFlightOrigin(hero?.querySelector(`[data-peek="${side}"] .book-cover`));
    try { navigator.vibrate?.(6); } catch { /* niente aptica */ }
    onNavigate(target.id);
  };

  // Scorrimento orizzontale sulla copertina: il browser tiene per se'
  // quello verticale (touch-action: pan-y).
  const onSwipeStart = (e) => {
    swipeRef.current = e.isPrimary ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
  };
  const onSwipeMove = (e) => {
    const s = swipeRef.current;
    if (!s || reduceMotion) return;
    const dx = e.clientX - s.x;
    const blocked = dx < 0 ? !next : !prev;
    swipeX.set(dx * (blocked ? 0.12 : 0.45));
  };
  const onSwipeEnd = (e) => {
    const s = swipeRef.current;
    swipeRef.current = null;
    if (!s) return;
    const dx = e.clientX - s.x;
    const speed = Math.abs(dx) / Math.max(1, e.timeStamp - s.t);
    const far = Math.abs(dx) > 56 || (Math.abs(dx) > 24 && speed > 0.5);
    if (e.type === 'pointerup' && far && Math.abs(dx) > Math.abs(e.clientY - s.y) * 1.4) {
      swipedAtRef.current = Date.now();
      goTo(dx < 0 ? 'next' : 'prev');
      swipeX.set(0);
      return;
    }
    animate(swipeX, 0, { type: 'spring', stiffness: 420, damping: 30 });
  };

  const bookReviews = useMemo(() => {
    if (!bookId) return [];
    return reviews
      .filter((r) => r.libroId === bookId)
      .sort((a, b) => {
        const scoreA = (a.upvotes?.length || 0) - (a.downvotes?.length || 0);
        const scoreB = (b.upvotes?.length || 0) - (b.downvotes?.length || 0);
        return scoreB - scoreA;
      });
  }, [reviews, bookId]);

  const stats = useMemo(() => {
    if (!book) return { average: 0, count: 0, distribution: [0, 0, 0, 0, 0] };
    return computeBookStats(book.id, reviews, book);
  }, [book, reviews]);

  // Trama SEMPRE presente: se manca nel catalogo la cerchiamo nelle
  // fonti italiane (Apple Books, Google Books, Wikipedia, Open
  // Library); se nessuna la ha, descrizione generale generata ed
  // etichettata. Mai "nessuna trama inserita".
  const [synopsisState, setSynopsisState] = useState(null); // { bookId, text, generated, loading }
  const bookIdForSynopsis = book?.id;
  const bookTrama = book?.trama;
  const bookTitolo = book?.titolo;
  const bookAutore = book?.autore;
  const bookGenere = book?.genere || book?.categoria;
  const bookAnno = book?.data_pubblicazione;
  useEffect(() => {
    if (!bookIdForSynopsis) return undefined;
    if (bookTrama) {
      setSynopsisState({ bookId: bookIdForSynopsis, text: bookTrama, generated: false, loading: false });
      return undefined;
    }
    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    setSynopsisState({ bookId: bookIdForSynopsis, text: '', generated: false, loading: true });
    const bookSnapshot = {
      id: bookIdForSynopsis,
      titolo: bookTitolo,
      autore: bookAutore,
      genere: bookGenere,
      data_pubblicazione: bookAnno,
    };
    fetchBookSynopsis(bookSnapshot, controller.signal)
      .then((result) => {
        if (cancelled) return;
        setSynopsisState({
          bookId: bookIdForSynopsis,
          text: result.synopsis,
          generated: result.generated,
          loading: false,
        });
        // Salva solo la trama vera recuperata (non quella generata),
        // senza errori bloccanti se le regole non lo consentono.
        if (!result.generated && typeof salvaTramaLibro === 'function') {
          salvaTramaLibro(bookIdForSynopsis, result.synopsis, result.source).catch(() => {});
        }
      })
      .catch(() => {
        if (cancelled) return;
        // Timeout o rete giu': descrizione generale, mai scheda vuota.
        setSynopsisState({
          bookId: bookIdForSynopsis,
          text: generateFallbackSynopsis(bookSnapshot),
          generated: true,
          loading: false,
        });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      cancelled = true;
      clearTimeout(timer);
      controller.abort();
    };
    // salvaTramaLibro volutamente fuori dalle dipendenze: cambia a ogni
    // render del Provider e farebbe ripartire la ricerca in loop.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookIdForSynopsis, bookTrama, bookTitolo, bookAutore, bookGenere, bookAnno]);

  if (!bookId) return null;
  if (!book) {
    // Deep link / condivisione a un libro eliminato o id sbagliato:
    // messaggio elegante invece di una schermata vuota.
    const stillLoading = !isLoaded && !dataError;
    return (
      <div
        className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-[3px] modal-backdrop"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="book-not-found-title"
          onClick={(e) => e.stopPropagation()}
          className="bg-[var(--bg-card-solid)] text-[var(--ink-primary)] rounded-t-[22px] sm:rounded-3xl w-full max-w-md p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-[var(--shadow-modal)] modal-panel text-center"
        >
          <BookOpen size={36} strokeWidth={1.5} className="mx-auto text-[var(--ink-muted)] mb-3" aria-hidden="true" />
          <h2 id="book-not-found-title" className="font-display text-lg font-bold">
            {stillLoading ? 'Caricamento libro…' : 'Libro non trovato'}
          </h2>
          <p className="text-sm text-[var(--ink-secondary)] mt-1.5">
            {stillLoading
              ? 'Un attimo, stiamo aprendo la scheda.'
              : 'Questo libro non è più in catalogo: forse è stato rimosso, oppure il link è sbagliato.'}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-5 px-5 min-h-[48px] py-3 rounded-2xl btn-brand text-sm font-semibold btn-press"
          >
            Torna al catalogo
          </button>
        </div>
      </div>
    );
  }

  const owner =
    book.caricato_da_uid || book.caricato_da
      ? resolveUser(book.caricato_da_uid, book.caricato_da, null, null, usersMap)
      : null;
  const borrower =
    book.stato === 'noleggiato'
      ? resolveUser(book.noleggiato_da_uid, book.noleggiato_da, null, null, usersMap)
      : null;

  const scaduto = book.stato === 'noleggiato' && isScaduto(book.scadenza, now);
  const giaRichiesto = requests.some(
    (r) =>
      r.tipo === 'prestito' &&
      r.libroId === book.id &&
      r.richiedente_uid === user?.uid &&
      r.stato === 'in_attesa'
  );
  const isSaved = wishlist.includes(book.id);
  const inWaitlist =
    Array.isArray(waitlist) &&
    waitlist.some((w) => w.libroId === book.id && w.richiedente_uid === user?.uid);
  const hasReviewed = reviews.some((r) => r.libroId === book.id && r.uid === user?.uid);
  const canReview =
    !hasReviewed &&
    ((userData.libri_letti || []).includes(book.id) ||
      book.caricato_da_uid === user?.uid ||
      book.noleggiato_da_uid === user?.uid);

  const handleRequestLoan = async () => {
    setRequesting(true);
    try {
      await richiediPrestito(book.id);
      // Il timbro cade sulla copertina, poi la scheda si chiude da sola.
      setJustRequested(true);
      closeTimerRef.current = setTimeout(() => {
        const cover = heroRef.current?.querySelector('.book3d .book-cover');
        onClose();
        flyToBackpack(cover);
      }, 1500);
    } catch (err) {
      toast.error(err.message || "Errore durante l'invio della richiesta.");
    } finally {
      setRequesting(false);
    }
  };

  const handleShareBook = async () => {
    const statusText = book.stato === 'disponibile' ? 'Disponibile ora' : 'Attualmente in prestito';
    const ratingPart = stats.count > 0 ? ` (${fmtVote(stats.average)}★)` : '';
    const shareText = `${book.titolo}${book.autore ? ` di ${book.autore}` : ''}${ratingPart} — ${statusText} su Libreria 2ALD`;
    // Link diretto alla scheda: ?tab=catalogo&book=<id> (validato in App).
    const shareUrl = `${window.location.origin}${window.location.pathname}?tab=catalogo&book=${encodeURIComponent(book.id)}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${book.titolo} · Libreria 2ALD`,
          text: shareText,
          url: shareUrl,
        });
        return;
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      toast.success('Scheda copiata negli appunti!');
    } catch {
      toast.info(shareText);
    }
  };

  const actionCells =
    2 + (book.stato === 'noleggiato' && book.noleggiato_da_uid !== user?.uid ? 1 : 0) + (canReview ? 1 : 0) + 1;
  const heroHeaderBlock = (
    <motion.div
      key={book.id}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay: 0.05, ease: [0.23, 1, 0.32, 1] }}
      className="text-center md:text-left"
    >
      <div className="flex flex-wrap items-center justify-center md:justify-start gap-1.5 sm:gap-2 mb-2">
        {book.stato === 'disponibile' ? (
          <motion.span
            key="disponibile"
            initial={{ scale: 0.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 520, damping: 20 }}
            className="inline-flex items-center gap-1 px-2.5 py-0.5 sm:py-1 rounded-full bg-[var(--ok-soft)] text-[var(--ok-text)] text-caption sm:text-xs font-bold"
          >
            <Check size={11} strokeWidth={2.3} />
            Disponibile
          </motion.span>
        ) : scaduto ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 sm:py-1 rounded-full bg-[var(--danger-soft)] text-[var(--danger-text)] text-caption sm:text-xs font-bold">
            <AlertTriangle size={11} strokeWidth={2.2} />
            Prestito scaduto
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 sm:py-1 rounded-full bg-[var(--warn-soft)] text-[var(--warn-text)] text-caption sm:text-xs font-bold">
            <Clock size={11} strokeWidth={2} />
            In prestito
          </span>
        )}

        {(book.genere || book.categoria) && (
          <span className="px-2.5 py-0.5 sm:py-1 rounded-full bg-[var(--brand-soft)] text-[var(--brand-soft-text)] text-caption sm:text-xs font-bold">
            {book.genere || book.categoria}
          </span>
        )}

        {book.stato === 'noleggiato' && !scaduto && book.scadenza && toMillis(book.scadenza) - now <= 3 * 86_400_000 && (
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 sm:py-1 rounded-full bg-[var(--warn-soft)] text-[var(--warn-text)] text-caption sm:text-xs font-extrabold">
            <Clock size={11} strokeWidth={2.2} aria-hidden="true" />
            Scade presto
          </span>
        )}

        {book.data_pubblicazione && (
          <span className="px-2.5 py-0.5 sm:py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-secondary)] text-caption sm:text-xs font-semibold tabular-nums">
            {book.data_pubblicazione}
          </span>
        )}
      </div>

      <h2 className="font-display text-lg sm:text-2xl lg:text-3xl font-bold tracking-tight text-[var(--ink-primary)] leading-tight text-balance">
        {book.titolo}
      </h2>
      {book.autore && (
        <p className="mt-0.5 sm:mt-1 text-xs sm:text-base font-semibold text-[var(--brand-soft-text)]">{book.autore}</p>
      )}
      {owner && (
        <div className="mt-1.5 inline-flex items-center justify-center md:justify-start gap-1.5 text-caption sm:text-xs text-[var(--ink-muted)]">
          <Avatar src={owner.avatar} name={owner.nome} size="xs" />
          <span>
            Pubblicato da <strong className="font-semibold text-[var(--ink-primary)]">{owner.nome}</strong>
          </span>
        </div>
      )}

      <div className="mt-3 sm:mt-4 grid grid-cols-2 md:flex md:flex-wrap items-stretch md:items-center justify-center md:justify-start gap-2 text-left">
        <div className="flex items-center justify-center md:justify-start px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-2xl bg-[var(--bg-subtle)] min-h-[44px]">
          <StarDisplay rating={stats.average} count={stats.count} size="sm" />
        </div>

        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          aria-pressed={isSaved}
          onClick={() => toggleWishlist(book.id)}
          className={`inline-flex w-full md:w-auto items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-2xl text-caption sm:text-xs font-semibold transition-colors ${
            isSaved
              ? 'bg-[#E11D48] text-white'
              : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
          }`}
        >
          <motion.span
            animate={isSaved ? { scale: [1, 1.32, 0.94, 1] } : { scale: 1 }}
            transition={{ duration: 0.3 }}
            className="inline-flex"
          >
            <Heart size={13} strokeWidth={2} className={isSaved ? 'fill-current' : ''} />
          </motion.span>
          {isSaved ? 'Salvato' : 'Da leggere'}
        </motion.button>

        {book.stato === 'noleggiato' && book.noleggiato_da_uid !== user?.uid && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            aria-pressed={inWaitlist}
            onClick={() => toggleWaitlist(book.id)}
            className={`inline-flex w-full md:w-auto items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-2xl text-caption sm:text-xs font-semibold transition-colors ${
              inWaitlist
                ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
            }`}
          >
            {inWaitlist ? <ListChecks size={13} strokeWidth={2.1} /> : <ListPlus size={13} strokeWidth={2.1} />}
            {inWaitlist ? 'Sei in coda' : 'Mettiti in coda'}
          </motion.button>
        )}

        {canReview && (
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => onOpenReview(book.id)}
            className="inline-flex w-full md:w-auto items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-2xl text-caption sm:text-xs font-semibold bg-[var(--warn-soft)] text-[var(--warn-text)]"
          >
            <PenSquare size={13} strokeWidth={1.75} />
            Recensisci
          </motion.button>
        )}

        <motion.button
          type="button"
          whileTap={{ scale: 0.94 }}
          onClick={handleShareBook}
          aria-label="Condividi libro"
          className={`inline-flex w-full md:w-auto items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-2xl text-caption sm:text-xs font-semibold bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] transition-colors ${actionCells % 2 === 1 ? 'col-span-2 md:col-span-1' : ''}`}
        >
          <Share2 size={13} strokeWidth={1.85} />
          Condividi
        </motion.button>
      </div>
    </motion.div>
  );

  const genere = book.genere || book.categoria || '';
  const plot =
    book.trama ||
    (synopsisState?.bookId === book.id ? synopsisState.text : '') ||
    generateFallbackSynopsis(book);
  const opening = firstPage?.id === book.id ? firstPage : null;
  const openedBook = () =>
    fetchFirstPage(book).then((found) => setFirstPage({ id: book.id, ...found }));
  const previewLink = opening?.anteprima ? (
    <a
      href={opening.anteprima}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full text-xs font-bold text-[var(--brand-soft-text)]"
    >
      <BookOpen size={14} strokeWidth={2} aria-hidden="true" />
      Sfoglia le pagine vere
    </a>
  ) : null;
  const book3d = (className) => (
    <Book3D
      key={book.id}
      book={book}
      genre={genere}
      ownerName={owner?.nome}
      since={toMillis(book.data_aggiunta) ? formatShortDate(book.data_aggiunta) : ''}
      text={opening?.frase || plot}
      realText={Boolean(opening?.frase)}
      onOpen={openedBook}
      className={className}
      centered={!isDesktop}
      stamp={
        giaRichiesto || justRequested ? (
          <LoanStamp date={formatShortDate(now)} fresh={justRequested} />
        ) : null
      }
    />
  );

  const spineTheme = getBookSpineTheme(book.titolo);
  const hasHeroImg = Boolean(book.copertina && book.copertina.trim().length > 4);

  const innerContent = (
    <div className="flex flex-col h-full overflow-hidden text-[var(--ink-primary)]">
      <div ref={scrollRef} className="flex-1 overflow-y-auto overscroll-contain pb-8">
        {/* Mobile vertical blurred cover stage */}
        {!isDesktop && (
          <div
            ref={heroRef}
            onPointerDown={onSwipeStart}
            onPointerMove={onSwipeMove}
            onPointerUp={onSwipeEnd}
            onPointerCancel={onSwipeEnd}
            onClickCapture={(e) => {
              // Il click che chiude uno scorrimento non deve aprire il libro.
              if (Date.now() - swipedAtRef.current < 350) {
                e.preventDefault();
                e.stopPropagation();
              }
            }}
            className="book-browse"
          >
          <BookAuraStage
            src={book.copertina}
            title={book.titolo}
            author={book.autore}
            genre={book.genere || book.categoria || ''}
            eager
            intensity="hero"
            className="pt-10 pb-7 px-4"
            cover={<motion.div style={{ x: swipeX }}>{book3d('w-[132px]')}</motion.div>}
          >
            {[['prev', prev], ['next', next]].map(
              ([side, b]) =>
                b && (
                  <button
                    key={`${side}-${b.id}`}
                    type="button"
                    data-peek={side}
                    onClick={() => goTo(side)}
                    aria-label={`${side === 'next' ? 'Libro successivo' : 'Libro precedente'}: ${b.titolo}`}
                    className={`book-peek book-peek-${side}`}
                  >
                    <BookCover
                      src={b.copertina}
                      title={b.titolo}
                      author={b.autore}
                      genre={b.genere || b.categoria || ''}
                      eager
                      className="w-full aspect-[2/3] rounded-lg"
                    />
                  </button>
                )
            )}
            {previewLink && <span className="absolute -bottom-1 inset-x-0 z-20 flex justify-center">{previewLink}</span>}
            {place && !previewLink && (
              <span className="book-place absolute bottom-1 inset-x-0 z-10 text-center text-caption font-semibold tabular-nums text-[var(--ink-secondary)]">
                {place}
              </span>
            )}
          </BookAuraStage>
          </div>
        )}

        {/* PC Side-by-side Split Blurred Hero */}
        {isDesktop && (
        <div className="relative overflow-hidden">
          {hasHeroImg ? (
            <img
              src={book.copertina}
              alt=""
              aria-hidden="true"
              className="book-aura-blur absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none select-none"
            />
          ) : (
            <div
              aria-hidden="true"
              style={{
                background: `radial-gradient(circle at 25% 45%, ${spineTheme.bg}75 0%, ${spineTheme.accent}40 48%, transparent 80%)`,
              }}
              className="book-aura-blur absolute inset-0 pointer-events-none"
            />
          )}
          <div
            aria-hidden="true"
            style={{
              backgroundImage:
                'linear-gradient(to bottom, transparent 10%, var(--aura-fade-mid) 58%, var(--bg-card-solid) 100%)',
            }}
            className="absolute inset-0 pointer-events-none"
          />
          <div className="relative z-10 flex items-center gap-8 px-9 pt-9 pb-7">
            <div className="shrink-0 pr-4">{book3d('w-40 lg:w-44')}</div>
            <div className="flex-1 min-w-0">{heroHeaderBlock}</div>
          </div>
        </div>
        )}

        <div className="px-4 md:px-9 pt-1.5 md:pt-2 space-y-4 sm:space-y-6">
          {!isDesktop && heroHeaderBlock}

          {book.stato === 'noleggiato' && borrower && (
            <div
              className={`rounded-2xl px-3.5 py-3 flex flex-row items-center justify-between gap-3 ${
                scaduto
                  ? 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
                  : 'bg-[var(--warn-soft)] text-[var(--warn-text)]'
              }`}
            >
              <div>
                <p className="text-micro font-bold uppercase tracking-[0.08em] opacity-75">In prestito a</p>
                <p className="text-sm font-bold">{borrower.nome}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-micro font-bold uppercase tracking-[0.08em] opacity-75">
                  {scaduto ? 'Scaduto da' : `Scadenza ${formatShortDate(book.scadenza)}`}
                </p>
                <p className="text-sm font-bold tabular-nums">
                  {tempoRimanente(book.scadenza, now)}
                </p>
              </div>
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between gap-3">
              <h3 className="text-sm font-bold text-[var(--ink-primary)] inline-flex items-center gap-1.5">
                <BookOpen size={15} strokeWidth={1.75} className="text-[var(--brand-soft-text)]" />
                Trama
              </h3>
              {isDesktop && previewLink}
            </div>
            {synopsisState?.bookId === book.id && synopsisState.loading ? (
              <div aria-live="polite" className="space-y-2 max-w-[70ch]">
                <p className="text-xs font-semibold text-[var(--ink-muted)]">Cerchiamo la trama…</p>
                <div aria-hidden="true" className="space-y-1.5">
                  <div className="h-3 rounded-full bg-[var(--bg-subtle)] animate-pulse w-full" />
                  <div className="h-3 rounded-full bg-[var(--bg-subtle)] animate-pulse w-11/12" />
                  <div className="h-3 rounded-full bg-[var(--bg-subtle)] animate-pulse w-3/5" />
                </div>
              </div>
            ) : (
              <>
                <p className="text-sm text-[var(--ink-secondary)] leading-relaxed whitespace-pre-line text-pretty max-w-[70ch]">
                  {plot}
                </p>
                {!book.trama && synopsisState?.bookId === book.id && synopsisState.generated && (
                  <span className="inline-block mt-2 px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-muted)] text-micro font-bold uppercase tracking-wide">
                    Descrizione generata
                  </span>
                )}
              </>
            )}
          </div>

          {stats.count > 0 && (
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-[var(--ink-secondary)]">Distribuzione valutazioni</span>
                <span className="text-xs font-semibold text-[var(--ink-primary)] tabular-nums">
                  Media {fmtVote(stats.average)} su 5 · {stats.count} {plural(stats.count, 'recensione', 'recensioni')}
                </span>
              </div>
              <div className="space-y-1.5">
                {[5, 4, 3, 2, 1].map((star, idx) => {
                  const n = stats.distribution[idx] || 0;
                  const ratio = stats.count > 0 ? n / stats.count : 0;
                  return (
                    <div key={star} className="flex items-center gap-2.5 text-xs tabular-nums">
                      <span className="w-8 font-semibold text-[var(--ink-secondary)]">{star} ★</span>
                      <div className="flex-1 h-2 rounded-full bg-[var(--bg-card-solid)] overflow-hidden">
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: ratio }}
                          transition={{ type: 'spring', stiffness: 180, damping: 24, delay: idx * 0.05 }}
                          style={{ transformOrigin: 'left' }}
                          className="w-full h-full rounded-full bg-[#F59E0B]"
                        />
                      </div>
                      <span className="w-6 text-right font-medium text-[var(--ink-muted)]">{n}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-bold text-[var(--ink-primary)]">
                Discussioni e recensioni
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-secondary)] text-xs font-bold tabular-nums">
                {bookReviews.length} {plural(bookReviews.length, 'recensione', 'recensioni')}
              </span>
            </div>
            <ReviewList bookReviews={bookReviews} onReply={onReply} />
          </div>
        </div>
      </div>

      {book.stato === 'disponibile' && (
        <div className="shrink-0 px-4 sm:px-7 py-2.5 sm:py-3.5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] sm:pb-4 bg-[var(--bg-card-solid)] border-t border-[var(--border-subtle)]">
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            disabled={giaRichiesto || requesting || justRequested}
            onClick={handleRequestLoan}
            className={`w-full min-h-[52px] py-3 rounded-2xl font-bold text-[15px] sm:text-base ${
              giaRichiesto || justRequested
                ? 'bg-[var(--bg-subtle)] text-[var(--ink-muted)] cursor-not-allowed'
                : 'btn-brand'
            }`}
          >
            {justRequested
              ? 'Richiesta inviata'
              : giaRichiesto
              ? 'Richiesta di prestito già in attesa'
              : requesting
              ? 'Invio richiesta...'
              : 'Richiedi prestito'}
          </motion.button>
        </div>
      )}
    </div>
  );

  if (isDesktop) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.16 }}
        className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/55 backdrop-blur-[3px]"
        onClick={onClose}
      >
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label={book.titolo}
          onClick={(e) => e.stopPropagation()}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 22, scale: 0.965 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.975 }}
          transition={{ type: 'spring', stiffness: 380, damping: 34 }}
          className="bg-[var(--bg-card-solid)] rounded-3xl w-full max-w-4xl h-[88dvh] flex flex-col shadow-[var(--shadow-modal)] relative overflow-hidden will-change-transform"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi scheda libro"
            className="absolute top-4 right-4 z-30 w-11 h-11 rounded-full bg-[var(--bg-card-solid)]/90 backdrop-blur-sm text-[var(--ink-primary)] flex items-center justify-center shadow-sm btn-press"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
          {innerContent}
        </motion.div>
      </motion.div>
    );
  }

  /* Bottom sheet mobile: spring + drag-to-dismiss solo dall'handle in alto
     (lo scroll interno resta libero). Chiusura oltre soglia o con velocita'. */
  return (
    <>
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18 }}
        onClick={onClose}
        className="fixed inset-0 z-[80] bg-black/55"
      />
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={book.titolo}
        initial={reduceMotion ? { opacity: 0 } : { y: '100%' }}
        animate={reduceMotion ? { opacity: 1 } : { y: 0 }}
        exit={reduceMotion ? { opacity: 0 } : { y: '100%' }}
        transition={{ type: 'spring', stiffness: 360, damping: 36, mass: 0.95 }}
        drag={reduceMotion ? false : 'y'}
        dragListener={false}
        dragControls={dragControls}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.55 }}
        dragSnapToOrigin
        onDragEnd={(_, info) => {
          if (info.offset.y > 110 || info.velocity.y > 650) onClose();
        }}
        className="fixed inset-x-0 bottom-0 z-[81] flex h-[94dvh] flex-col rounded-t-[28px] bg-[var(--bg-card-solid)] outline-none shadow-2xl overflow-hidden will-change-transform"
      >
        <div
          aria-hidden="true"
          onPointerDown={(e) => dragControls.start(e)}
          className="absolute top-0 inset-x-0 z-30 h-12 flex items-start justify-center pt-2.5 cursor-grab active:cursor-grabbing touch-none"
        >
          <div className="w-12 h-1.5 rounded-full bg-white/80 shadow-xs backdrop-blur-xs" />
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Chiudi"
          className="absolute top-3 right-3 z-40 w-11 h-11 rounded-full bg-[var(--bg-card-solid)]/90 backdrop-blur-sm text-[var(--ink-primary)] flex items-center justify-center shadow-sm btn-press"
        >
          <X size={18} strokeWidth={1.75} />
        </button>
        {innerContent}
      </motion.div>
    </>
  );
}
