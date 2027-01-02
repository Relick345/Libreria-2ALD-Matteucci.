import React, { useEffect, useRef, useState } from 'react';
import { Check, Link2, RefreshCw, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  GIF_CATEGORIES,
  fetchMoreLiveGifs,
  isValidGifUrl,
  searchGifs,
} from '../lib/gifs';

export function GifPicker({ selectedGif, onSelect }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('tutte');
  const [gifs, setGifs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const gridRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    const delay = query.trim() ? 320 : 60;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await searchGifs({
          query,
          category,
          includeLive: true,
          signal: controller.signal,
        });
        setGifs(res);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setGifs([]);
        }
      } finally {
        setLoading(false);
      }
    }, delay);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, category]);

  const handleLoadMore = async () => {
    setLoadingMore(true);
    try {
      const more = await fetchMoreLiveGifs({ query, category });
      setGifs((prev) => {
        const existing = new Set(prev.map((item) => item.url));
        const fresh = more.filter((item) => !existing.has(item.url));
        if (fresh.length === 0) {
          toast.info('Nessuna nuova GIF trovata al momento, riprova!');
          return prev;
        }
        toast.success(`Aggiunte ${fresh.length} nuove GIF`);
        return [...prev, ...fresh];
      });
      requestAnimationFrame(() => {
        if (gridRef.current) {
          gridRef.current.scrollTo({
            top: gridRef.current.scrollHeight,
            behavior: 'smooth',
          });
        }
      });
    } catch {
      toast.error('Impossibile caricare altre GIF ora.');
    } finally {
      setLoadingMore(false);
    }
  };

  const handleApplyCustomUrl = () => {
    const trimmed = customUrl.trim();
    if (!isValidGifUrl(trimmed)) {
      toast.error('Inserisci un link HTTPS valido a una GIF (es. Giphy, Tenor o URL .gif).');
      return;
    }
    onSelect(trimmed);
    setCustomUrl('');
    setShowLinkInput(false);
    toast.success('GIF collegata!');
  };

  const handleImageError = (brokenUrl) => {
    setGifs((prev) => prev.filter((item) => item.url !== brokenUrl));
  };

  return (
    <div className="space-y-2.5">
      {selectedGif && (
        <div className="flex items-center justify-between gap-2.5 p-2 rounded-xl bg-[var(--bg-card-solid)] border border-[var(--brand)]/40">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={selectedGif}
              alt="GIF selezionata"
              className="w-16 h-12 rounded-lg object-cover shrink-0 bg-[var(--bg-subtle)]"
            />
            <div className="min-w-0">
              <p className="text-xs font-bold text-[var(--ink-primary)] truncate">GIF selezionata</p>
              <p className="text-micro text-[var(--ink-muted)] truncate">Pronta da allegare</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelect('')}
            className="px-2.5 py-1 rounded-lg text-xs font-semibold text-[var(--danger-text)] bg-[var(--danger-soft)] btn-press shrink-0"
          >
            Rimuovi
          </button>
        </div>
      )}

      {/* Search bar */}
      <div className="relative">
        <Search
          size={15}
          strokeWidth={1.75}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-muted)] pointer-events-none"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cerca GIF (es. applausi, risate, shock, libri, gatti)..."
          className="w-full rounded-xl field-input pl-9 pr-8 py-2 text-sm"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Cancella ricerca GIF"
            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-[var(--ink-muted)] hover:text-[var(--ink-primary)]"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {/* Category chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
        {GIF_CATEGORIES.map((cat) => {
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-2.5 py-1 rounded-full text-caption font-semibold whitespace-nowrap transition-colors btn-press shrink-0 ${
                active
                  ? 'bg-[var(--brand)] text-white shadow-xs'
                  : 'bg-[var(--bg-card-solid)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* Grid */}
      <div
        ref={gridRef}
        className="grid grid-cols-3 gap-2 h-52 sm:h-60 overflow-y-auto rounded-xl bg-[var(--bg-card-solid)] p-2 border border-[var(--border-subtle)]"
      >
        {loading ? (
          <div className="col-span-full flex items-center justify-center text-xs font-medium text-[var(--ink-muted)]">
            Caricamento GIF...
          </div>
        ) : gifs.length === 0 ? (
          <div className="col-span-full flex flex-col items-center justify-center text-center px-3 gap-1.5">
            <p className="text-xs font-semibold text-[var(--ink-secondary)]">
              Nessuna GIF trovata per &ldquo;{query}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('tutte');
              }}
              className="text-caption font-bold text-[var(--brand-soft-text)] hover:underline"
            >
              Mostra tutte le GIF
            </button>
          </div>
        ) : (
          gifs.map((item) => {
            const isPicked = selectedGif === item.url;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(isPicked ? '' : item.url)}
                className={`relative h-24 rounded-xl overflow-hidden border-2 transition-transform btn-press bg-[var(--bg-subtle)] ${
                  isPicked
                    ? 'border-[var(--brand)] ring-2 ring-[var(--brand-soft)]'
                    : 'border-transparent hover:border-[var(--border-input)]'
                }`}
              >
                <img
                  src={item.url}
                  alt="GIF"
                  loading="lazy"
                  decoding="async"
                  onError={() => handleImageError(item.url)}
                  className="w-full h-full object-cover"
                />
                {isPicked && (
                  <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[var(--brand)] text-white flex items-center justify-center shadow-sm">
                    <Check size={12} strokeWidth={2.5} />
                  </span>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* Footer actions */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={handleLoadMore}
          disabled={loadingMore}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-card-solid)] text-xs font-semibold text-[var(--brand-soft-text)] border border-[var(--border-subtle)] btn-press disabled:opacity-60"
        >
          <RefreshCw size={12} className={loadingMore ? 'animate-spin' : ''} />
          <span>{loadingMore ? 'Carico...' : 'Altre GIF'}</span>
        </button>

        <button
          type="button"
          onClick={() => setShowLinkInput((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--bg-card-solid)] text-xs font-semibold text-[var(--ink-secondary)] border border-[var(--border-subtle)] btn-press"
        >
          <Link2 size={12} />
          <span>{showLinkInput ? 'Chiudi link' : 'Incolla link GIF'}</span>
        </button>
      </div>

      {showLinkInput && (
        <div className="flex items-center gap-2 pt-0.5">
          <input
            type="url"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                handleApplyCustomUrl();
              }
            }}
            placeholder="https://... (link .gif, Giphy o Tenor)"
            className="flex-1 min-w-0 rounded-xl field-input px-3 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={handleApplyCustomUrl}
            className="px-3 py-1.5 rounded-xl btn-brand text-xs font-semibold shrink-0"
          >
            Usa
          </button>
        </div>
      )}
    </div>
  );
}
