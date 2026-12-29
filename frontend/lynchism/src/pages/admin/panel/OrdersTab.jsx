import React, { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';
import { authFetch } from '../../../authFetch';
import { triggerToast } from '../../../components/ToastNotification';
import CarrierLogo, { isNpNumber, usesNpWaybill } from '../../../components/CarrierLogo';
import TrackingForm from './TrackingForm';
import { btn, card, input, money, Chips, Empty, Loading, StatusBadge, STATUSES, Title } from './ui';

const FILTERS = [['ALL', 'Все'], ['Paid', 'Оплачены'], ['Prepaid_Deposit', 'С предоплатой'], ['Shipped', 'В отправке'], ['Completed', 'Выполнены'], ['Pending', 'Не оплачены'], ['Cancelled', 'Отменены']];

const PAYMENTS = { WayForPay: 'Картой онлайн', 'Cash on Delivery': 'При получении', PreOrder_Deposit: 'Предзаказ, 50%' };

export default function OrdersTab({ isAdmin, onChanged, refreshKey }) {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'ALL';
  const [query, setQuery] = useState(params.get('q') || '');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(null);

  const load = useCallback(async () => {
    try {
      const search = new URLSearchParams({ page, pageSize: 10 });
      if (status !== 'ALL') search.set('status', status);
      if (query.trim()) search.set('search', query.trim());
      const res = await authFetch(`/Order/getAllOrders?${search}`);
      // 404 — это «заказов нет», а не ошибка
      if (res.status === 404) setResult({ items: [], totalPages: 1 });
      else if (res.ok) setResult(await res.json());
      else throw new Error();
      setError('');
    } catch {
      setError('Не удалось загрузить заказы');
    }
  }, [page, status, query]);

  useEffect(() => {
    const timer = setTimeout(load, query ? 300 : 0);
    return () => clearTimeout(timer);
  }, [load, query, refreshKey]);

  // переход из быстрого поиска, когда вкладка заказов уже открыта
  useEffect(() => {
    const q = params.get('q');
    if (!q) return;
    setQuery(q);
    setPage(1);
  }, [params]);

  const changeStatus = async (order, next) => {
    if (next === 'Cancelled' && !window.confirm(`Отменить заказ #${order.id}?`)) return;
    const res = await authFetch(`/Admin/update-status?id=${order.id}&status=${next}`, { method: 'PUT' });
    if (!res.ok) return triggerToast('Не удалось изменить статус');
    triggerToast(`Заказ #${order.id}: ${STATUSES[next]?.[0] || next}`);
    load();
    onChanged();
  };

  const createTtn = async (order) => {
    setBusy(order.id);
    try {
      const res = await authFetch('/api/delivery/create-ttn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: order.id,
          recipientPhone: order.phone,
          weightGrams: order.totalWeight || 100,
          recipientCity: order.deliveryCity,
          recipientAddressOrBranch: order.deliveryBranch || order.streetAddress
        })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        triggerToast(`ТТН ${data.trackingNumber} создана`);
        load();
        onChanged();
      } else {
        window.alert(data.message || 'Не удалось создать ТТН');
      }
    } catch {
      window.alert('Нет связи с сервером');
    } finally {
      setBusy(null);
    }
  };

  const remove = async (order) => {
    if (!window.confirm(`Удалить заказ #${order.id} навсегда?`)) return;
    const res = await authFetch(`/Order/delete_order?orderId=${order.id}`, { method: 'DELETE' });
    if (!res.ok) return triggerToast('Не удалось удалить заказ');
    triggerToast(`Заказ #${order.id} удалён`);
    load();
    onChanged();
  };

  const copy = (text) => {
    navigator.clipboard.writeText(text);
    triggerToast('Скопировано');
  };

  const isAbroad = (order) => Boolean(order.country) && order.country !== 'Ukraine';

  // Всё, что нужно, чтобы подписать посылку или переслать в мессенджер
  const shippingText = (order) => [
    `Заказ #${order.id}`,
    [order.firstName, order.lastName].filter(Boolean).join(' '),
    order.phone,
    [order.carrier, order.deliveryCity, order.deliveryBranch || order.streetAddress].filter(Boolean).join(', '),
    isAbroad(order) && [order.zipCode, order.country].filter(Boolean).join(', '),
    ...order.items.map((i) => `• ${i.productName}, ${i.size}${i.color ? `, ${i.color}` : ''} × ${i.quantity}`)
  ].filter(Boolean).join('\n');

  // Главная кнопка показывает только следующий шаг по заказу
  const nextStep = (order) => {
    if (['Paid', 'Prepaid_Deposit', 'Processing'].includes(order.status)) {
      if (!order.trackingNumber && !usesNpWaybill(order)) {
        return <TrackingForm orderId={order.id} onSaved={() => { load(); onChanged(); }} />;
      }
      return order.trackingNumber
        ? <button type="button" className={btn.primary} onClick={() => changeStatus(order, 'Shipped')}>Передать в отправку</button>
        : <button type="button" className={btn.primary} disabled={busy === order.id} onClick={() => createTtn(order)}>{busy === order.id ? 'Создаём...' : 'Создать ТТН'}</button>;
    }
    if (order.status === 'Shipped') {
      return <button type="button" className={btn.primary} onClick={() => changeStatus(order, 'Completed')}>Получен клиентом</button>;
    }
    return null;
  };

  return (
    <>
      <Title hint="ТТН Новой Почты по Украине создаётся сама после оплаты, остальные номера вносятся вручную">Заказы</Title>

      <div className="mb-4 space-y-3">
        <label className="relative block max-w-md">
          <MagnifyingGlassIcon className="absolute left-3 top-3 w-4 h-4 text-zinc-500" />
          <input value={query} onChange={(e) => { setQuery(e.target.value); setPage(1); }}
            placeholder="Номер заказа, фамилия, телефон или ТТН" className={`${input} pl-9`} />
        </label>
        <Chips options={FILTERS} value={status}
          onChange={(key) => { setPage(1); setParams({ tab: 'orders', status: key }); }} />
      </div>

      {error && <p className="mb-3 text-sm text-red-400">{error}</p>}
      {!result ? <Loading /> : result.items.length === 0 ? (
        <Empty title="Заказов не найдено">Измените фильтр или поиск.</Empty>
      ) : (
        <ul className="space-y-3">
          {result.items.map((order) => (
            <li key={order.id} className={`${card} p-4 sm:p-5`}>
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-lg font-extrabold text-white">#{order.id}</span>
                <StatusBadge status={order.status} />
                <span className="text-sm text-zinc-500">{new Date(order.date).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</span>
                <span className="ml-auto text-right">
                  <span className="block text-lg font-extrabold text-white">{money(order.totalSum)}</span>
                  <span className="block text-xs text-zinc-500">{PAYMENTS[order.paymentMethod] || order.paymentMethod}</span>
                </span>
              </div>

              <div className="mt-4 grid gap-4 border-t border-zinc-800 pt-4 text-sm md:grid-cols-3">
                <div>
                  <p className="mb-1 text-xs font-semibold text-zinc-500">Покупатель</p>
                  <p className="font-semibold text-white">{[order.firstName, order.lastName].filter(Boolean).join(' ') || '—'}</p>
                  {order.phone && <a href={`tel:${order.phone}`} className="block text-zinc-300 underline">{order.phone}</a>}
                  {order.email && <a href={`mailto:${order.email}`} className="block break-all text-zinc-400 underline">{order.email}</a>}
                </div>
                <div>
                  <p className="mb-1 text-xs font-semibold text-zinc-500">Товары</p>
                  {order.items.map((item, i) => (
                    <p key={i} className="text-zinc-300">
                      {item.productName} <span className="text-zinc-500">· {item.size}{item.color ? `, ${item.color}` : ''} · {item.quantity} шт.</span>
                    </p>
                  ))}
                  {order.promoCode && <p className="text-emerald-400">Промокод {order.promoCode}: −{money(order.discountSum)}</p>}
                </div>
                <div>
                  <p className="mb-1 flex items-center gap-2 text-xs font-semibold text-zinc-500">
                    <CarrierLogo carrier={order.carrier} className="w-5 h-5" />
                    Доставка · {order.carrier}
                  </p>
                  {isAbroad(order) && (
                    <p className="mb-1 inline-block rounded-full bg-amber-500/20 px-2.5 py-1 text-xs font-semibold text-amber-300">
                      За границу: {order.country}
                    </p>
                  )}
                  <p className="text-zinc-300">{[order.deliveryCity, order.deliveryBranch || order.streetAddress, isAbroad(order) && order.zipCode].filter(Boolean).join(', ')}</p>
                  {order.trackingNumber && (
                    <p className="mt-1 flex flex-wrap items-center gap-2">
                      <span className="rounded-lg bg-zinc-950 px-2 py-1 font-mono text-white select-all">{order.trackingNumber}</span>
                      <button type="button" onClick={() => copy(order.trackingNumber)} className="text-zinc-400 underline cursor-pointer">копировать</button>
                      {isNpNumber(order.trackingNumber) && (
                        <a href={`https://novaposhta.ua/tracking/${order.trackingNumber.trim()}`} target="_blank" rel="noreferrer" className="text-zinc-400 underline">где посылка</a>
                      )}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {nextStep(order)}
                <Link to={`/admin/order/${order.id}`} className={btn.secondary}>Подробнее</Link>
                <button type="button" onClick={() => copy(shippingText(order))} className={btn.secondary}>Скопировать для отправки</button>
                <label className="ml-auto flex items-center gap-2 text-sm text-zinc-500">
                  Статус
                  <select value={order.status} onChange={(e) => changeStatus(order, e.target.value)}
                    className="rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-zinc-200 cursor-pointer">
                    {Object.entries(STATUSES).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
                  </select>
                </label>
                {isAdmin && <button type="button" onClick={() => remove(order)} className={btn.danger}>Удалить</button>}
              </div>
            </li>
          ))}
        </ul>
      )}

      {result?.totalPages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-4 text-sm text-zinc-400">
          <button type="button" className={btn.secondary} disabled={page === 1} onClick={() => setPage(page - 1)}>Назад</button>
          {page} из {result.totalPages}
          <button type="button" className={btn.secondary} disabled={page >= result.totalPages} onClick={() => setPage(page + 1)}>Дальше</button>
        </div>
      )}
    </>
  );
}
