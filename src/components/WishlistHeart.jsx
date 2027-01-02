import React, { useState } from 'react';
import { Heart } from 'lucide-react';
import { useReducedMotion } from 'motion/react';
import { coverNear, flyToBackpack } from '../lib/coverFlight';

const SPARKS = [0, 60, 120, 180, 240, 300].map((deg) => {
  const rad = (deg * Math.PI) / 180;
  return {
    deg,
    style: {
      '--dx': `${(Math.cos(rad) * 20).toFixed(1)}px`,
      '--dy': `${(Math.sin(rad) * 20).toFixed(1)}px`,
      backgroundColor: deg % 120 === 0 ? '#FBBF24' : '#E11D48',
    },
  };
});

/* Cuore con scintille quando si salva: solo CSS (transform/opacity). */
export function WishlistHeart({ saved, onToggle, className = '', iconSize = 13 }) {
  const reduce = useReducedMotion();
  const [burst, setBurst] = useState(0);
  return (
    <button
      type="button"
      aria-label={saved ? 'Rimuovi da Da leggere' : 'Salva in Da leggere'}
      aria-pressed={saved}
      onClick={(e) => {
        e.stopPropagation();
        if (!saved && !reduce) setBurst((b) => b + 1);
        if (!saved) flyToBackpack(coverNear(e.currentTarget));
        onToggle();
      }}
      className={`tap-heart ${className}`}
    >
      <span className={`inline-flex ${saved ? 'heart-beat' : ''}`}>
        <Heart size={iconSize} strokeWidth={2} className={saved ? 'fill-current' : ''} />
      </span>
      {burst > 0 &&
        SPARKS.map(({ deg, style }) => (
          <span
            key={`${burst}-${deg}`}
            aria-hidden="true"
            className="heart-particle"
            style={style}
            onAnimationEnd={deg === 0 ? () => setBurst(0) : undefined}
          />
        ))}
    </button>
  );
}
