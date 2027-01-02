import React, { useEffect, useState } from 'react';
import { Camera, X } from 'lucide-react';

/** Foto da fotocamera o galleria: un pulsante vero, con anteprima e rimozione. */
export function PhotoPicker({ file, onPick, label = 'Scatta o scegli una foto' }) {
  const [preview, setPreview] = useState('');

  useEffect(() => {
    if (!file) {
      setPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className="flex items-center gap-2">
      {preview && <img src={preview} alt="Foto scelta" className="w-12 h-12 rounded-xl object-cover shrink-0" />}
      <label className="photo-pick flex-1 min-w-0 min-h-[48px] px-3 rounded-xl bg-[var(--bg-card-solid)] text-[var(--ink-primary)] shadow-[var(--shadow-card)] inline-flex items-center justify-center gap-2 text-sm font-semibold cursor-pointer btn-press">
        <Camera size={18} strokeWidth={1.9} aria-hidden="true" />
        {file ? 'Cambia foto' : label}
        <input
          type="file"
          accept="image/*"
          onChange={(e) => {
            const picked = e.target.files?.[0];
            e.target.value = ''; // riscegliere la stessa foto deve funzionare
            if (picked) onPick(picked);
          }}
          className="sr-only"
        />
      </label>
      {file && (
        <button
          type="button"
          onClick={() => onPick(null)}
          aria-label="Togli la foto"
          className="w-12 h-12 shrink-0 rounded-xl bg-[var(--danger-soft)] text-[var(--danger-text)] flex items-center justify-center btn-press"
        >
          <X size={18} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
