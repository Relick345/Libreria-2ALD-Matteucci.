import React, { useEffect, useState } from 'react';
import { Search, Sparkles, Upload, Check, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useLibrary } from '../hooks/useLibrary';
import { searchOpenLibrary } from '../lib/utils';
import { BookCover } from './BookCover';

export function ProponiView() {
  const { inviaProposta } = useLibrary();

  const [olQuery, setOlQuery] = useState('');
  const [olResults, setOlResults] = useState([]);
  const [olLoading, setOlLoading] = useState(false);
  const [olError, setOlError] = useState('');

  const [titolo, setTitolo] = useState('');
  const [autore, setAutore] = useState('');
  const [anno, setAnno] = useState('');
  const [trama, setTrama] = useState('');
  const [urlCopertina, setUrlCopertina] = useState('');
  const [file, setFile] = useState(null);
  const [filePreview, setFilePreview] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const q = olQuery.trim();
    if (q.length < 3) {
      setOlResults([]);
      setOlError('');
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setOlLoading(true);
      setOlError('');
      try {
        const res = await searchOpenLibrary(q, controller.signal);
        setOlResults(res);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setOlError('Ricerca automatica non disponibile al momento.');
        }
      } finally {
        setOlLoading(false);
      }
    }, 450);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [olQuery]);

  const applySuggestion = (item) => {
    setTitolo(item.title);
    setAutore(item.author);
    setAnno(item.year);
    if (item.coverUrl) {
      setUrlCopertina(item.coverUrl);
      setFile(null);
      setFilePreview('');
    }
    setOlResults([]);
    setOlQuery('');
    toast.success(`Compilato "${item.title}"`);
  };

  const handleFileChange = (e) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setFile(picked);
    const reader = new FileReader();
    reader.onload = (ev) => setFilePreview(String(ev.target?.result || ''));
    reader.readAsDataURL(picked);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await inviaProposta({
        titolo,
        autore,
        data_pubblicazione: anno,
        trama,
        file,
        url_copertina: urlCopertina,
      });
      setTitolo('');
      setAutore('');
      setAnno('');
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

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#14191F]">
          Proponi un Libro
        </h1>
        <p className="text-sm text-[#525B66]">
          Cerca titolo o ISBN per compilare in automatico, oppure inserisci i dettagli manualmente
        </p>
      </div>

      {/* Auto-Lookup OpenLibrary */}
      <div className="surface-card p-4 sm:p-5 space-y-3">
        <div className="flex items-center gap-2 text-sm font-bold text-[#14191F]">
          <Sparkles size={16} strokeWidth={1.75} className="text-[#133B5C]" />
          <span>Compilazione rapida da catalogo internazionale</span>
        </div>

        <div className="relative">
          <Search
            size={16}
            strokeWidth={1.75}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#7C8590]"
          />
          <input
            type="search"
            value={olQuery}
            onChange={(e) => setOlQuery(e.target.value)}
            placeholder="Scrivi titolo, autore o ISBN (min. 3 caratteri)..."
            className="w-full rounded-xl border border-[#D4D8DD] bg-[#F6F7F5] pl-10 pr-4 py-2.5 text-base font-medium text-[#14191F] focus:bg-white focus:border-[#133B5C] outline-none"
          />
        </div>

        {olLoading && (
          <p className="text-xs font-medium text-[#525B66]">Ricerca in corso...</p>
        )}
        {olError && (
          <p className="text-xs font-medium text-[#C8281D] inline-flex items-center gap-1.5">
            <AlertCircle size={13} />
            {olError}
          </p>
        )}
        {olResults.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            {olResults.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => applySuggestion(item)}
                className="flex items-center gap-3 p-2.5 rounded-xl bg-[#F6F7F5] hover:bg-[#E8F0F6] text-left transition-colors btn-press"
              >
                <BookCover
                  src={item.coverUrl}
                  title={item.title}
                  author={item.author}
                  compact
                  className="w-10 aspect-[2/3] rounded shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#14191F] truncate">{item.title}</p>
                  <p className="text-[11px] text-[#525B66] truncate">
                    {item.author || 'Autore sconosciuto'}
                    {item.year ? ` · ${item.year}` : ''}
                  </p>
                </div>
                <Check size={15} className="text-[#133B5C] shrink-0" />
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Main Form */}
      <form onSubmit={handleSubmit} className="surface-card p-5 sm:p-7 space-y-5">
        <div className="flex flex-col sm:flex-row gap-5 items-start">
          {/* Live Cover Preview */}
          <div className="mx-auto sm:mx-0 shrink-0">
            <BookCover
              src={coverPreview}
              title={titolo || 'Anteprima'}
              author={autore}
              className="w-28 sm:w-32 aspect-[2/3] rounded-xl shadow-sm"
            />
          </div>

          <div className="flex-1 w-full space-y-4">
            <div>
              <label htmlFor="prop-titolo" className="block text-xs font-semibold text-[#525B66] mb-1.5">
                Titolo *
              </label>
              <input
                id="prop-titolo"
                type="text"
                value={titolo}
                onChange={(e) => setTitolo(e.target.value)}
                required
                placeholder="Es. Il Barone Rampante"
                className="w-full rounded-xl border border-[#D4D8DD] bg-[#F6F7F5] px-3.5 py-2.5 text-base font-medium focus:bg-white focus:border-[#133B5C] outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="prop-autore" className="block text-xs font-semibold text-[#525B66] mb-1.5">
                  Autore *
                </label>
                <input
                  id="prop-autore"
                  type="text"
                  value={autore}
                  onChange={(e) => setAutore(e.target.value)}
                  required
                  placeholder="Es. Italo Calvino"
                  className="w-full rounded-xl border border-[#D4D8DD] bg-[#F6F7F5] px-3.5 py-2.5 text-base font-medium focus:bg-white focus:border-[#133B5C] outline-none"
                />
              </div>
              <div>
                <label htmlFor="prop-anno" className="block text-xs font-semibold text-[#525B66] mb-1.5">
                  Anno
                </label>
                <input
                  id="prop-anno"
                  type="number"
                  value={anno}
                  onChange={(e) => setAnno(e.target.value)}
                  placeholder="1957"
                  className="w-full rounded-xl border border-[#D4D8DD] bg-[#F6F7F5] px-3.5 py-2.5 text-base font-medium focus:bg-white focus:border-[#133B5C] outline-none tabular-nums"
                />
              </div>
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="prop-trama" className="block text-xs font-semibold text-[#525B66] mb-1.5">
            Trama (opzionale)
          </label>
          <textarea
            id="prop-trama"
            rows={3}
            value={trama}
            onChange={(e) => setTrama(e.target.value)}
            placeholder="Breve sinossi o motivo per cui lo consigli alla classe..."
            className="w-full rounded-xl border border-[#D4D8DD] bg-[#F6F7F5] px-3.5 py-2.5 text-base focus:bg-white focus:border-[#133B5C] outline-none"
          />
        </div>

        <div className="rounded-xl bg-[#F6F7F5] p-4 space-y-3">
          <p className="text-xs font-semibold text-[#525B66] inline-flex items-center gap-1.5">
            <Upload size={14} strokeWidth={1.75} />
            Copertina (foto dalla galleria o URL)
          </p>
          <input
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="block w-full text-xs text-[#525B66]"
          />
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
            placeholder="Oppure incolla URL immagine copertina..."
            className="w-full rounded-xl border border-[#D4D8DD] bg-white px-3.5 py-2 text-sm focus:border-[#133B5C] outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full py-3 rounded-xl bg-[#133B5C] hover:bg-[#0E2E49] disabled:opacity-60 text-white font-semibold text-sm sm:text-base btn-press"
        >
          {submitting ? 'Invio proposta...' : 'Invia proposta agli admin'}
        </button>
      </form>
    </div>
  );
}
