import React, { useState } from 'react';
import { authFetch } from '../../../authFetch';
import { triggerToast } from '../../../components/ToastNotification';
import { btn, input } from './ui';

// Номер посылки, оформленной вручную: заграница, Укрпошта, Meest
export default function TrackingForm({ orderId, onSaved }) {
  const [number, setNumber] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await authFetch(`/Order/tracking/${orderId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackingNumber: number })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return window.alert(data.message || 'Не удалось сохранить трек-номер');
      triggerToast(`Заказ #${orderId}: трек-номер сохранён`);
      onSaved(data);
    } catch {
      window.alert('Нет связи с сервером');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-wrap gap-2">
      <input
        value={number}
        onChange={(e) => setNumber(e.target.value)}
        placeholder="Трек-номер"
        aria-label={`Трек-номер заказа ${orderId}`}
        required
        minLength={6}
        maxLength={40}
        className={`${input} !w-52`}
      />
      <button type="submit" disabled={busy} className={btn.primary}>{busy ? 'Сохраняем...' : 'Отправлен'}</button>
    </form>
  );
}
