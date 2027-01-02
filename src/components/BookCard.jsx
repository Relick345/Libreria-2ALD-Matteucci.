import React, { memo, useState } from 'react';
import { AlertTriangle, Check, Clock, ListChecks, ListPlus } from 'lucide-react';
import { toast } from 'sonner';
import { joinMeta } from '../lib/utils';
import { bookGenre, genreColor } from '../lib/genre';
import { coverNear, flyToBackpack } from '../lib/coverFlight';
import { Avatar } from './Avatar';
import { BookAuraStage } from './BookCover';
import { LoanStamp } from './Book3D';
import { StarDisplay } from './StarRating';
import { WishlistHeart } from './WishlistHeart';

const PILL =
  'inline-flex items-center gap-0.5 sm:gap-1 px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-micro sm:text-caption font-bold shadow-xs';

/**
 * Card della griglia. `memo` con valori semplici: cambia solo la card
 * toccata, non tutte. `order`: posto nell'entrata a cascata, -1 se nasce
 * fuori dallo schermo e non deve animarsi.
 */
export const BookCard = memo(
  function BookCard({
    book: b,
    average,
    count,
    ownerKey,
    ownerName,
    ownerAvatar,
    borrowerName,
    scaduto,
    scadenza,
    giaRichiesto,
    isSaved,
    inCoda,
    isMine,
    order,
    eager,
    actions,
  }) {
    // Decisa alla nascita: se l'ordine cambia dopo, l'entrata non riparte.
    const [entrance] = useState(order);
    const [sending, setSending] = useState(false);
    // Richiesto adesso, da questa card: solo allora il timbro "cade".
    const [stamped, setStamped] = useState(false);
    const genre = bookGenre(b);
    const free = b.stato === 'disponibile';

    const request = async (e) => {
      e.stopPropagation();
      const cover = coverNear(e.currentTarget);
      setSending(true);
      setStamped(true);
      try {
        await actions.request(b.id);
        // Prima il timbro, poi il libro va nello zaino.
        setTimeout(() => flyToBackpack(cover), 620);
      } catch (err) {
        setStamped(false);
        toast.error(err.message || "Errore durante l'invio della richiesta.");
      } finally {
        setSending(false);
      }
    };

    return (
      <article
        onClick={() => actions.open(b.id)}
        style={entrance > 0 ? { animationDelay: `${Math.min(entrance * 35, 240)}ms` } : undefined}
        className={`surface-card-interactive overflow-hidden cursor-pointer group ${entrance >= 0 ? 'card-enter' : ''} ${
          scaduto ? 'ring-1 ring-[var(--danger)]/55' : ''
        }`}
      >
        <div data-queue={(!free && !isMine) || undefined} className="book-card-body flex flex-col h-full">
          <BookAuraStage
            src={b.copertina}
            title={b.titolo}
            author={b.autore}
            genre={genre}
            eager={eager}
            className="pt-9 pb-3.5 px-2.5 sm:pt-10 sm:pb-5 sm:px-5"
            coverClassName="w-[96px] sm:w-32 aspect-[2/3] rounded-lg sm:rounded-xl"
          >
            <WishlistHeart
              saved={isSaved}
              onToggle={() => actions.save(b.id)}
              iconSize={13}
              className={`heart-chip absolute top-0.5 left-0.5 sm:top-1 sm:left-1 z-20 w-11 h-11 rounded-full flex items-center justify-center ${
                isSaved ? 'text-white' : 'text-[var(--ink-secondary)] hover:text-[#E11D48]'
              }`}
            />

            <div
              key={b.stato + (scaduto ? '-scaduto' : '')}
              className="status-pop absolute top-2 right-2 sm:top-2.5 sm:right-2.5 z-20"
            >
              {free ? (
                <span className={`${PILL} bg-[var(--ok-soft)] text-[var(--ok-text)]`}>
                  <Check size={9} strokeWidth={2.5} />
                  <span className="hidden sm:inline">Disponibile</span>
                  <span className="sm:hidden">Libero</span>
                </span>
              ) : scaduto ? (
                <span className={`${PILL} bg-[#DC2626] text-white`}>
                  <AlertTriangle size={9} strokeWidth={2.3} />
                  Scaduto
                </span>
              ) : (
                <span className={`${PILL} bg-[var(--warn-soft)] text-[var(--warn-text)]`}>
                  <Clock size={9} strokeWidth={2.1} />
                  <span className="hidden sm:inline">In prestito</span>
                  <span className="sm:hidden">Prestato</span>
                </span>
              )}
            </div>
            {giaRichiesto && <LoanStamp fresh={stamped} className="loan-stamp-card" />}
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

            {genre && (
              <span className="mt-1.5 inline-flex items-center gap-1 self-start max-w-full px-2 py-0.5 rounded-full bg-[var(--bg-subtle)] text-micro font-bold text-[var(--ink-secondary)]">
                <span aria-hidden="true" style={{ backgroundColor: genreColor(genre) }} className="w-1.5 h-1.5 rounded-full shrink-0" />
                <span className="truncate">{genre}</span>
              </span>
            )}

            {/* Chi l'ha pubblicato: si tocca per vedere solo i suoi libri */}
            {ownerKey && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  actions.filterByOwner({ key: ownerKey, nome: ownerName });
                }}
                title={`Pubblicato da ${ownerName} — clicca per filtrare`}
                className="-mt-1 -mb-2.5 inline-flex items-center gap-1.5 min-h-[44px] text-left max-w-full group/pub hover:text-[var(--brand-soft-text)] transition-colors"
              >
                <Avatar src={ownerAvatar} name={ownerName} size="2xs" />
                <span className="text-micro sm:text-caption text-[var(--ink-muted)] truncate">
                  <span className="hidden sm:inline">Pubblicato da </span>
                  <span className="sm:hidden">di </span>
                  <strong className="font-semibold text-[var(--ink-secondary)] group-hover/pub:text-[var(--brand-soft-text)]">
                    {ownerName}
                  </strong>
                </span>
              </button>
            )}

            <div className="mt-1.5 sm:mt-2.5">
              <StarDisplay rating={average} count={count} size="xs" />
            </div>

            {b.trama && (
              <p className="hidden sm:line-clamp-2 lg:line-clamp-3 mt-2.5 text-xs text-[var(--ink-muted)] leading-relaxed text-pretty">
                {b.trama}
              </p>
            )}

            <div className="mt-auto pt-2.5 sm:pt-4">
              {free ? (
                <button
                  type="button"
                  disabled={giaRichiesto || sending}
                  onClick={request}
                  className={`tap-spring w-full min-h-[44px] py-2 sm:py-2.5 px-2.5 rounded-xl text-[12.5px] sm:text-sm font-semibold ${
                    giaRichiesto
                      ? 'bg-[var(--bg-subtle)] text-[var(--ink-muted)] cursor-not-allowed'
                      : 'btn-brand'
                  }`}
                >
                  {giaRichiesto ? (
                    'In attesa'
                  ) : sending ? (
                    'Invio...'
                  ) : (
                    <>
                      <span className="sm:hidden">Richiedi</span>
                      <span className="hidden sm:inline">Richiedi prestito</span>
                    </>
                  )}
                </button>
              ) : (
                <>
                  <div
                    className={`rounded-lg sm:rounded-xl px-2 py-1.5 sm:px-2.5 sm:py-2 flex flex-col sm:flex-row md:flex-wrap sm:items-center justify-between gap-0.5 sm:gap-2 text-micro sm:text-xs ${
                      scaduto
                        ? 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
                        : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                    }`}
                  >
                    <span title={borrowerName || 'In lettura'} className="font-semibold truncate md:whitespace-normal">
                      {borrowerName || 'In lettura'}
                    </span>
                    <span className="font-extrabold tabular-nums shrink-0 text-right leading-tight">{scadenza}</span>
                  </div>
                  {!isMine && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        actions.queue(b.id);
                      }}
                      className={`tap-spring mt-2 w-full min-h-[44px] py-2 px-2.5 rounded-xl text-caption sm:text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                        inCoda
                          ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                      }`}
                    >
                      {inCoda ? <ListChecks size={13} strokeWidth={2.1} /> : <ListPlus size={13} strokeWidth={2.1} />}
                      {inCoda ? 'Sei in coda' : 'Mettiti in coda'}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  },
  (a, z) => Object.keys(z).every((k) => k === 'order' || Object.is(a[k], z[k]))
);
