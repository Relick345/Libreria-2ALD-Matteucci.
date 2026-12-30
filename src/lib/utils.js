export const DAY_MS = 86_400_000;

/** Coda di un libro ordinata per data di iscrizione (poi id, per stabilita'). */
export function sortedWaitlistForBook(waitlist, libroId) {
  return (Array.isArray(waitlist) ? waitlist : [])
    .filter((w) => w.tipo === 'coda' && w.libroId === libroId)
    .sort((a, b) => toMillis(a.data) - toMillis(b.data) || String(a.id).localeCompare(String(b.id)));
}

/** Posizione 1-based dell'utente in coda per il libro, o null se non in coda. */
export function waitlistPosition(waitlist, libroId, uid) {
  if (!uid) return null;
  const idx = sortedWaitlistForBook(waitlist, libroId).findIndex((w) => w.richiedente_uid === uid);
  return idx === -1 ? null : idx + 1;
}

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

const MAX_RAW_IMAGE_BYTES = 20 * 1024 * 1024;

function encodeCanvasSafe(canvas, quality) {
  const webp = canvas.toDataURL('image/webp', quality);
  if (webp.startsWith('data:image/webp')) return webp;
  return canvas.toDataURL('image/jpeg', quality);
}

export async function compressImage(
  file,
  maxWidth = 300,
  maxHeight = 400,
  quality = 0.55,
  isSquare = false,
  maxBytes = 42_000
) {
  if (!file) return null;
  if (file.type?.startsWith('video/')) {
    throw new Error('I video sono troppo pesanti per il database. Seleziona una foto.');
  }
  if (file.size > MAX_RAW_IMAGE_BYTES) {
    throw new Error('Immagine troppo grande (massimo 20 MB). Scegli un file più leggero.');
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
      canvas.width = Math.max(1, target);
      canvas.height = Math.max(1, target);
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

    let q = quality;
    let dataUrl = encodeCanvasSafe(canvas, q);
    while (dataUrl.length > maxBytes && q > 0.28) {
      q = Math.max(0.28, Math.round((q - 0.08) * 100) / 100);
      dataUrl = encodeCanvasSafe(canvas, q);
    }

    if (dataUrl.length > maxBytes) {
      const smaller = document.createElement('canvas');
      smaller.width = Math.max(1, Math.round(canvas.width * 0.8));
      smaller.height = Math.max(1, Math.round(canvas.height * 0.8));
      smaller.getContext('2d').drawImage(canvas, 0, 0, smaller.width, smaller.height);
      dataUrl = encodeCanvasSafe(smaller, 0.45);
    }

    return dataUrl;
  } catch (err) {
    if (/\.(heic|heif)$/i.test(file.name || '')) {
      throw new Error('Formato HEIC non supportato dal browser. Esporta o seleziona la foto come JPG/PNG.');
    }
    throw new Error('Impossibile elaborare l’immagine selezionata.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

const STRICT_EMAIL_REGEX = /^[a-zA-Z0-9._%+-]{2,}@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)*\.[a-zA-Z]{2,}$/;

const COMMON_DOMAIN_TYPOS = {
  'gmial.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gmal.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.con': 'gmail.com',
  'gmail.it': 'gmail.com',
  'hotmial.com': 'hotmail.com',
  'hotmal.com': 'hotmail.com',
  'outlok.com': 'outlook.com',
  'outlook.con': 'outlook.com',
  'iclod.com': 'icloud.com',
  'icloud.con': 'icloud.com',
  'yaho.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'libero.cm': 'libero.it',
  'virgilo.it': 'virgilio.it',
  'tiscal.it': 'tiscali.it',
};

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  'temp-mail.org',
  'tempmail.com',
  '10minutemail.com',
  '10minutemail.net',
  'guerrillamail.com',
  'guerrillamail.org',
  'guerrillamailblock.com',
  'sharklasers.com',
  'grr.la',
  'pokemail.net',
  'mailinator.com',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
  'dispostable.com',
  'maildrop.cc',
  'trashmail.com',
  'throwawaymail.com',
  'getnada.com',
  'nada.email',
  'mohmal.com',
  'fakemail.net',
  'mailnesia.com',
  'mintemail.com',
  'emailondeck.com',
  'burnermail.io',
  'mailcatch.com',
  'tempail.com',
  'tempr.email',
  'temp-mail.io',
  'tmpmail.org',
  'tmpmail.net',
  'inboxkitten.com',
  'harakirimail.com',
  'mytemp.email',
  'dropmail.me',
  'crazymailing.com',
  'emailfake.com',
  'generator.email',
  'mailpoof.com',
  'moakt.com',
  'spamgourmet.com',
  'mail7.io',
  'mail.tm',
  'spambog.com',
]);

export function validateEmailAddress(email) {
  const cleanEmail = (email || '').trim();
  if (!cleanEmail || /\s/.test(cleanEmail) || cleanEmail.includes('..') || !STRICT_EMAIL_REGEX.test(cleanEmail)) {
    throw new Error("Inserisci un'email reale e valida (es. nome@gmail.com).");
  }
  const [localPart, rawDomain] = cleanEmail.split('@');
  const domain = (rawDomain || '').toLowerCase();
  if (!localPart || localPart.startsWith('.') || localPart.endsWith('.')) {
    throw new Error("Il formato dell'email non è valido.");
  }

  const suggested = COMMON_DOMAIN_TYPOS[domain];
  if (suggested) {
    throw new Error(`Controlla il dominio email: forse intendevi ${suggested}?`);
  }

  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    throw new Error('Non puoi usare email temporanee o usa e getta.');
  }

  const bannedWords = ['sborra', 'cazzo', 'merda', 'puttana', 'troia', 'fake', 'admin', 'root'];
  if (bannedWords.some((w) => cleanEmail.toLowerCase().includes(w))) {
    throw new Error('Email non consentita dalle regole di sicurezza.');
  }
  return { cleanEmail, domain };
}

export async function verifyEmailRealDomain(email) {
  const { cleanEmail, domain } = validateEmailAddress(email);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const res = await fetch(
      `https://dns.google/resolve?name=${encodeURIComponent(domain)}&type=MX`,
      { signal: controller.signal }
    );
    if (!res.ok) return cleanEmail;
    const data = await res.json();
    if (data?.Status === 3) {
      throw new Error("Il dominio di questa email non esiste. Inserisci un'email reale.");
    }
    if (data?.Status === 0) {
      const mxRecords = (data.Answer || []).filter((a) => a.type === 15);
      if (mxRecords.length === 0) {
        throw new Error('Questo dominio non riceve email valide. Controlla di averla scritta bene.');
      }
    }
  } catch (err) {
    if (err.message?.includes('dominio')) throw err;
    // Fail open only if DNS lookup times out or network is blocked/offline
  } finally {
    clearTimeout(timer);
  }
  return cleanEmail;
}

export function validateRegistrationInput(nome, email) {
  validateEmailAddress(email);
  const cleanNome = (nome || '').trim();
  if (!cleanNome || cleanNome.length < 2) {
    throw new Error('Inserisci il tuo nome e cognome.');
  }
}

function decodeHtmlEntities(str) {
  return String(str)
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&ndash;|&mdash;/gi, '–')
    .replace(/&hellip;/gi, '...')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const cp = parseInt(hex, 16);
      if (cp === 0xa0) return ' ';
      if (cp === 0x2018 || cp === 0x2019) return "'";
      if (cp === 0x201c || cp === 0x201d) return '"';
      if (cp === 0x2013 || cp === 0x2014) return '–';
      return cp >= 32 && cp <= 0x10ffff ? String.fromCodePoint(cp) : ' ';
    })
    .replace(/&#([0-9]+);/g, (_, dec) => {
      const cp = parseInt(dec, 10);
      if (cp === 160) return ' ';
      if (cp === 8216 || cp === 8217) return "'";
      if (cp === 8220 || cp === 8221) return '"';
      if (cp === 8211 || cp === 8212) return '–';
      return cp >= 32 && cp <= 0x10ffff ? String.fromCodePoint(cp) : ' ';
    });
}

export function cleanBookDescription(rawHtml, maxChars = 640) {
  if (!rawHtml) return '';
  let text = decodeHtmlEntities(
    String(rawHtml)
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\u00a0/g, ' ')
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

const IT_STOPWORDS = new Set([
  'il', 'gli', 'di', 'dei', 'degli', 'delle', 'della', 'dello', 'nel', 'nella', 'nello',
  'nei', 'negli', 'nelle', 'dal', 'dalla', 'dallo', 'dai', 'dagli', 'dalle', 'sul', 'sulla',
  'sullo', 'sui', 'sugli', 'sulle', 'allo', 'alle', 'agli', 'col', 'coi', 'che', 'è', 'non',
  'più', 'piu', 'perché', 'perche', 'però', 'anche', 'quando', 'dove', 'mentre', 'dopo',
  'prima', 'tutto', 'tutti', 'tutte', 'essere', 'stato', 'stata', 'stati', 'state', 'sono',
  'siamo', 'hanno', 'aveva', 'avevano', 'questo', 'questa', 'questi', 'queste', 'quello',
  'quella', 'quelli', 'quelle', 'proprio', 'propria', 'molto', 'molti', 'molte', 'sempre',
  'così', 'senza', 'attraverso', 'racconta', 'romanzo', 'storia', 'vicenda', 'autore',
  'pagine', 'edizione', 'lettori', 'lettore', 'scritto', 'pubblicato', 'libro', 'tra', 'fra',
  'fino', 'verso', 'ogni', 'loro', 'suo', 'sua', 'suoi', 'sue', 'può', 'puo', 'fatto',
  'cui', 'quale', 'quali', 'ed', 'ovvero', 'infatti', 'inoltre', 'oppure', 'quindi',
  'allora', 'ormai', 'soltanto', 'ancora', 'subito', 'contro', 'grazie', 'giorno', 'anni',
]);

const ES_STOPWORDS = new Set([
  'el', 'los', 'las', 'del', 'y', 'pero', 'porque', 'para', 'por', 'desde', 'hasta', 'sobre',
  'hacia', 'según', 'segun', 'sin', 'también', 'tambien', 'más', 'mas', 'muy', 'todos',
  'todas', 'esta', 'este', 'estos', 'estas', 'ese', 'esa', 'esos', 'esas', 'aquel', 'aquella',
  'nuestro', 'nuestra', 'donde', 'cuando', 'quien', 'cuyo', 'cuya', 'sus', 'unos', 'unas',
  'algo', 'nada', 'nadie', 'alguien', 'nunca', 'ahora', 'después', 'despues', 'antes',
  'mientras', 'aunque', 'sino', 'novela', 'historia', 'autor', 'lectores', 'páginas',
  'paginas', 'edición', 'edicion', 'bienvenido', 'bienvenidos', 'continúan', 'continuan',
  'fue', 'fueron', 'había', 'habia', 'tiene', 'tienen', 'puede', 'pueden', 'hacer', 'hecho',
  'estar', 'está', 'estan', 'están', 'es', 'son',
]);

const EN_STOPWORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'they', 'have', 'has', 'had', 'was',
  'were', 'been', 'being', 'which', 'their', 'there', 'when', 'where', 'what', 'who', 'into',
  'about', 'through', 'story', 'novel', 'author', 'book', 'edition', 'classic', 'readers',
  'published', 'written', 'between', 'against', 'during', 'would', 'could', 'should', 'his',
  'her', 'its', 'are', 'you',
]);

const FR_STOPWORDS = new Set([
  'les', 'des', 'une', 'dans', 'pour', 'avec', 'sur', 'par', 'pas', 'plus', 'mais', 'qui',
  'ce', 'cet', 'cette', 'ces', 'est', 'sont', 'été', 'avait', 'nous', 'vous', 'ils', 'elles',
  'leur', 'leurs', 'histoire', 'auteur', 'livre', 'édition', 'lecteurs', 'travers', 'après',
  'avant', 'toujours', 'jamais', 'aussi', 'très', 'aux', 'du',
]);

const DE_STOPWORDS = new Set([
  'der', 'die', 'das', 'und', 'für', 'mit', 'von', 'aus', 'bei', 'auf', 'dem', 'den', 'ein',
  'eine', 'einer', 'eines', 'einem', 'einen', 'ist', 'sind', 'war', 'waren', 'hat', 'haben',
  'wird', 'werden', 'nicht', 'auch', 'noch', 'nach', 'über', 'unter', 'durch', 'zwischen',
  'geschichte', 'buch', 'ausgabe', 'leser', 'als', 'sich',
]);

const PT_STOPWORDS = new Set([
  'os', 'as', 'dos', 'uma', 'uns', 'umas', 'não', 'nao', 'com', 'mais', 'muito', 'também',
  'tambem', 'após', 'apos', 'seu', 'sua', 'seus', 'suas', 'história', 'livro', 'edição',
  'edicao', 'leitores', 'escrito', 'publicado', 'pelo', 'pela', 'pelos', 'pelas', 'você',
]);

export function isLikelyItalianText(text) {
  if (!text) return false;
  const str = String(text).trim();
  if (str.length < 35) return false;
  if (/[¿¡]/.test(str)) return false;

  const rawWords = str.match(/[\p{L}]+/gu) || [];
  if (rawWords.length < 6) return false;

  let itScore = 0;
  let esScore = 0;
  let enScore = 0;
  let frScore = 0;
  let deScore = 0;
  let ptScore = 0;
  let esAccentCount = 0;

  for (const raw of rawWords) {
    const w = raw.toLowerCase();
    if (IT_STOPWORDS.has(w)) itScore += 1;
    if (ES_STOPWORDS.has(w)) esScore += 1;
    if (EN_STOPWORDS.has(w)) enScore += 1;
    if (FR_STOPWORDS.has(w)) frScore += 1;
    if (DE_STOPWORDS.has(w)) deScore += 1;
    if (PT_STOPWORDS.has(w)) ptScore += 1;

    // Count Spanish acute/tilde chars only on non-proper-noun words (so "García Márquez" or "Zafón" doesn't penalize Italian text)
    if (!/^\p{Lu}/u.test(raw) || /ñ/i.test(raw)) {
      const m = raw.match(/[áíúñ]/gi);
      if (m) esAccentCount += m.length;
    }
  }

  const elisionMatches = str.match(/\b(?:dell|nell|all|dall|sull|quest|un)['’]/gi) || [];
  itScore += Math.min(6, elisionMatches.length * 1.5);

  const graveMatches = str.match(/[àèìòù]/gi) || [];
  itScore += Math.min(4, graveMatches.length * 0.75);

  esScore += Math.min(8, esAccentCount * 1.5);

  const deCharMatches = str.match(/[äöüß]/gi) || [];
  deScore += Math.min(6, deCharMatches.length * 1.5);

  const frCharMatches = str.match(/[êîôûœç]/gi) || [];
  frScore += Math.min(5, frCharMatches.length * 1);

  const ptCharMatches = str.match(/[ãõ]/gi) || [];
  ptScore += Math.min(6, ptCharMatches.length * 2);

  const maxOther = Math.max(esScore, enScore, frScore, deScore, ptScore);
  return itScore >= 3 && itScore > maxOther * 1.4 && (esScore < 2 || itScore >= esScore * 1.9);
}

/** Normalizza per confronti/ricerche: minuscolo, senza accenti ne' punteggiatura. */
export function normalizeText(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function hasTitleOverlap(candidateTitle, queryTitle) {
  const cand = normalizeText(candidateTitle);
  const query = normalizeText(queryTitle);
  if (!cand || !query) return false;
  if (cand.includes(query) || query.includes(cand)) return true;

  const queryTokens = query.split(' ').filter(Boolean);
  const significant = queryTokens.filter((t) => t.length >= 3);
  const checkTokens = significant.length > 0 ? significant : queryTokens;
  if (checkTokens.length === 0) return false;

  const candSet = new Set(cand.split(' '));
  let hits = 0;
  for (const t of checkTokens) {
    if (candSet.has(t)) hits += 1;
  }
  return hits >= Math.max(1, Math.ceil(checkTokens.length / 2));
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
  if (item.synopsis && item.synopsis.length > 60) score += 50;
  return score;
}

const FOREIGN_EDITION_TITLE_RE =
  /[¿¡]|\b(?:spanish|english|french|german)\s+edition\b|\bedici[oó]n\b|\bédition\b|\bausgabe\b/i;

export async function searchItalianBooks(queryStr, signal) {
  const q = (queryStr || '').trim();
  if (q.length < 2) return [];
  const qLower = q.toLowerCase();

  let appleResults = [];
  try {
    const url = `https://itunes.apple.com/search?term=${encodeURIComponent(
      q
    )}&country=it&lang=it_it&entity=ebook&limit=25`;
    const res = await fetch(url, { signal });
    if (res.ok) {
      const data = await res.json();
      appleResults = (data.results || [])
        .map((r) => {
          const cleanTitle = (r.trackName || '').replace(/\s*\(ed\.?\s*italiana\)\s*/i, '').trim();
          const rawSynopsis = cleanBookDescription(r.description || '');
          const italianSynopsis = isLikelyItalianText(rawSynopsis) ? rawSynopsis : '';
          const isForeignEdition =
            (rawSynopsis.length >= 40 && !italianSynopsis) ||
            FOREIGN_EDITION_TITLE_RE.test(r.trackName || '');

          return {
            key: `ab-${r.trackId}`,
            title: cleanTitle,
            author: r.artistName || '',
            year: r.releaseDate ? String(r.releaseDate).slice(0, 4) : '',
            coverUrl: r.artworkUrl100 ? r.artworkUrl100.replace('100x100bb', '600x600bb') : '',
            synopsis: italianSynopsis,
            genre: Array.isArray(r.genres) ? r.genres[0] || '' : '',
            source: 'Apple Books IT',
            _isForeign: isForeignEdition,
          };
        })
        .filter((item) => !item._isForeign)
        .map(({ _isForeign, ...rest }) => rest);
    }
  } catch (err) {
    if (err.name === 'AbortError') throw err;
  }

  const deduped = new Map();
  for (const item of appleResults) {
    const dedupKey = `${normalizeText(item.title)}|${normalizeText(item.author)}`;
    const prev = deduped.get(dedupKey);
    if (!prev || (!prev.synopsis && item.synopsis) || (!prev.coverUrl && item.coverUrl)) {
      deduped.set(dedupKey, item);
    }
  }

  const combined = Array.from(deduped.values());
  if (combined.length < 4) {
    try {
      const ol = await searchOpenLibrary(q, signal);
      const existingTitles = new Set(combined.map((x) => normalizeText(x.title)));
      for (const item of ol) {
        if (!existingTitles.has(normalizeText(item.title))) {
          combined.push({ ...item, synopsis: '' });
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

async function searchAppleItalianSynopsis(term, cleanTitle, signal) {
  const res = await fetch(
    `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=it&lang=it_it&entity=ebook&limit=25`,
    { signal }
  );
  if (!res.ok) return null;
  const data = await res.json();
  const qLower = cleanTitle.toLowerCase();

  const candidates = (data.results || [])
    .map((r) => {
      const rawTitle = (r.trackName || '').replace(/\s*\(ed\.?\s*italiana\)\s*/i, '').trim();
      const rawSynopsis = cleanBookDescription(r.description || '');
      return {
        title: rawTitle,
        author: r.artistName || '',
        year: r.releaseDate ? String(r.releaseDate).slice(0, 4) : '',
        coverUrl: r.artworkUrl100 ? r.artworkUrl100.replace('100x100bb', '600x600bb') : '',
        synopsis: rawSynopsis,
      };
    })
    .filter(
      (item) =>
        hasTitleOverlap(item.title, cleanTitle) &&
        item.synopsis.length >= 60 &&
        isLikelyItalianText(item.synopsis)
    )
    .sort((a, b) => scoreItalianMatch(b, qLower) - scoreItalianMatch(a, qLower));

  return candidates[0] || null;
}

const WIKI_BOOK_CUE_RE = /(romanzo|libro|racconto|fiaba|saggio|fumetto|manga)/i;
const WIKI_EXTRACT_BOOK_RE = /\b(romanzo|libro|racconto|opera letteraria|pubblicato|scritto da)\b/i;
const WIKI_NON_BOOK_RE = /(film|serie televisiva|disambigua|balletto|videogioco|album|singolo|personaggio)/i;

export async function fetchItalianSynopsis(title, author = '', signal) {
  const cleanTitle = (title || '').trim();
  const cleanAuthor = (author || '').trim();
  if (!cleanTitle) throw new Error('Inserisci prima il titolo del libro.');

  const fullTerm = `${cleanTitle} ${cleanAuthor}`.trim();
  // 1. Apple Books Italia (sinossi editoriali verificate in italiano)
  try {
    const best = await searchAppleItalianSynopsis(fullTerm, cleanTitle, signal);
    if (best) return best;
    if (cleanAuthor) {
      const titleOnlyBest = await searchAppleItalianSynopsis(cleanTitle, cleanTitle, signal);
      if (titleOnlyBest) return titleOnlyBest;
    }
  } catch (err) {
    if (err.name === 'AbortError') throw err;
  }

  // 2. Fallback Wikipedia Italia (singola richiesta con ranking per pagine di libri)
  try {
    const wpUrl = `https://it.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
      `${cleanTitle} ${cleanAuthor || 'romanzo'}`
    )}&gsrlimit=6&prop=extracts|pageimages&exintro=1&explaintext=1&exchars=650&piprop=thumbnail&pithumbsize=400&format=json&origin=*`;
    const wpRes = await fetch(wpUrl, { signal });
    if (wpRes.ok) {
      const wpData = await wpRes.json();
      const pages = Object.values(wpData?.query?.pages || {});
      const normAuthor = normalizeText(cleanAuthor);
      const normQueryTitle = normalizeText(cleanTitle);

      const ranked = pages
        .map((page) => {
          const pageTitle = page.title || '';
          const normPageTitle = normalizeText(pageTitle);
          const extract = cleanBookDescription(page.extract || '');
          const overlapsTitle = hasTitleOverlap(pageTitle, cleanTitle);
          const mentionsTitle = normQueryTitle && normalizeText(extract).includes(normQueryTitle);

          let score = 0;
          if (normPageTitle === normQueryTitle) score += 120;
          else if (overlapsTitle) score += 60;
          if (WIKI_BOOK_CUE_RE.test(pageTitle)) score += 45;
          if (WIKI_EXTRACT_BOOK_RE.test(extract)) score += 25;
          if (WIKI_NON_BOOK_RE.test(pageTitle)) score -= 110;
          if (normAuthor && normPageTitle === normAuthor && !overlapsTitle) score -= 120;

          return { page, extract, overlapsTitle, mentionsTitle, score };
        })
        .filter(
          (c) =>
            c.extract.length >= 50 &&
            isLikelyItalianText(c.extract) &&
            (c.overlapsTitle || c.mentionsTitle)
        )
        .sort((a, b) => b.score - a.score);

      const top = ranked[0];
      if (top) {
        return {
          title: cleanTitle,
          author: cleanAuthor,
          year: '',
          coverUrl: top.page?.thumbnail?.source || '',
          synopsis: top.extract,
        };
      }
    }
  } catch (err) {
    if (err.name === 'AbortError') throw err;
  }

  return null;
}
