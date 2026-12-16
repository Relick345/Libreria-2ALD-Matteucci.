import React, { useState } from 'react';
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
  const theme = getBookSpineTheme(title);
  const hasValidImg = Boolean(src && src.trim().length > 4 && !failed);

  if (hasValidImg) {
    return (
      <div
        className={`relative overflow-hidden bg-[var(--bg-subtle)] img-outline book-spine-effect ${className}`}
      >
        <img
          src={src}
          alt={title ? `Copertina di ${title}` : 'Copertina libro'}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      style={{ backgroundColor: theme.bg, color: theme.text }}
      className={`relative overflow-hidden img-outline book-spine-effect flex flex-col justify-between select-none ${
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
    </div>
  );
}

export function BookAuraStage({
  src,
  title,
  author,
  eager = false,
  className = '',
  coverClassName = 'w-24 sm:w-32 aspect-[2/3] rounded-xl',
  children,
}) {
  const [failed, setFailed] = useState(false);
  const theme = getBookSpineTheme(title);
  const hasValidImg = Boolean(src && src.trim().length > 4 && !failed);

  return (
    <div className={`book-aura-stage flex items-center justify-center ${className}`}>
      {hasValidImg ? (
        <img
          src={src}
          alt=""
          aria-hidden="true"
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          onError={() => setFailed(true)}
          className="book-aura-blur absolute inset-0 w-full h-full object-cover opacity-55 pointer-events-none select-none"
        />
      ) : (
        <div
          aria-hidden="true"
          style={{
            background: `radial-gradient(circle at 50% 42%, ${theme.bg}75 0%, ${theme.accent}40 48%, transparent 80%)`,
          }}
          className="book-aura-blur absolute inset-0 pointer-events-none"
        />
      )}

      {/* Adaptive fade matching current Light/Dark surface */}
      <div
        aria-hidden="true"
        style={{
          backgroundImage: 'linear-gradient(to bottom, transparent 20%, var(--aura-fade) 100%)',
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
