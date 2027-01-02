import React, { useEffect, useState } from 'react';
import { Radio, X, Eye, BookOpen, ShieldAlert, Ghost } from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../../hooks/useLibrary';
import { toMillis, isScaduto, tempoRimanente } from '../../lib/utils';
import { Avatar } from '../Avatar';

export function RadarModal({ open, onClose }) {
  const { users, user, now } = useLibrary();

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const onlineUsers = users.filter((u) => {
    const ms = toMillis(u.lastActive);
    return u.id !== user?.uid && ms > 0 && now - ms < 30 * 60_000;
  });

  return (
    <div
      className="fixed inset-0 z-[105] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm modal-backdrop"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="bg-[#151A22] text-[#F1F3F5] border border-white/10 rounded-3xl w-full max-w-md p-6 shadow-2xl modal-panel relative"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Chiudi radar"
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/5 hover:bg-white/10 text-[#A0A8B3] flex items-center justify-center btn-press"
        >
          <X size={18} strokeWidth={1.75} />
        </button>

        <div className="flex items-center gap-3 pr-8 mb-4">
          <div className="w-10 h-10 rounded-2xl bg-[#8B5CF6]/15 text-[#A78BFA] flex items-center justify-center">
            <Radio size={20} strokeWidth={1.75} />
          </div>
          <div>
            <h3 className="font-display text-lg font-bold">Scansione attività online</h3>
            <p className="text-xs text-[#9AA2AE]">Utenti attivi negli ultimi 30 minuti</p>
          </div>
        </div>

        <div className="bg-[#0E1116] border border-white/10 rounded-2xl p-3 max-h-64 overflow-y-auto space-y-2">
          {onlineUsers.length > 0 ? (
            onlineUsers.map((u) => (
              <div
                key={u.id}
                className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-white/5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                  <span className="text-sm font-semibold truncate">{u.nome}</span>
                </div>
                <span className="text-caption uppercase font-bold text-[#9AA2AE]">{u.ruolo}</span>
              </div>
            ))
          ) : (
            <div className="py-8 text-center text-[#9AA2AE]">
              <Ghost size={24} className="mx-auto mb-2 opacity-60" />
              <p className="text-sm font-medium">Nessun altro utente online ora.</p>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-semibold text-sm btn-press"
        >
          Chiudi radar
        </button>
      </div>
    </div>
  );
}

/** Compagno con email sbagliata e password persa: unica via per rientrare. */
function FixEmail({ target }) {
  const { correggiEmailProfilo } = useLibrary();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-[44px] -my-2 text-xs font-semibold text-[var(--brand-soft-text)]"
      >
        Correggi l’email
      </button>
    );
  }
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
          await correggiEmailProfilo(target.id, email);
          setOpen(false);
        } catch (err) {
          toast.error(err.message);
        } finally {
          setSaving(false);
        }
      }}
      className="space-y-2"
    >
      <label htmlFor="fix-email" className="block text-xs text-[var(--ink-secondary)] leading-relaxed">
        Usala se {target.nome} ha un’email sbagliata e non ricorda la password. Poi si iscrive di nuovo con questa e
        ritrova il suo profilo.
      </label>
      <input
        id="fix-email"
        type="email"
        required
        autoCapitalize="none"
        placeholder="Email giusta"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="w-full rounded-xl field-input px-3.5 min-h-[48px] text-base"
      />
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="flex-1 min-h-[44px] rounded-xl bg-[var(--bg-card-solid)] text-xs font-semibold"
        >
          Annulla
        </button>
        <button type="submit" disabled={saving} className="flex-1 min-h-[44px] rounded-xl btn-brand text-xs font-semibold disabled:opacity-60">
          {saving ? 'Salvataggio…' : 'Salva email'}
        </button>
      </div>
    </form>
  );
}

export function SguardoDivinoModal({ uid, onClose }) {
  const { users, books, bannedDevices, now, isGod } = useLibrary();
  const target = users.find((u) => u.id === uid);

  useEffect(() => {
    if (!uid) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [uid, onClose]);

  if (!uid || !target) return null;

  const loans = books.filter((b) => b.noleggiato_da_uid === uid);
  const volteAdmin = target.volte_admin || 0;
  const isBanned = target.deviceId && bannedDevices.includes(target.deviceId);

  return (
    <div
      className="fixed inset-0 z-[105] flex items-center justify-center p-4 bg-black/60 backdrop-blur-[3px] modal-backdrop"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="bg-[var(--bg-card-solid)] text-[var(--ink-primary)] rounded-3xl w-full max-w-md p-6 shadow-[var(--shadow-modal)] modal-panel relative"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Chiudi"
          className="absolute top-4 right-4 w-9 h-9 rounded-full flex items-center justify-center text-[var(--ink-secondary)] bg-[var(--bg-subtle)] btn-press"
        >
          <X size={18} strokeWidth={1.75} />
        </button>

        <div className="flex flex-col items-center text-center">
          <Avatar src={target.avatar} name={target.nome} size="lg" />
          <div className="mt-3 flex items-center gap-1.5">
            <Eye size={16} className="text-[var(--brand-soft-text)]" />
            <h3 className="font-display text-lg font-bold text-[var(--ink-primary)]">{target.nome}</h3>
          </div>
          {target.badge && (
            <span className="mt-1 px-2 py-0.5 rounded-md bg-[var(--warn-soft)] text-[var(--warn-text)] text-micro font-bold uppercase">
              {target.badge}
            </span>
          )}
        </div>

        <div className="mt-5 rounded-2xl bg-[var(--bg-subtle)] p-4 text-sm space-y-2.5">
          <div className="flex justify-between gap-4">
            <span className="text-[var(--ink-secondary)] font-medium">Email</span>
            <span className="font-semibold text-[var(--ink-primary)] truncate">{target.email || 'Non c’è'}</span>
          </div>
          {isGod && <FixEmail key={uid} target={target} />}
          <div className="flex justify-between gap-4">
            <span className="text-[var(--ink-secondary)] font-medium">Ruolo attuale</span>
            <span className="uppercase text-xs font-bold px-2 py-0.5 rounded bg-[var(--brand-soft)] text-[var(--brand-soft-text)]">
              {target.ruolo}
            </span>
          </div>
          <div className="flex justify-between gap-4">
            <span className="text-[var(--ink-secondary)] font-medium">Storico Admin</span>
            <span className="font-semibold text-[var(--ink-primary)] tabular-nums">
              {volteAdmin > 0 ? `${volteAdmin} volte` : 'Mai stato'}
            </span>
          </div>
          <div className="flex justify-between items-center gap-4">
            <span className="text-[var(--ink-secondary)] font-medium">Stato dispositivo</span>
            {isBanned ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[var(--danger-soft)] text-[var(--danger-text)] text-xs font-bold">
                <ShieldAlert size={12} /> Bannato
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded bg-[var(--ok-soft)] text-[var(--ok-text)] text-xs font-bold">
                Regolare
              </span>
            )}
          </div>
        </div>

        <div className="mt-5">
          <h4 className="text-sm font-bold text-[var(--ink-primary)] mb-2 inline-flex items-center gap-1.5">
            <BookOpen size={15} className="text-[var(--brand-soft-text)]" />
            Libri in possesso ({loans.length})
          </h4>
          <div className="rounded-2xl bg-[var(--bg-subtle)] p-3 max-h-40 overflow-y-auto space-y-2">
            {loans.length > 0 ? (
              loans.map((b) => {
                const expired = isScaduto(b.scadenza, now);
                return (
                  <div key={b.id} className="flex items-center justify-between gap-3 text-xs">
                    <span className="font-semibold text-[var(--ink-primary)] truncate">{b.titolo}</span>
                    <span
                      className={`font-bold tabular-nums shrink-0 ${
                        expired ? 'text-[var(--danger-text)]' : 'text-[var(--warn-text)]'
                      }`}
                    >
                      {tempoRimanente(b.scadenza, now)}
                    </span>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-[var(--ink-muted)] text-center py-2">Nessun libro in prestito.</p>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-xl btn-brand font-semibold text-sm"
        >
          Chiudi
        </button>
      </div>
    </div>
  );
}
