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
  const distribution = [0, 0, 0, 0, 0]; // index 0 -> 5 stars ... index 4 -> 1 star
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
  { bg: '#E3ECF5', fg: '#133B5C' },
  { bg: '#E3F1EA', fg: '#145A3E' },
  { bg: '#F4E8E6', fg: '#7A271E' },
  { bg: '#ECE9F4', fg: '#3E2E73' },
  { bg: '#F4EFE1', fg: '#6B4E12' },
];

export function getAvatarTone(seed) {
  const str = String(seed || 'x');
  let hash = 0;
  for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) | 0;
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

const BOOK_SPINE_THEMES = [
  { bg: '#133B5C', accent: '#D9A441', text: '#F6F7F5' },
  { bg: '#23473B', accent: '#E2B66D', text: '#F5F6F2' },
  { bg: '#5E2730', accent: '#E5C384', text: '#FAF7F4' },
  { bg: '#2E3440', accent: '#88C0D0', text: '#ECEFF4' },
  { bg: '#4E3829', accent: '#DFB775', text: '#FAF6F0' },
  { bg: '#383054', accent: '#D7B96B', text: '#F6F5FA' },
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

export async function searchOpenLibrary(queryStr, signal) {
  const q = (queryStr || '').trim();
  if (q.length < 2) return [];
  const url = `https://openlibrary.org/search.json?q=${encodeURIComponent(q)}&limit=6&fields=key,title,author_name,first_publish_year,cover_i`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error('Servizio ricerca libri temporaneamente non disponibile.');
  const data = await res.json();
  return (data.docs || []).map((doc) => ({
    key: doc.key,
    title: doc.title || '',
    author: Array.isArray(doc.author_name) ? doc.author_name.slice(0, 2).join(', ') : '',
    year: doc.first_publish_year ? String(doc.first_publish_year) : '',
    coverUrl: doc.cover_i ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg` : '',
  }));
}
