import React, { useEffect, useState } from 'react';
import { ImagePlus, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../../hooks/useLibrary';

const FALLBACK_GIFS = [
  'https://media.giphy.com/media/3oEjI6SIIHBdRxXI40/giphy.gif',
  'https://media.giphy.com/media/JIX9t2j0ZTN9S/giphy.gif',
  'https://media.giphy.com/media/13CoXDiaCcCoyk/giphy.gif',
  'https://media.giphy.com/media/3o7TKSjRrfIPjeiVyM/giphy.gif',
];

export function ReplyModal({ target, onClose }) {
  const { inviaCommento } = useLibrary();
  const [testo, setTesto] = useState('');
  const [file, setFile] = useState(null);
  const [gifQuery, setGifQuery] = useState('');
  const [gifs, setGifs] = useState(FALLBACK_GIFS);
  const [loadingGifs, setLoadingGifs] = useState(false);
  const [selectedGif, setSelectedGif] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!target) return;
    setTesto('');
    setFile(null);
    setGifQuery('');
    setSelectedGif('');
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, onClose]);

  useEffect(() => {
    if (!target) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingGifs(true);
      try {
        const GIPHY_KEY = 'GlVGYHqc3SyCEwzSicFXvSEzS3Z3962r';
        const q = gifQuery.trim();
        const url = q
          ? `https://api.giphy.com/v1/gifs/search?api_key=${GIPHY_KEY}&q=${encodeURIComponent(q)}&limit=16&rating=g`
          : `https://api.giphy.com/v1/gifs/trending?api_key=${GIPHY_KEY}&limit=16&rating=g`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error('Giphy unavailable');
        const data = await res.json();
        const urls = (data.data || [])
          .map((g) => g.images?.fixed_height_small?.url)
          .filter(Boolean);
        setGifs(urls.length > 0 ? urls : FALLBACK_GIFS);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setGifs(FALLBACK_GIFS);
        }
      } finally {
        setLoadingGifs(false);
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [target, gifQuery]);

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
        className="bg-[var(--bg-card-solid)] text-[var(--ink-primary)] rounded-t-3xl sm:rounded-3xl w-full max-w-lg max-h-[92dvh] flex flex-col shadow-[var(--shadow-modal)] modal-panel overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border-subtle)] shrink-0">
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
            className="w-9 h-9 rounded-full flex items-center justify-center text-[var(--ink-secondary)] bg-[var(--bg-subtle)] btn-press"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] sm:pb-6 space-y-4 overflow-y-auto"
        >
          <textarea
            rows={3}
            value={testo}
            onChange={(e) => setTesto(e.target.value)}
            placeholder="Scrivi una risposta..."
            className="w-full rounded-2xl field-input px-3.5 py-2.5 text-base resize-none"
          />

          <div className="rounded-2xl bg-[var(--bg-subtle)] p-3.5 space-y-3.5">
            <div>
              <label
                htmlFor="reply-photo"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)] mb-1.5"
              >
                <ImagePlus size={14} strokeWidth={1.75} />
                Aggiungi foto
              </label>
              <input
                id="reply-photo"
                type="file"
                accept="image/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="block w-full text-xs text-[var(--ink-secondary)]"
              />
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-3">
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="gif-search" className="text-xs font-semibold text-[var(--ink-secondary)]">
                  Cerca GIF
                </label>
                {selectedGif && (
                  <button
                    type="button"
                    onClick={() => setSelectedGif('')}
                    className="text-xs font-semibold text-[var(--danger-text)] hover:underline"
                  >
                    Rimuovi selezione
                  </button>
                )}
              </div>
              <div className="relative">
                <Search
                  size={15}
                  strokeWidth={1.75}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
                />
                <input
                  id="gif-search"
                  type="text"
                  value={gifQuery}
                  onChange={(e) => setGifQuery(e.target.value)}
                  placeholder="Cerca su GIPHY..."
                  className="w-full rounded-xl field-input pl-9 pr-3 py-2 text-sm"
                />
              </div>

              <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-3 gap-2 h-36 overflow-y-auto rounded-xl bg-[var(--bg-card-solid)] p-2 border border-[var(--border-subtle)]">
                {loadingGifs ? (
                  <div className="col-span-full flex items-center justify-center text-xs font-medium text-[var(--ink-muted)]">
                    Caricamento GIF...
                  </div>
                ) : (
                  gifs.map((url) => {
                    const isPicked = selectedGif === url;
                    return (
                      <button
                        key={url}
                        type="button"
                        onClick={() => setSelectedGif(isPicked ? '' : url)}
                        className={`relative h-22 rounded-lg overflow-hidden border-2 transition-transform btn-press ${
                          isPicked ? 'border-[var(--brand)] ring-2 ring-[var(--brand-soft)]' : 'border-transparent'
                        }`}
                      >
                        <img
                          src={url}
                          alt="GIF"
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover bg-[var(--bg-subtle)]"
                        />
                      </button>
                    );
                  })
                )}
              </div>
            </div>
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
