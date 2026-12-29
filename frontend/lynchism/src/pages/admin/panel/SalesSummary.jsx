import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { authFetch } from '../../../authFetch';
import { card, money } from './ui';

const DAYS = 14;
const BAR = '#338ced';

const dayKey = (date) => date.toLocaleDateString('sv-SE'); // ГГГГ-ММ-ДД по местному времени
const dayLabel = (date) => date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' });

/** Суммы по календарным дням, последний элемент — сегодня. */
function byDay(orders, length) {
  const days = Array.from({ length }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (length - 1 - i));
    return { key: dayKey(date), date, sum: 0, count: 0 };
  });
  const index = Object.fromEntries(days.map((d) => [d.key, d]));
  orders.forEach((order) => {
    const day = index[dayKey(new Date(order.date))];
    if (!day) return;
    day.sum += Number(order.sum);
    day.count += 1;
  });
  return days;
}

/** Выручка и ходовые вещи за последние 30 дней. refreshKey меняется, когда появился новый заказ. */
export default function SalesSummary({ refreshKey }) {
  const [stats, setStats] = useState(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState(null);

  useEffect(() => {
    authFetch('/Order/stats')
      .then(async (res) => {
        if (!res.ok) throw new Error();
        setStats(await res.json());
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, [refreshKey]);

  if (failed && !stats) return <p className="mb-8 text-sm text-red-400">Не удалось загрузить продажи. Обновите страницу.</p>;
  if (!stats) return <div className={`${card} mb-8 h-72 animate-pulse`} />;

  const month = byDay(stats.orders, 30);
  const chart = month.slice(-DAYS);
  const total = (list) => list.reduce((acc, d) => ({ sum: acc.sum + d.sum, count: acc.count + d.count }), { sum: 0, count: 0 });
  const tiles = [
    ['Сегодня', total(month.slice(-1))],
    ['7 дней', total(month.slice(-7))],
    ['30 дней', total(month)]
  ];
  const max = Math.max(...chart.map((d) => d.sum), 1);
  const shown = active === null ? null : chart[active];

  return (
    <section className="mb-8" aria-label="Продажи">
      <h2 className="text-2xl font-extrabold text-white">Продажи</h2>
      <p className="mt-1 mb-5 text-sm text-zinc-400">Сумма оплаченных заказов. С предоплатой считается вся сумма заказа.</p>

      <dl className="grid grid-cols-3 gap-2 sm:gap-3">
        {tiles.map(([label, value]) => (
          <div key={label} className={`${card} p-3 sm:p-5`}>
            <dt className="text-xs sm:text-sm text-zinc-400">{label}</dt>
            <dd className="mt-1 whitespace-nowrap text-base sm:text-2xl xl:text-3xl font-black text-white">{money(value.sum)}</dd>
            <dd className="text-xs sm:text-sm text-zinc-500">заказов: {value.count}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-3 grid gap-3 xl:grid-cols-[1.6fr_1fr]">
        <figure className={`${card} p-4 sm:p-5`}>
          <figcaption className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="font-bold text-white">По дням, {DAYS} дней</span>
            <span className="text-sm tabular-nums text-zinc-400" aria-live="polite">
              {shown ? `${dayLabel(shown.date)}: ${money(shown.sum)}, заказов: ${shown.count}` : `максимум за день ${money(total([chart.reduce((a, b) => (b.sum > a.sum ? b : a))]).sum)}`}
            </span>
          </figcaption>

          <div className="mt-4 flex h-40 items-stretch gap-0.5 border-b border-zinc-700" onMouseLeave={() => setActive(null)}>
            {chart.map((day, i) => (
              <button
                key={day.key}
                type="button"
                onMouseEnter={() => setActive(i)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                aria-label={`${dayLabel(day.date)}: ${money(day.sum)}, заказов: ${day.count}`}
                className={`flex min-w-0 flex-1 items-end justify-center !rounded-none ${active === i ? 'bg-zinc-800/60' : ''}`}
              >
                <span
                  className="block w-full max-w-6 rounded-t"
                  style={{ height: day.sum ? `${Math.max(3, (day.sum / max) * 100)}%` : 0, background: BAR }}
                />
              </button>
            ))}
          </div>
          <div className="mt-2 flex justify-between text-xs text-zinc-500">
            <span>{dayLabel(chart[0].date)}</span>
            <span>{dayLabel(chart[Math.floor(DAYS / 2)].date)}</span>
            <span>сегодня</span>
          </div>
        </figure>

        <div className={`${card} p-4 sm:p-5`}>
          <p className="font-bold text-white">Берут чаще всего, 30 дней</p>
          {stats.top.length === 0 ? (
            <p className="mt-3 text-sm text-zinc-400">Пока нет оплаченных заказов.</p>
          ) : (
            <ul className="mt-2 divide-y divide-zinc-800">
              {stats.top.map((item) => (
                <li key={item.productId}>
                  <Link to={`/admin/change-product/${item.productId}`} className="flex items-baseline justify-between gap-3 py-2 text-sm hover:text-white">
                    <span className="min-w-0 truncate text-zinc-200">{item.name}</span>
                    <span className="shrink-0 tabular-nums text-zinc-500">{item.quantity} шт. · <b className="text-zinc-200">{money(item.sum)}</b></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
