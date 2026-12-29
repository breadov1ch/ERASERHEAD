import React, { useState } from 'react';
import { BellIcon, CheckIcon } from '@heroicons/react/24/outline';
import { useTranslation } from '../i18n';
import { API_URL } from '../config';
import { triggerToast } from './ToastNotification';

/** «Повідомити, коли з’явиться» для распроданных размеров. */
export default function NotifyStock({ productId, sizes }) {
  const { loc } = useTranslation();
  const [open, setOpen] = useState(false);
  const [size, setSize] = useState(sizes.length === 1 ? sizes[0] : '');
  const [email, setEmail] = useState('');
  const [state, setState] = useState('idle');

  if (!sizes.length) return null;

  const submit = async (e) => {
    e.preventDefault();
    if (!size) {
      triggerToast(loc("Оберіть розмір", "Choose a size", "Выберите размер"));
      return;
    }
    setState('sending');
    try {
      const res = await fetch(`${API_URL}/StockRequest`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId, size, email })
      });
      if (res.ok) {
        setState('done');
        return;
      }
    } catch {
      // сообщение ниже
    }
    setState('idle');
    triggerToast(loc("Не вдалося зберегти. Спробуйте пізніше", "Could not save. Try again later", "Не удалось сохранить. Попробуйте позже"));
  };

  if (state === 'done') {
    return (
      <p className="mt-3 flex items-center gap-2 rounded-2xl bg-stone-100 p-3 text-sm text-stone-800">
        <CheckIcon className="w-5 h-5 shrink-0 text-emerald-700" />
        {loc(`Напишемо на ${email}, коли розмір ${size} з’явиться`, `We will email ${email} when size ${size} is back`, `Напишем на ${email}, когда размер ${size} появится`)}
      </p>
    );
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-stone-800 underline underline-offset-4 cursor-pointer">
        <BellIcon className="w-4 h-4" />
        {loc("Немає вашого розміру? Повідомити, коли з’явиться", "Your size is sold out? Notify me", "Нет вашего размера? Сообщить, когда появится")}
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="mt-3 space-y-3 rounded-2xl bg-stone-100 p-4 animate-fade-in">
      <div className="flex flex-wrap gap-2">
        {sizes.map((s) => (
          <button key={s} type="button" aria-pressed={size === s} onClick={() => setSize(s)} className={`min-w-12 rounded-full border px-3 py-1.5 text-xs font-bold cursor-pointer ${size === s ? 'bg-stone-900 text-white border-stone-900' : 'border-stone-300 text-stone-700'}`}>
            {s}
          </button>
        ))}
      </div>
      <div className="flex flex-col sm:flex-row gap-2">
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="email@example.com" aria-label="Email" className="flex-1 min-w-0 rounded-full border border-stone-300 bg-white px-4 py-3 text-sm text-stone-900" />
        <button type="submit" disabled={state === 'sending'} className="rounded-full bg-stone-900 text-white px-6 py-3 text-sm font-bold disabled:opacity-50 cursor-pointer btn-press">
          {loc("Повідомити", "Notify me", "Сообщить")}
        </button>
      </div>
      <p className="text-xs text-stone-500">{loc("Один лист, коли розмір з’явиться. Без розсилок.", "One email when it is back. No newsletters.", "Одно письмо, когда размер появится. Без рассылок.")}</p>
    </form>
  );
}
