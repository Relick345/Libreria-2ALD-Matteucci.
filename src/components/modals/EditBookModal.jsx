import React, { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../../hooks/useLibrary';
import { fetchItalianSynopsis } from '../../lib/utils';

export function EditBookModal({ bookId, onClose }) {
  const { books, salvaModificaLibro } = useLibrary();
  const book = books.find((b) => b.id === bookId);

  const [titolo, setTitolo] = useState('');
  const [autore, setAutore] = useState('');
  const [anno, setAnno] = useState('');
  const [genere, setGenere] = useState('');
  const [trama, setTrama] = useState('');
  const [urlCopertina, setUrlCopertina] = useState('');
  const [file, setFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const [fetchingTrama, setFetchingTrama] = useState(false);

  useEffect(() => {
    if (!book) return;
    setTitolo(book.titolo || '');
    setAutore(book.autore || '');
    setAnno(book.data_pubblicazione || '');
    setGenere(book.genere || book.categoria || '');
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

  const handleAutoTrama = async () => {
    if (!titolo.trim()) {
      toast.error('Inserisci prima il titolo del libro.');
      return;
    }
    setFetchingTrama(true);
    try {
      const info = await fetchItalianSynopsis(titolo, autore);
      if (info?.synopsis) {
        setTrama(info.synopsis);
        if (!anno && info.year) setAnno(info.year);
        if (!book.copertina && !urlCopertina && info.coverUrl) setUrlCopertina(info.coverUrl);
        toast.success('Trama compilata automaticamente!');
      } else {
        toast.info('Trama non trovata automaticamente per questo titolo.');
      }
    } catch (err) {
      toast.error(err.message || 'Errore nella ricerca trama.');
    } finally {
      setFetchingTrama(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await salvaModificaLibro(book.id, {
        titolo,
        autore,
        data_pubblicazione: anno,
        trama,
        genere,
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
      className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/55 backdrop-blur-[3px] modal-backdrop"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-book-title"
        onClick={(e) => e.stopPropagation()}
        className="bg-[var(--bg-card-solid)] text-[var(--ink-primary)] rounded-t-[22px] sm:rounded-3xl w-full max-w-lg max-h-[92dvh] flex flex-col shadow-[var(--shadow-modal)] modal-panel overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 sm:px-6 py-3 sm:py-4 border-b border-[var(--border-subtle)] shrink-0">
          <h2 id="edit-book-title" className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)]">
            Modifica scheda libro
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
          <div>
            <label htmlFor="edit-titolo" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
              Titolo
            </label>
            <input
              id="edit-titolo"
              type="text"
              value={titolo}
              onChange={(e) => setTitolo(e.target.value)}
              required
              className="w-full rounded-xl field-input px-3.5 py-2.5 text-base font-medium"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="edit-autore" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Autore
              </label>
              <input
                id="edit-autore"
                type="text"
                value={autore}
                onChange={(e) => setAutore(e.target.value)}
                required
                className="w-full rounded-xl field-input px-3.5 py-2.5 text-base font-medium"
              />
            </div>
            <div>
              <label htmlFor="edit-anno" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
                Anno
              </label>
              <input
                id="edit-anno"
                type="number"
                value={anno}
                onChange={(e) => setAnno(e.target.value)}
                className="w-full rounded-xl field-input px-3.5 py-2.5 text-base font-medium tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="edit-genere" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1.5">
              Genere
            </label>
            <input
              id="edit-genere"
              type="text"
              value={genere}
              onChange={(e) => setGenere(e.target.value)}
              placeholder="Es. Fantasy, Giallo, Romanzo…"
              className="w-full rounded-xl field-input px-3.5 py-2.5 text-base font-medium"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="edit-trama" className="text-xs font-semibold text-[var(--ink-secondary)]">
                Trama
              </label>
              <button
                type="button"
                disabled={fetchingTrama}
                onClick={handleAutoTrama}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[var(--brand-soft)] text-[var(--brand-soft-text)] text-caption font-bold btn-press disabled:opacity-60"
              >
                <Sparkles size={12} />
                {fetchingTrama ? 'Ricerca...' : 'Compila automaticamente'}
              </button>
            </div>
            <textarea
              id="edit-trama"
              rows={4}
              value={trama}
              onChange={(e) => setTrama(e.target.value)}
              className="w-full rounded-2xl field-input px-3.5 py-2.5 text-base"
            />
          </div>

          <div className="rounded-2xl bg-[var(--bg-subtle)] p-3.5 space-y-3">
            <p className="text-xs font-semibold text-[var(--ink-secondary)]">Aggiorna copertina (opzionale)</p>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full text-xs text-[var(--ink-secondary)]"
            />
            <input
              type="url"
              value={urlCopertina}
              onChange={(e) => setUrlCopertina(e.target.value)}
              placeholder="Oppure incolla un nuovo URL immagine..."
              className="w-full rounded-xl field-input px-3.5 py-2 text-sm"
            />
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
              disabled={saving}
              className="flex-1 py-2.5 rounded-xl font-semibold text-sm btn-brand disabled:opacity-60"
            >
              {saving ? 'Salvataggio...' : 'Salva modifiche'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
