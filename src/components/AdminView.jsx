import React, { memo, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from 'motion/react';
import {
  Check,
  X,
  Search,
  Eye,
  Tag,
  Ban,
  Shield,
  ShieldAlert,
  Pencil,
  Trash2,
  Plus,
  Users,
  Send,
  Undo2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../hooks/useLibrary';
import {
  cleanAuthor,
  formatDateTime,
  formatShortDate,
  isScaduto,
  resolveUser,
  isProroga as isRichiestaProroga,
  isRestituzione,
  restituzioneInAttesa,
  scadenzaLabel,
  toMillis,
  groupDuplicateUsers,
  countUserReferences,
  suggestPrimaryUserId,
} from '../lib/utils';
import { coverNear, flyToShelf } from '../lib/coverFlight';
import { sendReminder } from '../lib/remind';
import { useBackToClose } from '../hooks/useBackToClose';
import { Avatar } from './Avatar';
import { LoanStamp } from './Book3D';
import { BookCover } from './BookCover';
import { useConfirm } from './ConfirmDialog';
import { ApproveLoanModal } from './modals/ApproveLoanModal';

/** Richiesta gestita: prende il timbro, poi esce di lato (destra = approvata). */
function RequestCard({ id, outcome, children }) {
  const present = useIsPresent();
  const reduce = useReducedMotion();
  const stamp = !present && outcome.current?.id === id ? outcome.current.label : '';
  const side = outcome.current?.ok ? 1 : -1;
  return (
    <motion.div
      layout={reduce ? false : 'position'}
      exit={
        reduce
          ? { opacity: 0, transition: { duration: 0.15 } }
          : { x: side * 260, rotate: side * 7, opacity: 0, transition: { duration: 0.3, delay: 0.55, ease: [0.5, 0, 0.9, 0.5] } }
      }
      className="relative surface-card p-3.5 sm:p-5 flex flex-col justify-between gap-3 sm:gap-4"
    >
      {children}
      {stamp && <LoanStamp label={stamp} fresh className="request-stamp" />}
    </motion.div>
  );
}

export const AdminView = memo(function AdminView({ onOpenEditBook, onOpenSguardo }) {
  const {
    user,
    isGod,
    books,
    requests,
    waitlist,
    reviews,
    comments,
    users,
    usersMap,
    allarmi,
    bannedDevices,
    now,
    approvaProposta,
    approvaPrestito,
    rifiutaRichiesta,
    confermaRestituzione,
    restituisciLibro,
    prolungaPrestito,
    eliminaLibro,
    modificaUtente,
    eliminaUtente,
    unisciProfiliDuplicati,
    cambiaRuoloUtente,
    assegnaBadge,
    banDispositivo,
    pulisciAllarmi,
  } = useLibrary();

  const { confirm, prompt } = useConfirm();
  const [approvingLoanReq, setApprovingLoanReq] = useState(null);
  const [busyReqId, setBusyReqId] = useState(null);
  // Esito dell'ultima richiesta gestita qui: lo legge la card mentre esce.
  const outcomeRef = useRef(null);
  useBackToClose('approva', Boolean(approvingLoanReq), () => setApprovingLoanReq(null));
  const sortedRequests = useMemo(
    () => [...requests].sort((a, b) => toMillis(a.data) - toMillis(b.data)),
    [requests]
  );
  const [bookSearch, setBookSearch] = useState('');
  const [onlyExpired, setOnlyExpired] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [primaryByEmail, setPrimaryByEmail] = useState({});
  const [mergingEmail, setMergingEmail] = useState(null);

  // Profili duplicati: stessa email normalizzata, uid diversi (di solito
  // uno nato con Google e uno con email+password prima del collegamento).
  const duplicateGroups = useMemo(() => groupDuplicateUsers(users), [users]);
  const duplicateDatasets = useMemo(
    () => ({ books, requests, waitlist: waitlist || [], reviews: reviews || [], comments: comments || [] }),
    [books, requests, waitlist, reviews, comments]
  );

  const filteredBooks = useMemo(() => {
    const q = bookSearch.toLowerCase().trim();
    return books.filter((b) => {
      const match = !q || (b.titolo || '').toLowerCase().includes(q) || (b.autore || '').toLowerCase().includes(q);
      if (!match) return false;
      if (onlyExpired) return b.stato === 'noleggiato' && isScaduto(b.scadenza, now);
      return true;
    });
  }, [books, bookSearch, onlyExpired, now]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.toLowerCase().trim();
    return users.filter(
      (u) => !q || (u.nome || '').toLowerCase().includes(q) || (u.email || '').toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const expiredTotal = books.filter((b) => b.stato === 'noleggiato' && isScaduto(b.scadenza, now)).length;
  const loanedTotal = books.filter((b) => b.stato === 'noleggiato').length;

  return (
    <div className="space-y-6 sm:space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2.5 sm:gap-3">
        <div>
          <h1 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
            Gestione Biblioteca
          </h1>
          <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
            Approva richieste, gestisci prestiti, catalogo e utenti
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 sm:gap-2 text-caption sm:text-xs font-semibold tabular-nums">
          <span className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl bg-[var(--bg-card-solid)] shadow-[var(--shadow-card)] text-[var(--ink-primary)]">
            {requests.length} in attesa
          </span>
          <span className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl bg-[var(--bg-card-solid)] shadow-[var(--shadow-card)] text-[var(--ink-primary)]">
            {loanedTotal} in prestito
          </span>
          {expiredTotal > 0 && (
            <span className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl bg-[var(--danger-soft)] text-[var(--danger-text)] font-bold">
              {expiredTotal} {expiredTotal === 1 ? 'scaduto' : 'scaduti'}
            </span>
          )}
          <span className="px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl bg-[var(--bg-card-solid)] shadow-[var(--shadow-card)] text-[var(--ink-primary)]">
            {users.length} utenti
          </span>
        </div>
      </div>

      {/* Security Log (God Only) */}
      {isGod && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[var(--danger-text)] inline-flex items-center gap-2">
              <ShieldAlert size={18} strokeWidth={1.75} />
              <span>Log di Sicurezza</span>
            </h2>
            {allarmi.length > 0 && (
              <button
                type="button"
                onClick={async () => {
                  const ok = await confirm({
                    title: 'Ripulire il log di sicurezza?',
                    tone: 'danger',
                    confirmLabel: 'Pulisci log',
                  });
                  if (ok) pulisciAllarmi().catch(() => toast.error('Errore pulizia log'));
                }}
                className="px-3 min-h-[44px] rounded-xl bg-[var(--danger-soft)] text-[var(--danger-text)] text-xs font-bold btn-press"
              >
                Pulisci log
              </button>
            )}
          </div>

          {allarmi.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[...allarmi].reverse().map((a, idx) => (
                <div
                  key={idx}
                  style={{ backgroundColor: 'var(--danger-soft)' }}
                  className="surface-card p-4 space-y-1"
                >
                  <p className="text-caption font-bold text-[var(--danger-text)] tabular-nums">
                    {formatDateTime(a.data)}
                  </p>
                  <p className="text-xs font-semibold text-[var(--ink-primary)]">
                    Bersaglio: <span className="text-[var(--brand-soft-text)]">{a.bersaglio}</span> &middot;
                    Colpevole: <span className="text-[var(--danger-text)]">{a.attaccante_nome}</span> (
                    {a.attaccante_email})
                  </p>
                  <p className="text-xs text-[var(--ink-secondary)] bg-[var(--bg-card-solid)] rounded-xl p-2.5 mt-1">
                    {a.messaggio}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{ backgroundColor: 'var(--ok-soft)' }}
              className="surface-card p-4 text-[var(--ok-text)] text-sm font-semibold flex items-center gap-2"
            >
              <Shield size={16} strokeWidth={1.75} />
              <span>Nessun tentativo di sabotaggio rilevato.</span>
            </div>
          )}
        </section>
      )}

      {/* Richieste in Attesa (card pulite; modale 45g per prestito) */}
      <section className="space-y-3.5">
        <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
          Richieste in attesa ({requests.length})
        </h2>

        {requests.length === 0 && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: outcomeRef.current ? 0.9 : 0 }}
            className="surface-card p-8 text-center text-sm text-[var(--ink-muted)] font-medium"
          >
            Nessuna richiesta in attesa di approvazione.
          </motion.div>
        )}
        {requests.length > 0 || outcomeRef.current ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 overflow-x-clip">
            <AnimatePresence>
            {sortedRequests.map((r) => {
              const isBookProposal = r.tipo === 'nuovo_libro';
              const isProroga = isRichiestaProroga(r);
              const isReso = isRestituzione(r);
              const busy = busyReqId === r.id;
              const libro = r.libroId ? books.find((b) => b.id === r.libroId) : null;
              const altreRichieste = r.libroId
                ? requests.filter((x) => x.libroId === r.libroId && x.id !== r.id)
                : [];

              return (
                <RequestCard key={r.id} id={r.id} outcome={outcomeRef}>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-micro font-bold uppercase tracking-wide ${
                          isBookProposal
                            ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                            : 'bg-[var(--ok-soft)] text-[var(--ok-text)]'
                        }`}
                      >
                        {isBookProposal ? 'Nuovo libro' : isReso ? 'Restituzione' : isProroga ? `Proroga +${r.giorni_richiesti || 14} giorni` : 'Prestito'}
                      </span>
                      <span className="text-xs text-[var(--ink-muted)]">Da: {r.richiedente}</span>
                    </div>

                    {isBookProposal ? (
                      <div className="flex gap-3 items-start">
                        <BookCover
                          src={r.dati?.copertina}
                          title={r.dati?.titolo}
                          author={r.dati?.autore}
                          compact
                          className="w-12 aspect-[2/3] rounded-lg shrink-0"
                        />
                        <div className="min-w-0">
                          <h3 className="font-display font-bold text-sm text-[var(--ink-primary)] leading-snug">
                            {r.dati?.titolo}
                          </h3>
                          <p className="text-xs text-[var(--ink-secondary)]">{cleanAuthor(r.dati?.autore) || 'Autore mancante'}</p>
                          {r.dati?.trama && (
                            <p className="text-xs text-[var(--ink-muted)] mt-1 line-clamp-2">{r.dati.trama}</p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-3 items-start">
                        {libro && (
                          <BookCover
                            src={libro.copertina}
                            title={libro.titolo}
                            author={libro.autore}
                            compact
                            className="w-12 aspect-[2/3] rounded-lg shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                        <h3 className="font-display font-bold text-base text-[var(--ink-primary)]">{r.titolo}</h3>
                        <p className="text-xs text-[var(--ink-secondary)] mt-1">
                          {isReso ? 'Dice di averlo restituito:' : 'Richiesto da'} <span className="font-semibold text-[var(--ink-primary)]">{r.richiedente}</span>
                        </p>
                        </div>
                      </div>
                    )}
                  </div>

                  {!isBookProposal && (
                    <div className="text-caption sm:text-xs text-[var(--ink-secondary)] space-y-0.5 tabular-nums">
                      <p>
                        Libro:{' '}
                        {!libro ? (
                          <strong className="text-[var(--danger-text)]">non più in catalogo</strong>
                        ) : libro.stato === 'noleggiato' || libro.noleggiato_da_uid ? (
                          <strong className="text-[var(--warn-text)]">
                            in prestito a {libro.noleggiato_da || 'un altro utente'}
                            {libro.scadenza ? `, scade il ${formatShortDate(libro.scadenza)}` : ''}
                          </strong>
                        ) : (
                          <strong className="text-[var(--ok-text)]">disponibile</strong>
                        )}
                      </p>
                      {r.data && <p>{isReso ? 'Segnalato il' : 'Richiesta del'} {formatDateTime(r.data)}</p>}
                      {altreRichieste.length > 0 && (
                        <p>
                          Altre {altreRichieste.length}{' '}
                          {altreRichieste.length === 1 ? 'richiesta' : 'richieste'} in attesa per questo
                          libro ({altreRichieste.map((x) => x.richiedente).join(', ')})
                        </p>
                      )}
                    </div>
                  )}
                  {isBookProposal && r.data && (
                    <p className="text-caption sm:text-xs text-[var(--ink-secondary)] tabular-nums">
                      Proposta del {formatDateTime(r.data)}
                      {r.dati?.genere ? ` · Genere: ${r.dati.genere}` : ''}
                    </p>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async (e) => {
                        if (isReso) {
                          const button = e.currentTarget;
                          const cover = coverNear(button);
                          setBusyReqId(r.id);
                          outcomeRef.current = { id: r.id, label: 'Ricevuto', ok: true };
                          try {
                            await confermaRestituzione(r.id);
                            flyToShelf(cover, button);
                          } catch (err) {
                            toast.error(err.message || 'Errore conferma');
                          } finally {
                            setBusyReqId(null);
                          }
                        } else if (isBookProposal) {
                          setBusyReqId(r.id);
                          outcomeRef.current = { id: r.id, label: 'Approvato', ok: true };
                          try {
                            await approvaProposta(r.id);
                          } catch (e) {
                            toast.error(e.message || 'Errore approvazione');
                          } finally {
                            setBusyReqId(null);
                          }
                        } else {
                          setApprovingLoanReq(r);
                        }
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[48px] rounded-xl bg-[#047857] hover:bg-[#065F46] text-white text-sm font-bold btn-press disabled:opacity-60"
                    >
                      <Check size={14} strokeWidth={2.2} />
                      {busy ? 'Attendi…' : isReso ? 'Ricevuto' : 'Approva'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={async () => {
                        setBusyReqId(r.id);
                        outcomeRef.current = { id: r.id, label: isReso ? 'Non ricevuto' : 'Rifiutato' };
                        try {
                          await rifiutaRichiesta(r.id);
                        } catch (e) {
                          toast.error(e.message || 'Errore rifiuto');
                        } finally {
                          setBusyReqId(null);
                        }
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[48px] rounded-xl bg-[var(--danger-soft)] text-[var(--danger-text)] text-sm font-bold btn-press disabled:opacity-60"
                    >
                      <X size={14} strokeWidth={2.2} />
                      {isReso ? 'Non ricevuto' : 'Rifiuta'}
                    </button>
                  </div>
                </RequestCard>
              );
            })}
            </AnimatePresence>
          </div>
        ) : null}
      </section>

      {/* Catalogo & Prestiti Table */}
      <section className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">Catalogo & Prestiti</h2>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
              />
              <input
                type="search"
                value={bookSearch}
                onChange={(e) => setBookSearch(e.target.value)}
                aria-label="Filtra libri" placeholder="Titolo o autore"
                className="w-full rounded-xl field-input pl-9 pr-3 py-2 text-sm"
              />
            </div>
            {expiredTotal > 0 && (
              <button
                type="button"
                onClick={() => setOnlyExpired((v) => !v)}
                className={`px-3 min-h-[44px] rounded-xl text-xs font-bold shrink-0 btn-press ${
                  onlyExpired
                    ? 'bg-[#DC2626] text-white'
                    : 'bg-[var(--danger-soft)] text-[var(--danger-text)]'
                }`}
              >
                Solo scaduti ({expiredTotal})
              </button>
            )}
          </div>
        </div>

        <div className="surface-card overflow-x-auto">
          <table className="admin-books admin-table w-full text-left text-xs sm:text-sm whitespace-nowrap">
            <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--ink-secondary)] font-semibold">
              <tr>
                <th className="px-4 py-3">Libro</th>
                <th className="px-4 py-3">Stato / Scadenza</th>
                <th className="px-4 py-3 text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredBooks.map((b) => {
                const scaduto = b.stato === 'noleggiato' && isScaduto(b.scadenza, now);
                const reso = restituzioneInAttesa(requests, b);
                const borrower =
                  b.stato === 'noleggiato'
                    ? resolveUser(b.noleggiato_da_uid, b.noleggiato_da, null, null, usersMap)
                    : null;

                return (
                  <tr key={b.id} className={scaduto ? 'bg-[var(--danger-soft)]/50' : ''}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 max-w-[240px] md:max-w-[360px] lg:max-w-[440px]">
                        <BookCover
                          src={b.copertina}
                          title={b.titolo}
                          author={b.autore}
                          compact
                          className="w-8 aspect-[2/3] rounded shrink-0"
                        />
                        <div className="min-w-0">
                          <p
                            title={b.titolo}
                            className="font-bold text-[var(--ink-primary)] truncate lg:whitespace-normal lg:line-clamp-2"
                          >
                            {b.titolo}
                          </p>
                          <p
                            title={b.autore}
                            className="text-caption text-[var(--ink-muted)] truncate lg:whitespace-normal lg:line-clamp-1"
                          >
                            {b.autore}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      {b.stato === 'noleggiato' ? (
                        <div>
                          <p className="font-semibold text-[var(--ink-primary)] text-xs">{borrower?.nome}</p>
                          <p
                            className={`text-xs font-extrabold tabular-nums ${
                              scaduto ? 'text-[var(--danger-text)]' : 'text-[var(--warn-text)]'
                            }`}
                          >
                            {reso ? 'reso, da confermare' : scadenzaLabel(b.scadenza, now)}
                          </p>
                        </div>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--ok-soft)] text-[var(--ok-text)] text-caption font-bold">
                          Disponibile
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <div className="admin-actions flex items-center justify-end gap-1.5">
                        {b.stato === 'noleggiato' && (
                          <>
                            <button
                              type="button"
                              title="Aggiungi o togli giorni"
                              onClick={async () => {
                                const val = await prompt({
                                  title: 'Modifica durata prestito',
                                  message: `Giorni da aggiungere a "${b.titolo}" (usa - per togliere):`,
                                  defaultValue: '15',
                                  inputType: 'number',
                                  confirmLabel: 'Applica',
                                });
                                if (val !== null) {
                                  prolungaPrestito(b.id, val).catch(() => toast.error('Errore'));
                                }
                              }}
                              className="px-2.5 py-1.5 rounded-lg bg-[var(--ok-soft)] text-[var(--ok-text)] font-bold text-xs btn-press"
                            >
                              <Plus size={14} aria-hidden="true" /> Giorni
                            </button>
                            <button
                              type="button"
                              onClick={async (e) => {
                                const button = e.currentTarget;
                                const cover = coverNear(button);
                                if (reso) outcomeRef.current = { id: reso.id, label: 'Ricevuto', ok: true };
                                const ok = await confirm({
                                  title: 'Libro restituito?',
                                  message: `"${b.titolo}" verrà segnato come letto e tornerà disponibile.`,
                                  confirmLabel: 'Restituito',
                                });
                                if (ok) {
                                  restituisciLibro(b.id)
                                    .then(() => flyToShelf(cover, button))
                                    .catch(() => toast.error('Errore'));
                                }
                              }}
                              className={`px-2.5 py-1.5 rounded-lg font-bold text-xs btn-press ${
                                scaduto
                                  ? 'bg-[#DC2626] text-white'
                                  : 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                              }`}
                            >
                              <Undo2 size={14} aria-hidden="true" /> Restituito
                            </button>
                            {b.noleggiato_da_uid !== user?.uid && !reso && (
                              <button
                                type="button"
                                onClick={() => sendReminder(b, borrower?.nome, now)}
                                className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-subtle)] text-[var(--ink-primary)] btn-press"
                              >
                                <Send size={14} aria-hidden="true" /> Ricorda
                              </button>
                            )}
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenEditBook(b.id)}
                          aria-label={`Modifica ${b.titolo}`}
                          className="p-1.5 rounded-lg bg-[var(--bg-subtle)] text-[var(--ink-secondary)] btn-press"
                        >
                          <Pencil size={14} aria-hidden="true" /><span className="md:hidden">Modifica</span>
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await confirm({
                              title: `Eliminare "${b.titolo}"?`,
                              message: 'Verranno rimosse definitivamente anche tutte le recensioni e risposte collegate.',
                              tone: 'danger',
                              confirmLabel: 'Elimina',
                            });
                            if (ok) {
                              eliminaLibro(b.id).catch(() => toast.error('Errore eliminazione'));
                            }
                          }}
                          aria-label={`Elimina ${b.titolo}`}
                          className="p-1.5 rounded-lg bg-[var(--danger-soft)] text-[var(--danger-text)] btn-press"
                        >
                          <Trash2 size={14} aria-hidden="true" /><span className="md:hidden">Elimina</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Profili duplicati stessa email: unione guidata (solo se esistono) */}
      {duplicateGroups.length > 0 && (
        <section className="space-y-3.5">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--warn-text)] inline-flex items-center gap-2">
              <Users size={18} strokeWidth={1.75} />
              <span>Profili duplicati ({duplicateGroups.length})</span>
            </h2>
            <p className="text-xs sm:text-sm text-[var(--ink-secondary)] mt-1 leading-relaxed max-w-[75ch]">
              Stessa email, profili diversi: di solito uno creato con Google e uno con email e
              password prima che i metodi fossero collegati allo stesso account. Scegli il profilo
              principale: prestiti, richieste, recensioni, commenti e libri letti degli altri
              verranno spostati lì. Chi entra con uno qualsiasi dei due accessi arriverà allo stesso
              profilo: in Firebase Console non c’è niente da cancellare.
            </p>
          </div>

          {duplicateGroups.map((group) => {
            const suggested = suggestPrimaryUserId(group.users, duplicateDatasets);
            const primaryUid = primaryByEmail[group.email] || suggested;
            const primary = group.users.find((u) => u.id === primaryUid);
            const merging = mergingEmail === group.email;
            return (
              <div key={group.email} className="surface-card p-4 sm:p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-bold text-sm text-[var(--ink-primary)] break-all">{group.email}</p>
                  <span className="px-2.5 py-0.5 rounded-full bg-[var(--warn-soft)] text-[var(--warn-text)] text-caption font-bold">
                    {group.users.length} profili
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3" role="radiogroup" aria-label={`Profilo principale per ${group.email}`}>
                  {group.users.map((u) => {
                    const counts = countUserReferences(u.id, duplicateDatasets);
                    const isPrimary = u.id === primaryUid;
                    const metodi = Array.isArray(u.metodi_accesso) ? u.metodi_accesso : [];
                    return (
                      <label
                        key={u.id}
                        className={`rounded-2xl border p-3.5 cursor-pointer transition-colors ${
                          isPrimary
                            ? 'border-[var(--brand)] bg-[var(--brand-soft)]'
                            : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]'
                        }`}
                      >
                        <span className="flex items-start gap-2.5">
                          <input
                            type="radio"
                            name={`primary-${group.email}`}
                            checked={isPrimary}
                            onChange={() =>
                              setPrimaryByEmail((prev) => ({ ...prev, [group.email]: u.id }))
                            }
                            className="mt-1 shrink-0"
                          />
                          <Avatar src={u.avatar} name={u.nome} size="sm" />
                          <span className="min-w-0 flex-1">
                            <span className="flex flex-wrap items-center gap-1.5">
                              <strong className="text-sm text-[var(--ink-primary)]">{u.nome || 'Senza nome'}</strong>
                              <span className="px-1.5 py-0.5 rounded bg-[var(--bg-card-solid)] text-[var(--ink-secondary)] text-micro font-bold uppercase">
                                {u.ruolo || 'utente'}
                              </span>
                              {u.badge && (
                                <span className="px-1.5 py-0.5 rounded bg-[var(--warn-soft)] text-[var(--warn-text)] text-micro font-bold uppercase">
                                  {u.badge}
                                </span>
                              )}
                              {u.id === suggested && (
                                <span className="px-1.5 py-0.5 rounded bg-[var(--ok-soft)] text-[var(--ok-text)] text-micro font-bold uppercase">
                                  Consigliato
                                </span>
                              )}
                              {u.id === user?.uid && (
                                <span className="px-1.5 py-0.5 rounded bg-[var(--bg-card-solid)] text-[var(--ink-secondary)] text-micro font-bold uppercase">
                                  Sei tu
                                </span>
                              )}
                            </span>
                            <span className="block text-caption text-[var(--ink-muted)] mt-0.5 break-all">
                              uid {u.id}
                              {metodi.length > 0
                                ? ` · accesso: ${metodi.map((m) => (m === 'google.com' ? 'Google' : m === 'password' ? 'password' : m)).join(' + ')}`
                                : ''}
                            </span>
                            <span className="block text-xs text-[var(--ink-secondary)] mt-1.5 leading-relaxed tabular-nums">
                              {counts.prestitiAttivi} prestiti attivi · {counts.libriCaricati} libri
                              caricati · {counts.richieste} richieste/coda · {counts.recensioni}{' '}
                              recensioni · {counts.commenti} commenti ·{' '}
                              {Array.isArray(u.libri_letti) ? u.libri_letti.length : 0} libri letti
                            </span>
                            <span className="block text-caption font-semibold text-[var(--ink-secondary)] mt-1">
                              {isPrimary ? 'Profilo principale: resterà questo' : 'Verrà unito nel principale ed eliminato'}
                            </span>
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                  <button
                    type="button"
                    disabled={merging || !primary || typeof unisciProfiliDuplicati !== 'function'}
                    onClick={async () => {
                      const others = group.users.filter((u) => u.id !== primaryUid);
                      const ok = await confirm({
                        title: `Unire ${group.users.length} profili in uno?`,
                        message:
                          `Profilo principale: ${primary?.nome || group.email} (${primaryUid}).\n` +
                          `Verranno spostati su di lui prestiti, richieste, recensioni, commenti, voti e libri letti di: ${others
                            .map((u) => `${u.nome || 'Senza nome'} (${u.id})`)
                            .join(', ')}.\n` +
                          'Ruolo più alto, badge e avatar vengono conservati. I profili duplicati rimanderanno a questo: azione non annullabile.',
                        tone: 'danger',
                        confirmLabel: 'Unisci profili',
                      });
                      if (!ok) return;
                      setMergingEmail(group.email);
                      try {
                        await unisciProfiliDuplicati({ email: group.email, primaryUid });
                      } catch (e) {
                        toast.error(
                          e.message ||
                            'Unione non riuscita (o riuscita solo in parte): ricontrolla i profili prima di riprovare.'
                        );
                      } finally {
                        setMergingEmail(null);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[var(--warn-soft)] text-[var(--warn-text)] text-sm font-bold btn-press disabled:opacity-60"
                  >
                    <Users size={15} strokeWidth={2} />
                    {merging ? 'Unione in corso…' : `Unisci in ${primary?.nome || 'profilo principale'}`}
                  </button>
                  <p className="text-caption text-[var(--ink-muted)] leading-relaxed">
                    Anteprima dai dati caricati; l’unione rilegge tutto fresco da Firestore prima
                    di scrivere.
                  </p>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Utenti Registrati Table */}
      <section className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">Utenti registrati</h2>
          <div className="relative sm:w-64">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]" />
            <input
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              aria-label="Cerca utente" placeholder="Nome o email"
              className="w-full rounded-xl field-input pl-9 pr-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="surface-card overflow-x-auto">
          <table className="admin-table w-full text-left text-xs sm:text-sm whitespace-nowrap">
            <thead className="bg-[var(--bg-subtle)] border-b border-[var(--border-subtle)] text-[var(--ink-secondary)] font-semibold">
              <tr>
                <th className="px-4 py-3">Utente</th>
                <th className="px-4 py-3">Ruolo</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3 text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredUsers.map((u) => {
                const isBanned = u.bloccato === true || Boolean(u.deviceId && bannedDevices.includes(u.deviceId));
                return (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar src={u.avatar} name={u.nome} size="sm" />
                        <span
                          title={u.nome}
                          className="font-bold text-[var(--ink-primary)] max-w-[160px] md:max-w-[240px] lg:max-w-none truncate lg:whitespace-normal"
                        >
                          {u.nome}
                        </span>
                        {u.badge && (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--warn-soft)] text-[var(--warn-text)] text-micro font-bold uppercase">
                            {u.badge}
                          </span>
                        )}
                        {isBanned && (
                          <span className="px-1.5 py-0.5 rounded bg-[var(--danger-soft)] text-[var(--danger-text)] text-micro font-bold uppercase">
                            Bannato
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-caption font-bold uppercase ${
                          u.ruolo === 'god'
                            ? 'bg-[#171C28] text-[#FBBF24]'
                            : u.ruolo === 'admin'
                            ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                            : 'bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
                        }`}
                      >
                        {u.ruolo || 'utente'}
                      </span>
                    </td>

                    <td
                      title={u.email}
                      className="admin-wide px-4 py-3 text-[var(--ink-secondary)] max-w-[200px] md:max-w-[300px] lg:max-w-none truncate lg:whitespace-normal"
                    >
                      {u.email}
                    </td>

                    <td className="px-4 py-3">
                      <div className="admin-actions flex items-center justify-end gap-1.5">
                        {isGod && (
                          <>
                            <button
                              type="button"
                              title="Sguardo Divino" aria-label={`Sguardo Divino: ${u.nome}`}
                              onClick={() => onOpenSguardo(u.id)}
                              className="p-1.5 rounded-lg bg-[var(--brand-soft)] text-[var(--brand-soft-text)] btn-press"
                            >
                              <Eye size={14} aria-hidden="true" /><span className="md:hidden">Guarda</span>
                            </button>
                            {u.ruolo !== 'god' && (
                              <button
                                type="button"
                                title={u.ruolo === 'admin' ? 'Revoca Admin' : 'Promuovi ad Admin'}
                                onClick={async () => {
                                  const nextRole = u.ruolo === 'admin' ? 'utente' : 'admin';
                                  const ok = await confirm({
                                    title:
                                      nextRole === 'admin'
                                        ? `Promuovere ${u.nome} ad Admin?`
                                        : `Rimuovere ruolo Admin a ${u.nome}?`,
                                    confirmLabel: 'Conferma',
                                  });
                                  if (ok) {
                                    cambiaRuoloUtente(u.id, nextRole).catch(() => toast.error('Errore'));
                                  }
                                }}
                                className="px-2 py-1 rounded-lg bg-[var(--brand-soft)] text-[var(--brand-soft-text)] text-xs font-bold btn-press"
                              >
                                {u.ruolo === 'admin' ? 'Retrocedi' : 'Fai admin'}
                              </button>
                            )}
                            <button
                              type="button"
                              title="Assegna Badge" aria-label={`Assegna Badge: ${u.nome}`}
                              onClick={async () => {
                                const val = await prompt({
                                  title: `Badge per ${u.nome}`,
                                  message: 'Lascia vuoto per rimuovere il badge attuale.',
                                  defaultValue: u.badge || '',
                                  confirmLabel: 'Salva',
                                });
                                if (val !== null) {
                                  assegnaBadge(u.id, val).catch(() => toast.error('Errore'));
                                }
                              }}
                              className="p-1.5 rounded-lg bg-[var(--warn-soft)] text-[var(--warn-text)] btn-press"
                            >
                              <Tag size={14} aria-hidden="true" /><span className="md:hidden">Badge</span>
                            </button>
                            <button
                              type="button"
                              title={isBanned ? 'Sblocca dispositivo' : 'Banna dispositivo'}
                              aria-label={`${isBanned ? 'Sblocca' : 'Banna'} dispositivo: ${u.nome}`}
                              onClick={async () => {
                                const ok = await confirm({
                                  title: isBanned
                                    ? `Sbloccare il dispositivo di ${u.nome}?`
                                    : `Bannare il dispositivo di ${u.nome}?`,
                                  tone: isBanned ? 'primary' : 'danger',
                                  confirmLabel: isBanned ? 'Sblocca' : 'Banna',
                                });
                                if (ok) {
                                  banDispositivo(u.id).catch((e) => toast.error(e.message || 'Errore'));
                                }
                              }}
                              className={`p-1.5 rounded-lg btn-press ${
                                isBanned
                                  ? 'bg-[var(--ok-soft)] text-[var(--ok-text)]'
                                  : 'bg-[#171C28] text-[#FCA5A5]'
                              }`}
                            >
                              <Ban size={14} aria-hidden="true" /><span className="md:hidden">{isBanned ? 'Sblocca' : 'Banna'}</span>
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          title="Modifica nome" aria-label={`Modifica nome: ${u.nome}`}
                          onClick={async () => {
                            const val = await prompt({
                              title: `Rinomina ${u.nome}`,
                              defaultValue: u.nome || '',
                              confirmLabel: 'Salva',
                            });
                            if (val && val.trim() !== u.nome) {
                              modificaUtente(u.id, val).catch((e) => toast.error(e.message || 'Errore'));
                            }
                          }}
                          className="p-1.5 rounded-lg bg-[var(--bg-subtle)] text-[var(--ink-secondary)] btn-press"
                        >
                          <Pencil size={14} aria-hidden="true" /><span className="md:hidden">Rinomina</span>
                        </button>

                        {u.id !== user?.uid && (
                          <button
                            type="button"
                            title="Elimina account" aria-label={`Elimina account: ${u.nome}`}
                            onClick={async () => {
                              const ok = await confirm({
                                title: `Eliminare l'account di ${u.nome}?`,
                                message: 'I suoi eventuali prestiti verranno liberati. Può iscriversi di nuovo: per tenere fuori qualcuno usa Banna.',
                                tone: 'danger',
                                confirmLabel: 'Elimina',
                              });
                              if (ok) {
                                eliminaUtente(u.id).catch((e) => toast.error(e.code === 'permission-denied' ? 'Azione negata dalle regole' : e.message || 'Azione non riuscita'));
                              }
                            }}
                            className="p-1.5 rounded-lg bg-[var(--danger-soft)] text-[var(--danger-text)] btn-press"
                          >
                            <Trash2 size={14} aria-hidden="true" /><span className="md:hidden">Elimina</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <ApproveLoanModal
        request={approvingLoanReq}
        onConfirm={async (reqId, days) => {
          setBusyReqId(reqId);
          outcomeRef.current = { id: reqId, label: 'Approvato', ok: true };
          try {
            await approvaPrestito(reqId, days);
          } catch (e) {
            toast.error(e.message || 'Errore approvazione');
            throw e; // la modale resta aperta se l'approvazione fallisce
          } finally {
            setBusyReqId(null);
          }
        }}
        onClose={() => setApprovingLoanReq(null)}
      />
    </div>
  );
});
