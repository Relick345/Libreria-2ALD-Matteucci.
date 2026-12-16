import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  MessageSquare,
  PenSquare,
  Trophy,
  Award,
  MessageCircleOff,
} from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary';
import { computeBookStats, toMillis } from '../lib/utils';
import { BookCover } from './BookCover';
import { StarDisplay } from './StarRating';
import { ReviewList } from './ReviewThread';
import { Avatar } from './Avatar';

export function SocialView({ onOpenReview, onReply }) {
  const { books, reviews, users, user, userData } = useLibrary();
  const [subTab, setSubTab] = useState('discussioni');
  const [selectedBookId, setSelectedBookId] = useState(null);
  const [sortReviews, setSortReviews] = useState('voti');

  const booksToReview = useMemo(() => {
    const userRevIds = new Set(reviews.filter((r) => r.uid === user?.uid).map((r) => r.libroId));
    const eligibleIds = new Set([
      ...(userData.libri_letti || []),
      ...books.filter((b) => b.caricato_da_uid === user?.uid).map((b) => b.id),
    ]);
    return books.filter((b) => eligibleIds.has(b.id) && !userRevIds.has(b.id));
  }, [books, reviews, user?.uid, userData.libri_letti]);

  const discussedBooks = useMemo(() => {
    const countMap = new Map();
    for (const r of reviews) {
      if (!r.libroId) continue;
      countMap.set(r.libroId, (countMap.get(r.libroId) || 0) + 1);
    }
    return books
      .filter((b) => countMap.has(b.id))
      .map((b) => ({
        book: b,
        reviewCount: countMap.get(b.id) || 0,
        stats: computeBookStats(b.id, reviews, b),
      }))
      .sort((a, b) => b.reviewCount - a.reviewCount);
  }, [books, reviews]);

  const leaderboard = useMemo(() => {
    return users
      .filter((u) => u.email !== 'test.sicurezza.2ald@libreria-sicurezza.test')
      .map((u) => {
        const readCount = Array.isArray(u.libri_letti) ? u.libri_letti.length : 0;
        const revCount = reviews.filter((r) => r.uid === u.id).length;
        const score = readCount * 2 + revCount;
        return {
          ...u,
          readCount,
          revCount,
          score,
        };
      })
      .sort((a, b) => b.score - a.score || b.readCount - a.readCount);
  }, [users, reviews]);

  if (selectedBookId) {
    const selectedBook = books.find((b) => b.id === selectedBookId);
    const threadReviews = reviews
      .filter((r) => r.libroId === selectedBookId)
      .sort((a, b) => {
        if (sortReviews === 'recenti') return toMillis(b.data) - toMillis(a.data);
        const sa = (a.upvotes?.length || 0) - (a.downvotes?.length || 0);
        const sb = (b.upvotes?.length || 0) - (b.downvotes?.length || 0);
        return sb - sa;
      });

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedBookId(null)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white shadow-[var(--shadow-card)] text-sm font-semibold text-[#14191F] hover:bg-[#ECEEEB] btn-press"
          >
            <ArrowLeft size={16} strokeWidth={1.75} />
            Torna alle discussioni
          </button>

          <div className="inline-flex p-1 rounded-xl bg-[#ECEEEB]">
            <button
              type="button"
              onClick={() => setSortReviews('voti')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold btn-press ${
                sortReviews === 'voti' ? 'bg-white text-[#14191F] shadow-xs' : 'text-[#525B66]'
              }`}
            >
              Più votate
            </button>
            <button
              type="button"
              onClick={() => setSortReviews('recenti')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold btn-press ${
                sortReviews === 'recenti' ? 'bg-white text-[#14191F] shadow-xs' : 'text-[#525B66]'
              }`}
            >
              Più recenti
            </button>
          </div>
        </div>

        {selectedBook && (
          <div className="surface-card p-4 sm:p-5 flex items-center gap-4">
            <BookCover
              src={selectedBook.copertina}
              title={selectedBook.titolo}
              author={selectedBook.autore}
              compact
              className="w-14 aspect-[2/3] rounded-lg shrink-0"
            />
            <div className="min-w-0">
              <h1 className="font-serif-book text-xl sm:text-2xl font-bold text-[#14191F] truncate">
                {selectedBook.titolo}
              </h1>
              <p className="text-xs sm:text-sm text-[#525B66]">{selectedBook.autore}</p>
            </div>
          </div>
        )}

        <ReviewList bookReviews={threadReviews} onReply={onReply} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14191F]">
            Recensioni & Social
          </h1>
          <p className="text-sm text-[#525B66]">
            Commenti della classe, libri da valutare e classifica lettori
          </p>
        </div>

        {/* Sub-tab segmented control */}
        <div className="inline-flex p-1 rounded-xl bg-[#ECEEEB] self-start">
          <button
            type="button"
            onClick={() => setSubTab('discussioni')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors btn-press ${
              subTab === 'discussioni' ? 'bg-white text-[#14191F] shadow-xs' : 'text-[#525B66]'
            }`}
          >
            Discussioni
          </button>
          <button
            type="button"
            onClick={() => setSubTab('da_recensire')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors btn-press ${
              subTab === 'da_recensire' ? 'bg-white text-[#14191F] shadow-xs' : 'text-[#525B66]'
            }`}
          >
            <span>Da recensire</span>
            {booksToReview.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#133B5C] text-white text-[10px] font-bold tabular-nums">
                {booksToReview.length}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSubTab('classifica')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors btn-press ${
              subTab === 'classifica' ? 'bg-white text-[#14191F] shadow-xs' : 'text-[#525B66]'
            }`}
          >
            <Trophy size={14} strokeWidth={1.75} />
            <span>Classifica</span>
          </button>
        </div>
      </div>

      {/* Quick callout if user has pending reviews while on Discussioni */}
      {subTab === 'discussioni' && booksToReview.length > 0 && (
        <div className="surface-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#E8F0F6]/70">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#133B5C] text-white flex items-center justify-center shrink-0">
              <PenSquare size={18} strokeWidth={1.75} />
            </div>
            <div>
              <p className="text-sm font-bold text-[#14191F]">
                Hai {booksToReview.length}{' '}
                {booksToReview.length === 1 ? 'libro pronto da recensire' : 'libri pronti da recensire'}
              </p>
              <p className="text-xs text-[#525B66]">
                Condividi un voto e aiuta la classe a scegliere la prossima lettura.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSubTab('da_recensire')}
            className="px-4 py-2 rounded-xl bg-[#133B5C] text-white text-xs font-semibold shrink-0 btn-press"
          >
            Vedi libri
          </button>
        </div>
      )}

      {subTab === 'discussioni' && (
        <>
          {discussedBooks.length === 0 ? (
            <div className="surface-card p-12 text-center">
              <MessageCircleOff size={32} strokeWidth={1.5} className="mx-auto text-[#7C8590] mb-3" />
              <p className="text-base font-bold text-[#14191F]">Nessuna discussione avviata</p>
              <p className="text-sm text-[#525B66] mt-1">
                Scrivi la prima recensione dopo aver letto o proposto un libro.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {discussedBooks.map(({ book, reviewCount, stats }) => (
                <article
                  key={book.id}
                  onClick={() => setSelectedBookId(book.id)}
                  className="surface-card-interactive overflow-hidden flex flex-col cursor-pointer"
                >
                  <div className="relative bg-[#ECEEEB]/70 pt-4 pb-3 px-4 flex justify-center">
                    <BookCover
                      src={book.copertina}
                      title={book.titolo}
                      author={book.autore}
                      className="w-24 sm:w-28 aspect-[2/3] rounded-lg shadow-sm"
                    />
                    <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#14191F]/85 text-white text-[11px] font-bold tabular-nums">
                      <MessageSquare size={11} />
                      {reviewCount}
                    </span>
                  </div>
                  <div className="p-3.5 sm:p-4 flex-1 flex flex-col">
                    <h3 className="font-serif-book font-bold text-sm sm:text-base text-[#14191F] leading-snug line-clamp-2">
                      {book.titolo}
                    </h3>
                    <div className="mt-auto pt-2.5">
                      <StarDisplay rating={stats.average} size="sm" />
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {subTab === 'da_recensire' && (
        <>
          {booksToReview.length === 0 ? (
            <div className="surface-card p-12 text-center">
              <p className="text-base font-bold text-[#14191F]">Sei in pari con tutte le recensioni</p>
              <p className="text-sm text-[#525B66] mt-1">
                Quando restituirai un libro o ne proporrai uno nuovo, potrai valutarlo qui.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {booksToReview.map((b) => (
                <div key={b.id} className="surface-card p-4 flex items-center gap-4">
                  <BookCover
                    src={b.copertina}
                    title={b.titolo}
                    author={b.autore}
                    compact
                    className="w-14 aspect-[2/3] rounded-lg shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h3 className="font-bold text-sm text-[#14191F] truncate">{b.titolo}</h3>
                    <p className="text-xs text-[#525B66] truncate">{b.autore}</p>
                    <button
                      type="button"
                      onClick={() => onOpenReview(b.id)}
                      className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#133B5C] text-white text-xs font-semibold btn-press"
                    >
                      <PenSquare size={13} strokeWidth={1.75} />
                      Scrivi recensione
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {subTab === 'classifica' && (
        <div className="surface-card overflow-hidden">
          <div className="px-5 py-4 border-b border-[#ECEEEB] flex items-center justify-between">
            <h2 className="text-base font-bold text-[#14191F]">Lettori più attivi</h2>
            <span className="text-xs text-[#7C8590]">2 pt per libro letto &middot; 1 pt per recensione</span>
          </div>
          <div className="divide-y divide-[#ECEEEB]">
            {leaderboard.map((u, idx) => {
              const isMe = u.id === user?.uid;
              return (
                <div
                  key={u.id}
                  className={`px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 ${
                    isMe ? 'bg-[#E8F0F6]/50' : ''
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-extrabold tabular-nums shrink-0 ${
                        idx === 0
                          ? 'bg-[#FEF5E6] text-[#9A5509]'
                          : idx === 1
                          ? 'bg-[#ECEEEB] text-[#14191F]'
                          : idx === 2
                          ? 'bg-[#F4EBE4] text-[#7D4722]'
                          : 'text-[#7C8590]'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <Avatar src={u.avatar} name={u.nome} size="sm" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-sm text-[#14191F] truncate">
                          {u.nome}
                          {isMe && ' (Tu)'}
                        </span>
                        {u.badge && (
                          <span className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#FEF5E6] text-[#9A5509] text-[10px] font-bold uppercase shrink-0">
                            <Award size={10} />
                            {u.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#7C8590] tabular-nums">
                        {u.readCount} {u.readCount === 1 ? 'libro letto' : 'libri letti'} &middot;{' '}
                        {u.revCount} {u.revCount === 1 ? 'recensione' : 'recensioni'}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-lg bg-[#F6F7F5] text-[#14191F] text-xs font-extrabold tabular-nums shrink-0">
                    {u.score} pt
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
