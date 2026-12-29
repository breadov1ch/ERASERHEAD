import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeftIcon, ChevronRightIcon, SparklesIcon } from '@heroicons/react/24/outline';
import { useTranslation } from '../i18n';
import { useCurrency } from '../currency';
import { isProductMatchingCategory } from '../pages/Catalog';
import { isSoldOut } from '../useProducts';
import { addItemToCart } from '../cartManager';
import { sortSizesDesc } from '../sizeUtils';
import { triggerToast } from './ToastNotification';
import { productImages } from './ProductCard';

const FREE_SHIPPING_FROM = 2000;

// Порядок важен: товар попадает в первый подходящий слот
const SLOTS = [
  { key: 'head', title: ['Аксесуар', 'Accessory', 'Аксессуар'], categories: ['Headwear', 'Accessories'] },
  { key: 'bottom', title: ['Низ', 'Bottom', 'Низ'], categories: ['Pants', 'Sweatpants', 'Shorts'] },
  { key: 'top', title: ['Верх', 'Top', 'Верх'], categories: ['Tops', 'Outerwear', 'Hoodies', 'TShirts', 'Sweaters', 'MidseasonJackets', 'WinterJackets', 'Windbreakers'] }
];
const DISPLAY_ORDER = ['head', 'top', 'bottom'];

const availableSizes = (product) => {
  const sizes = product.sizes?.length ? product.sizes : [{ size: 'ONE SIZE', quantity: 1 }];
  return sortSizesDesc(sizes.filter((s) => product.isPreOrder || (s.quantity || 0) > 0)).map((s) => s.size);
};

const buildSlots = (products) => {
  const filled = Object.fromEntries(SLOTS.map((s) => [s.key, []]));
  products
    .filter((p) => !isSoldOut(p) && productImages(p).length > 0)
    .forEach((product) => {
      const slot = SLOTS.find((s) => s.categories.some((c) => isProductMatchingCategory(product, c)));
      if (slot) filled[slot.key].push(product);
    });
  return DISPLAY_ORDER
    .map((key) => ({ ...SLOTS.find((s) => s.key === key), items: filled[key] }))
    .filter((slot) => slot.items.length > 0);
};

export default function OutfitBuilder({ products }) {
  const { loc } = useTranslation();
  const { formatPrice } = useCurrency();
  const [picked, setPicked] = useState({});   // слот -> номер товара
  const [sizes, setSizes] = useState({});     // товар -> размер
  const [showMissing, setShowMissing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [activeKey, setActiveKey] = useState('top');   // какой слот настраивается на телефоне

  const slots = buildSlots(products);
  if (slots.length < 2) return null;

  const outfit = slots.map((slot) => {
    const index = (picked[slot.key] || 0) % slot.items.length;
    const product = slot.items[index];
    const options = availableSizes(product);
    const size = options.length === 1 ? options[0] : sizes[product.id];
    return { slot, index, product, options, size };
  });

  const total = outfit.reduce((sum, { product }) => sum + Number(product.price), 0);
  const left = Math.max(0, FREE_SHIPPING_FROM - total);
  const active = outfit.find((o) => o.slot.key === activeKey) || outfit[0];

  const move = (slot, index, dir) =>
    setPicked((p) => ({ ...p, [slot.key]: (index + dir + slot.items.length) % slot.items.length }));

  const shuffle = () =>
    setPicked(Object.fromEntries(outfit.map(({ slot, index }) => {
      // всегда другой вариант, если есть из чего выбирать
      const shift = slot.items.length > 1 ? 1 + Math.floor(Math.random() * (slot.items.length - 1)) : 0;
      return [slot.key, (index + shift) % slot.items.length];
    })));

  const addAll = async () => {
    if (outfit.some((o) => !o.size)) {
      setShowMissing(true);
      setActiveKey(outfit.find((o) => !o.size).slot.key);
      triggerToast(loc("Оберіть розмір для кожної речі", "Choose a size for every item", "Выберите размер для каждой вещи"));
      return;
    }
    setAdding(true);
    const failed = [];
    for (const { product, size } of outfit) {
      if (!(await addItemToCart(product, size))) failed.push(product.name);
    }
    setAdding(false);
    triggerToast(
      failed.length
        ? loc(`Немає потрібної кількості: ${failed.join(', ')}`, `Not enough stock: ${failed.join(', ')}`, `Нет нужного количества: ${failed.join(', ')}`)
        : loc("Образ уже в кошику", "The outfit is in your bag", "Образ уже в корзине"),
      { linkUrl: '/cart', linkText: loc('Кошик', 'Bag', 'Корзина') }
    );
  };

  const sizeButtons = ({ product, options, size }) => (
    <div className={`flex flex-wrap gap-1.5 rounded-xl ${showMissing && !size ? 'ring-2 ring-red-500 p-1' : ''}`}>
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={size === option}
          onClick={() => setSizes((s) => ({ ...s, [product.id]: option }))}
          className={`min-w-11 px-3 py-2 sm:py-1.5 rounded-full border text-xs font-bold cursor-pointer btn-press ${size === option ? 'bg-stone-900 text-white border-stone-900' : 'border-stone-300 text-stone-700 hover:border-stone-500'}`}
        >
          {option}
        </button>
      ))}
    </div>
  );

  const arrow = "absolute top-1/2 -translate-y-1/2 w-10 h-10 flex items-center justify-center rounded-full bg-black/60 text-[#fff] hover:bg-black cursor-pointer btn-press";

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <div className="rounded-[2rem] border border-stone-200 bg-white p-4 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4 sm:mb-6">
          <div>
            <h2 className="poster text-4xl sm:text-6xl text-stone-900">{loc("Збери свій образ", "Build your outfit", "Собери свой образ")}</h2>
            <p className="mt-1 text-sm text-stone-600">{loc("Поєднуй речі й дивись, як вони виглядають разом", "Mix pieces and see them together", "Сочетай вещи и смотри, как они выглядят вместе")}</p>
          </div>
          <button type="button" onClick={shuffle} className="inline-flex items-center gap-2 rounded-full border border-stone-300 px-4 py-2 text-sm font-semibold text-stone-800 hover:bg-stone-100 cursor-pointer btn-press">
            <SparklesIcon className="w-4 h-4" />
            {loc("Здивуй мене", "Surprise me", "Удиви меня")}
          </button>
        </div>

        {/* Телефон: весь образ на одном экране, вещи меняются в ленте снизу */}
        <div className="sm:hidden">
          <div className={`grid gap-2 ${outfit.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {outfit.map(({ slot, product, size }) => {
              const isActive = slot.key === active.slot.key;
              return (
                <button key={slot.key} type="button" onClick={() => setActiveKey(slot.key)} aria-pressed={isActive} className="min-w-0 text-center cursor-pointer btn-press">
                  <span className={`block aspect-[3/4] overflow-hidden rounded-xl bg-stone-100 border-2 transition-colors ${isActive ? 'border-stone-900' : 'border-transparent'}`}>
                    <img key={product.id} src={productImages(product)[0]} alt={product.name} className="page-enter w-full h-full object-contain" />
                  </span>
                  <span className={`mt-1.5 block text-xs font-bold ${isActive ? 'text-stone-900' : 'text-stone-500'}`}>{loc(...slot.title)}</span>
                  <span className={`block text-[11px] ${showMissing && !size ? 'text-red-500 font-bold' : 'text-stone-500'}`}>
                    {size || loc("оберіть розмір", "pick a size", "выберите размер")}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-3 rounded-2xl bg-stone-100 p-3">
            <div className="flex items-start justify-between gap-3">
              <Link to={`/product/${active.product.id}`} className="min-w-0 text-sm font-semibold text-stone-900 underline underline-offset-4 decoration-stone-300 line-clamp-2">
                {active.product.name}
              </Link>
              <span className="shrink-0 text-sm font-extrabold text-stone-900">{formatPrice(active.product.price)}</span>
            </div>
            <div className="mt-3">{sizeButtons(active)}</div>
            {active.slot.items.length > 1 && (
              <div className="mt-3 flex gap-2 overflow-x-auto no-scrollbar">
                {active.slot.items.map((item, i) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPicked((p) => ({ ...p, [active.slot.key]: i }))}
                    aria-label={item.name}
                    aria-pressed={i === active.index}
                    className={`w-14 aspect-[3/4] shrink-0 overflow-hidden rounded-lg bg-white border-2 cursor-pointer btn-press ${i === active.index ? 'border-stone-900' : 'border-transparent opacity-60'}`}
                  >
                    <img src={productImages(item)[0]} alt="" loading="lazy" className="w-full h-full object-contain" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className={`hidden sm:grid gap-5 ${outfit.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
          {outfit.map((entry) => {
            const { slot, index, product } = entry;
            return (
              <div key={slot.key} className="min-w-0">
                <div className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-stone-100">
                  <Link to={`/product/${product.id}`} key={product.id} className="page-enter block w-full h-full">
                    <img src={productImages(product)[0]} alt={product.name} className="w-full h-full object-contain" />
                  </Link>
                  <span className="absolute top-2 left-2 rounded-full bg-black/60 px-3 py-1 text-xs font-semibold text-[#fff]">{loc(...slot.title)}</span>
                  {slot.items.length > 1 && (
                    <>
                      <button type="button" onClick={() => move(slot, index, -1)} className={`${arrow} left-2`} aria-label={loc("Попередній", "Previous", "Предыдущий")}>
                        <ChevronLeftIcon className="w-4 h-4" />
                      </button>
                      <button type="button" onClick={() => move(slot, index, 1)} className={`${arrow} right-2`} aria-label={loc("Наступний", "Next", "Следующий")}>
                        <ChevronRightIcon className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-stone-900">{product.name}</p>
                  <p className="shrink-0 text-sm font-extrabold text-stone-900">{formatPrice(product.price)}</p>
                </div>
                <div className="mt-2">{sizeButtons(entry)}</div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 sm:mt-6 flex flex-col sm:flex-row sm:items-center gap-4 border-t border-stone-200 pt-4 sm:pt-5">
          <div className="flex-1">
            <p className="text-sm font-semibold text-stone-800">
              {left === 0
                ? loc("Доставка по Україні безкоштовна при оплаті онлайн", "Free shipping in Ukraine with online payment", "Доставка по Украине бесплатная при оплате онлайн")
                : loc(`До безкоштовної доставки ще ${formatPrice(left)}`, `${formatPrice(left)} to free shipping`, `До бесплатной доставки ещё ${formatPrice(left)}`)}
            </p>
            <div className="mt-2 h-2 rounded-full bg-stone-200 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-500 ${left === 0 ? 'bg-emerald-500' : 'bg-red-500'}`}
                style={{ width: `${Math.min(100, (total / FREE_SHIPPING_FROM) * 100)}%` }}
              />
            </div>
          </div>
          <button type="button" onClick={addAll} disabled={adding} className="rounded-full bg-stone-900 text-white px-7 py-4 text-sm font-bold disabled:opacity-50 cursor-pointer btn-press">
            {adding
              ? loc("Додаємо…", "Adding…", "Добавляем…")
              : `${loc("Додати образ у кошик", "Add outfit to bag", "Добавить образ в корзину")} · ${formatPrice(total)}`}
          </button>
        </div>
      </div>
    </section>
  );
}
