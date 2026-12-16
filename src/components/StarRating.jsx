import React, { useState } from 'react';
import { Star } from 'lucide-react';

export function StarDisplay({ rating = 0, count = null, size = 'sm' }) {
  const numeric = Number(rating) || 0;
  const rounded = Math.round(numeric);
  const iconSize = size === 'lg' ? 18 : size === 'md' ? 15 : 13;

  if (numeric <= 0) {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#7C8590]">
        <Star size={iconSize} strokeWidth={1.75} className="text-[#CBD2D9]" />
        <span>Nessun voto</span>
      </span>
    );
  }

  return (
    <div className="inline-flex items-center gap-1.5">
      <div className="inline-flex items-center gap-0.5" aria-label={`Valutazione ${numeric} su 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Star
            key={i}
            size={iconSize}
            strokeWidth={1.75}
            className={i <= rounded ? 'text-[#D98218] fill-[#D98218]' : 'text-[#D3D8DE]'}
          />
        ))}
      </div>
      <span className="text-xs font-semibold text-[#14191F] tabular-nums">
        {numeric.toFixed(1)}
      </span>
      {count !== null && (
        <span className="text-xs text-[#7C8590] tabular-nums">({count})</span>
      )}
    </div>
  );
}

export function StarPicker({ value, onChange }) {
  const [hovered, setHovered] = useState(0);
  const active = hovered || value;

  return (
    <div className="flex items-center justify-center gap-1" role="radiogroup" aria-label="Valutazione in stelle">
      {[1, 2, 3, 4, 5].map((star) => {
        const filled = star <= active;
        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} ${star === 1 ? 'stella' : 'stelle'}`}
            onMouseEnter={() => setHovered(star)}
            onMouseLeave={() => setHovered(0)}
            onClick={() => onChange(star)}
            className="w-11 h-11 flex items-center justify-center rounded-xl btn-press focus-visible:outline-2"
          >
            <Star
              size={28}
              strokeWidth={1.75}
              className={`transition-colors duration-150 ${
                filled ? 'text-[#D98218] fill-[#D98218]' : 'text-[#C6CDD4]'
              }`}
            />
          </button>
        );
      })}
    </div>
  );
}
