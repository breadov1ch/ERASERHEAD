import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MagnifyingGlassIcon, PlusIcon } from '@heroicons/react/24/outline';
import { authFetch } from '../../../authFetch';
import { triggerToast } from '../../../components/ToastNotification';
import { productImages } from '../../../components/ProductCard';
import { isSoldOut } from '../../../useProducts';
import { sortSizesDesc } from '../../../sizeUtils';
import StockStepper from './StockStepper';
import { btn, card, input, money, Chips, Empty, Loading, Title } from './ui';

export default function ProductsTab({ products, loading, reload, onStock }) {
  const [params, setParams] = useSearchParams();
  const stock = params.get('stock') || 'all';
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('ALL');
  // пополненный товар не должен пропадать из «Закончились», пока с ним работают
  const [touched, setTouched] = useState(() => new Set());

  const changeStock = (productId, size, quantity) => {
    setTouched((ids) => new Set(ids).add(productId));
    onStock(productId, size, quantity);
  };

  const categories = ['ALL', ...new Set(products.map((p) => p.category).filter(Boolean))];
  const text = query.trim().toLowerCase();
  const shown = products.filter((p) =>
    (stock !== 'out' || isSoldOut(p) || touched.has(p.id))
    && (category === 'ALL' || p.category === category)
    && (!text || p.name.toLowerCase().includes(text) || String(p.id) === text));

  const remove = async (product) => {
    if (!window.confirm(`Удалить товар «${product.name}» навсегда?`)) return;
    const res = await authFetch(`/Product/delete/${product.id}`, { method: 'DELETE' });
    if (!res.ok) return triggerToast('Не удалось удалить товар');
    triggerToast('Товар удалён');
    reload();
  };

  return (
    <>
      <Title hint="Остатки меняются прямо здесь и сохраняются сразу"
        actions={<Link to="/admin/create-product" className={btn.primary}><PlusIcon className="w-4 h-4" />Добавить товар</Link>}>
        Товары
      </Title>

      <div className="mb-4 space-y-3">
        <label className="relative block max-w-md">
          <MagnifyingGlassIcon className="absolute left-3 top-3 w-4 h-4 text-zinc-500" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Название или номер товара" className={`${input} pl-9`} />
        </label>
        <Chips options={categories.map((c) => [c, c === 'ALL' ? 'Все категории' : c])} value={category} onChange={setCategory} />
        <Chips options={[['all', 'Любые остатки'], ['out', 'Закончились']]} value={stock}
          onChange={(key) => { setTouched(new Set()); setParams({ tab: 'products', stock: key }); }} />
      </div>

      {loading ? <Loading /> : shown.length === 0 ? (
        <Empty title="Товаров не найдено">{products.length === 0 ? 'Добавьте первый товар кнопкой выше.' : 'Измените фильтр или поиск.'}</Empty>
      ) : (
        <ul className="space-y-2">
          {shown.map((p) => (
            <li key={p.id} className={`${card} flex flex-wrap items-center gap-4 p-3 sm:p-4`}>
              {productImages(p)[0]
                ? <img src={productImages(p)[0]} alt="" className="h-20 w-16 shrink-0 rounded-xl object-cover bg-zinc-950" />
                : <span className="flex h-20 w-16 shrink-0 items-center justify-center rounded-xl bg-zinc-950 text-xs text-zinc-600">нет фото</span>}

              <div className="min-w-0 flex-1">
                <p className="truncate font-bold text-white">{p.name}</p>
                <p className="text-sm text-zinc-500">#{p.id} · {p.category || 'без категории'} · <span className="font-semibold text-zinc-200">{money(p.price)}</span></p>
                <div className="mt-2 flex flex-wrap gap-1.5 text-xs">
                  {p.isPreOrder ? (
                    <span className="rounded-lg bg-amber-500/20 px-2 py-1 font-semibold text-amber-300">Предзаказ</span>
                  ) : p.sizes?.length ? sortSizesDesc(p.sizes).map((s) => (
                    <StockStepper key={s.size} productId={p.id} size={s.size} quantity={s.quantity} onChange={changeStock} />
                  )) : <span className="text-zinc-500">размеры не указаны</span>}
                </div>
              </div>

              <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                <Link to={`/admin/change-product/${p.id}`} className={btn.secondary}>Изменить</Link>
                <Link to={`/product/${p.id}`} className={btn.secondary}>На сайте</Link>
                <button type="button" onClick={() => remove(p)} className={btn.danger}>Удалить</button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
