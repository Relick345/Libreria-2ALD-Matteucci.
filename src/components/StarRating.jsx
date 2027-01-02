import React, { useState } from 'react';
import { Star } from 'lucide-react';
import { motion } from 'motion/react';

export function StarDisplay({ rating = 0, count = null, size = 'sm' }) {
  const numeric = Number(rating) || 0;
  const rounded = Math.round(numeric);
  const iconSize = size === 'lg' ? 18 : size === 'md' ? 15 : size === 'xs' ? 11 : 13;
  const textCls = size === 'xs' ? 'text-caption' : 'text-xs';

  if (numeric <= 0) {
    return (
      <span className={`inline-flex items-center gap-1 ${textCls} font-medium text-[var(--ink-muted)]`}>
        <Star size={iconSize} strokeWidth={1.75} className="opacity-45" />
        <span>Nessun voto</span>
      </span>
    );
  }

  return (
    <div className={`inline-flex items-center ${size === 'xs' ? 'gap-1' : 'gap-1.5'}`}>
      <div role="img" className="inline-flex items-center gap-0.5" aria-label={`Valutazione ${numeric.toLocaleString('it-IT')} su 5`}>
        {[1, 2, 3, 4, 5].map((i) => (
          <motion.span
            key={`${rounded}-${i}`}
            initial={{ scale: 0.3, opacity: 0, rotate: -24 }}
            whileInView={{ scale: 1, opacity: 1, rotate: 0 }}
            viewport={{ once: true, margin: '-20px' }}
            transition={{ type: 'spring', stiffness: 520, damping: 20, delay: i * 0.045 }}
            className="inline-flex"
          >
            <Star
              size={iconSize}
              strokeWidth={1.75}
              className={i <= rounded ? 'text-[#D97706] fill-[#F59E0B]' : 'text-[var(--ink-muted)] opacity-35'}
            />
          </motion.span>
        ))}
      </div>
      <span className={`${textCls} font-semibold text-[var(--ink-primary)] tabular-nums`}>
        {new Intl.NumberFormat('it-IT',{minimumFractionDigits:1,maximumFractionDigits:1}).format(numeric)}
      </span>
      {count !== null && (
        <span className={`${textCls} text-[var(--ink-muted)] tabular-nums`}>({count})</span>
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
          <motion.button
            key={star}
            whileTap={{ scale: 0.82 }}
            type="button"
            role="radio"
            aria-checked={value === star}
            aria-label={`${star} ${star === 1 ? 'stella' : 'stelle'}`}
            onMouseEnter={() => setHovered(star)}
            onMouseLeave={() => setHovered(0)}
            onClick={() => onChange(star)}
            className="w-11 h-11 flex items-center justify-center rounded-xl btn-press focus-visible:outline-2"
          >
            <motion.span
              animate={filled ? { scale: [1, 1.32, 1], rotate: [0, -10, 0] } : { scale: 1, rotate: 0 }}
              transition={{ duration: 0.32, delay: filled ? star * 0.04 : 0, ease: [0.23, 1, 0.32, 1] }}
              className="inline-flex"
            >
              <Star
                size={28}
                strokeWidth={1.75}
                className={`transition-colors duration-150 ${
                  filled ? 'text-[#D97706] fill-[#F59E0B]' : 'text-[var(--ink-muted)] opacity-45'
                }`}
              />
            </motion.span>
          </motion.button>
        );
      })}
    </div>
  );
}
