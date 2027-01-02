import React, { memo, useEffect, useState } from 'react';

/* Copertina fallback tipografica, leggibile a ogni dimensione.
   La tipografia scala con la larghezza reale della cover (container
   query + unita' cqw in index.css): miniatura 40px -> iniziali grandi;
   59-76px -> solo titolo intero; sopra -> autore + titolo + editore.
   La dimensione del titolo tiene conto di lunghezza totale e della
   parola piu' lunga, cosi' "1984" resta intero e i titoli lunghi
   vanno a capo puliti (mai tagli a meta' parola). */


/* Palette fallback: identita' viola profondo / oro / carta, varia per
   genere (famiglia cromatica) e hash titolo+autore (variante). Niente
   piu' file di copertine marroni tutte uguali. */
const COVER_PALETTES = [
  { bg: '#2E1065', accent: '#FBBF24', text: '#F5F0FF' },
  { bg: '#4C1D95', accent: '#FDE68A', text: '#F5F3FF' },
  { bg: '#1E3A5F', accent: '#FBBF24', text: '#EFF6FF' },
  { bg: '#0F3D3E', accent: '#FDE68A', text: '#ECFDF5' },
  { bg: '#5B1220', accent: '#FCD34D', text: '#FFF1F2' },
  { bg: '#7C2D12', accent: '#FDE68A', text: '#FFF7ED' },
  { bg: '#F3E9D2', accent: '#92400E', text: '#3B2A12' },
  { bg: '#EDE4CF', accent: '#4C1D95', text: '#2E1065' },
  { bg: '#172554', accent: '#93C5FD', text: '#EFF6FF' },
  { bg: '#3B0764', accent: '#F0ABFC', text: '#FAF5FF' },
  { bg: '#134E4A', accent: '#FBBF24', text: '#F0FDF9' },
  { bg: '#701A2E', accent: '#FDE68A', text: '#FFF1F2' },
];
const GENRE_FAMILIES = [
  [/fantasy|magia|epico/i, [0, 1, 9]],
  [/fantascienza|sci-fi|distopia/i, [2, 8, 0]],
  [/giallo|thriller|noir|mistero|horror/i, [4, 2, 9]],
  [/romanz|amore|rosa/i, [11, 4, 6]],
  [/storia|storico|biograf/i, [6, 7, 5]],
  [/avventura|viaggio/i, [3, 10, 5]],
  [/poesia|classico|letteratura/i, [7, 6, 1]],
  [/ragazzi|young|fumett|manga/i, [1, 10, 8]],
];
export function coverTheme(title, author, genre) {
  const seed = `${title || ''}|${author || ''}`;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const h = Math.abs(hash);
  const family = GENRE_FAMILIES.find(([re]) => re.test(genre || ''));
  if (family) return COVER_PALETTES[family[1][h % family[1].length]];
  return COVER_PALETTES[h % COVER_PALETTES.length];
}

const TITLE_STOPWORDS = new Set([
  'il', 'lo', 'la', 'i', 'gli', 'le', 'un', 'uno', 'una', 'di', 'del',
  'della', 'dei', 'delle', 'e', 'a', 'da', 'in', 'con', 'su', 'per',
  'the', 'of', 'and', 'a', 'an',
]);

function coverInitials(title) {
  const words = String(title || '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  const significant = words.filter((w) => !TITLE_STOPWORDS.has(w.toLowerCase()));
  const picked = (significant.length ? significant : words).slice(0, 2);
  if (!picked.length) return '2A';
  // Titolo di una parola sola ("It", "1984", "Dune"): prime due lettere
  if (picked.length === 1) return picked[0].slice(0, 2).replace(/^./, (c) => c.toUpperCase());
  return picked.map((w) => w[0].toUpperCase()).join('');
}

/** Font-size titolo in cqw (1cqw = 1% larghezza cover). */
function coverTitleSizeCqw(title) {
  const clean = String(title || 'Senza titolo').trim();
  const len = clean.length;
  const longestWord = clean.split(/\s+/).reduce((m, w) => Math.max(m, w.length), 0);

  let size;
  if (len <= 5) size = 24; // es. "1984", "Dune", "It"
  else if (len <= 10) size = 19;
  else if (len <= 16) size = 16;
  else if (len <= 24) size = 13.5;
  else if (len <= 36) size = 11.5;
  else if (len <= 52) size = 10;
  else size = 8.8;

  // La parola piu' lunga deve stare nella riga (larghezza utile ~76%):
  // carattere display bold ~0.58em medio -> cap prudente.
  if (longestWord > 0) size = Math.min(size, 118 / longestWord);
  return `${Math.max(7.5, Math.round(size * 10) / 10)}cqw`;
}

export const BookCover = memo(function BookCover({
  src,
  title,
  author,
  genre = '',
  className = '',
  eager = false,
  compact = false,
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const theme = coverTheme(title, author, genre);
  const hasValidImg = Boolean(src && src.trim().length > 4 && !failed);
  const cleanTitle = (title || '').trim() || 'Senza titolo';
  const cleanAuthor = (author || '').trim();

  if (hasValidImg) {
    return (
      <div
        className={`book-cover relative overflow-hidden bg-[var(--bg-subtle)] img-outline book-spine-effect book-pages-edge book-cover-frame ${className}`}
      >
        <img
          src={src}
          alt={cleanAuthor ? `Copertina di ${cleanTitle} di ${cleanAuthor}` : `Copertina di ${cleanTitle}`}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
          className="absolute inset-0 block w-full h-full object-cover"
        />
        <span aria-hidden="true" className="book-cover-sheen" />
      </div>
    );
  }

  return (
    <div
      role="img"
      aria-label={cleanAuthor ? `Copertina di ${cleanTitle} di ${cleanAuthor}` : `Copertina di ${cleanTitle}`}
      title={cleanAuthor ? `${cleanTitle} — ${cleanAuthor}` : cleanTitle}
      style={{
        backgroundColor: theme.bg,
        backgroundImage:
          'linear-gradient(155deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 42%, rgba(0,0,0,0.22) 100%)',
        color: theme.text,
        '--cover-title-size': coverTitleSizeCqw(cleanTitle),
      }}
      className={`book-cover book-cover-fallback relative overflow-hidden img-outline book-spine-effect book-pages-edge book-cover-frame flex flex-col select-none ${className}`}
    >
      <span aria-hidden="true" className="book-cover-inner-frame" style={{ borderColor: `${theme.accent}59` }} />
      <div aria-hidden="true" className="book-cover-body relative flex flex-1 min-h-0 flex-col">
        {/* Autore in alto, come sulle copertine vere */}
        {cleanAuthor && !compact ? (
          <p className="book-cover-author text-clamp-2">{cleanAuthor}</p>
        ) : (
          <span
            style={{ backgroundColor: theme.accent }}
            className="book-cover-rule opacity-90"
          />
        )}

        {/* Titolo centrale; in miniatura (<58px) sostituito dalle iniziali */}
        <div className="my-auto py-[6%]">
          <p className="book-cover-title font-display font-bold text-clamp-6">
            {cleanTitle}
          </p>
          <p className="book-cover-initials font-display font-bold text-center">
            {coverInitials(cleanTitle)}
          </p>
          <span
            style={{ backgroundColor: theme.accent }}
            className="book-cover-rule block mt-[7%] opacity-90"
          />
        </div>

        <div className="flex items-center justify-between gap-1">
          <span className="book-cover-publisher">2ALD</span>
          <span
            style={{ backgroundColor: theme.accent }}
            className="book-cover-publisher-dot block w-[7%] min-w-[4px] max-w-[7px] aspect-square rounded-full opacity-90"
          />
        </div>
      </div>
      <span aria-hidden="true" className="book-cover-sheen" />
    </div>
  );
});

export function BookAuraStage({
  src,
  title,
  author,
  genre = '',
  eager = false,
  intensity = 'card',
  className = '',
  coverClassName = 'w-24 sm:w-32 aspect-[2/3] rounded-xl',
  cover = null,
  children,
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const theme = coverTheme(title, author, genre);
  const hasValidImg = Boolean(src && src.trim().length > 4 && !failed);
  const isHero = intensity === 'hero';

  return (
    <div className={`book-aura-stage flex items-center justify-center ${className}`}>
      {hasValidImg ? (
        <>
          <img
            src={src}
            alt=""
            aria-hidden="true"
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            onError={() => setFailed(true)}
            className={`book-aura-blur absolute inset-0 w-full h-full object-cover pointer-events-none select-none ${
              isHero ? 'opacity-72' : 'opacity-65'
            }`}
          />
          {/* Focused color-bleed halo directly behind the book cover */}
          <img
            src={src}
            alt=""
            aria-hidden="true"
            loading={eager ? 'eager' : 'lazy'}
            decoding="async"
            className={`book-aura-halo absolute inset-0 m-auto w-[68%] h-[78%] rounded-full object-cover pointer-events-none select-none ${
              isHero ? 'opacity-65' : 'opacity-50'
            }`}
          />
        </>
      ) : (
        <div
          aria-hidden="true"
          style={{
            background: `radial-gradient(circle at 50% 42%, ${theme.bg}85 0%, ${theme.accent}48 48%, transparent 82%)`,
          }}
          className="book-aura-blur absolute inset-0 pointer-events-none"
        />
      )}

      {/* Smooth feather melt into the card surface */}
      <div
        aria-hidden="true"
        style={{
          backgroundImage: isHero
            ? 'linear-gradient(to bottom, transparent 10%, var(--aura-fade-mid) 56%, var(--bg-card-solid) 100%)'
            : 'linear-gradient(to bottom, transparent 16%, var(--aura-fade-mid) 62%, var(--aura-fade-end) 100%)',
        }}
        className="absolute inset-0 pointer-events-none"
      />

      <div className="relative z-10 book-aura-object">
        {cover || (
          <BookCover
            src={src}
            title={title}
            author={author}
            genre={genre}
            eager={eager}
            className={coverClassName}
          />
        )}
      </div>

      {children}
    </div>
  );
}
