import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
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
import { BookAuraStage, BookCover } from './BookCover';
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
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedBookId(null)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[var(--bg-card-solid)] shadow-[var(--shadow-card)] text-sm font-semibold text-[var(--ink-primary)] btn-press"
          >
            <ArrowLeft size={16} strokeWidth={1.75} />
            Indietro
          </button>

          <div className="inline-flex p-1 rounded-xl bg-[var(--bg-subtle)]">
            <button
              type="button"
              onClick={() => setSortReviews('voti')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold btn-press ${
                sortReviews === 'voti'
                  ? 'bg-[var(--bg-card-solid)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-secondary)]'
              }`}
            >
              Più votate
            </button>
            <button
              type="button"
              onClick={() => setSortReviews('recenti')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold btn-press ${
                sortReviews === 'recenti'
                  ? 'bg-[var(--bg-card-solid)] text-[var(--ink-primary)] shadow-xs'
                  : 'text-[var(--ink-secondary)]'
              }`}
            >
              Più recenti
            </button>
          </div>
        </div>

        {selectedBook && (
          <div className="surface-card overflow-hidden flex items-center gap-4 p-3 sm:p-4 group">
            <BookAuraStage
              src={selectedBook.copertina}
              title={selectedBook.titolo}
              author={selectedBook.autore}
              eager
              className="w-20 h-26 rounded-2xl shrink-0"
              coverClassName="w-14 aspect-[2/3] rounded-lg"
            />
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--ink-primary)] leading-snug line-clamp-2">
                {selectedBook.titolo}
              </h1>
              <p className="text-xs sm:text-sm font-medium text-[var(--ink-secondary)] truncate mt-0.5">
                {selectedBook.autore}
              </p>
            </div>
          </div>
        )}

        <ReviewList bookReviews={threadReviews} onReply={onReply} />
      </div>
    );
  }

  const tabs = [
    { id: 'discussioni', label: 'Discussioni' },
    { id: 'da_recensire', label: 'Da recensire', badge: booksToReview.length || null },
    { id: 'classifica', label: 'Classifica', icon: Trophy },
  ];

  const topThree = leaderboard.slice(0, 3);
  const restLeaderboard = leaderboard.slice(3);

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
            Recensioni &amp; Social
          </h1>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
            Le opinioni della classe, i libri da valutare e i lettori più attivi
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl sm:rounded-2xl bg-[var(--bg-subtle)] self-start">
          {tabs.map((item) => {
            const active = subTab === item.id;
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSubTab(item.id)}
                className={`relative z-10 inline-flex items-center gap-1 sm:gap-1.5 px-2.5 py-1.5 sm:px-3.5 sm:py-2 rounded-lg sm:rounded-xl text-xs sm:text-sm font-semibold transition-colors btn-press ${
                  active ? 'text-[var(--ink-primary)]' : 'text-[var(--ink-secondary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="social-subtab-pill"
                    transition={{ type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 bg-[var(--bg-card-solid)] rounded-lg sm:rounded-xl shadow-xs -z-10"
                  />
                )}
                {Icon && <Icon size={13} strokeWidth={1.75} />}
                <span>{item.label}</span>
                {item.badge && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[var(--brand)] text-white text-[9.5px] sm:text-[10px] font-bold tabular-nums">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {subTab === 'discussioni' && booksToReview.length > 0 && (
        <div
          style={{ backgroundColor: 'var(--brand-soft)' }}
          className="surface-card p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3"
        >
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl btn-brand flex items-center justify-center shrink-0">
              <PenSquare size={16} strokeWidth={1.75} />
            </div>
            <div>
              <p className="text-xs sm:text-sm font-bold text-[var(--ink-primary)]">
                Hai {booksToReview.length}{' '}
                {booksToReview.length === 1 ? 'libro pronto da recensire' : 'libri pronti da recensire'}
              </p>
              <p className="text-[11px] sm:text-xs text-[var(--ink-secondary)]">
                Racconta com&apos;è stato e aiuta gli altri a scegliere.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSubTab('da_recensire')}
            className="px-3.5 py-1.5 sm:px-4 sm:py-2 rounded-xl btn-brand text-xs font-semibold shrink-0 self-start sm:self-auto"
          >
            Vedi libri
          </button>
        </div>
      )}

      {subTab === 'discussioni' && (
        <>
          {discussedBooks.length === 0 ? (
            <div className="surface-card p-8 sm:p-12 text-center">
              <MessageCircleOff size={28} strokeWidth={1.5} className="mx-auto text-[var(--ink-muted)] mb-2.5" />
              <p className="text-sm sm:text-base font-bold text-[var(--ink-primary)]">Nessuna discussione avviata</p>
              <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-1">
                Scrivi la prima recensione dopo aver letto o proposto un libro.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-5">
              {discussedBooks.map(({ book, reviewCount, stats }) => (
                <article
                  key={book.id}
                  onClick={() => {
                    setSelectedBookId(book.id);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="surface-card-interactive overflow-hidden flex flex-col cursor-pointer group"
                >
                  <BookAuraStage
                    src={book.copertina}
                    title={book.titolo}
                    author={book.autore}
                    className="pt-4 pb-2.5 px-2 sm:pt-5 sm:pb-4 sm:px-3"
                    coverClassName="w-[74px] sm:w-28 aspect-[2/3] rounded-lg sm:rounded-xl"
                  >
                    <span className="absolute bottom-2 right-2 z-20 inline-flex items-center gap-1 px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-full bg-black/75 text-white text-[9.5px] sm:text-[11px] font-bold tabular-nums backdrop-blur-xs">
                      <MessageSquare size={10} />
                      {reviewCount}
                    </span>
                  </BookAuraStage>

                  <div className="p-2.5 sm:p-4 pt-1.5 sm:pt-2 flex-1 flex flex-col">
                    <h3
                      title={book.titolo}
                      className="font-display font-bold text-[13px] sm:text-base text-[var(--ink-primary)] leading-snug line-clamp-2 md:line-clamp-3"
                    >
                      {book.titolo}
                    </h3>
                    <div className="mt-auto pt-1.5 sm:pt-2">
                      <StarDisplay rating={stats.average} size="xs" />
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
              <p className="text-base font-bold text-[var(--ink-primary)]">Sei in pari con tutte le recensioni</p>
              <p className="text-sm text-[var(--ink-secondary)] mt-1">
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
                    className="w-14 aspect-[2/3] rounded-xl shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <h3
                      title={b.titolo}
                      className="font-display font-bold text-sm sm:text-base text-[var(--ink-primary)] truncate md:whitespace-normal md:line-clamp-2"
                    >
                      {b.titolo}
                    </h3>
                    <p
                      title={b.autore}
                      className="text-xs text-[var(--ink-secondary)] truncate md:whitespace-normal md:line-clamp-1"
                    >
                      {b.autore}
                    </p>
                    <button
                      type="button"
                      onClick={() => onOpenReview(b.id)}
                      className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl btn-brand text-xs font-semibold"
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
        <div className="space-y-4">
          {topThree.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {topThree.map((u, idx) => {
                const isMe = u.id === user?.uid;
                const medalStyles = [
                  'bg-[var(--warn-soft)] text-[var(--warn-text)]',
                  'bg-[var(--bg-subtle)] text-[var(--ink-primary)]',
                  'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]',
                ][idx];
                return (
                  <div
                    key={u.id}
                    className={`surface-card p-4 flex items-center gap-3.5 ${
                      isMe ? 'ring-2 ring-[var(--brand)]/50' : ''
                    }`}
                  >
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm font-extrabold tabular-nums shrink-0 ${medalStyles}`}
                    >
                      #{idx + 1}
                    </span>
                    <Avatar src={u.avatar} name={u.nome} size="md" />
                    <div className="min-w-0 flex-1">
                      <p title={u.nome} className="font-bold text-sm text-[var(--ink-primary)] truncate md:whitespace-normal">
                        {u.nome}
                        {isMe && ' (Tu)'}
                      </p>
                      <p className="text-xs text-[var(--ink-secondary)] tabular-nums">
                        {u.readCount} letti &middot; {u.revCount} voti
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-xl bg-[var(--bg-subtle)] text-[var(--brand-soft-text)] text-xs font-extrabold tabular-nums shrink-0">
                      {u.score} pt
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {restLeaderboard.length > 0 && (
            <div className="surface-card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-[var(--ink-primary)]">Classifica completa</h2>
                <span className="text-xs text-[var(--ink-muted)]">2 pt letto &middot; 1 pt voto</span>
              </div>
              <div className="divide-y divide-[var(--border-subtle)]">
                {restLeaderboard.map((u, i) => {
                  const idx = i + 3;
                  const isMe = u.id === user?.uid;
                  return (
                    <div
                      key={u.id}
                      className={`px-4 sm:px-5 py-3 flex items-center justify-between gap-3 ${
                        isMe ? 'bg-[var(--brand-soft)]/50' : ''
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-7 text-center text-xs font-bold text-[var(--ink-muted)] tabular-nums shrink-0">
                          {idx + 1}
                        </span>
                        <Avatar src={u.avatar} name={u.nome} size="sm" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span title={u.nome} className="font-bold text-sm text-[var(--ink-primary)] truncate md:whitespace-normal">
                              {u.nome}
                              {isMe && ' (Tu)'}
                            </span>
                            {u.badge && (
                              <span className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--warn-soft)] text-[var(--warn-text)] text-[10px] font-bold uppercase shrink-0">
                                <Award size={10} />
                                {u.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--ink-muted)] tabular-nums">
                            {u.readCount} letti &middot; {u.revCount} recensioni
                          </p>
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-xl bg-[var(--bg-subtle)] text-[var(--ink-primary)] text-xs font-extrabold tabular-nums shrink-0">
                        {u.score} pt
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
