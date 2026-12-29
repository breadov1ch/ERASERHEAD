import React, { useCallback, useEffect, useState } from 'react';
import { authFetch } from '../../../authFetch';
import { triggerToast } from '../../../components/ToastNotification';
import { btn, card, input, money, Empty, Loading, Title } from './ui';

const EMPTY = { code: '', discountType: 'percent', discountValue: 10, minOrderSum: '', daysValid: 30, maxUsages: '' };

export default function PromosTab() {
  const [promos, setPromos] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await authFetch('/PromoCode/all');
      if (!res.ok) throw new Error();
      setPromos(await res.json());
    } catch {
      setError('Не удалось загрузить промокоды');
      setPromos([]);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const field = (key) => ({ value: form[key], onChange: (e) => setForm({ ...form, [key]: e.target.value }), className: input });
  const percent = form.discountType === 'percent';

  const create = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const value = Number(form.discountValue) || 0;
      const res = await authFetch('/PromoCode/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: form.code.trim().toUpperCase(),
          discountPercent: percent ? value : 0,
          discountAmount: percent ? 0 : value,
          minOrderSum: Number(form.minOrderSum) || 0,
          daysValid: form.daysValid ? Number(form.daysValid) : null,
          maxUsages: form.maxUsages ? Number(form.maxUsages) : null
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message);
      triggerToast(`Промокод ${data.code} создан`);
      setForm(EMPTY);
      load();
    } catch (err) {
      setError(err.message || 'Не удалось создать промокод');
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (id) => {
    const res = await authFetch(`/PromoCode/toggle/${id}`, { method: 'PUT' });
    if (!res.ok) return triggerToast('Не удалось изменить промокод');
    load();
  };

  const remove = async (promo) => {
    if (!window.confirm(`Удалить промокод ${promo.code}?`)) return;
    const res = await authFetch(`/PromoCode/delete/${promo.id}`, { method: 'DELETE' });
    if (!res.ok) return triggerToast('Не удалось удалить промокод');
    load();
  };

  return (
    <>
      <Title hint="Покупатель вводит код при оформлении заказа">Промокоды</Title>

      <form onSubmit={create} className={`${card} mb-6 grid gap-4 p-5 sm:grid-cols-2 lg:grid-cols-3`}>
        <label><span className="mb-1.5 block text-sm font-medium text-zinc-300">Код</span><input required placeholder="SALE10" {...field('code')} className={`${input} uppercase`} /></label>
        <label><span className="mb-1.5 block text-sm font-medium text-zinc-300">Тип скидки</span>
          <select {...field('discountType')}><option value="percent">Проценты</option><option value="amount">Сумма в гривнах</option></select>
        </label>
        <label><span className="mb-1.5 block text-sm font-medium text-zinc-300">{percent ? 'Скидка, %' : 'Скидка, ₴'}</span><input type="number" required min="1" max={percent ? 100 : 99999} {...field('discountValue')} /></label>
        <label><span className="mb-1.5 block text-sm font-medium text-zinc-300">Минимальный заказ, ₴</span><input type="number" min="0" placeholder="без ограничения" {...field('minOrderSum')} /></label>
        <label><span className="mb-1.5 block text-sm font-medium text-zinc-300">Действует дней</span><input type="number" min="1" placeholder="бессрочно" {...field('daysValid')} /></label>
        <label><span className="mb-1.5 block text-sm font-medium text-zinc-300">Сколько раз можно применить</span><input type="number" min="1" placeholder="без ограничения" {...field('maxUsages')} /></label>
        <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className={btn.primary}>{saving ? 'Создаём...' : 'Создать промокод'}</button>
          {error && <p className="text-sm text-red-400">{error}</p>}
        </div>
      </form>

      {!promos ? <Loading /> : promos.length === 0 ? <Empty title="Промокодов пока нет" /> : (
        <ul className="space-y-2">
          {promos.map((p) => {
            const expired = p.expiryDate && new Date(p.expiryDate) < new Date();
            return (
              <li key={p.id} className={`${card} flex flex-wrap items-center gap-x-5 gap-y-2 p-4 text-sm`}>
                <span className="rounded-lg bg-zinc-950 px-3 py-1.5 font-mono font-bold text-white">{p.code}</span>
                <span className="text-lg font-extrabold text-emerald-400">{p.discountPercent > 0 ? `−${p.discountPercent}%` : `−${money(p.discountAmount)}`}</span>
                <span className="text-zinc-400">
                  {p.minOrderSum > 0 ? `от ${money(p.minOrderSum)} · ` : ''}
                  применён {p.usageCount}{p.maxUsages ? ` из ${p.maxUsages}` : ''} раз ·{' '}
                  {p.expiryDate ? `${expired ? 'истёк' : 'до'} ${new Date(p.expiryDate).toLocaleDateString('ru-RU')}` : 'бессрочно'}
                </span>
                <span className="ml-auto flex gap-2">
                  <button type="button" onClick={() => toggle(p.id)} disabled={expired} className={btn.secondary}>
                    {expired ? 'Истёк' : p.isActive ? 'Выключить' : 'Включить'}
                  </button>
                  <button type="button" onClick={() => remove(p)} className={btn.danger}>Удалить</button>
                </span>
                {!p.isActive && !expired && <span className="w-full text-amber-300">Сейчас выключен</span>}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
