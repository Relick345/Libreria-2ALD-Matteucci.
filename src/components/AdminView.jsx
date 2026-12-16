import React, { useMemo, useState } from 'react';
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
} from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../hooks/useLibrary';
import { formatDateTime, isScaduto, resolveUser, tempoRimanente } from '../lib/utils';
import { Avatar } from './Avatar';
import { BookCover } from './BookCover';
import { useConfirm } from './ConfirmDialog';

export function AdminView({ onOpenEditBook, onOpenSguardo }) {
  const {
    user,
    isGod,
    books,
    requests,
    users,
    usersMap,
    allarmi,
    bannedDevices,
    now,
    approvaProposta,
    approvaPrestito,
    rifiutaRichiesta,
    restituisciLibro,
    prolungaPrestito,
    eliminaLibro,
    modificaUtente,
    eliminaUtente,
    cambiaRuoloUtente,
    assegnaBadge,
    banDispositivo,
    pulisciAllarmi,
  } = useLibrary();

  const { confirm, prompt } = useConfirm();
  const [loanDaysMap, setLoanDaysMap] = useState({});
  const [bookSearch, setBookSearch] = useState('');
  const [onlyExpired, setOnlyExpired] = useState(false);
  const [userSearch, setUserSearch] = useState('');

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

  const getLoanDays = (reqId) => loanDaysMap[reqId] ?? 30;
  const setLoanDays = (reqId, val) => setLoanDaysMap((prev) => ({ ...prev, [reqId]: val }));

  return (
    <div className="space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-serif-book text-2xl sm:text-3xl font-bold tracking-tight text-[#171A21]">
            Gestione Biblioteca
          </h1>
          <p className="text-sm text-[#525B66]">
            Approva richieste, gestisci prestiti, catalogo e utenti
          </p>
        </div>

        {/* Compact Summary Strip */}
        <div className="flex flex-wrap gap-2 text-xs font-semibold tabular-nums">
          <span className="px-3 py-1.5 rounded-xl bg-white shadow-[var(--shadow-card)] text-[#14191F]">
            {requests.length} in attesa
          </span>
          <span className="px-3 py-1.5 rounded-xl bg-white shadow-[var(--shadow-card)] text-[#14191F]">
            {loanedTotal} in prestito
          </span>
          {expiredTotal > 0 && (
            <span className="px-3 py-1.5 rounded-xl bg-[#FDECEB] text-[#C8281D] font-bold">
              {expiredTotal} scaduti
            </span>
          )}
          <span className="px-3 py-1.5 rounded-xl bg-white shadow-[var(--shadow-card)] text-[#14191F]">
            {users.length} utenti
          </span>
        </div>
      </div>

      {/* Security Log (God Only) */}
      {isGod && (
        <section className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold text-[#C8281D] inline-flex items-center gap-2">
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
                className="px-3 py-1.5 rounded-xl bg-[#FDECEB] text-[#C8281D] text-xs font-bold btn-press"
              >
                Pulisci log
              </button>
            )}
          </div>

          {allarmi.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[...allarmi].reverse().map((a, idx) => (
                <div key={idx} className="surface-card p-4 bg-[#FDECEB]/60 space-y-1">
                  <p className="text-[11px] font-bold text-[#C8281D] tabular-nums">
                    {formatDateTime(a.data)}
                  </p>
                  <p className="text-xs font-semibold text-[#14191F]">
                    Bersaglio: <span className="text-[#133B5C]">{a.bersaglio}</span> &middot;
                    Colpevole: <span className="text-[#C8281D]">{a.attaccante_nome}</span> (
                    {a.attaccante_email})
                  </p>
                  <p className="text-xs text-[#363E48] bg-white rounded-lg p-2.5 mt-1">
                    {a.messaggio}
                  </p>
                </div>
              ))}
            </div>
          ) : (
            <div className="surface-card p-4 bg-[#E7F5EF]/60 text-[#157A57] text-sm font-semibold flex items-center gap-2">
              <Shield size={16} strokeWidth={1.75} />
              <span>Nessun tentativo di sabotaggio rilevato.</span>
            </div>
          )}
        </section>
      )}

      {/* Richieste in Attesa */}
      <section className="space-y-3.5">
        <h2 className="text-lg font-bold text-[#14191F]">
          Richieste in attesa ({requests.length})
        </h2>

        {requests.length === 0 ? (
          <div className="surface-card p-8 text-center text-sm text-[#7C8590] font-medium">
            Nessuna richiesta in attesa di approvazione.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {requests.map((r) => {
              const isBookProposal = r.tipo === 'nuovo_libro';
              const days = getLoanDays(r.id);

              return (
                <div key={r.id} className="surface-card p-4 sm:p-5 flex flex-col justify-between gap-4">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wide ${
                          isBookProposal
                            ? 'bg-[#E8F0F6] text-[#133B5C]'
                            : 'bg-[#E7F5EF] text-[#157A57]'
                        }`}
                      >
                        {isBookProposal ? 'Nuovo libro' : 'Prestito'}
                      </span>
                      <span className="text-xs text-[#7C8590]">Da: {r.richiedente}</span>
                    </div>

                    {isBookProposal ? (
                      <div className="flex gap-3 items-start">
                        <BookCover
                          src={r.dati?.copertina}
                          title={r.dati?.titolo}
                          author={r.dati?.autore}
                          compact
                          className="w-12 aspect-[2/3] rounded-md shrink-0"
                        />
                        <div className="min-w-0">
                          <h3 className="font-bold text-sm text-[#14191F] leading-snug">
                            {r.dati?.titolo}
                          </h3>
                          <p className="text-xs text-[#525B66]">{r.dati?.autore}</p>
                          {r.dati?.trama && (
                            <p className="text-xs text-[#7C8590] mt-1 line-clamp-2">{r.dati.trama}</p>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div>
                        <h3 className="font-bold text-base text-[#14191F]">{r.titolo}</h3>
                        <div className="mt-3">
                          <p className="text-[11px] font-semibold text-[#525B66] mb-1.5">
                            Durata prestito (giorni):
                          </p>
                          <div className="flex items-center gap-1.5">
                            {[7, 14, 30].map((d) => (
                              <button
                                key={d}
                                type="button"
                                onClick={() => setLoanDays(r.id, d)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-bold tabular-nums btn-press ${
                                  Number(days) === d
                                    ? 'bg-[#133B5C] text-white'
                                    : 'bg-[#ECEEEB] text-[#525B66]'
                                }`}
                              >
                                {d}g
                              </button>
                            ))}
                            <input
                              type="number"
                              min="1"
                              max="365"
                              value={days}
                              onChange={(e) => setLoanDays(r.id, e.target.value)}
                              className="w-16 rounded-lg border border-[#D4D8DD] bg-[#F6F7F5] px-2 py-1 text-xs font-bold text-center tabular-nums"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const action = isBookProposal
                          ? approvaProposta(r.id)
                          : approvaPrestito(r.id, days);
                        action.catch((e) => toast.error(e.message || 'Errore approvazione'));
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#157A57] hover:bg-[#116346] text-white text-xs font-semibold btn-press"
                    >
                      <Check size={14} strokeWidth={2} />
                      Approva
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        rifiutaRichiesta(r.id).catch(() => toast.error('Errore rifiuto'))
                      }
                      className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#FDECEB] hover:bg-[#FAD6D3] text-[#C8281D] text-xs font-semibold btn-press"
                    >
                      <X size={14} strokeWidth={2} />
                      Rifiuta
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Catalogo & Prestiti Table */}
      <section className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <h2 className="text-lg font-bold text-[#14191F]">Catalogo & Prestiti</h2>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7C8590]"
              />
              <input
                type="search"
                value={bookSearch}
                onChange={(e) => setBookSearch(e.target.value)}
                placeholder="Filtra libri..."
                className="w-full rounded-xl bg-white shadow-[var(--shadow-card)] pl-9 pr-3 py-2 text-sm outline-none focus:outline-2 focus:outline-[#133B5C]"
              />
            </div>
            {expiredTotal > 0 && (
              <button
                type="button"
                onClick={() => setOnlyExpired((v) => !v)}
                className={`px-3 py-2 rounded-xl text-xs font-bold shrink-0 btn-press ${
                  onlyExpired
                    ? 'bg-[#C8281D] text-white'
                    : 'bg-[#FDECEB] text-[#C8281D]'
                }`}
              >
                Solo scaduti ({expiredTotal})
              </button>
            )}
          </div>
        </div>

        <div className="surface-card overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm whitespace-nowrap">
            <thead className="bg-[#F6F7F5] border-b border-[#ECEEEB] text-[#525B66] font-semibold">
              <tr>
                <th className="px-4 py-3">Libro</th>
                <th className="px-4 py-3">Stato / Scadenza</th>
                <th className="px-4 py-3 text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEEEB]">
              {filteredBooks.map((b) => {
                const scaduto = b.stato === 'noleggiato' && isScaduto(b.scadenza, now);
                const borrower =
                  b.stato === 'noleggiato'
                    ? resolveUser(b.noleggiato_da_uid, b.noleggiato_da, null, null, usersMap)
                    : null;

                return (
                  <tr key={b.id} className={scaduto ? 'bg-[#FDECEB]/40' : ''}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3 max-w-[240px]">
                        <BookCover
                          src={b.copertina}
                          title={b.titolo}
                          author={b.autore}
                          compact
                          className="w-8 aspect-[2/3] rounded shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-[#14191F] truncate">{b.titolo}</p>
                          <p className="text-[11px] text-[#7C8590] truncate">{b.autore}</p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      {b.stato === 'noleggiato' ? (
                        <div>
                          <p className="font-semibold text-[#14191F] text-xs">{borrower?.nome}</p>
                          <p
                            className={`text-xs font-extrabold tabular-nums ${
                              scaduto ? 'text-[#C8281D]' : 'text-[#B4690E]'
                            }`}
                          >
                            {tempoRimanente(b.scadenza, now)}
                          </p>
                        </div>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-[#E7F5EF] text-[#157A57] text-[11px] font-bold">
                          Disponibile
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {b.stato === 'noleggiato' && (
                          <>
                            <button
                              type="button"
                              title="Aggiungi o togli giorni"
                              onClick={async () => {
                                const val = await prompt({
                                  title: `Modifica durata prestito`,
                                  message: `Giorni da aggiungere a "${b.titolo}" (usa - per togliere):`,
                                  defaultValue: '15',
                                  inputType: 'number',
                                  confirmLabel: 'Applica',
                                });
                                if (val !== null) {
                                  prolungaPrestito(b.id, val).catch(() => toast.error('Errore'));
                                }
                              }}
                              className="inline-flex items-center gap-0.5 px-2.5 py-1.5 rounded-lg bg-[#E7F5EF] text-[#157A57] font-bold text-xs btn-press"
                            >
                              <Plus size={12} /> G
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const ok = await confirm({
                                  title: 'Terminare il prestito?',
                                  message: `"${b.titolo}" verrà segnato come letto e tornerà disponibile.`,
                                  confirmLabel: 'Concludi',
                                });
                                if (ok) {
                                  restituisciLibro(b.id).catch(() => toast.error('Errore'));
                                }
                              }}
                              className={`px-2.5 py-1.5 rounded-lg font-bold text-xs btn-press ${
                                scaduto
                                  ? 'bg-[#C8281D] text-white'
                                  : 'bg-[#E8F0F6] text-[#133B5C]'
                              }`}
                            >
                              Fine
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => onOpenEditBook(b.id)}
                          aria-label="Modifica libro"
                          className="p-1.5 rounded-lg bg-[#ECEEEB] text-[#525B66] hover:text-[#14191F] btn-press"
                        >
                          <Pencil size={14} />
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
                          aria-label="Elimina libro"
                          className="p-1.5 rounded-lg bg-[#FDECEB] text-[#C8281D] btn-press"
                        >
                          <Trash2 size={14} />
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

      {/* Utenti Registrati Table */}
      <section className="space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <h2 className="text-lg font-bold text-[#14191F]">Utenti registrati</h2>
          <div className="relative sm:w-64">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#7C8590]" />
            <input
              type="search"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Cerca utente o email..."
              className="w-full rounded-xl bg-white shadow-[var(--shadow-card)] pl-9 pr-3 py-2 text-sm outline-none focus:outline-2 focus:outline-[#133B5C]"
            />
          </div>
        </div>

        <div className="surface-card overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm whitespace-nowrap">
            <thead className="bg-[#F6F7F5] border-b border-[#ECEEEB] text-[#525B66] font-semibold">
              <tr>
                <th className="px-4 py-3">Utente</th>
                <th className="px-4 py-3">Ruolo</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3 text-right">Azioni</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEEEB]">
              {filteredUsers.map((u) => {
                const isBanned = u.deviceId && bannedDevices.includes(u.deviceId);
                return (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar src={u.avatar} name={u.nome} size="sm" />
                        <span className="font-bold text-[#14191F] max-w-[160px] truncate">
                          {u.nome}
                        </span>
                        {u.badge && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FEF5E6] text-[#9A5509] text-[10px] font-bold uppercase">
                            {u.badge}
                          </span>
                        )}
                        {isBanned && (
                          <span className="px-1.5 py-0.5 rounded bg-[#FDECEB] text-[#C8281D] text-[10px] font-bold uppercase">
                            Bannato
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                          u.ruolo === 'god'
                            ? 'bg-[#14191F] text-[#D9A441]'
                            : u.ruolo === 'admin'
                            ? 'bg-[#E8F0F6] text-[#133B5C]'
                            : 'bg-[#ECEEEB] text-[#525B66]'
                        }`}
                      >
                        {u.ruolo || 'utente'}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-[#525B66] max-w-[200px] truncate">{u.email}</td>

                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {isGod && (
                          <>
                            <button
                              type="button"
                              title="Sguardo Divino"
                              onClick={() => onOpenSguardo(u.id)}
                              className="p-1.5 rounded-lg bg-[#F3EEFF] text-[#6D28D9] btn-press"
                            >
                              <Eye size={14} />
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
                                className="px-2 py-1 rounded-lg bg-[#E8F0F6] text-[#133B5C] text-xs font-bold btn-press"
                              >
                                {u.ruolo === 'admin' ? 'Retrocedi' : 'Admin'}
                              </button>
                            )}
                            <button
                              type="button"
                              title="Assegna Badge"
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
                              className="p-1.5 rounded-lg bg-[#FEF5E6] text-[#9A5509] btn-press"
                            >
                              <Tag size={14} />
                            </button>
                            <button
                              type="button"
                              title={isBanned ? 'Sblocca dispositivo' : 'Banna dispositivo'}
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
                                  ? 'bg-[#E7F5EF] text-[#157A57]'
                                  : 'bg-[#14191F] text-[#FDECEB]'
                              }`}
                            >
                              <Ban size={14} />
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          title="Modifica nome"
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
                          className="p-1.5 rounded-lg bg-[#ECEEEB] text-[#525B66] btn-press"
                        >
                          <Pencil size={14} />
                        </button>

                        {u.id !== user?.uid && (
                          <button
                            type="button"
                            title="Elimina account"
                            onClick={async () => {
                              const ok = await confirm({
                                title: `Eliminare l'account di ${u.nome}?`,
                                message: 'I suoi eventuali prestiti verranno liberati.',
                                tone: 'danger',
                                confirmLabel: 'Elimina',
                              });
                              if (ok) {
                                eliminaUtente(u.id).catch(() => toast.error('Azione negata dalle regole'));
                              }
                            }}
                            className="p-1.5 rounded-lg bg-[#FDECEB] text-[#C8281D] btn-press"
                          >
                            <Trash2 size={14} />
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
    </div>
  );
}
