import React, { useEffect, useState } from 'react';
import {
  Camera,
  Download,
  CheckCircle2,
  X,
  Award,
  BookCheck,
  MessageSquareText,
  Sun,
  Moon,
  Smartphone,
  Check,
  Palette,
  MailCheck,
  KeyRound,
  LogOut,
} from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../../hooks/useLibrary';
import { useTheme, ACCENT_OPTIONS } from '../../hooks/useTheme';
import { Avatar } from '../Avatar';

export function ProfileModal({ open, onClose, pwa }) {
  const {
    user,
    userData,
    books,
    reviews,
    saveProfile,
    openPasswordSetup,
    linkGoogleAccount,
    wishlist,
    logout,
  } = useLibrary();
  const { themeMode, setThemeMode, accent, setAccent } = useTheme();
  const [nome, setNome] = useState('');
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);
  const [linkingGoogle, setLinkingGoogle] = useState(false);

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
  const myPublishedCount = books.filter((b) => b.caricato_da_uid === user.uid).length;
  const providerIds = (user.providerData || []).map((p) => p.providerId);
  const hasGoogleLinked = providerIds.includes('google.com');
  const canAddPassword = hasGoogleLinked && !providerIds.includes('password');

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

  const themeChoices = [
    { id: 'light', label: 'Chiaro', icon: Sun },
    { id: 'dark', label: 'Scuro', icon: Moon },
    { id: 'system', label: 'Auto', icon: Smartphone },
  ];

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-[3px] modal-backdrop"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="profile-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-[var(--bg-card-solid)] text-[var(--ink-primary)] rounded-t-[22px] sm:rounded-3xl w-full max-w-md overflow-hidden shadow-[var(--shadow-modal)] modal-panel relative max-h-[92dvh] flex flex-col"
      >
        {/* Clean soft header (no solid blue bar) */}
        <div className="px-4 sm:px-6 pt-4 sm:pt-5 pb-2 flex items-center justify-between shrink-0">
          <h2 id="profile-modal-title" className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)]">
            Il tuo profilo
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi profilo"
            className="w-11 h-11 -mr-2 rounded-full bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)] flex items-center justify-center btn-press"
          >
            <X size={17} strokeWidth={1.75} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="px-4 sm:px-6 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:pb-6 overflow-y-auto space-y-4 sm:space-y-5"
        >
          {/* Avatar + Name Header */}
          <div className="pt-2 flex flex-col items-center">
            <label
              htmlFor="profile-avatar-input"
              className="relative group cursor-pointer rounded-full p-1 bg-[var(--bg-subtle)]"
            >
              <Avatar src={preview || userData.avatar} name={nome || 'Utente'} size="xl" />
              <span className="absolute inset-1 rounded-full bg-black/45 text-white flex flex-col items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <Camera size={20} strokeWidth={1.75} />
                <span className="text-micro font-semibold mt-0.5">Cambia</span>
              </span>
              <span className="absolute bottom-1 right-1 w-7 h-7 rounded-full btn-brand border-2 border-[var(--bg-card-solid)] flex items-center justify-center">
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

            <p className="mt-3 font-display text-lg font-bold text-[var(--ink-primary)]">
              {userData.nome || user.displayName}
            </p>
            {userData.badge && (
              <span className="mt-1 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[var(--warn-soft)] text-[var(--warn-text)] text-caption font-bold uppercase tracking-wide">
                <Award size={12} strokeWidth={2} />
                {userData.badge}
              </span>
            )}
          </div>

          {/* Stats */}
          <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
            <div className="rounded-2xl bg-[var(--bg-subtle)] px-2 py-2.5 text-center">
              <p className="text-base sm:text-lg font-extrabold text-[var(--ink-primary)] tabular-nums">{myLoansCount}</p>
              <p className="text-micro sm:text-caption font-medium text-[var(--ink-secondary)]">Prestiti</p>
            </div>
            <div className="rounded-2xl bg-[var(--bg-subtle)] px-2 py-2.5 text-center">
              <p className="text-base sm:text-lg font-extrabold text-[var(--ink-primary)] tabular-nums">{myReadCount}</p>
              <p className="text-micro sm:text-caption font-medium text-[var(--ink-secondary)] inline-flex items-center gap-0.5">
                <BookCheck size={11} /> Letti
              </p>
            </div>
            <div className="rounded-2xl bg-[var(--bg-subtle)] px-2 py-2.5 text-center">
              <p className="text-base sm:text-lg font-extrabold text-[var(--ink-primary)] tabular-nums">{myReviewsCount}</p>
              <p className="text-micro sm:text-caption font-medium text-[var(--ink-secondary)] inline-flex items-center gap-0.5">
                <MessageSquareText size={11} /> Voti
              </p>
            </div>
            <div className="rounded-2xl bg-[var(--bg-subtle)] px-2 py-2.5 text-center">
              <p className="text-base sm:text-lg font-extrabold text-[var(--ink-primary)] tabular-nums">{myPublishedCount}</p>
              <p className="text-micro sm:text-caption font-medium text-[var(--ink-secondary)]">Caricati</p>
            </div>
          </div>

          {/* Theme & Accent Customization */}
          <div className="rounded-2xl bg-[var(--bg-subtle)] p-4 space-y-3.5">
            <div>
              <p className="text-xs font-bold text-[var(--ink-secondary)] mb-2">Aspetto</p>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[var(--bg-card-solid)]">
                {themeChoices.map(({ id, label, icon: Icon }) => {
                  const active = themeMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={(e) => setThemeMode(id, e)}
                      className={`inline-flex items-center justify-center gap-1.5 py-2 rounded-lg text-xs font-semibold transition-colors btn-press ${
                        active
                          ? 'bg-[var(--brand-fill)] text-white shadow-xs'
                          : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                      }`}
                    >
                      <Icon size={14} strokeWidth={1.85} />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-xs font-bold text-[var(--ink-secondary)] mb-2 inline-flex items-center gap-1.5">
                <Palette size={13} />
                Colore dell&apos;app
              </p>
              <div className="flex items-center justify-between gap-2">
                {ACCENT_OPTIONS.map((opt) => {
                  const selected = accent === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.label}
                      aria-label={`Colore ${opt.label}`}
                      onClick={(e) => setAccent(opt.id, e)}
                      style={{ backgroundColor: opt.color }}
                      className={`tap-area w-9 h-9 rounded-full flex items-center justify-center text-white transition-transform btn-press ${
                        selected ? 'scale-110 ring-2 ring-offset-2 ring-[var(--ink-primary)] ring-offset-[var(--bg-subtle)]' : 'opacity-85 hover:opacity-100'
                      }`}
                    >
                      {selected && <Check size={15} strokeWidth={2.5} />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Name & Email */}
          <div className="space-y-3">
            <div>
              <label htmlFor="profile-name" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Nome mostrato
              </label>
              <input
                id="profile-name"
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                required
                className="w-full rounded-xl field-input px-3.5 py-2.5 text-base font-semibold text-center"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label htmlFor="profile-email" className="text-xs font-semibold text-[var(--ink-secondary)]">
                  Email account
                </label>
                {user.emailVerified && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--ok-soft)] text-[var(--ok-text)] text-micro font-bold">
                    <MailCheck size={11} strokeWidth={2.2} />
                    Verificata
                  </span>
                )}
              </div>
              <input
                id="profile-email"
                type="email"
                value={user.email || ''}
                disabled
                className="w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-sm text-[var(--ink-muted)] text-center cursor-not-allowed"
              />
            </div>

            {/* Google Account Connection */}
            {hasGoogleLinked ? (
              <div className="flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-[var(--bg-subtle)] text-xs font-semibold text-[var(--ink-secondary)]">
                <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
                  <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.86z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.87-3c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A12 12 0 0 0 12 24z" />
                  <path fill="#FBBC05" d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.63H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.37l3.99-3.09z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.45-3.45C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.63l3.99 3.09c.95-2.85 3.6-4.97 6.72-4.97z" />
                </svg>
                <span>Accesso con Google attivo</span>
              </div>
            ) : (
              <button
                type="button"
                disabled={linkingGoogle}
                onClick={async () => {
                  setLinkingGoogle(true);
                  try {
                    await linkGoogleAccount();
                  } catch (err) {
                    toast.error(err.message || "Impossibile collegare l'account Google.");
                  } finally {
                    setLinkingGoogle(false);
                  }
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-3.5 rounded-xl bg-[var(--bg-card-solid)] hover:bg-[var(--bg-subtle)] border border-[var(--border-input)] text-xs sm:text-sm font-semibold text-[var(--ink-primary)] transition-colors btn-press disabled:opacity-60"
              >
                <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
                  <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.86z" />
                  <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.87-3c-1.08.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.96H1.29v3.09A12 12 0 0 0 12 24z" />
                  <path fill="#FBBC05" d="M5.28 14.28A7.2 7.2 0 0 1 4.9 12c0-.79.14-1.56.38-2.28V6.63H1.29A12 12 0 0 0 0 12c0 1.94.46 3.77 1.29 5.37l3.99-3.09z" />
                  <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.45-3.45C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.63l3.99 3.09c.95-2.85 3.6-4.97 6.72-4.97z" />
                </svg>
                <span>{linkingGoogle ? 'Collegamento...' : 'Collega account Google'}</span>
              </button>
            )}
          </div>

          {canAddPassword && (
            <button
              type="button"
              onClick={() => {
                onClose();
                openPasswordSetup();
              }}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3.5 rounded-xl bg-[var(--bg-card-solid)] border border-[var(--border-input)] text-sm font-semibold text-[var(--ink-primary)] btn-press"
            >
              <KeyRound size={16} strokeWidth={1.85} aria-hidden="true" />
              Aggiungi una password
            </button>
          )}

          {pwa?.isStandalone ? (
            <div className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[var(--ok-soft)] text-[var(--ok-text)] font-semibold text-xs">
              <CheckCircle2 size={15} strokeWidth={2} />
              <span>App già installata su questo dispositivo</span>
            </div>
          ) : pwa?.canInstall ? (
            <button
              type="button"
              onClick={pwa.triggerInstall}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-soft-text)] font-semibold text-xs sm:text-sm btn-press"
            >
              <Download size={16} strokeWidth={1.85} />
              <span>
                Aggiungi alla schermata Home ({pwa.deviceInfo?.osLabel} · {pwa.deviceInfo?.browserLabel})
              </span>
            </button>
          ) : null}

          {wishlist.length > 0 && (
            <p className="text-center text-xs text-[var(--ink-muted)] tabular-nums">
              Hai {wishlist.length} {wishlist.length === 1 ? 'libro salvato' : 'libri salvati'} nella lista Da leggere
            </p>
          )}

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl font-semibold text-sm text-[var(--ink-secondary)] bg-[var(--bg-subtle)] btn-press"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl font-semibold text-sm btn-brand disabled:opacity-60"
            >
              {saving ? 'Salvataggio...' : 'Salva profilo'}
            </button>
          </div>

          <div className="border-t border-[var(--border-subtle)] pt-3">
            <button
              type="button"
              onClick={() => {
                onClose();
                logout();
              }}
              className="w-full min-h-[48px] flex items-center justify-center gap-2 rounded-xl bg-[var(--danger-soft)] text-[var(--danger-text)] text-sm font-bold btn-press"
            >
              <LogOut size={16} strokeWidth={2} aria-hidden="true" />
              Esci dall&apos;account
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
