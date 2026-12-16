import React, { useEffect, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../../hooks/useLibrary';
import { StarPicker } from '../StarRating';

export function ReviewModal({ bookId, onClose }) {
  const { books, inviaRecensione } = useLibrary();
  const book = books.find((b) => b.id === bookId);

  const [voto, setVoto] = useState(0);
  const [commento, setCommento] = useState('');
  const [file, setFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!bookId) return;
    setVoto(0);
    setCommento('');
    setFile(null);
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
      await inviaRecensione({ libroId: book.id, voto, commento, file });
      onClose();
    } catch (err) {
      toast.error(err.message || 'Errore durante la pubblicazione.');
    } finally {
      setSubmitting(false);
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
        aria-labelledby="review-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-md p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-6 shadow-[var(--shadow-modal)] modal-panel relative"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Chiudi"
          className="absolute top-4 right-4 w-9 h-9 rounded-xl flex items-center justify-center text-[#525B66] hover:bg-[#ECEEEB] btn-press"
        >
          <X size={18} strokeWidth={1.75} />
        </button>

        <div className="pr-8">
          <h2 id="review-modal-title" className="text-lg font-extrabold text-[#14191F]">
            Scrivi una recensione
          </h2>
          <p className="text-sm font-medium text-[#525B66] mt-0.5 truncate">{book.titolo}</p>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="py-2 rounded-xl bg-[#F6F7F5]">
            <StarPicker value={voto} onChange={setVoto} />
          </div>

          <div>
            <label htmlFor="review-comment" className="block text-xs font-semibold text-[#525B66] mb-1.5">
              La tua opinione
            </label>
            <textarea
              id="review-comment"
              rows={4}
              value={commento}
              onChange={(e) => setCommento(e.target.value)}
              placeholder="Cosa ti è piaciuto, com'è lo stile, a chi lo consiglieresti..."
              className="w-full rounded-xl border border-[#D4D8DD] bg-[#F6F7F5] px-3.5 py-2.5 text-base text-[#14191F] focus:bg-white focus:border-[#133B5C] outline-none resize-none"
            />
          </div>

          <div className="rounded-xl bg-[#F6F7F5] p-3.5">
            <label
              htmlFor="review-photo"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#525B66] mb-2"
            >
              <ImagePlus size={14} strokeWidth={1.75} />
              Allega una foto (opzionale)
            </label>
            <input
              id="review-photo"
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-[#525B66]"
            />
          </div>

          <div className="flex gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 rounded-xl font-semibold text-sm text-[#525B66] bg-[#ECEEEB] hover:bg-[#E1E4DF] btn-press"
            >
              Annulla
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 rounded-xl font-semibold text-sm text-white bg-[#133B5C] hover:bg-[#0E2E49] disabled:opacity-60 btn-press"
            >
              {submitting ? 'Pubblicazione...' : 'Pubblica'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
