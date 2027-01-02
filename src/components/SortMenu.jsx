import React, { useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { ArrowUpDown, Check, ChevronDown } from 'lucide-react';

/** Menu "Ordina": al posto di quello del browser, uguale su ogni telefono. */
export function SortMenu({ value, options, onChange }) {
  const id = useId();
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const listRef = useRef(null);
  const current = options.find((o) => o.id === value) || options[0];

  const close = (refocus) => {
    setOpen(false);
    if (refocus) buttonRef.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!open) return undefined;
    listRef.current?.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true });
    const onOutside = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('pointerdown', onOutside, true);
    return () => document.removeEventListener('pointerdown', onOutside, true);
  }, [open]);

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      close(true);
    }
    if (e.key === 'Tab') setOpen(false);
    const items = [...listRef.current.querySelectorAll('button')];
    const at = items.indexOf(document.activeElement);
    const next = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: items.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    items[(next + items.length) % items.length].focus();
  };

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        aria-label={`Ordina: ${current.label}`}
        className={`w-11 sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full sm:rounded-2xl sm:px-3.5 text-sm font-semibold shadow-[var(--shadow-card)] transition-colors btn-press ${
          open || value !== options[0].id
            ? 'bg-[var(--brand-soft)] text-[var(--brand-soft-text)]'
            : 'bg-[var(--bg-card-solid)] text-[var(--ink-secondary)]'
        }`}
      >
        <ArrowUpDown size={16} strokeWidth={1.9} aria-hidden="true" />
        <span className="hidden sm:inline whitespace-nowrap">{current.label}</span>
        <ChevronDown
          size={14}
          strokeWidth={2}
          aria-hidden="true"
          className={`hidden sm:block transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            ref={listRef}
            id={id}
            role="menu"
            aria-label="Ordina i libri"
            onKeyDown={onKeyDown}
            initial={{ opacity: 0, scale: reduce ? 1 : 0.94, y: reduce ? 0 : -6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: reduce ? 1 : 0.97 }}
            transition={{ duration: reduce ? 0 : 0.16, ease: [0.23, 1, 0.32, 1] }}
            className="sort-menu"
          >
            {options.map((o) => (
              <button
                key={o.id}
                type="button"
                role="menuitemradio"
                aria-checked={o.id === value}
                onClick={() => {
                  onChange(o.id);
                  close(true);
                }}
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold">{o.label}</span>
                  {o.hint && <span className="block text-caption text-[var(--ink-muted)]">{o.hint}</span>}
                </span>
                {o.id === value && (
                  <Check size={17} strokeWidth={2.4} aria-hidden="true" className="shrink-0 text-[var(--brand-soft-text)]" />
                )}
              </button>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
