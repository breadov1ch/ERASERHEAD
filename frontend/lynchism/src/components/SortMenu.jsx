import React, { useEffect, useRef, useState } from 'react';
import { ArrowsUpDownIcon, CheckIcon } from '@heroicons/react/24/outline';

export default function SortMenu({ options, value, onChange, label }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (e.key === 'Escape' || (e.type === 'pointerdown' && !ref.current.contains(e.target))) setOpen(false);
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative hidden sm:block">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={label}
        className="inline-flex items-center gap-2 rounded-full border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-800 hover:border-stone-500 cursor-pointer btn-press"
      >
        <ArrowsUpDownIcon className="w-4 h-4" />
        {options.find((o) => o.value === value)?.label}
      </button>
      {open && (
        <ul role="listbox" aria-label={label} className="absolute right-0 top-full mt-2 w-60 rounded-2xl border border-stone-200 bg-white p-1.5 shadow-2xl animate-fade-in z-40">
          {options.map((option) => (
            <li key={option.value}>
              <button
                type="button"
                role="option"
                aria-selected={option.value === value}
                onClick={() => { onChange(option.value); setOpen(false); }}
                className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm cursor-pointer hover:bg-stone-100 ${option.value === value ? 'font-bold text-stone-900' : 'text-stone-700'}`}
              >
                {option.label}
                {option.value === value && <CheckIcon className="w-4 h-4" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
