// Codice a barre del libro -> dati del libro.
import { cleanBookDescription, isLikelyItalianText } from './utils';

/** ISBN-10 o 13 (anche con trattini) -> ISBN-13 valido, altrimenti ''. */
export function toIsbn13(raw) {
  const s = String(raw || '').replace(/[^0-9Xx]/g, '').toUpperCase();
  const check13 = (d) => (10 - ([...d].reduce((t, n, i) => t + Number(n) * (i % 2 ? 3 : 1), 0) % 10)) % 10;
  if (/^97[89]\d{10}$/.test(s)) return check13(s.slice(0, 12)) === Number(s[12]) ? s : '';
  if (/^\d{9}[\dX]$/.test(s)) {
    const sum = [...s].reduce((t, c, i) => t + (c === 'X' ? 10 : Number(c)) * (10 - i), 0);
    if (sum % 11) return '';
    const base = `978${s.slice(0, 9)}`;
    return base + check13(base);
  }
  return '';
}

const https = (url) => String(url || '').replace(/^http:/, 'https:');

async function fromGoogleBooks(isbn, signal) {
  const res = await fetch(`https://www.googleapis.com/books/v1/volumes?q=isbn:${isbn}&country=IT`, { signal });
  if (!res.ok) throw new Error(`Google Books ${res.status}`);
  const info = (await res.json()).items?.[0]?.volumeInfo;
  if (!info?.title) return null;
  const text = cleanBookDescription(info.description || '');
  return {
    title: info.title,
    author: (info.authors || []).join(', '),
    year: String(info.publishedDate || '').slice(0, 4),
    genre: '',
    coverUrl: https(info.imageLinks?.thumbnail),
    synopsis: isLikelyItalianText(text) ? text : '',
  };
}

async function fromOpenLibrary(isbn, signal) {
  const res = await fetch(
    `https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`,
    { signal }
  );
  if (!res.ok) throw new Error(`Open Library ${res.status}`);
  const info = (await res.json())[`ISBN:${isbn}`];
  if (!info?.title) return null;
  return {
    title: info.title,
    author: (info.authors || []).map((a) => a.name).join(', '),
    year: String(info.publish_date || '').match(/\d{4}/)?.[0] || '',
    genre: '',
    coverUrl: https(info.cover?.large || info.cover?.medium),
    synopsis: '',
  };
}

/** Dati del libro, null se nessuna fonte lo conosce; errore se nessuna risponde. */
export async function lookupIsbn(isbn) {
  let failures = 0;
  for (const source of [fromGoogleBooks, fromOpenLibrary]) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const book = await source(isbn, controller.signal);
      if (book) return book;
    } catch {
      failures += 1;
    } finally {
      clearTimeout(timer);
    }
  }
  if (failures === 2) throw new Error('Cataloghi online non raggiungibili. Controlla la connessione e riprova.');
  return null;
}
