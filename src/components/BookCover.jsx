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
        className={`relative overflow-hidden bg-[#ECEEEB] img-outline book-spine-effect ${className}`}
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
      {/* Subtle spine accent bar */}
      <div
        style={{ backgroundColor: theme.accent }}
        className="w-6 h-0.5 rounded-full opacity-90"
      />
      <div className="my-auto py-2">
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
