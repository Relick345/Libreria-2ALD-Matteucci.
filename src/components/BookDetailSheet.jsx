import React, { useEffect, useMemo, useState } from 'react';
import { Drawer } from 'vaul';
import { motion } from 'motion/react';
import { Heart, Check, Clock, AlertTriangle, PenSquare, X, BookOpen } from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../hooks/useLibrary';
import { computeBookStats, formatShortDate, isScaduto, resolveUser, tempoRimanente } from '../lib/utils';
import { BookAuraStage } from './BookCover';
import { StarDisplay } from './StarRating';
import { ReviewList } from './ReviewThread';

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

export function BookDetailSheet({ bookId, onClose, onReply, onOpenReview }) {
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
  } = useLibrary();

  const [requesting, setRequesting] = useState(false);

  useEffect(() => {
    if (!bookId || !isDesktop) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bookId, isDesktop, onClose]);

  const book = books.find((b) => b.id === bookId);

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

  if (!bookId || !book) return null;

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
      onClose();
    } catch {
      toast.error("Errore durante l'invio della richiesta.");
    } finally {
      setRequesting(false);
    }
  };

  const innerContent = (
    <div className="flex flex-col h-full overflow-hidden text-[var(--ink-primary)]">
      <div className="flex-1 overflow-y-auto overscroll-contain pb-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 360, damping: 28 }}
        >
          <BookAuraStage
            src={book.copertina}
            title={book.titolo}
            author={book.autore}
            eager
            intensity="hero"
            className="pt-7 pb-4 px-4 sm:pt-10 sm:pb-6 sm:px-6"
            coverClassName="w-24 sm:w-38 aspect-[2/3] rounded-xl sm:rounded-2xl"
          />
        </motion.div>

        <div className="px-4 sm:px-7 pt-1.5 sm:pt-2 space-y-4 sm:space-y-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.24, delay: 0.05, ease: [0.23, 1, 0.32, 1] }}
            className="text-center sm:text-left"
          >
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-1.5 sm:gap-2 mb-2">
              {book.stato === 'disponibile' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 sm:py-1 rounded-full bg-[var(--ok-soft)] text-[var(--ok-text)] text-[11px] sm:text-xs font-bold">
                  <Check size={11} strokeWidth={2.3} />
                  Disponibile
                </span>
              ) : scaduto ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 sm:py-1 rounded-full bg-[var(--danger-soft)] text-[var(--danger-text)] text-[11px] sm:text-xs font-bold">
                  <AlertTriangle size={11} strokeWidth={2.2} />
                  Prestito scaduto
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 sm:py-1 rounded-full bg-[var(--warn-soft)] text-[var(--warn-text)] text-[11px] sm:text-xs font-bold">
                  <Clock size={11} strokeWidth={2} />
                  In prestito
                </span>
              )}

              {book.data_pubblicazione && (
                <span className="px-2.5 py-0.5 sm:py-1 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-secondary)] text-[11px] sm:text-xs font-semibold tabular-nums">
                  {book.data_pubblicazione}
                </span>
              )}
            </div>

            <h2 className="font-display text-lg sm:text-2xl font-bold tracking-tight text-[var(--ink-primary)] leading-tight text-balance">
              {book.titolo}
            </h2>
            <p className="mt-0.5 sm:mt-1 text-xs sm:text-base font-semibold text-[var(--brand-soft-text)]">
              {book.autore}
            </p>
            {owner && (
              <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-[var(--ink-muted)]">
                Proposto da <span className="font-semibold text-[var(--ink-secondary)]">{owner.nome}</span>
              </p>
            )}

            <div className="mt-3 sm:mt-4 flex flex-wrap items-center justify-center sm:justify-start gap-2">
              <div className="px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl sm:rounded-2xl bg-[var(--bg-subtle)]">
                <StarDisplay rating={stats.average} count={stats.count} size="sm" />
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => toggleWishlist(book.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-semibold transition-colors ${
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

              {canReview && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => onOpenReview(book.id)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-semibold bg-[var(--warn-soft)] text-[var(--warn-text)]"
                >
                  <PenSquare size={13} strokeWidth={1.75} />
                  Recensisci
                </motion.button>
              )}
            </div>
          </motion.div>

          {book.stato === 'noleggiato' && borrower && (
            <div
              className={`rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                scaduto
                  ? 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
                  : 'bg-[var(--warn-soft)] text-[var(--warn-text)]'
              }`}
            >
              <div>
                <p className="text-xs font-semibold opacity-85">Attualmente in prestito a</p>
                <p className="text-sm font-bold">{borrower.nome}</p>
              </div>
              <div className="sm:text-right">
                <p className="text-xs font-semibold opacity-85">
                  {scaduto ? 'Scaduto da' : `Scadenza (${formatShortDate(book.scadenza)})`}
                </p>
                <p className="text-base font-extrabold tabular-nums">
                  {tempoRimanente(book.scadenza, now)}
                </p>
              </div>
            </div>
          )}

          <div>
            <h3 className="text-sm font-bold text-[var(--ink-primary)] mb-1.5 inline-flex items-center gap-1.5">
              <BookOpen size={15} strokeWidth={1.75} className="text-[var(--brand-soft-text)]" />
              Trama
            </h3>
            {book.trama ? (
              <p className="text-sm text-[var(--ink-secondary)] leading-relaxed whitespace-pre-line text-pretty max-w-[70ch]">
                {book.trama}
              </p>
            ) : (
              <p className="text-sm text-[var(--ink-muted)] italic">Nessuna trama inserita per questo libro.</p>
            )}
          </div>

          {stats.count > 0 && (
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-[var(--ink-secondary)]">Distribuzione valutazioni</span>
                <span className="text-xs font-semibold text-[var(--ink-primary)] tabular-nums">
                  Media {stats.average.toFixed(1)} su 5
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
                          transition={{ duration: 0.45, delay: idx * 0.04, ease: [0.23, 1, 0.32, 1] }}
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
                {bookReviews.length}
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
            disabled={giaRichiesto || requesting}
            onClick={handleRequestLoan}
            className={`w-full py-2.5 sm:py-3 rounded-xl sm:rounded-2xl font-semibold text-sm sm:text-base ${
              giaRichiesto
                ? 'bg-[var(--bg-subtle)] text-[var(--ink-muted)] cursor-not-allowed'
                : 'btn-brand'
            }`}
          >
            {giaRichiesto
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
      <div
        className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/55 backdrop-blur-[3px] modal-backdrop"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={book.titolo}
          onClick={(e) => e.stopPropagation()}
          className="bg-[var(--bg-card-solid)] rounded-3xl w-full max-w-3xl h-[86dvh] flex flex-col shadow-[var(--shadow-modal)] modal-panel relative overflow-hidden"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi scheda libro"
            className="absolute top-4 right-4 z-30 w-9 h-9 rounded-full bg-[var(--bg-card-solid)]/90 backdrop-blur-sm text-[var(--ink-primary)] flex items-center justify-center shadow-sm btn-press"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
          {innerContent}
        </div>
      </div>
    );
  }

  return (
    <Drawer.Root open={Boolean(bookId)} onOpenChange={(open) => !open && onClose()}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-[80] bg-black/55" />
        <Drawer.Content
          aria-label={book.titolo}
          className="fixed inset-x-0 bottom-0 z-[81] mt-14 flex h-[92dvh] flex-col rounded-t-[28px] bg-[var(--bg-card-solid)] outline-none shadow-2xl overflow-hidden"
        >
          <div className="pointer-events-none absolute top-2.5 inset-x-0 z-30 flex justify-center">
            <div className="w-10 h-1 rounded-full bg-white/75 shadow-xs backdrop-blur-xs" />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="absolute top-3 right-3 z-30 w-9 h-9 rounded-full bg-[var(--bg-card-solid)]/90 backdrop-blur-sm text-[var(--ink-primary)] flex items-center justify-center shadow-sm btn-press"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
          {innerContent}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
