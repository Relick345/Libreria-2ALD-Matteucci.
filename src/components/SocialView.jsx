import React, { memo, useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  MessageSquare,
  PenSquare,
  Trophy,
  Award,
  MessageCircleOff,
  Target,
} from 'lucide-react';
import { useLibrary } from '../hooks/useLibrary';
import { computeBookStats, toMillis } from '../lib/utils';
import { BookAuraStage, BookCover } from './BookCover';
import { StarDisplay } from './StarRating';
import { ReviewList } from './ReviewThread';
import { Avatar } from './Avatar';
import { AnimatedNumber } from './AnimatedNumber';

const plural = (n, singolare, plurale) => (n === 1 ? singolare : plurale);
/** "1 letto · 1 recensione", "3 letti · 0 recensioni" (mai "1 letti"). */
const lettiRecensioni = (u) =>
  `${u.readCount} ${plural(u.readCount, 'letto', 'letti')} · ${u.revCount} ${plural(u.revCount, 'recensione', 'recensioni')}`;

export const SocialView = memo(function SocialView({ onOpenReview, onReply }) {
  const reduceMotion = useReducedMotion();
  const { books, reviews, users, user, userData } = useLibrary();
  const [subTab, setSubTab] = useState(() => {
    const sub = new URLSearchParams(window.location.search).get('sub');
    return ['discussioni', 'da_recensire', 'classifica'].includes(sub) ? sub : 'discussioni';
  });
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
      .filter((u) => u.score > 0) // chi non ha ancora letto niente non sta sul podio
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
            className="inline-flex items-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl bg-[var(--bg-card-solid)] shadow-[var(--shadow-card)] text-sm font-semibold text-[var(--ink-primary)] btn-press"
          >
            <ArrowLeft size={16} strokeWidth={1.75} />
            Indietro
          </button>

          <div className="inline-flex p-1 rounded-xl bg-[var(--bg-subtle)]">
            <button
              type="button"
              onClick={() => setSortReviews('voti')}
              className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold btn-press ${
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
              className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-semibold btn-press ${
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
              genre={selectedBook.genere || selectedBook.categoria || ''}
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
                className={`relative z-10 inline-flex items-center gap-1 sm:gap-1.5 min-h-[44px] px-2.5 py-2 sm:px-3.5 rounded-lg sm:rounded-xl text-xs sm:text-sm font-semibold transition-colors btn-press ${
                  active ? 'text-[var(--ink-primary)]' : 'text-[var(--ink-secondary)]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="social-subtab-pill"
                    transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 450, damping: 32 }}
                    className="absolute inset-0 bg-[var(--bg-card-solid)] rounded-lg sm:rounded-xl shadow-xs -z-10"
                  />
                )}
                {Icon && <Icon size={13} strokeWidth={1.75} />}
                <span>{item.label}</span>
                {item.badge && (
                  <span className="px-1.5 py-0.5 rounded-full bg-[var(--brand-fill)] text-white text-micro sm:text-micro font-bold tabular-nums">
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
              <p className="text-caption sm:text-xs text-[var(--ink-secondary)]">
                Racconta com&apos;è stato e aiuta gli altri a scegliere.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSubTab('da_recensire')}
            className="min-h-[44px] px-4 py-2 rounded-xl btn-brand text-xs font-bold shrink-0 self-start sm:self-auto btn-press"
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
                <button
                  type="button"
                  key={book.id}
                  onClick={() => {
                    setSelectedBookId(book.id);
                    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
                  }}
                  aria-label={`Apri la discussione su ${book.titolo}: ${reviewCount} ${plural(reviewCount, 'recensione', 'recensioni')}`}
                  className="surface-card-interactive draw-near [--near:204px] overflow-hidden flex flex-col cursor-pointer group text-left w-full min-w-0"
                >
                  <BookAuraStage
                    src={book.copertina}
                    title={book.titolo}
                    author={book.autore}
                    genre={book.genere || book.categoria || ''}
                    className="pt-4 pb-2.5 px-2 sm:pt-5 sm:pb-4 sm:px-3"
                    coverClassName="w-[74px] sm:w-28 aspect-[2/3] rounded-lg sm:rounded-xl"
                  >
                    <span className="absolute bottom-2 right-2 z-20 inline-flex items-center gap-1 px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-full bg-black/75 text-white text-micro sm:text-caption font-bold tabular-nums backdrop-blur-xs">
                      <MessageSquare size={10} />
                      {reviewCount}
                    </span>
                  </BookAuraStage>

                  <div className="p-2.5 sm:p-4 pt-1.5 sm:pt-2 flex-1 flex flex-col">
                    <span
                      title={book.titolo}
                      className="block font-display font-bold text-[13px] sm:text-base text-[var(--ink-primary)] leading-snug line-clamp-2 md:line-clamp-3"
                    >
                      {book.titolo}
                    </span>
                    <div className="mt-auto pt-1.5 sm:pt-2">
                      <StarDisplay rating={stats.average} size="xs" />
                    </div>
                  </div>
                </button>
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
                    genre={b.genere || b.categoria || ''}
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
                      className="mt-2.5 inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl btn-brand text-xs font-bold btn-press"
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
          {(() => {
            const totalRead = leaderboard.reduce((acc, u) => acc + u.readCount, 0);
            const goal = Math.max(50, Math.ceil((totalRead + 1) / 50) * 50);
            const pct = Math.min(100, Math.round((totalRead / goal) * 100));
            return (
              <div className="glow-card surface-card p-4 sm:p-5" style={{ '--glow-a': '#6366F1', '--glow-b': '#F59E0B' }}>
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-sm sm:text-base font-bold text-[var(--ink-primary)] inline-flex items-center gap-1.5">
                    <Target size={16} strokeWidth={2} className="text-[var(--brand-soft-text)]" />
                    Sfida di lettura
                  </h2>
                  <span className="text-xs sm:text-sm font-extrabold text-[var(--brand-soft-text)]">
                    <AnimatedNumber value={totalRead} /> / {goal} {plural(goal, 'libro', 'libri')}
                  </span>
                </div>
                <div className="mt-3 h-2.5 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
                  <motion.div
                    initial={reduceMotion ? false : { scaleX: 0 }}
                    animate={{ scaleX: pct / 100 }}
                    transition={reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 90, damping: 20 }}
                    style={{ transformOrigin: 'left', backgroundImage: 'linear-gradient(90deg, var(--brand), var(--brand-to))' }}
                    className="w-full h-full rounded-full"
                  />
                </div>
                <p className="mt-2 text-caption sm:text-xs text-[var(--ink-muted)] tabular-nums">
                  {pct}% · mancano {Math.max(0, goal - totalRead)} {plural(Math.max(0, goal - totalRead), 'libro', 'libri')}
                </p>
              </div>
            );
          })()}
          {topThree.length > 0 ? (
            <div
              role="list"
              aria-label="Podio dei lettori più attivi"
              className={`grid items-end gap-2 sm:gap-4 mx-auto w-full ${
                topThree.length === 3
                  ? 'grid-cols-3 max-w-2xl'
                  : topThree.length === 2
                  ? 'grid-cols-2 max-w-md'
                  : 'grid-cols-1 max-w-[200px]'
              }`}
            >
              {/* Ordine da vero podio: #2 a sinistra, #1 al centro, #3 a destra */}
              {[1, 0, 2]
                .filter((i) => topThree[i])
                .map((i) => {
                  const u = topThree[i];
                  const rank = i + 1;
                  const isFirst = rank === 1;
                  const isMe = u.id === user?.uid;
                  const pedestal = ['h-24 sm:h-28 podium-1', 'h-16 sm:h-20 podium-2', 'h-12 sm:h-16 podium-3'][i];
                  const ringTone = ['ring-[#F59E0B]', 'ring-[#94A3B8]', 'ring-[#B45309]'][i];
                  return (
                    <motion.div
                      key={u.id}
                      role="listitem"
                      aria-label={`Posizione ${rank}: ${u.nome}${isMe ? ' (tu)' : ''}, ${lettiRecensioni(u)}, ${u.score} ${plural(u.score, 'punto', 'punti')}`}
                      initial={reduceMotion ? false : { opacity: 0, y: 26 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={
                        reduceMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 320, damping: 22, delay: (2 - i) * 0.12 }
                      }
                      className="flex flex-col items-center min-w-0"
                    >
                      <span className="relative mt-3 inline-flex">
                        <span
                          className={`rounded-full ring-2 ${ringTone} ring-offset-2 ring-offset-[var(--bg-ground)] ${
                            isMe ? 'shadow-[0_0_0_4px_var(--brand-soft)]' : ''
                          }`}
                        >
                          <Avatar src={u.avatar} name={u.nome} size={isFirst ? 'lg' : 'md'} />
                        </span>
                        {isFirst && (
                          <span
                            aria-hidden="true"
                            className="absolute -top-3 left-1/2 -translate-x-1/2 w-6 h-6 rounded-full flex items-center justify-center text-[#451A03] shadow-md"
                            style={{ backgroundImage: 'linear-gradient(145deg,#FDE68A,#F59E0B)' }}
                          >
                            <Trophy size={13} strokeWidth={2.2} />
                          </span>
                        )}
                      </span>
                      <p
                        title={u.nome}
                        className={`mt-1.5 w-full px-0.5 text-center font-bold text-[var(--ink-primary)] truncate ${
                          isFirst ? 'text-sm sm:text-base' : 'text-xs sm:text-sm'
                        }`}
                      >
                        {u.nome}
                        {isMe && <span className="text-[var(--brand-soft-text)]"> (Tu)</span>}
                      </p>
                      <p className="text-micro sm:text-caption text-[var(--ink-muted)] tabular-nums text-center leading-tight">
                        <span className="block min-[420px]:inline">
                          {u.readCount} {plural(u.readCount, 'letto', 'letti')}
                        </span>
                        <span aria-hidden="true" className="hidden min-[420px]:inline"> · </span>
                        <span className="block min-[420px]:inline">
                          {u.revCount} {plural(u.revCount, 'recensione', 'recensioni')}
                        </span>
                      </p>
                      <span
                        className={`mt-1.5 px-2.5 py-0.5 rounded-full font-extrabold tabular-nums ${
                          isFirst
                            ? 'bg-[var(--warn-soft)] text-[var(--warn-text)] text-xs sm:text-sm'
                            : 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)] text-caption sm:text-xs'
                        }`}
                      >
                        {u.score} pt
                      </span>
                      <motion.div
                        aria-hidden="true"
                        initial={reduceMotion ? false : { scaleY: 0 }}
                        whileInView={{ scaleY: 1 }}
                        viewport={{ once: true, margin: '-30px' }}
                        transition={
                          reduceMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 240, damping: 24, delay: 0.15 + (2 - i) * 0.12 }
                        }
                        style={{ transformOrigin: 'bottom' }}
                        className={`podium-block mt-2.5 w-full ${pedestal} rounded-t-2xl flex items-start justify-center pt-2`}
                      >
                        <span className={`relative font-display font-extrabold text-white/95 tabular-nums drop-shadow ${isFirst ? 'text-3xl sm:text-4xl' : 'text-2xl sm:text-3xl'}`}>
                          {rank}
                        </span>
                      </motion.div>
                    </motion.div>
                  );
                })}
            </div>
          ) : (
            <div className="surface-card p-8 text-center">
              <Trophy size={26} strokeWidth={1.5} className="mx-auto text-[var(--ink-muted)] mb-2" aria-hidden="true" />
              <p className="text-sm font-bold text-[var(--ink-primary)]">Classifica ancora vuota</p>
              <p className="text-xs text-[var(--ink-secondary)] mt-1">
                Appena qualcuno finisce un libro, il podio si riempie.
              </p>
            </div>
          )}

          {restLeaderboard.length > 0 && (
            <div className="surface-card overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex items-center justify-between">
                <h2 className="font-display text-sm font-bold text-[var(--ink-primary)]">Classifica completa</h2>
                <span className="text-xs text-[var(--ink-muted)] shrink-0">2 pt per libro letto &middot; 1 pt per recensione</span>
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
                            <span title={u.nome} className="font-bold text-sm text-[var(--ink-primary)] truncate min-w-0">
                              {u.nome}
                              {isMe && ' (Tu)'}
                            </span>
                            {u.badge && (
                              <span className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--warn-soft)] text-[var(--warn-text)] text-micro font-bold uppercase shrink-0">
                                <Award size={10} />
                                {u.badge}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[var(--ink-muted)] tabular-nums truncate">
                            {lettiRecensioni(u)}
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
});
