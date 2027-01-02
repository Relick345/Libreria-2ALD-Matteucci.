import React, { useEffect, useState } from 'react';
import { isImageUrl, getAvatarTone, getInitials } from '../lib/utils';

export function Avatar({ src, name = 'Utente', size = 'md', className = '' }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const sizeMap = {
    '2xs': 'w-4 h-4 text-micro',
    xs: 'w-6 h-6 text-micro',
    sm: 'w-7 h-7 text-caption',
    md: 'w-9 h-9 text-xs',
    header: 'w-[34px] h-[34px] text-caption',
    lg: 'w-12 h-12 text-sm',
    xl: 'w-24 h-24 text-2xl',
  };

  const dims = sizeMap[size] || sizeMap.md;
  const tone = getAvatarTone(name);
  const showImage = !failed && isImageUrl(src);

  if (showImage) {
    return (
      <img
        src={src}
        alt={name}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${dims} aspect-square flex-none rounded-full object-cover img-outline bg-[#ECEEEB] ${className}`}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={name}
      style={{ backgroundColor: tone.bg, color: tone.fg }}
      className={`${dims} aspect-square flex-none rounded-full flex items-center justify-center font-bold leading-none tracking-tight img-outline select-none overflow-hidden ${className}`}
    >
      {getInitials(name)}
    </div>
  );
}
