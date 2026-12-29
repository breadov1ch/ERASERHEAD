import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MagnifyingGlassIcon } from '@heroicons/react/24/outline';

/** Быстрый переход по админке: раздел, товар или заказ. Открывается Ctrl+K. */
export default function QuickSearch({ tabs, products, open, onClose }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef(null);
  const text = query.trim().toLowerCase();

  const items = [
    ...(text ? [{ key: 'orders', label: `Искать заказ «${query.trim()}»`, hint: 'номер, фамилия, телефон, ТТН', run: () => open('orders', { q: query.trim() }) }] : []),
    ...tabs.filter(([, label]) => label.toLowerCase().includes(text))
      .map(([key, label]) => ({ key: `tab-${key}`, label, hint: 'раздел', run: () => open(key) })),
    ...(text ? products.filter((p) => p.name.toLowerCase().includes(text) || String(p.id) === text).slice(0, 8)
      .map((p) => ({ key: `p-${p.id}`, label: p.name, hint: `товар #${p.id}`, run: () => navigate(`/admin/change-product/${p.id}`) })) : []),
    ...('добавить товар'.includes(text) ? [{ key: 'new', label: 'Добавить товар', hint: 'действие', run: () => navigate('/admin/create-product') }] : [])
  ];
  // по умолчанию выбран товар или раздел, а не поиск заказа — кроме случая, когда больше ничего нет
  const fallback = text && !/^#?\d+$/.test(text) && items.length > 1 ? 1 : 0;
  const current = Math.min(active ?? fallback, items.length - 1);

  useEffect(() => {
    listRef.current?.children[current]?.scrollIntoView({ block: 'nearest' });
  }, [current]);

  const pick = (item) => {
    onClose();
    item.run();
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') onClose();
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((current + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length);
    }
    if (e.key === 'Enter' && items[current]) pick(items[current]);
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-start justify-center bg-black/70 px-4 pt-[12vh]" onMouseDown={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Поиск по админке" onMouseDown={(e) => e.stopPropagation()}
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-zinc-700 bg-zinc-900 shadow-2xl animate-scale-in">
        <label className="flex items-center gap-3 border-b border-zinc-800 px-4">
          <MagnifyingGlassIcon className="w-5 h-5 text-zinc-500" />
          <input autoFocus value={query} onKeyDown={onKeyDown}
            onChange={(e) => { setQuery(e.target.value); setActive(null); }}
            placeholder="Товар, заказ или раздел"
            className="w-full !rounded-none bg-transparent py-4 text-base text-white placeholder-zinc-500 outline-none !outline-none" />
        </label>
        <ul ref={listRef} className="max-h-[50vh] overflow-y-auto p-2">
          {items.map((item, i) => (
            <li key={item.key}>
              <button type="button" onClick={() => pick(item)} onMouseMove={() => setActive(i)}
                className={`flex w-full items-baseline justify-between gap-3 rounded-xl px-3 py-2.5 text-left text-sm cursor-pointer ${i === current ? 'bg-white text-black' : 'text-zinc-200'}`}>
                <span className="min-w-0 truncate font-semibold">{item.label}</span>
                <span className={`shrink-0 text-xs ${i === current ? 'text-zinc-600' : 'text-zinc-500'}`}>{item.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
