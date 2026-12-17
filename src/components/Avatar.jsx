import React, { useEffect, useState } from 'react';
import { getAvatarTone, getInitials } from '../lib/utils';

export function Avatar({ src, name = 'Utente', size = 'md', className = '' }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const sizeMap = {
    '2xs': 'w-4 h-4 text-[8px]',
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-7 h-7 text-[11px]',
    md: 'w-9 h-9 text-xs',
    lg: 'w-12 h-12 text-sm',
    xl: 'w-24 h-24 text-2xl',
  };

  const dims = sizeMap[size] || sizeMap.md;
  const tone = getAvatarTone(name);
  const showImage = src && src.length > 10 && !failed;

  if (showImage) {
    return (
      <img
        src={src}
        alt={name}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${dims} rounded-full object-cover shrink-0 img-outline bg-[#ECEEEB] ${className}`}
      />
    );
  }

  return (
    <div
      aria-label={name}
      style={{ backgroundColor: tone.bg, color: tone.fg }}
      className={`${dims} rounded-full shrink-0 flex items-center justify-center font-bold tracking-tight img-outline select-none ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
