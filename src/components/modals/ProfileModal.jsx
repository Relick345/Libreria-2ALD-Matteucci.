import React, { useEffect, useState } from 'react';
import { Camera, Download, Share, X, Award, BookCheck, MessageSquareText } from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../../hooks/useLibrary';
import { Avatar } from '../Avatar';

export function ProfileModal({ open, onClose, pwa }) {
  const { user, userData, books, reviews, saveProfile, wishlist } = useLibrary();
  const [nome, setNome] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setNome(userData.nome || user?.displayName || '');
    setFile(null);
    setPreview(null);
  }, [open, userData.nome, user?.displayName]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !user) return null;

  const myReadCount = userData.libri_letti?.length || 0;
  const myReviewsCount = reviews.filter((r) => r.uid === user.uid).length;
  const myLoansCount = books.filter((b) => b.noleggiato_da_uid === user.uid).length;

  const handleFileChange = (e) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setFile(picked);
    const reader = new FileReader();
    reader.onload = (ev) => setPreview(ev.target?.result || null);
    reader.readAsDataURL(picked);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveProfile({ nome, file });
      onClose();
    } catch (err) {
      toast.error(err.message || 'Errore durante il salvataggio del profilo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-[#14191F]/55 backdrop-blur-[2px] modal-backdrop"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-md overflow-hidden shadow-[var(--shadow-modal)] modal-panel relative max-h-[92dvh] flex flex-col"
      >
        <div className="bg-[#133B5C] h-20 relative shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi profilo"
            className="absolute top-3.5 right-3.5 w-9 h-9 rounded-xl bg-black/20 hover:bg-black/35 text-white flex items-center justify-center btn-press"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-6 overflow-y-auto">
          <div className="-mt-12 flex flex-col items-center">
            <label
              htmlFor="profile-avatar-input"
              className="relative group cursor-pointer rounded-full border-4 border-white shadow-sm"
            >
              <Avatar src={preview || userData.avatar} name={nome || 'Utente'} size="xl" />
              <span className="absolute inset-0 rounded-full bg-black/45 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Camera size={20} strokeWidth={1.75} />
                <span className="text-[10px] font-semibold mt-0.5">Cambia</span>
              </span>
              <span className="sm:hidden absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[#133B5C] text-white border-2 border-white flex items-center justify-center">
                <Camera size={13} strokeWidth={2} />
              </span>
              <input
                id="profile-avatar-input"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileChange}
              />
            </label>

            <h2 id="profile-modal-title" className="mt-3 text-lg font-extrabold text-[#14191F]">
              {userData.nome || user.displayName}
            </h2>
            {userData.badge && (
              <span className="mt-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#FEF5E6] text-[#9A5509] text-[11px] font-bold uppercase tracking-wide">
                <Award size={12} strokeWidth={2} />
                {userData.badge}
              </span>
            )}
          </div>

          {/* Statistiche compatte */}
          <div className="mt-5 grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-[#F6F7F5] px-3 py-2.5 text-center">
              <p className="text-lg font-extrabold text-[#14191F] tabular-nums">{myLoansCount}</p>
              <p className="text-[11px] font-medium text-[#525B66]">In prestito</p>
            </div>
            <div className="rounded-xl bg-[#F6F7F5] px-3 py-2.5 text-center">
              <p className="text-lg font-extrabold text-[#14191F] tabular-nums">{myReadCount}</p>
              <p className="text-[11px] font-medium text-[#525B66] inline-flex items-center gap-1">
                <BookCheck size={11} /> Letti
              </p>
            </div>
            <div className="rounded-xl bg-[#F6F7F5] px-3 py-2.5 text-center">
              <p className="text-lg font-extrabold text-[#14191F] tabular-nums">{myReviewsCount}</p>
              <p className="text-[11px] font-medium text-[#525B66] inline-flex items-center gap-1">
                <MessageSquareText size={11} /> Voti
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-3.5">
            <div>
              <label htmlFor="profile-name" className="block text-xs font-semibold text-[#525B66] mb-1.5">
                Nome mostrato
              </label>
              <input
                id="profile-name"
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
                className="w-full rounded-xl border border-[#D4D8DD] bg-[#F6F7F5] px-3.5 py-2.5 text-base font-semibold text-[#14191F] focus:bg-white focus:border-[#133B5C] outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#525B66] mb-1.5">Email account</label>
              <input
                type="email"
                value={user.email || ''}
                disabled
                className="w-full rounded-xl border border-[#E5E8EB] bg-[#F6F7F5] px-3.5 py-2.5 text-sm text-[#7C8590] cursor-not-allowed"
              />
            </div>
          </div>

          {pwa?.canInstall && (
            <button
              type="button"
              onClick={pwa.triggerInstall}
              className="mt-4 w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#E8F0F6] text-[#133B5C] font-semibold text-sm btn-press"
            >
              {pwa.isIOSSafari ? <Share size={16} strokeWidth={1.75} /> : <Download size={16} strokeWidth={1.75} />}
              {pwa.isIOSSafari ? 'Come installare su iPhone' : 'Installa app sul dispositivo'}
            </button>
          )}

          {wishlist.length > 0 && (
            <p className="mt-3 text-center text-xs text-[#7C8590] tabular-nums">
              Hai {wishlist.length} {wishlist.length === 1 ? 'libro salvato' : 'libri salvati'} nella lista Da leggere
            </p>
          )}

          <div className="mt-5 flex gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl font-semibold text-sm text-[#525B66] bg-[#ECEEEB] hover:bg-[#E1E4DF] btn-press"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl font-semibold text-sm text-white bg-[#133B5C] hover:bg-[#0E2E49] disabled:opacity-60 btn-press"
            >
              {saving ? 'Salvataggio...' : 'Salva profilo'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
