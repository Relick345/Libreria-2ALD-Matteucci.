export const DAY_MS = 86_400_000;

export function toMillis(ts) {
  if (!ts) return 0;
  if (typeof ts === 'number') return Number.isFinite(ts) ? ts : 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000 + Math.floor((ts.nanoseconds || 0) / 1e6);
  return 0;
}

export function isScaduto(ms, now = Date.now()) {
  return Boolean(ms && ms - now <= 0);
}

export function tempoRimanente(ms, now = Date.now()) {
  if (!ms) return 'N/D';
  const diff = ms - now;
  if (diff <= 0) {
    const abs = Math.abs(diff);
    const g = Math.floor(abs / DAY_MS);
    const h = Math.floor((abs % DAY_MS) / 3_600_000);
    const m = Math.floor((abs % 3_600_000) / 60_000);
    if (g === 0 && h === 0 && m === 0) return '-0g 0h 1m';
    return `-${g}g ${h}h ${m}m`;
  }
  const g = Math.floor(diff / DAY_MS);
  const h = Math.floor((diff % DAY_MS) / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  return `${g}g ${h}h ${m}m`;
}

export function formatShortDate(ts) {
  const ms = toMillis(ts);
  if (!ms) return 'Adesso';
  return new Intl.DateTimeFormat('it-IT', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date(ms));
}

export function formatDateTime(ts) {
  const ms = toMillis(ts);
  if (!ms) return '';
  return new Intl.DateTimeFormat('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}

export function computeBookStats(bookId, reviews, fallbackBook = null) {
  const matching = reviews.filter((r) => r.libroId === bookId && Number(r.voto) >= 1 && Number(r.voto) <= 5);
  if (matching.length === 0) {
    return {
      average: Number(fallbackBook?.rating_media) || 0,
      count: Number(fallbackBook?.numero_recensioni) || 0,
      distribution: [0, 0, 0, 0, 0],
    };
  }
  const distribution = [0, 0, 0, 0, 0];
  let sum = 0;
  for (const r of matching) {
    const v = Math.min(5, Math.max(1, Math.round(Number(r.voto))));
    sum += v;
    distribution[5 - v] += 1;
  }
  return {
    average: Math.round((sum / matching.length) * 10) / 10,
    count: matching.length,
    distribution,
  };
}

export function resolveUser(uid, fallbackName, fallbackAvatar, fallbackBadge, usersMap) {
  const live = uid ? usersMap.get(uid) : null;
  return {
    nome: live?.nome || fallbackName || 'Utente',
    avatar: live?.avatar ?? fallbackAvatar ?? null,
    badge: live?.badge !== undefined ? live.badge : fallbackBadge || '',
    ruolo: live?.ruolo || 'utente',
  };
}

export function getInitials(name) {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const AVATAR_TONES = [
  { bg: '#E0E7FF', fg: '#3730A3' },
  { bg: '#D1FAE5', fg: '#065F46' },
  { bg: '#FFE4E6', fg: '#9F1239' },
  { bg: '#FEF3C7', fg: '#92400E' },
  { bg: '#EDE9FE', fg: '#5B21B6' },
];

export function getAvatarTone(seed) {
  const str = String(seed || 'x');
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) | 0;
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

const BOOK_SPINE_THEMES = [
  { bg: '#3730A3', accent: '#FBBF24', text: '#F8FAFC' },
  { bg: '#0F766E', accent: '#FDE68A', text: '#F8FAFC' },
  { bg: '#9F1239', accent: '#FCD34D', text: '#FFF1F2' },
  { bg: '#1D4ED8', accent: '#93C5FD', text: '#EFF6FF' },
  { bg: '#92400E', accent: '#FDE68A', text: '#FFFBEB' },
  { bg: '#5B21B6', accent: '#DDD6FE', text: '#F5F3FF' },
];

export function getBookSpineTheme(title) {
  const str = String(title || 'Libro');
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = (hash * 37 + str.charCodeAt(i)) | 0;
  return BOOK_SPINE_THEMES[Math.abs(hash) % BOOK_SPINE_THEMES.length];
}

export async function compressImage(file, maxWidth = 300, maxHeight = 400, quality = 0.5, isSquare = false) {
  if (!file) return null;
  if (file.type?.startsWith('video/')) {
    throw new Error('I video sono troppo pesanti per il database. Seleziona una foto.');
  }
  const isImageLike = file.type?.startsWith('image/') || /\.(png|jpe?g|webp|gif|heic|heif|avif)$/i.test(file.name || '');
  if (!isImageLike) return null;

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('decode-failed'));
      image.src = objectUrl;
    });

    const canvas = document.createElement('canvas');
    let w = img.naturalWidth || img.width;
    let h = img.naturalHeight || img.height;

    if (isSquare) {
      const minSize = Math.min(w, h);
      const target = Math.min(minSize, maxWidth);
      canvas.width = target;
      canvas.height = target;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, (w - minSize) / 2, (h - minSize) / 2, minSize, minSize, 0, 0, target, target);
    } else {
      if (w > h) {
        if (w > maxWidth) {
          h = Math.round(h * (maxWidth / w));
          w = maxWidth;
        }
      } else if (h > maxHeight) {
        w = Math.round(w * (maxHeight / h));
        h = maxHeight;
      }
      canvas.width = Math.max(1, w);
      canvas.height = Math.max(1, h);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    }
    return canvas.toDataURL('image/webp', quality);
  } catch (err) {
    if (/\.(heic|heif)$/i.test(file.name || '')) {
      throw new Error('Formato HEIC non supportato dal browser. Esporta o seleziona la foto come JPG/PNG.');
    }
    throw new Error('Impossibile elaborare l’immagine selezionata.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function validateRegistrationInput(nome, email) {
  const cleanEmail = (email || '').trim();
  const cleanNome = (nome || '').trim();
  const emailRegex = /^[a-zA-Z0-9._%+-]{3,}@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!emailRegex.test(cleanEmail)) {
    throw new Error("Devi inserire un'email reale e valida.");
  }
  const fakeDomains = ['temp-mail.org', '10minutemail.com', 'guerrillamail.com', 'mailinator.com', 'yopmail.com'];
  const domain = cleanEmail.split('@')[1]?.toLowerCase();
  if (fakeDomains.includes(domain)) {
    throw new Error('Non puoi usare email temporanee o usa e getta.');
  }
  const bannedWords = ['sborra', 'cazzo', 'merda', 'puttana', 'troia', 'fake', 'admin', 'root'];
  if (bannedWords.some((w) => cleanEmail.toLowerCase().includes(w))) {
    throw new Error('Email non consentita dalle regole di sicurezza.');
  }
  if (!cleanNome) {
    throw new Error('Inserisci il tuo nome e cognome.');
  }
}

export function cleanBookDescription(rawHtml, maxChars = 640) {
  if (!rawHtml) return '';
  let text = String(rawHtml)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&ndash;|&mdash;/gi, '–')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  if (text.length <= maxChars) return text;
  const slice = text.slice(0, maxChars);
  const lastPeriod = Math.max(slice.lastIndexOf('. '), slice.lastIndexOf('! '), slice.lastIndexOf('? '));
  if (lastPeriod > maxChars * 0.55) {
    return slice.slice(0, lastPeriod + 1).trim();
  }
  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > 0 ? slice.slice(0, lastSpace) : slice).trim()}...`;
}

export async function searchOpenLibrary(queryStr, signal) {
  const q = (queryStr || '').trim();
  if (q.length < 2) return [];
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=6&fields=key,title,author_name,first_publish_year,cover_i`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('Ricerca OpenLibrary non disponibile.');
  const data = await res.json();
  return (data.docs || []).map((doc) => ({
    key: `ol-${doc.key}`,
    title: doc.title || '',
    author: Array.isArray(doc.author_name) ? doc.author_name.slice(0, 2).join(', ') : '',
    year: doc.first_publish_year ? String(doc.first_publish_year) : '',
    coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg` : '',
    synopsis: '',
    genre: '',
    source: 'Open Library',
  }));
}

function scoreItalianMatch(item, qLower) {
  const t = (item.title || '').toLowerCase();
  let score = 0;
  if (t === qLower) score += 100;
  else if (t.startsWith(qLower)) score += 60;
  else if (t.includes(qLower)) score += 35;
  if (item.coverUrl) score += 15;
  if (item.synopsis && item.synopsis.length > 60) score += 20;
  return score;
}

export async function searchItalianBooks(queryStr, signal) {
  const q = (queryStr || '').trim();
  if (q.length < 2) return [];
  const qLower = q.toLowerCase();

  let appleResults = [];
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&country=it&entity=ebook&limit=10`;
    const res = await fetch(url, { signal });
    if (res.ok) {
      const data = await res.json();
      appleResults = (data.results || []).map((r) => ({
        key: `ab-${r.trackId}`,
        title: (r.trackName || '').replace(/\s*\(ed\.?\s*italiana\)\s*/i, '').trim(),
        author: r.artistName || '',
        year: r.releaseDate ? String(r.releaseDate).slice(0, 4) : '',
        coverUrl: r.artworkUrl100 ? r.artworkUrl100.replace('100x100bb', '600x600bb') : '',
        synopsis: cleanBookDescription(r.description || ''),
        genre: Array.isArray(r.genres) ? r.genres[0] || '' : '',
        source: 'Apple Books IT',
      }));
    }
  } catch (err) {
    if (err.name === 'AbortError') throw err;
  }

  let combined = [...appleResults];
  if (combined.length < 4) {
    try {
      const ol = await searchOpenLibrary(q, signal);
      const existingTitles = new Set(combined.map((x) => x.title.toLowerCase()));
      for (const item of ol) {
        if (!existingTitles.has(item.title.toLowerCase())) {
          combined.push(item);
        }
      }
    } catch (err) {
      if (err.name === 'AbortError') throw err;
    }
  }

  return combined
    .sort((a, b) => scoreItalianMatch(b, qLower) - scoreItalianMatch(a, qLower))
    .slice(0, 8);
}

export async function fetchItalianSynopsis(title, author = '', signal) {
  const cleanTitle = (title || '').trim();
  const cleanAuthor = (author || '').trim();
  if (!cleanTitle) throw new Error('Inserisci prima il titolo del libro.');

  const term = `${cleanTitle} ${cleanAuthor}`.trim();
  // 1. Apple Books Italia (sinossi editoriali reali in italiano)
  try {
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=it&entity=ebook&limit=6`,
      { signal }
    );
    if (res.ok) {
      const data = await res.json();
      const qLower = cleanTitle.toLowerCase();
      const sorted = (data.results || [])
        .map((r) => ({
          title: (r.trackName || '').trim(),
          author: r.artistName || '',
          year: r.releaseDate ? String(r.releaseDate).slice(0, 4) : '',
          coverUrl: r.artworkUrl100 ? r.artworkUrl100.replace('100x100bb', '600x600bb') : '',
          synopsis: cleanBookDescription(r.description || ''),
        }))
        .sort((a, b) => scoreItalianMatch(b, qLower) - scoreItalianMatch(a, qLower));

      const best = sorted.find((x) => x.synopsis && x.synopsis.length >= 60);
      if (best) return best;
    }
  } catch (err) {
    if (err.name === 'AbortError') throw err;
  }

  // 2. Fallback Wikipedia Italia
  try {
    const wpUrl = `https://it.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      `${cleanTitle} ${cleanAuthor || 'romanzo libro'}`
    )}&srlimit=3&format=json&origin=*`;
    const wpRes = await fetch(wpUrl, { signal });
    if (wpRes.ok) {
      const wpData = await wpRes.json();
      const hit = wpData?.query?.search?.[0];
      if (hit?.title) {
        const sumRes = await fetch(
          `https://it.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(hit.title)}`,
          { signal }
        );
        if (sumRes.ok) {
          const sumData = await sumRes.json();
          const extract = cleanBookDescription(sumData?.extract || '');
          if (extract.length >= 50) {
            return {
              title: cleanTitle,
              author: cleanAuthor,
              year: '',
              coverUrl: sumData?.thumbnail?.source || '',
              synopsis: extract,
            };
          }
        }
      }
    }
  } catch (err) {
    if (err.name === 'AbortError') throw err;
  }

  return null;
}
