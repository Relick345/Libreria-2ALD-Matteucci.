import React, { useEffect, useState } from 'react';
import { ImagePlus, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../../hooks/useLibrary';
import { StarPicker } from '../StarRating';
import { GifPicker } from '../GifPicker';

export function ReviewModal({ bookId, onClose }) {
  const { books, inviaRecensione } = useLibrary();
  const book = books.find((b) => b.id === bookId);

  const [voto, setVoto] = useState(0);
  const [commento, setCommento] = useState('');
  const [file, setFile] = useState(null);
  const [selectedGif, setSelectedGif] = useState('');
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!bookId) return;
    setVoto(0);
    setCommento('');
    setFile(null);
    setSelectedGif('');
    setShowGifPicker(false);
  }, [bookId]);

  useEffect(() => {
    if (!bookId) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bookId, onClose]);

  if (!bookId || !book) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!voto) {
      toast.error('Seleziona almeno una stella per valutare il libro.');
      return;
    }
    setSubmitting(true);
    try {
      await inviaRecensione({ libroId: book.id, voto, commento, file, gifUrl: selectedGif });
      onClose();
    } catch (err) {
      toast.error(err.message || 'Errore durante la pubblicazione.');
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
        aria-labelledby="review-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-[var(--bg-card-solid)] text-[var(--ink-primary)] rounded-t-[22px] sm:rounded-3xl w-full max-w-lg max-h-[92dvh] flex flex-col shadow-[var(--shadow-modal)] modal-panel overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-[var(--border-subtle)] shrink-0">
          <div className="min-w-0 pr-3">
            <h2 id="review-modal-title" className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)]">
              Scrivi una recensione
            </h2>
            <p className="text-xs sm:text-sm font-medium text-[var(--ink-secondary)] mt-0.5 truncate">
              {book.titolo}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center text-[var(--ink-secondary)] bg-[var(--bg-subtle)] btn-press shrink-0"
          >
            <X size={17} strokeWidth={1.75} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-4 sm:p-6 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:pb-6 space-y-3 sm:space-y-4 overflow-y-auto"
        >
          <div className="py-2 rounded-2xl bg-[var(--bg-subtle)]">
            <StarPicker value={voto} onChange={setVoto} />
          </div>

          <div>
            <label htmlFor="review-comment" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
              La tua opinione
            </label>
            <textarea
              id="review-comment"
              rows={3}
              value={commento}
              onChange={(e) => setCommento(e.target.value)}
              placeholder="Cosa ti è piaciuto, com'è lo stile, a chi lo consiglieresti..."
              className="w-full rounded-2xl field-input px-3.5 py-2.5 text-base resize-none"
            />
          </div>

          <div className="rounded-2xl bg-[var(--bg-subtle)] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="review-photo"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)]"
              >
                <ImagePlus size={14} strokeWidth={1.75} />
                Foto o GIF (opzionale)
              </label>
              <button
                type="button"
                onClick={() => setShowGifPicker((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold btn-press ${
                  showGifPicker || selectedGif
                    ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
                    : 'bg-[var(--bg-card-solid)] text-[var(--ink-secondary)]'
                }`}
              >
                <Sparkles size={12} strokeWidth={1.85} />
                <span>{showGifPicker ? 'Nascondi GIF' : selectedGif ? 'Cambia GIF' : 'Aggiungi GIF'}</span>
              </button>
            </div>

            <input
              id="review-photo"
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-[var(--ink-secondary)]"
            />

            {selectedGif && !showGifPicker && (
              <div className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-[var(--bg-card-solid)] border border-[var(--brand)]/40">
                <div className="flex items-center gap-2 min-w-0">
                  <img
                    src={selectedGif}
                    alt="GIF selezionata"
                    className="w-14 h-10 rounded-lg object-cover shrink-0"
                  />
                  <span className="text-xs font-semibold text-[var(--ink-primary)] truncate">GIF allegata</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedGif('')}
                  className="text-xs font-semibold text-[var(--danger-text)] hover:underline shrink-0"
                >
                  Rimuovi
                </button>
              </div>
            )}

            {showGifPicker && <GifPicker selectedGif={selectedGif} onSelect={setSelectedGif} />}
          </div>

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
              disabled={submitting}
              className="flex-1 py-2.5 rounded-xl font-semibold text-sm btn-brand disabled:opacity-60"
            >
              {submitting ? 'Pubblicazione...' : 'Pubblica'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
