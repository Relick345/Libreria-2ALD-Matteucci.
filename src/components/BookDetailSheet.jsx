import React, { useEffect, useMemo, useState } from 'react';
import { Drawer } from 'vaul';
import { Bookmark, Check, Clock, AlertTriangle, PenSquare, X, BookOpen } from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../hooks/useLibrary';
import { computeBookStats, formatShortDate, isScaduto, resolveUser, tempoRimanente } from '../lib/utils';
import { BookCover } from './BookCover';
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

  const owner = book.caricato_da_uid || book.caricato_da
    ? resolveUser(book.caricato_da_uid, book.caricato_da, null, null, usersMap)
    : null;
  const borrower = book.stato === 'noleggiato'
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
      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto overscroll-contain px-5 sm:px-7 pt-4 sm:pt-6 pb-8 space-y-6">
        {/* Book Hero Info */}
        <div className="flex flex-col sm:flex-row gap-5 items-start">
          <BookCover
            src={book.copertina}
            title={book.titolo}
            author={book.autore}
            eager
            className="w-28 sm:w-36 aspect-[2/3] rounded-xl shrink-0 mx-auto sm:mx-0 shadow-sm"
          />

          <div className="flex-1 min-w-0 w-full">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              {book.stato === 'disponibile' ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#E7F5EF] text-[#157A57] text-xs font-bold">
                  <Check size={12} strokeWidth={2.2} />
                  Disponibile
                </span>
              ) : scaduto ? (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FDECEB] text-[#C8281D] text-xs font-bold">
                  <AlertTriangle size={12} strokeWidth={2.2} />
                  Prestito scaduto
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FEF5E6] text-[#B4690E] text-xs font-bold">
                  <Clock size={12} strokeWidth={2} />
                  In prestito
                </span>
              )}

              {book.data_pubblicazione && (
                <span className="px-2 py-1 rounded-lg bg-[#ECEEEB] text-[#525B66] text-xs font-semibold tabular-nums">
                  {book.data_pubblicazione}
                </span>
              )}
            </div>

            <h2 className="font-serif-book text-2xl sm:text-3xl font-bold tracking-tight text-[#14191F] leading-tight text-balance">
              {book.titolo}
            </h2>
            <p className="mt-1 text-sm sm:text-base font-semibold text-[#133B5C]">
              {book.autore}
            </p>
            {owner && (
              <p className="mt-1 text-xs text-[#7C8590]">
                Proposto da <span className="font-semibold text-[#525B66]">{owner.nome}</span>
              </p>
            )}

            <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
              <div className="px-3 py-1.5 rounded-xl bg-[#F6F7F5]">
                <StarDisplay rating={stats.average} count={stats.count} size="md" />
              </div>

              <button
                type="button"
                onClick={() => toggleWishlist(book.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold btn-press ${
                  isSaved
                    ? 'bg-[#133B5C] text-white'
                    : 'bg-[#ECEEEB] text-[#525B66] hover:bg-[#E1E4DF]'
                }`}
              >
                <Bookmark size={14} strokeWidth={1.75} className={isSaved ? 'fill-current' : ''} />
                {isSaved ? 'Salvato' : 'Da leggere'}
              </button>

              {canReview && (
                <button
                  type="button"
                  onClick={() => onOpenReview(book.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-[#FEF5E6] text-[#9A5509] hover:bg-[#FDE9C9] btn-press"
                >
                  <PenSquare size={14} strokeWidth={1.75} />
                  Recensisci
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Loan Status Card */}
        {book.stato === 'noleggiato' && borrower && (
          <div
            className={`rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
              scaduto ? 'bg-[#FDECEB] text-[#9E1C13]' : 'bg-[#FEF5E6] text-[#8F5008]'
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
          <h3 className="text-sm font-bold text-[#14191F] mb-1.5 inline-flex items-center gap-1.5">
            <BookOpen size={15} strokeWidth={1.75} className="text-[#133B5C]" />
            Trama
          </h3>
          {book.trama ? (
            <p className="text-sm text-[#363E48] leading-relaxed whitespace-pre-line text-pretty max-w-[70ch]">
              {book.trama}
            </p>
          ) : (
            <p className="text-sm text-[#7C8590] italic">Nessuna trama inserita per questo libro.</p>
          )}
        </div>

        {/* Rating Breakdown if reviews > 0 */}
        {stats.count > 0 && (
          <div className="rounded-xl bg-[#F6F7F5] p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-bold text-[#525B66]">Distribuzione valutazioni</span>
              <span className="text-xs font-semibold text-[#14191F] tabular-nums">
                Media {stats.average.toFixed(1)} su 5
              </span>
            </div>
            <div className="space-y-1.5">
              {[5, 4, 3, 2, 1].map((star, idx) => {
                const n = stats.distribution[idx] || 0;
                const pct = stats.count > 0 ? Math.round((n / stats.count) * 100) : 0;
                return (
                  <div key={star} className="flex items-center gap-2.5 text-xs tabular-nums">
                    <span className="w-8 font-semibold text-[#525B66]">{star} ★</span>
                    <div className="flex-1 h-2 rounded-full bg-[#E1E4DF] overflow-hidden">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full rounded-full bg-[#D98218]"
                      />
                    </div>
                    <span className="w-6 text-right font-medium text-[#7C8590]">{n}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Discussions */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-base font-extrabold text-[#14191F]">
              Discussioni e recensioni
            </h3>
            <span className="px-2.5 py-0.5 rounded-full bg-[#ECEEEB] text-[#525B66] text-xs font-bold tabular-nums">
              {bookReviews.length}
            </span>
          </div>
          <ReviewList bookReviews={bookReviews} onReply={onReply} />
        </div>
      </div>

      {/* Bottom Sticky Action */}
      {book.stato === 'disponibile' && (
        <div className="shrink-0 px-5 sm:px-7 py-3.5 pb-[calc(0.9rem+env(safe-area-inset-bottom,0px))] sm:pb-4 bg-white/95 backdrop-blur-md border-t border-[#E5E8EB]">
          <button
            type="button"
            disabled={giaRichiesto || requesting}
            onClick={handleRequestLoan}
            className={`w-full py-3 rounded-xl font-semibold text-sm sm:text-base btn-press ${
              giaRichiesto
                ? 'bg-[#ECEEEB] text-[#7C8590] cursor-not-allowed'
                : 'bg-[#133B5C] hover:bg-[#0E2E49] text-white'
            }`}
          >
            {giaRichiesto
              ? 'Richiesta di prestito già in attesa'
              : requesting
              ? 'Invio richiesta...'
              : 'Richiedi prestito'}
          </button>
        </div>
      )}
    </div>
  );

  if (isDesktop) {
    return (
      <div
        className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-[#14191F]/55 backdrop-blur-[2px] modal-backdrop"
        onClick={onClose}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label={book.titolo}
          onClick={(e) => e.stopPropagation()}
          className="bg-white rounded-2xl w-full max-w-3xl h-[86dvh] flex flex-col shadow-[var(--shadow-modal)] modal-panel relative overflow-hidden"
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi scheda libro"
            className="absolute top-4 right-4 z-20 w-9 h-9 rounded-xl bg-[#ECEEEB]/90 hover:bg-[#DFE3E8] text-[#14191F] flex items-center justify-center btn-press"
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
        <Drawer.Overlay className="fixed inset-0 z-[80] bg-[#14191F]/55" />
        <Drawer.Content
          aria-label={book.titolo}
          className="fixed inset-x-0 bottom-0 z-[81] mt-16 flex h-[92dvh] flex-col rounded-t-2xl bg-white outline-none shadow-2xl"
        >
          <div className="pt-3 pb-2 flex items-center justify-center shrink-0">
            <div className="w-10 h-1 rounded-full bg-[#D0D5DC]" />
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="absolute top-3 right-3 z-20 w-9 h-9 rounded-xl bg-[#ECEEEB] text-[#14191F] flex items-center justify-center btn-press"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
          {innerContent}
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
