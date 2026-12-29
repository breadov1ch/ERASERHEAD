import React, { useState } from 'react';
import { MinusIcon, PlusIcon } from '@heroicons/react/24/outline';
import { authFetch } from '../../../authFetch';
import { triggerToast } from '../../../components/ToastNotification';

/** Остаток одного размера: ±1 кнопками или любое число вручную. Сохраняется сразу. */
export default function StockStepper({ productId, size, quantity, onChange }) {
  const [draft, setDraft] = useState(null); // не null — число сейчас печатают
  const [busy, setBusy] = useState(false);

  const change = async (delta) => {
    if (!delta) return;
    setBusy(true);
    try {
      const res = await authFetch(`/Product/adjust_stock/${productId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ size, delta })
      });
      if (!res.ok) throw new Error();
      onChange(productId, size, (await res.json()).quantity);
    } catch {
      triggerToast('Остаток не сохранился. Попробуйте ещё раз');
    } finally {
      setBusy(false);
    }
  };

  const commit = () => {
    const next = parseInt(draft, 10);
    setDraft(null);
    if (Number.isInteger(next) && next >= 0) change(next - quantity);
  };

  const step = 'flex h-8 w-8 items-center justify-center cursor-pointer text-zinc-400 hover:text-white disabled:opacity-30 disabled:cursor-default !rounded-none';

  return (
    <span className={`inline-flex items-center overflow-hidden rounded-lg ${quantity > 0 ? 'bg-zinc-800' : 'bg-red-500/20'} ${busy ? 'opacity-60' : ''}`}>
      <span className={`pl-2.5 text-xs font-semibold ${quantity > 0 ? 'text-zinc-400' : 'text-red-300'}`}>{size}</span>
      <button type="button" className={step} disabled={busy || quantity <= 0} onClick={() => change(-1)} aria-label={`Размер ${size}: минус один`}>
        <MinusIcon className="w-3.5 h-3.5" />
      </button>
      <input
        inputMode="numeric"
        aria-label={`Остаток, размер ${size}`}
        disabled={busy}
        value={draft ?? quantity}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, 4))}
        onBlur={() => draft !== null && commit()}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') setDraft(null);
        }}
        className="w-9 !rounded-none bg-transparent text-center text-sm font-bold tabular-nums text-white outline-none focus:bg-zinc-950"
      />
      <button type="button" className={step} disabled={busy} onClick={() => change(1)} aria-label={`Размер ${size}: плюс один`}>
        <PlusIcon className="w-3.5 h-3.5" />
      </button>
    </span>
  );
}
