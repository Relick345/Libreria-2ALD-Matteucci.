import React, { useEffect, useState } from 'react';
import { ImagePlus, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../../hooks/useLibrary';
import { GifPicker } from '../GifPicker';

export function ReplyModal({ target, onClose }) {
  const { inviaCommento } = useLibrary();
  const [testo, setTesto] = useState('');
  const [file, setFile] = useState(null);
  const [selectedGif, setSelectedGif] = useState('');
  const [attachmentTab, setAttachmentTab] = useState('gif');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!target) return;
    setTesto('');
    setFile(null);
    setSelectedGif('');
    setAttachmentTab('gif');
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  if (!target) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await inviaCommento({
        recensioneId: target.recensioneId,
        parentId: target.parentId,
        testo,
        gifUrl: selectedGif,
        file,
      });
      onClose();
    } catch (err) {
      toast.error(err.message || "Errore durante l'invio della risposta.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-[3px] modal-backdrop"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="reply-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-[var(--bg-card-solid)] text-[var(--ink-primary)] rounded-t-[22px] sm:rounded-3xl w-full max-w-lg max-h-[92dvh] flex flex-col shadow-[var(--shadow-modal)] modal-panel overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-[var(--border-subtle)] shrink-0">
          <h2 id="reply-modal-title" className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)]">
            {target.parentId ? (
              <>
                Rispondi a <span className="text-[var(--brand-soft-text)]">{target.replyToName}</span>
              </>
            ) : (
              'Aggiungi un commento'
            )}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-[var(--ink-secondary)] bg-[var(--bg-subtle)] btn-press"
          >
            <X size={17} strokeWidth={1.75} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 sm:p-6 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:pb-6 space-y-3 sm:space-y-4 overflow-y-auto"
        >
          <textarea
            rows={3}
            value={testo}
            onChange={(e) => setTesto(e.target.value)}
            placeholder="Scrivi una risposta..."
            className="w-full rounded-2xl field-input px-3.5 py-2.5 text-base resize-none"
          />

          <div className="rounded-2xl bg-[var(--bg-subtle)] p-3.5 space-y-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setAttachmentTab('gif')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold btn-press ${
                  attachmentTab === 'gif'
                    ? 'bg-[var(--bg-card-solid)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-secondary)]'
                }`}
              >
                <Sparkles size={13} strokeWidth={1.85} />
                <span>GIF</span>
                {selectedGif && <span className="w-1.5 h-1.5 rounded-full bg-[var(--brand)]" />}
              </button>

              <button
                type="button"
                onClick={() => setAttachmentTab('foto')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold btn-press ${
                  attachmentTab === 'foto'
                    ? 'bg-[var(--bg-card-solid)] text-[var(--ink-primary)] shadow-xs'
                    : 'text-[var(--ink-secondary)]'
                }`}
              >
                <ImagePlus size={13} strokeWidth={1.85} />
                <span>Foto</span>
                {file && <span className="w-1.5 h-1.5 rounded-full bg-[var(--brand)]" />}
              </button>
            </div>

            {attachmentTab === 'gif' ? (
              <GifPicker selectedGif={selectedGif} onSelect={setSelectedGif} />
            ) : (
              <div className="space-y-2.5 rounded-xl bg-[var(--bg-card-solid)] p-3 border border-[var(--border-subtle)]">
                <label
                  htmlFor="reply-photo"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)]"
                >
                  <ImagePlus size={14} strokeWidth={1.75} />
                  Carica una foto dal dispositivo
                </label>
                <input
                  id="reply-photo"
                  type="file"
                  accept="image/*"
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-[var(--ink-secondary)]"
                />
                {file && (
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-xs font-medium text-[var(--ink-primary)] truncate">{file.name}</span>
                    <button
                      type="button"
                      onClick={() => setFile(null)}
                      className="text-xs font-semibold text-[var(--danger-text)] hover:underline shrink-0"
                    >
                      Rimuovi
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-2xl font-semibold text-sm sm:text-base btn-brand disabled:opacity-60"
          >
            {submitting ? 'Invio in corso...' : 'Pubblica risposta'}
          </button>
        </form>
      </div>
    </div>
  );
}
