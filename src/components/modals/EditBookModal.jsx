import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../../hooks/useLibrary';

export function EditBookModal({ bookId, onClose }) {
  const { books, salvaModificaLibro } = useLibrary();
  const book = books.find((b) => b.id === bookId);

  const [titolo, setTitolo] = useState('');
  const [autore, setAutore] = useState('');
  const [anno, setAnno] = useState('');
  const [trama, setTrama] = useState('');
  const [urlCopertina, setUrlCopertina] = useState('');
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!book) return;
    setTitolo(book.titolo || '');
    setAutore(book.autore || '');
    setAnno(book.data_pubblicazione || '');
    setTrama(book.trama || '');
    setUrlCopertina('');
    setFile(null);
  }, [book]);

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
    setSaving(true);
    try {
      await salvaModificaLibro(book.id, {
        titolo,
        autore,
        data_pubblicazione: anno,
        trama,
        file,
        url_copertina: urlCopertina,
      });
      onClose();
    } catch (err) {
      toast.error(err.message || 'Errore durante il salvataggio.');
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
        aria-labelledby="edit-book-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-t-2xl sm:rounded-2xl w-full max-w-lg max-h-[92dvh] flex flex-col shadow-[var(--shadow-modal)] modal-panel overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E5E8EB] shrink-0">
          <h2 id="edit-book-title" className="text-lg font-extrabold text-[#14191F]">
            Modifica scheda libro
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-[#525B66] hover:bg-[#ECEEEB] btn-press"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-6 space-y-4 overflow-y-auto"
        >
          <div>
            <label htmlFor="edit-titolo" className="block text-xs font-semibold text-[#525B66] mb-1.5">
              Titolo
            </label>
            <input
              id="edit-titolo"
              type="text"
              value={titolo}
              onChange={(e) => setTitolo(e.target.value)}
              required
              className="w-full rounded-xl border border-[#D4D8DD] bg-[#F6F7F5] px-3.5 py-2.5 text-base font-medium focus:bg-white focus:border-[#133B5C] outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="edit-autore" className="block text-xs font-semibold text-[#525B66] mb-1.5">
                Autore
              </label>
              <input
                id="edit-autore"
                type="text"
                value={autore}
                onChange={(e) => setAutore(e.target.value)}
                required
                className="w-full rounded-xl border border-[#D4D8DD] bg-[#F6F7F5] px-3.5 py-2.5 text-base font-medium focus:bg-white focus:border-[#133B5C] outline-none"
              />
            </div>
            <div>
              <label htmlFor="edit-anno" className="block text-xs font-semibold text-[#525B66] mb-1.5">
                Anno
              </label>
              <input
                id="edit-anno"
                type="number"
                value={anno}
                onChange={(e) => setAnno(e.target.value)}
                className="w-full rounded-xl border border-[#D4D8DD] bg-[#F6F7F5] px-3.5 py-2.5 text-base font-medium focus:bg-white focus:border-[#133B5C] outline-none tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-trama" className="block text-xs font-semibold text-[#525B66] mb-1.5">
              Trama
            </label>
            <textarea
              id="edit-trama"
              rows={4}
              value={trama}
              onChange={(e) => setTrama(e.target.value)}
              className="w-full rounded-xl border border-[#D4D8DD] bg-[#F6F7F5] px-3.5 py-2.5 text-base focus:bg-white focus:border-[#133B5C] outline-none"
            />
          </div>

          <div className="rounded-xl bg-[#F6F7F5] p-3.5 space-y-3">
            <p className="text-xs font-semibold text-[#525B66]">Aggiorna copertina (opzionale)</p>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-[#525B66]"
            />
            <input
              type="url"
              value={urlCopertina}
              onChange={(e) => setUrlCopertina(e.target.value)}
              placeholder="Oppure incolla un nuovo URL immagine..."
              className="w-full rounded-xl border border-[#D4D8DD] bg-white px-3.5 py-2 text-sm focus:border-[#133B5C] outline-none"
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
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl font-semibold text-sm text-white bg-[#133B5C] hover:bg-[#0E2E49] disabled:opacity-60 btn-press"
            >
              {saving ? 'Salvataggio...' : 'Salva modifiche'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
