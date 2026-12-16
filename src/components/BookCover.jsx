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
        className={`relative overflow-hidden bg-[#ECE6DC] img-outline book-spine-effect ${className}`}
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
          className={`font-serif-book font-semibold leading-snug tracking-tight line-clamp-4 ${
            compact ? 'text-[11px]' : 'text-sm sm:text-base'
          }`}
        >
          {title || 'Senza titolo'}
        </p>
        {author && !compact && (
          <p className="mt-1.5 text-[11px] font-medium opacity-75 line-clamp-1">
            {author}
          </p>
        )}
      </div>
      <div className="flex items-center justify-between text-[9px] font-semibold uppercase tracking-wider opacity-60">
        <span>2ALD</span>
        <span
          style={{ backgroundColor: theme.accent }}
          className="w-1.5 h-1.5 rounded-full"
        />
      </div>
    </div>
  );
}

/**
 * Palcoscenico copertina con alone sfocato colorato attorno al libro.
 * Irradia i colori reali della copertina (o del tema editoriale) con effetto profondità.
 */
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
            background: `radial-gradient(circle at 50% 42%, ${theme.bg}60 0%, ${theme.accent}35 45%, transparent 78%)`,
          }}
          className="book-aura-blur absolute inset-0 pointer-events-none"
        />
      )}

      {/* Soft warm wash blending into the card surface */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-white/10 via-transparent to-white/75 pointer-events-none"
      />

      {/* Floating 3D-feel book */}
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
