import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { MagnifyingGlassIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { useTranslation } from '../i18n';
import { useCurrency } from '../currency';
import { useProducts, isSoldOut } from '../useProducts';
import { isProductMatchingCategory, isProductNew } from '../pages/Catalog';
import { productImages } from './ProductCard';

// Покупатель пишет «худі» или «шапка», а товар называется по-английски
const WORDS = [
  [/худ|hood|зіп|зип/i, 'Hoodies'],
  [/футбол|майк|tee|shirt/i, 'TShirts'],
  [/штан|джинс|брюк|jean|pant/i, 'Pants'],
  [/шорт|short/i, 'Shorts'],
  [/светр|свитер|світшот|свитшот|sweat/i, 'Sweaters'],
  [/курт|бомбер|jacket|bomber/i, 'MidseasonJackets'],
  [/пухов|парк|пальт/i, 'WinterJackets'],
  [/шапк|кепк|панам|beanie|cap/i, 'Headwear'],
  [/аксес|ремін|ремен|сумк/i, 'Accessories']
];

const find = (products, query) => {
  const q = query.trim().toLowerCase();
  if (!q) return [...products].sort((a, b) => isProductNew(b) - isProductNew(a) || b.id - a.id);
  const categories = WORDS.filter(([pattern]) => pattern.test(q)).map(([, key]) => key);
  return products.filter((p) =>
    `${p.name} ${p.category || ''}`.toLowerCase().includes(q) ||
    categories.some((key) => isProductMatchingCategory(p, key)));
};

export default function SearchOverlay({ onClose }) {
  const { loc } = useTranslation();
  const { formatPrice } = useCurrency();
  const { products, loading } = useProducts();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.body.style.overflow = 'hidden';
    document.body.classList.add('search-open');
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.body.classList.remove('search-open');
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const found = find(products, query);
  const results = found.slice(0, query.trim() ? 8 : 4);

  const submit = (e) => {
    e.preventDefault();
    if (!results.length) return;
    onClose();
    navigate(`/product/${results[0].id}`);
  };

  return createPortal(
    <div className="fixed inset-0 z-[120] bg-black/80 animate-fade-in" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={loc("Пошук", "Search", "Поиск")} onClick={(e) => e.stopPropagation()} className="mx-auto max-w-2xl sm:mt-24 flex flex-col max-h-[100dvh] sm:max-h-[70vh] bg-white sm:rounded-3xl shadow-2xl overflow-hidden">
        <form onSubmit={submit} role="search" className="flex items-center gap-3 px-5 py-4 border-b border-stone-200">
          <label className="search-field flex min-w-0 flex-1 items-center gap-3 px-4 py-3 cursor-text">
            <MagnifyingGlassIcon className="w-5 h-5 shrink-0 text-stone-500" />
            <input
              autoFocus
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={loc("Що шукаємо? Худі, джинси, шапка…", "Hoodie, jeans, beanie…", "Что ищем? Худи, джинсы, шапка…")}
              aria-label={loc("Пошук товарів", "Search products", "Поиск товаров")}
              className="flex-1 min-w-0 bg-transparent text-base text-stone-900 !outline-none !ring-0 !shadow-none placeholder:text-stone-500"
            />
          </label>
          <button type="button" onClick={onClose} aria-label={loc("Закрити", "Close", "Закрыть")} className="w-9 h-9 shrink-0 flex items-center justify-center rounded-full bg-stone-100 text-stone-800 cursor-pointer btn-press">
            <XMarkIcon className="w-5 h-5" />
          </button>
        </form>

        <div className="overflow-y-auto p-3">
          <p className="px-2 pb-2 text-xs font-semibold text-stone-500">
            {query.trim() ? `${loc("Знайдено", "Found", "Найдено")}: ${found.length}` : loc("Новинки", "New in", "Новинки")}
          </p>
          {results.map((p) => (
            <Link key={p.id} to={`/product/${p.id}`} onClick={onClose} className="flex items-center gap-3 rounded-2xl p-2 hover:bg-stone-100">
              <span className="w-14 aspect-[3/4] shrink-0 overflow-hidden rounded-lg bg-stone-100">
                {productImages(p)[0] && <img src={productImages(p)[0]} alt="" className="w-full h-full object-contain" />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-stone-900">{p.name}</span>
                {isSoldOut(p) && <span className="block text-xs text-stone-500">{loc("Немає в наявності", "Sold out", "Нет в наличии")}</span>}
              </span>
              <span className="shrink-0 text-sm font-extrabold text-stone-900">{formatPrice(p.price)}</span>
            </Link>
          ))}
          {!loading && results.length === 0 && (
            <div className="px-2 py-8 text-center">
              <p className="text-sm text-stone-600">{loc("Нічого не знайшлося", "Nothing found", "Ничего не нашлось")}</p>
              <Link to="/catalog" onClick={onClose} className="mt-3 inline-block rounded-full bg-stone-900 text-white px-5 py-2.5 text-sm font-bold">
                {loc("Увесь каталог", "Full catalog", "Весь каталог")}
              </Link>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
