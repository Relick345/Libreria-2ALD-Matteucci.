import React, { memo, useState } from 'react';
import {
  Power,
  Lock,
  Megaphone,
  Sparkles,
  RotateCcw,
  Skull,
  Radio,
  Disc3,
  Activity,
  CloudRain,
  Music,
  Cat,
  FlipVertical2,
  Type,
  Moon,
  Wind,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../hooks/useLibrary';
import { useConfirm } from './ConfirmDialog';

const CHAOS_POWERS = [
  { id: 'discoteca', label: 'Discoteca', icon: Disc3 },
  { id: 'terremoto', label: 'Sismico', icon: Activity },
  { id: 'pioggia', label: 'Pioggia', icon: CloudRain },
  { id: 'rickroll', label: 'Rickroll', icon: Music },
  { id: 'gattini', label: 'Gattini', icon: Cat },
  { id: 'sottosopra', label: 'SottoSopra', icon: FlipVertical2 },
  { id: 'comic', label: 'Comic Sans', icon: Type },
  { id: 'buio', label: 'Blackout', icon: Moon },
  { id: 'thanos', label: 'Thanos', icon: Wind },
];

export const OlimpoView = memo(function OlimpoView({ onOpenRadar }) {
  const {
    user,
    users,
    serverState,
    toggleServer,
    chiudiAltreVersioni,
    invocaPotere,
    voceDiDio,
    miracoloApprovazione,
    amnistiaGenerale,
    apocalisse,
  } = useLibrary();

  const { confirm, prompt } = useConfirm();
  const [targetAll, setTargetAll] = useState(true);
  const [selectedIds, setSelectedIds] = useState([]);

  const otherUsers = users.filter((u) => u.id !== user?.uid);

  const getTargets = () => (targetAll ? ['all'] : selectedIds);

  const toggleUserTarget = (uid) => {
    setTargetAll(false);
    setSelectedIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  return (
    <div className="rounded-2xl bg-[#0E1116] text-[#F1F3F5] p-5 sm:p-8 shadow-2xl border border-white/10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            L&apos;Olimpo
          </h1>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#D9A441] mt-1">
            Console Suprema di Sistema
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenRadar}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] min-h-[44px] text-white text-xs sm:text-sm font-bold self-start sm:self-auto btn-press"
        >
          <Radio size={16} strokeWidth={1.75} />
          Scansione online
        </button>
      </div>

      {/* Controllo Sistema Centrale */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-[#9AA2AE] uppercase tracking-wider">
          Controllo Sistema Centrale
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => toggleServer().catch(() => toast.error('Errore server'))}
            className={`p-4 rounded-xl border flex items-center justify-center gap-2.5 font-bold text-sm btn-press ${
              serverState.attivo
                ? 'bg-[#C8281D]/15 border-[#C8281D]/40 text-[#FCA5A5] hover:bg-[#C8281D]/25'
                : 'bg-[#157A57]/20 border-[#157A57]/40 text-[#6EE7B7] hover:bg-[#157A57]/30'
            }`}
          >
            <Power size={18} strokeWidth={1.75} />
            <span>{serverState.attivo ? 'Spegni server per tutti' : 'Riaccendi server'}</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              const ok = await confirm({
                title: 'Isolare questa sessione?',
                message: 'Tutte le pagine aperte prima di questo momento verranno bloccate con richiesta di ricarica.',
                tone: 'danger',
                confirmLabel: 'Isola ora',
              });
              if (ok) chiudiAltreVersioni().catch(() => toast.error('Errore'));
            }}
            className="p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[#93C5FD] flex items-center justify-center gap-2.5 font-bold text-sm btn-press"
          >
            <Lock size={18} strokeWidth={1.75} />
            <span>Isola sessione (forza reload)</span>
          </button>
        </div>
      </section>

      {/* Gestione Database */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-[#9AA2AE] uppercase tracking-wider">
          Azioni Rapide Database
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={async () => {
              const targets = getTargets();
              if (targets.length === 0) return toast.error('Seleziona almeno un bersaglio.');
              const msg = await prompt({
                title: 'Messaggio globale',
                placeholder: 'Scrivi il testo da mostrare...',
                confirmLabel: 'Invia',
              });
              if (msg) voceDiDio(msg, targets).catch(() => toast.error('Errore invio'));
            }}
            className="p-4 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 flex flex-col items-center gap-2 text-xs font-bold btn-press"
          >
            <Megaphone size={20} className="text-[#D9A441]" />
            <span>Messaggio</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              const ok = await confirm({
                title: 'Approvare tutte le richieste?',
                message: 'Tutte le proposte e i prestiti in attesa verranno approvati istantaneamente.',
                confirmLabel: 'Approva tutto',
              });
              if (ok) miracoloApprovazione().catch(() => toast.error('Errore'));
            }}
            className="p-4 rounded-xl bg-[#157A57]/15 hover:bg-[#157A57]/25 border border-[#157A57]/30 text-[#6EE7B7] flex flex-col items-center gap-2 text-xs font-bold btn-press"
          >
            <Sparkles size={20} />
            <span>Miracolo</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              const ok = await confirm({
                title: 'Restituire tutti i libri in prestito?',
                message: 'Tutti i prestiti attivi verranno chiusi e i libri torneranno disponibili.',
                confirmLabel: 'Restituisci tutti',
              });
              if (ok) amnistiaGenerale().catch(() => toast.error('Errore'));
            }}
            className="p-4 rounded-xl bg-[#133B5C]/40 hover:bg-[#133B5C]/60 border border-[#60A5FA]/25 text-[#93C5FD] flex flex-col items-center gap-2 text-xs font-bold btn-press"
          >
            <RotateCcw size={20} />
            <span>Amnistia</span>
          </button>

          <button
            type="button"
            onClick={async () => {
              const ok = await confirm({
                title: 'Reset totale recensioni e richieste?',
                message: 'Elimina tutte le richieste in attesa, tutte le recensioni e tutti i commenti.',
                tone: 'danger',
                confirmLabel: 'Esegui Apocalisse',
              });
              if (ok) apocalisse().catch(() => toast.error('Errore'));
            }}
            className="p-4 rounded-xl bg-[#C8281D]/15 hover:bg-[#C8281D]/25 border border-[#C8281D]/30 text-[#FCA5A5] flex flex-col items-center gap-2 text-xs font-bold btn-press"
          >
            <Skull size={20} />
            <span>Apocalisse</span>
          </button>
        </div>
      </section>

      {/* Radar Bersagli */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-[#9AA2AE] uppercase tracking-wider">
          Radar Bersagli
        </h2>
        <div className="rounded-xl bg-black/35 border border-white/10 p-4 space-y-3">
          <label className="flex min-h-[44px] items-center gap-2.5 cursor-pointer text-sm font-bold text-white">
            <input
              type="checkbox"
              checked={targetAll}
              onChange={(e) => {
                setTargetAll(e.target.checked);
                if (e.target.checked) setSelectedIds([]);
              }}
              className="w-5 h-5 accent-[#D9A441]"
            />
            <span>Colpisci TUTTI gli utenti</span>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 max-h-48 overflow-y-auto pt-2 border-t border-white/10">
            {otherUsers.length > 0 ? (
              otherUsers.map((u) => (
                <label
                  key={u.id}
                  className="flex min-h-[48px] items-center gap-2.5 p-2.5 rounded-lg bg-white/5 hover:bg-white/10 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={!targetAll && selectedIds.includes(u.id)}
                    onChange={() => toggleUserTarget(u.id)}
                    className="w-5 h-5 accent-[#8B5CF6]"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{u.nome}</p>
                    <p className="text-micro uppercase text-[#9AA2AE]">{u.ruolo}</p>
                  </div>
                </label>
              ))
            ) : (
              <p className="text-xs text-[#9AA2AE] col-span-full">Nessun altro utente registrato.</p>
            )}
          </div>
        </div>
      </section>

      {/* Poteri Caos */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-[#9AA2AE] uppercase tracking-wider">
          Effetti Caos
        </h2>
        <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2.5">
          {CHAOS_POWERS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                const targets = getTargets();
                invocaPotere(id, targets).catch((e) => toast.error(e.message || 'Errore'));
              }}
              className="p-3 rounded-xl bg-white/5 hover:bg-white/12 border border-white/10 flex flex-col items-center gap-1.5 text-caption font-semibold text-[#E5E7EB] btn-press"
            >
              <Icon size={18} strokeWidth={1.75} className="text-[#D9A441]" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
});
