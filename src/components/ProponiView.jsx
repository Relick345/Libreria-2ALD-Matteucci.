import React, { memo, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Search, Check, AlertCircle, ScanBarcode, Wand2 } from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../hooks/useLibrary';
import { fetchItalianSynopsis, normalizeText, searchItalianBooks } from '../lib/utils';
import { lookupIsbn } from '../lib/isbn';
import { flyToBackpack } from '../lib/coverFlight';
import { BookAuraStage, BookCover } from './BookCover';
import { BarcodeScanner } from './BarcodeScanner';
import { PhotoPicker } from './PhotoPicker';
import { useBackToClose } from '../hooks/useBackToClose';

export const ProponiView = memo(function ProponiView() {
  const { inviaProposta, books } = useLibrary();
  const reduceMotion = useReducedMotion();

  const [queryText, setQueryText] = useState('');
  const [results, setResults] = useState([]);
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [searchError, setSearchError] = useState('');

  const [titolo, setTitolo] = useState('');
  const [autore, setAutore] = useState('');
  const [anno, setAnno] = useState('');
  const [genere, setGenere] = useState('');
  const [trama, setTrama] = useState('');
  const [urlCopertina, setUrlCopertina] = useState('');
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState('');
  const [fetchingTrama, setFetchingTrama] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  // ?scan=1: scorciatoia dell'icona sulla schermata Home.
  const [scanning, setScanning] = useState(() => new URLSearchParams(window.location.search).get('scan') === '1');
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('scan')) return;
    url.searchParams.delete('scan');
    window.history.replaceState(window.history.state, '', url);
  }, []);
  useBackToClose('scanner', scanning, () => setScanning(false));
  const [lookingUp, setLookingUp] = useState(false);
  const previewRef = useRef(null);
  // Cambia a ogni libro compilato da solo: fa entrare la copertina.
  const [arrival, setArrival] = useState(0);

  useEffect(() => {
    const q = queryText.trim();
    if (q.length < 3) {
      setResults([]);
      setSearchError('');
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingSearch(true);
      setSearchError('');
      try {
        const res = await searchItalianBooks(q, controller.signal);
        setResults(res);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setSearchError('Ricerca automatica temporaneamente non disponibile.');
        }
      } finally {
        setLoadingSearch(false);
      }
    }, 420);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [queryText]);

  const applySuggestion = async (item) => {
    setTitolo(item.title);
    setAutore(item.author);
    setAnno(item.year);
    // Tutto del libro nuovo: niente copertina o trama di quello di prima.
    setGenere(item.genre || '');
    setTrama(item.synopsis || '');
    setUrlCopertina(item.coverUrl || '');
    setFile(null);
    setFilePreview('');
    setArrival((n) => n + 1);
    previewRef.current?.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
    setResults([]);
    setQueryText('');

    if (item.synopsis) {
      toast.success(`Compilato "${item.title}" con copertina e trama`);
    } else {
      toast.success(`Compilato "${item.title}". Cerco la trama...`);
      try {
        const extra = await fetchItalianSynopsis(item.title, item.author);
        if (extra?.synopsis) {
          setTrama((current) => current || extra.synopsis);
          toast.success('Trama trovata e inserita');
        }
      } catch {
        // ignore optional lookup error
      }
    }
  };

  const handleBarcode = async (isbn) => {
    setScanning(false);
    setLookingUp(true);
    try {
      const found = await lookupIsbn(isbn);
      if (found) await applySuggestion(found);
      else toast.info(`Il codice ${isbn} non è nei cataloghi online. Scrivi titolo e autore qui sotto.`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLookingUp(false);
    }
  };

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
        if (!urlCopertina && !file && info.coverUrl) setUrlCopertina(info.coverUrl);
        toast.success('Trama creata e compilata automaticamente!');
      } else {
        toast.info('Non ho trovato una trama italiana per questo titolo. Puoi scriverla tu.');
      }
    } catch (err) {
      toast.error(err.message || 'Errore durante la ricerca della trama.');
    } finally {
      setFetchingTrama(false);
    }
  };

  const handlePickPhoto = (picked) => {
    setFile(picked);
    setFilePreview('');
    if (!picked) return;
    const reader = new FileReader();
    reader.onload = (ev) => setFilePreview(String(ev.target?.result || ''));
    reader.readAsDataURL(picked);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const submitButton = e.currentTarget.querySelector('button[type="submit"]');
    setSubmitting(true);
    try {
      await inviaProposta({
        titolo,
        autore,
        data_pubblicazione: anno,
        trama,
        genere,
        file,
        url_copertina: urlCopertina,
      });
      // La proposta ora si segue da "Miei Libri": il libro ci vola dentro.
      flyToBackpack(previewRef.current?.querySelector('.book-cover'), submitButton);
      setTitolo('');
      setAutore('');
      setAnno('');
      setGenere('');
      setTrama('');
      setUrlCopertina('');
      setFile(null);
      setFilePreview('');
    } catch (err) {
      toast.error(err.message || "Errore durante l'invio della proposta.");
    } finally {
      setSubmitting(false);
    }
  };

  const coverPreview = filePreview || urlCopertina;
  const duplicatoInCatalogo =
    titolo.trim() && autore.trim()
      ? (books || []).find(
          (b) =>
            normalizeText(b.titolo) === normalizeText(titolo) &&
            normalizeText(b.autore) === normalizeText(autore)
        )
      : null;

  return (
    <div className="max-w-4xl mx-auto space-y-4 sm:space-y-6">
      <div>
        <h1 className="font-display text-xl sm:text-3xl font-bold tracking-tight text-[var(--ink-primary)]">
          Proponi un Libro
        </h1>
        <p className="text-xs sm:text-sm text-[var(--ink-secondary)]">
          Scansiona il codice a barre o cerca il titolo: copertina, autore e trama si compilano da soli
        </p>
      </div>

      {/* Smart Italian Book Lookup */}
      <div className="surface-card p-3.5 sm:p-5 space-y-2.5 sm:space-y-3">
        <button
          type="button"
          onClick={() => setScanning(true)}
          disabled={lookingUp}
          className="w-full min-h-[56px] rounded-2xl btn-brand inline-flex items-center justify-center gap-2.5 text-[15px] font-bold btn-press disabled:opacity-60"
        >
          <ScanBarcode size={22} strokeWidth={2} aria-hidden="true" />
          {lookingUp ? 'Cerco il libro…' : 'Scansiona il codice a barre'}
        </button>

        <div className="relative">
          <Search
            size={15}
            strokeWidth={1.75}
            className="absolute left-3 sm:left-3.5 top-1/2 -translate-y-1/2 text-[var(--ink-muted)]"
          />
          <input
            type="search"
            enterKeyHint="search"
            aria-label="Cerca un libro per titolo"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Oppure cerca il titolo"
            className="w-full rounded-xl sm:rounded-2xl field-input pl-9 sm:pl-10 pr-3.5 sm:pr-4 py-2 sm:py-2.5 text-sm sm:text-base font-medium"
          />
        </div>

        {loadingSearch && (
          <p className="text-xs font-medium text-[var(--ink-secondary)]">Ricerca edizioni italiane in corso...</p>
        )}
        {searchError && (
          <p className="text-xs font-medium text-[var(--danger-text)] inline-flex items-center gap-1.5">
            <AlertCircle size={13} />
            {searchError}
          </p>
        )}
        {!loadingSearch && queryText.trim().length >= 3 && results.length === 0 && !searchError && (
          <p className="text-xs text-[var(--ink-muted)]">
            Nessun risultato trovato. Puoi comunque compilare titolo e autore qui sotto e cliccare su &quot;Compila trama&quot;.
          </p>
        )}
        {results.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            {results.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => applySuggestion(item)}
                className="flex items-center gap-3 p-2.5 rounded-2xl bg-[var(--bg-subtle)] hover:bg-[var(--brand-soft)] text-left transition-colors btn-press"
              >
                <BookCover
                  src={item.coverUrl}
                  title={item.title}
                  author={item.author}
                  compact
                  className="w-11 aspect-[2/3] rounded-lg shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p
                    title={item.title}
                    className="text-xs sm:text-[13px] font-bold text-[var(--ink-primary)] line-clamp-2 leading-snug"
                  >
                    {item.title}
                  </p>
                  <p
                    title={item.author || 'Autore sconosciuto'}
                    className="text-caption text-[var(--ink-secondary)] truncate md:whitespace-normal md:line-clamp-1 mt-0.5"
                  >
                    {item.author || 'Autore sconosciuto'}
                    {item.year ? ` · ${item.year}` : ''}
                  </p>
                  <div className="flex items-center gap-1.5 mt-1">
                    {item.synopsis && (
                      <span className="px-1.5 py-0.5 rounded bg-[var(--ok-soft)] text-[var(--ok-text)] text-micro font-bold">
                        Trama pronta
                      </span>
                    )}
                    {item.genre && (
                      <span className="text-micro text-[var(--ink-muted)] truncate">{item.genre}</span>
                    )}
                  </div>
                </div>
                <Check size={15} className="text-[var(--brand-soft-text)] shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Form */}
      <form onSubmit={handleSubmit} className="surface-card p-4 sm:p-7 space-y-4 sm:space-y-5">
        <div className="flex flex-col sm:flex-row gap-4 sm:gap-5 items-center sm:items-start">
          <motion.div
            ref={previewRef}
            key={arrival}
            initial={arrival && !reduceMotion ? { y: -46, rotate: -9, scale: 1.14, opacity: 0 } : false}
            animate={{ y: 0, rotate: 0, scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 17 }}
            className="shrink-0"
          >
            <BookAuraStage
              src={coverPreview}
              title={titolo || 'Anteprima'}
              author={autore}
              className="w-32 py-3 px-3 sm:w-40 sm:py-4 sm:px-4 rounded-xl sm:rounded-2xl bg-[var(--bg-subtle)] shrink-0"
              coverClassName="w-20 sm:w-24 aspect-[2/3] rounded-lg sm:rounded-xl"
            />
          </motion.div>

          <div className="flex-1 w-full space-y-3 sm:space-y-4">
            <div>
              <label htmlFor="prop-titolo" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Titolo *
              </label>
              <input
                id="prop-titolo"
                type="text"
                value={titolo}
                onChange={(e) => setTitolo(e.target.value)}
                required
                placeholder="Es. La zona morta"
                className="w-full rounded-xl sm:rounded-2xl field-input px-3 sm:px-3.5 py-2 sm:py-2.5 text-sm sm:text-base font-medium"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="prop-autore" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                  Autore *
                </label>
                <input
                  id="prop-autore"
                  type="text"
                  value={autore}
                  onChange={(e) => setAutore(e.target.value)}
                  required
                  placeholder="Es. Stephen King"
                  className="w-full rounded-xl sm:rounded-2xl field-input px-3 sm:px-3.5 py-2 sm:py-2.5 text-sm sm:text-base font-medium"
                />
              </div>
              <div>
                <label htmlFor="prop-anno" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                  Anno
                </label>
                <input
                  id="prop-anno"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  value={anno}
                  onChange={(e) => setAnno(e.target.value.replace(/\D/g, ''))}
                  placeholder="1979"
                  className="w-full rounded-xl sm:rounded-2xl field-input px-3 sm:px-3.5 py-2 sm:py-2.5 text-sm sm:text-base font-medium tabular-nums"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prop-genere" className="block text-xs font-semibold text-[var(--ink-secondary)] mb-1">
                Genere
              </label>
              <input
                id="prop-genere"
                type="text"
                value={genere}
                onChange={(e) => setGenere(e.target.value)}
                placeholder="Es. Fantasy, Giallo, Romanzo…"
                className="w-full rounded-xl sm:rounded-2xl field-input px-3 sm:px-3.5 py-2 sm:py-2.5 text-sm sm:text-base font-medium"
              />
            </div>
            {duplicatoInCatalogo && (
              <p role="alert" className="text-xs sm:text-sm font-semibold text-[var(--warn-text)] bg-[var(--warn-soft)] rounded-xl px-3 py-2.5">
                «{duplicatoInCatalogo.titolo}» di {duplicatoInCatalogo.autore} è già in catalogo:
                cercalo lì invece di proporlo di nuovo.
              </p>
            )}
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
            <label htmlFor="prop-trama" className="text-xs font-semibold text-[var(--ink-secondary)]">
              Trama (opzionale)
            </label>
            <button
              type="button"
              disabled={fetchingTrama}
              onClick={handleAutoTrama}
              className="tap-area inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-soft-text)] text-xs font-bold btn-press disabled:opacity-60"
            >
              <Wand2 size={13} strokeWidth={1.85} />
              <span>{fetchingTrama ? 'Creazione trama...' : 'Compila trama automaticamente'}</span>
            </button>
          </div>
          <textarea
            id="prop-trama"
            rows={4}
            value={trama}
            onChange={(e) => setTrama(e.target.value)}
            placeholder="Scrivi una breve trama oppure usa il pulsante qui sopra per generarla in automatico..."
            className="w-full rounded-2xl field-input px-3.5 py-2.5 text-base"
          />
        </div>

        <div className="rounded-2xl bg-[var(--bg-subtle)] p-4 space-y-3">
          <p className="text-xs font-semibold text-[var(--ink-secondary)]">Copertina (opzionale)</p>
          <PhotoPicker file={file} onPick={handlePickPhoto} />
          <input
            type="url"
            value={urlCopertina}
            onChange={(e) => {
              setUrlCopertina(e.target.value);
              if (e.target.value) {
                setFile(null);
                setFilePreview('');
              }
            }}
            aria-label="Link dell’immagine di copertina"
            placeholder="Oppure incolla un link"
            className="w-full rounded-xl field-input px-3.5 py-2 text-sm"
          />
        </div>

        <motion.button
          type="submit"
          disabled={submitting || Boolean(duplicatoInCatalogo)}
          whileTap={{ scale: 0.98 }}
          className="w-full min-h-[52px] py-3 rounded-2xl btn-brand disabled:opacity-60 font-semibold text-sm sm:text-base"
        >
          {submitting ? 'Invio proposta...' : 'Invia proposta agli admin'}
        </motion.button>
      </form>

      <AnimatePresence>
        {scanning && <BarcodeScanner onDetected={handleBarcode} onClose={() => setScanning(false)} />}
      </AnimatePresence>
    </div>
  );
});
