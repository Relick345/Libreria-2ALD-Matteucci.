import React, { useEffect, useState } from 'react';
import { getBookSpineTheme } from '../lib/utils';

export function BookCover({
  src,
  title,
  author,
  className = '',
  eager = false,
  compact = false,
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const theme = getBookSpineTheme(title);
  const hasValidImg = Boolean(src && src.trim().length > 4 && !failed);

  if (hasValidImg) {
    return (
      <div
        className={`relative overflow-hidden bg-[var(--bg-subtle)] img-outline book-spine-effect book-pages-edge book-cover-frame ${className}`}
      >
        <img
          src={src}
          alt={title ? `Copertina di ${title}` : 'Copertina libro'}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
        <span aria-hidden="true" className="book-cover-sheen" />
      </div>
    );
  }

  return (
    <div
      style={{ backgroundColor: theme.bg, color: theme.text }}
      className={`relative overflow-hidden img-outline book-spine-effect book-pages-edge book-cover-frame flex flex-col justify-between select-none ${
        compact ? 'p-2.5' : 'p-4'
      } ${className}`}
    >
      <div
        style={{ backgroundColor: theme.accent }}
        className="w-6 h-0.5 rounded-full opacity-90"
      />
      <div className="my-auto py-1.5">
        <p
          className={`font-display font-bold leading-snug tracking-tight line-clamp-4 ${
            compact ? 'text-[11px]' : 'text-sm sm:text-base'
          }`}
        >
          {title || 'Senza titolo'}
        </p>
        {author && !compact && (
          <p className="mt-1.5 text-[11px] font-medium opacity-80 line-clamp-1">
            {author}
          </p>
        )}
      </div>
      <div className="flex items-center justify-between text-[9px] font-semibold uppercase tracking-wider opacity-65">
        <span>2ALD</span>
        <span
          style={{ backgroundColor: theme.accent }}
          className="w-1.5 h-1.5 rounded-full"
        />
      </div>
      <span aria-hidden="true" className="book-cover-sheen" />
    </div>
  );
}

export function BookAuraStage({
  src,
  title,
  author,
  eager = false,
  intensity = 'card',
  className = '',
  coverClassName = 'w-24 sm:w-32 aspect-[2/3] rounded-xl',
  children,
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const theme = getBookSpineTheme(title);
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
        <BookCover
          src={src}
          title={title}
          author={author}
          eager={eager}
          className={coverClassName}
        />
      </div>

      {children}
    </div>
  );
}
