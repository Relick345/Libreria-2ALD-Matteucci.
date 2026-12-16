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
    <div className="flex flex-col h-full overflow-hidden">
      <div className="flex-1 overflow-y-auto overscroll-contain pb-8">
        {/* Immersive Blurred Cover Hero Banner */}
        <BookAuraStage
          src={book.copertina}
          title={book.titolo}
          author={book.autore}
          eager
          className="pt-8 pb-6 px-6 bg-[#F1ECE3]"
          coverClassName="w-32 sm:w-40 aspect-[2/3] rounded-2xl"
        />

        <div className="px-5 sm:px-7 pt-2 space-y-6">
          {/* Title & Actions */}
          <div className="text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mb-2.5">
              {book.stato === 'disponibile' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#E6F6EF] text-[#148660] text-xs font-bold">
                  <Check size={12} strokeWidth={2.3} />
                  Disponibile
                </span>
              ) : scaduto ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEECEC] text-[#D63E3E] text-xs font-bold">
                  <AlertTriangle size={12} strokeWidth={2.2} />
                  Prestito scaduto
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF4E4] text-[#C57811] text-xs font-bold">
                  <Clock size={12} strokeWidth={2} />
                  In prestito
                </span>
              )}

              {book.data_pubblicazione && (
                <span className="px-2.5 py-1 rounded-full bg-[#F1ECE3] text-[#535A66] text-xs font-semibold tabular-nums">
                  {book.data_pubblicazione}
                </span>
              )}
            </div>

            <h2 className="font-serif-book text-2xl sm:text-3xl font-bold tracking-tight text-[#171A21] leading-tight text-balance">
              {book.titolo}
            </h2>
            <p className="mt-1 text-sm sm:text-base font-semibold text-[#2B457E]">
              {book.autore}
            </p>
            {owner && (
              <p className="mt-1 text-xs text-[#828894]">
                Proposto da <span className="font-semibold text-[#535A66]">{owner.nome}</span>
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
              <div className="px-3.5 py-2 rounded-2xl bg-[#FAF7F2]">
                <StarDisplay rating={stats.average} count={stats.count} size="md" />
              </div>

              <motion.button
                type="button"
                whileTap={{ scale: 0.94 }}
                onClick={() => toggleWishlist(book.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold transition-colors ${
                  isSaved
                    ? 'bg-[#DF4848] text-white'
                    : 'bg-[#F1ECE3] text-[#535A66] hover:text-[#171A21]'
                }`}
              >
                <Heart size={14} strokeWidth={2} className={isSaved ? 'fill-current' : ''} />
                {isSaved ? 'Salvato' : 'Da leggere'}
              </motion.button>

              {canReview && (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => onOpenReview(book.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold bg-[#FEF4E4] text-[#9A5509] hover:bg-[#FDE9C9]"
                >
                  <PenSquare size={14} strokeWidth={1.75} />
                  Recensisci
                </motion.button>
              )}
            </div>
          </div>

          {/* Loan Status Card */}
          {book.stato === 'noleggiato' && borrower && (
            <div
              className={`rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                scaduto ? 'bg-[#FEECEC] text-[#A82727]' : 'bg-[#FEF4E4] text-[#8F5008]'
              }`}
            >
              <div>
                <p className="text-xs font-semibold opacity-80">Attualmente in prestito a</p>
                <p className="text-sm font-bold">{borrower.nome}</p>
              </div>
              <div className="sm:text-right">
                <p className="text-xs font-semibold opacity-80">
                  {scaduto ? 'Scaduto da' : `Scadenza (${formatShortDate(book.scadenza)})`}
                </p>
                <p className="text-base font-extrabold tabular-nums">
                  {tempoRimanente(book.scadenza, now)}
                </p>
              </div>
            </div>
          )}

          {/* Trama */}
          <div>
            <h3 className="text-sm font-bold text-[#171A21] mb-1.5 inline-flex items-center gap-1.5">
              <BookOpen size={15} strokeWidth={1.75} className="text-[#2B457E]" />
              Trama
            </h3>
            {book.trama ? (
              <p className="text-sm text-[#363E48] leading-relaxed whitespace-pre-line text-pretty max-w-[70ch]">
                {book.trama}
              </p>
            ) : (
              <p className="text-sm text-[#828894] italic">Nessuna trama inserita per questo libro.</p>
            )}
          </div>

          {/* Animated Rating Distribution */}
          {stats.count > 0 && (
            <div className="rounded-2xl bg-[#FAF7F2] p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-bold text-[#535A66]">Distribuzione valutazioni</span>
                <span className="text-xs font-semibold text-[#171A21] tabular-nums">
                  Media {stats.average.toFixed(1)} su 5
                </span>
              </div>
              <div className="space-y-1.5">
                {[5, 4, 3, 2, 1].map((star, idx) => {
                  const n = stats.distribution[idx] || 0;
                  const ratio = stats.count > 0 ? n / stats.count : 0;
                  return (
                    <div key={star} className="flex items-center gap-2.5 text-xs tabular-nums">
                      <span className="w-8 font-semibold text-[#535A66]">{star} ★</span>
                      <div className="flex-1 h-2 rounded-full bg-[#E8E2D6] overflow-hidden">
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: ratio }}
                          transition={{ duration: 0.45, delay: idx * 0.04, ease: [0.23, 1, 0.32, 1] }}
                          style={{ transformOrigin: 'left' }}
                          className="w-full h-full rounded-full bg-[#D98A1C]"
                        />
                      </div>
                      <span className="w-6 text-right font-medium text-[#828894]">{n}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Discussions */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-extrabold text-[#171A21]">
                Discussioni e recensioni
              </h3>
              <span className="px-2.5 py-0.5 rounded-full bg-[#F1ECE3] text-[#535A66] text-xs font-bold tabular-nums">
                {bookReviews.length}
              </span>
            </div>
            <ReviewList bookReviews={bookReviews} onReply={onReply} />
          </div>
        </div>
      </div>

      {/* Bottom Sticky Action */}
      {book.stato === 'disponibile' && (
        <div className="shrink-0 px-5 sm:px-7 py-3.5 pb-[calc(0.9rem+env(safe-area-inset-bottom,0px))] sm:pb-4 bg-white/95 backdrop-blur-md border-t border-[#ECE6DC]">
          <motion.button
            type="button"
            whileTap={{ scale: 0.98 }}
            disabled={giaRichiesto || requesting}
            onClick={handleRequestLoan}
            className={`w-full py-3 rounded-2xl font-semibold text-sm sm:text-base ${
              giaRichiesto
                ? 'bg-[#F1ECE3] text-[#828894] cursor-not-allowed'
                : 'bg-gradient-to-r from-[#2B457E] to-[#3B57A8] hover:from-[#213766] hover:to-[#2F478E] text-white shadow-md shadow-[#2B457E]/20'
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
        className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-[#171A21]/55 backdrop-blur-[3px] modal-backdrop"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={book.titolo}
          onClick={(e) => e.stopPropagation()}
          className="bg-white rounded-3xl w-full max-w-3xl h-[86dvh] flex flex-col shadow-[var(--shadow-modal)] modal-panel relative overflow-hidden"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi scheda libro"
            className="absolute top-4 right-4 z-30 w-9 h-9 rounded-full bg-white/85 backdrop-blur-sm hover:bg-white text-[#171A21] flex items-center justify-center shadow-sm btn-press"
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
        <Drawer.Overlay className="fixed inset-0 z-[80] bg-[#171A21]/55" />
        <Drawer.Content
          aria-label={book.titolo}
          className="fixed inset-x-0 bottom-0 z-[81] mt-14 flex h-[92dvh] flex-col rounded-t-[26px] bg-white outline-none shadow-2xl overflow-hidden"
        >
          <div className="pt-2.5 pb-1.5 flex items-center justify-center shrink-0 bg-[#F1ECE3]">
            <div className="w-10 h-1 rounded-full bg-[#C8C0B2]" />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="absolute top-3 right-3 z-30 w-9 h-9 rounded-full bg-white/85 backdrop-blur-sm text-[#171A21] flex items-center justify-center shadow-sm btn-press"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
          {innerContent}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
