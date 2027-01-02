// Cosa si legge aprendo il libro 3D: la prima frase vera, se Open
// Library ce l'ha in italiano, e il link all'anteprima ufficiale di
// Google Books, se esiste. Le foto delle pagine non le da' nessuna fonte
// libera: qui non si finge, quando manca resta la trama.
import { hasTitleOverlap, isLikelyItalianText, normalizeText } from './utils';

const cache = new Map();

const sameAuthor = (wanted, found) => {
  const surname = normalizeText(wanted).split(' ').filter((w) => w.length > 2).pop();
  return !surname || normalizeText((found || []).join(' ')).includes(surname);
};

async function getJson(url, signal) {
  const res = await fetch(url, { signal });
  return res.ok ? res.json() : null;
}

async function firstSentence(title, author, signal) {
  const params = new URLSearchParams({ title, limit: '8', fields: 'title,author_name,first_sentence' });
  if (author) params.set('author', author);
  const data = await getJson(`https://openlibrary.org/search.json?${params}`, signal);
  for (const d of data?.docs || []) {
    if (!hasTitleOverlap(d.title || '', title) || !sameAuthor(author, d.author_name)) continue;
    const text = [].concat(d.first_sentence || []).find((s) => typeof s === 'string' && isLikelyItalianText(s));
    if (text) return text.trim();
  }
  return '';
}

async function previewUrl(title, author, signal) {
  const q = `intitle:${title}${author ? ` inauthor:${author}` : ''}`;
  const data = await getJson(
    `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(q)}&filter=partial&langRestrict=it&maxResults=5&country=IT`,
    signal
  );
  const hit = (data?.items || []).find(
    (v) =>
      /^[\w-]{6,20}$/.test(v.id || '') &&
      ['PARTIAL', 'ALL_PAGES'].includes(v.accessInfo?.viewability) &&
      hasTitleOverlap(v.volumeInfo?.title || '', title) &&
      sameAuthor(author, v.volumeInfo?.authors)
  );
  return hit ? `https://books.google.it/books?id=${hit.id}&printsec=frontcover` : '';
}

/** {frase, anteprima}: vuoti se non si trovano. Non lancia mai errori. */
export function fetchFirstPage(book) {
  const title = (book?.titolo || '').trim();
  const author = (book?.autore || '').trim();
  if (!title) return Promise.resolve({ frase: '', anteprima: '' });
  const key = normalizeText(`${title} ${author}`);
  if (!cache.has(key)) {
    const signal = AbortSignal.timeout?.(8000);
    const search = Promise.allSettled([firstSentence(title, author, signal), previewUrl(title, author, signal)]).then(
      ([a, b]) => {
        if (a.status === 'rejected' && b.status === 'rejected') cache.delete(key); // senza rete: si riprova
        return { frase: a.value || '', anteprima: b.value || '' };
      }
    );
    cache.set(key, search);
  }
  return cache.get(key);
}

/** Accorcia alla fine di una frase; se non si puo', a fine parola. */
export function excerpt(text, max) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  if (end > max * 0.45) return cut.slice(0, end + 1);
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:.–-]+$/, '')}…`;
}
