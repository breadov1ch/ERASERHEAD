import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { HeartIcon, PlusIcon, XMarkIcon } from '@heroicons/react/24/outline';
import { HeartIcon as HeartSolidIcon } from '@heroicons/react/24/solid';
import { useTranslation } from '../i18n';
import { useCurrency } from '../currency';
import { isProductNew } from '../pages/Catalog';
import { isSoldOut } from '../useProducts';
import { addItemToCart } from '../cartManager';
import { isInWishlist, toggleWishlist } from '../wishlistManager';
import { sortSizesDesc } from '../sizeUtils';
import { triggerToast } from './ToastNotification';

const PLACEHOLDER_IMG = "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=85";

const usable = (url) => url && !url.includes('ibb.co');

/** Рабочие фото товара, первое — главное. */
export const productImages = (product) =>
  [product.imageURL, ...(product.images || [])].filter(usable);

const handleImgError = (e) => {
  e.target.onerror = null;
  e.target.src = PLACEHOLDER_IMG;
};

const hasColorChoice = (product) => {
  try {
    return JSON.parse(product.colorsJson || "[]").length > 1;
  } catch {
    return false;
  }
};

export default function ProductCard({ product }) {
  const { t, loc } = useTranslation();
  const { formatPrice } = useCurrency();
  const navigate = useNavigate();
  const [saved, setSaved] = useState(() => isInWishlist(product.id));
  const [sizesOpen, setSizesOpen] = useState(false);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const sync = () => setSaved(isInWishlist(product.id));
    sync();
    window.addEventListener("wishlistUpdated", sync);
    return () => window.removeEventListener("wishlistUpdated", sync);
  }, [product.id]);

  const url = `/product/${product.id}`;
  const images = productImages(product);
  const main = images[0] || PLACEHOLDER_IMG;
  const alternate = images.find((src) => src !== main);
  const hasDiscount = Number(product.oldPrice) > Number(product.price);
  const soldOut = isSoldOut(product);
  const allSizes = product.sizes?.length ? product.sizes : [{ size: 'ONE SIZE', quantity: 1 }];
  const sizes = sortSizesDesc(allSizes.filter((s) => product.isPreOrder || (s.quantity || 0) > 0)).map((s) => s.size);

  const handleWishlist = () => {
    const state = toggleWishlist(product.id);
    triggerToast(state ? t("product_wishlist_added_toast") : t("product_wishlist_removed_toast"));
  };

  const quickAdd = async (size) => {
    // Цвет нужно выбрать осознанно — отправляем на страницу товара
    if (hasColorChoice(product)) {
      navigate(`${url}?size=${encodeURIComponent(size)}`);
      return;
    }
    setAdding(true);
    const ok = await addItemToCart(product, size);
    setAdding(false);
    setSizesOpen(false);
    triggerToast(
      ok
        ? loc(`${product.name} (${size}) у кошику`, `${product.name} (${size}) is in your bag`, `${product.name} (${size}) в корзине`)
        : loc("Більше немає в наявності", "No more in stock", "Больше нет в наличии"),
      { linkUrl: '/cart', linkText: loc('Кошик', 'Bag', 'Корзина') }
    );
  };

  return (
    <article className="group flex flex-col min-w-0">
      <div className="relative overflow-hidden aspect-[3/4] rounded-2xl bg-stone-100">
        <Link to={url} aria-label={product.name} className="block w-full h-full">
          <img
            src={main}
            alt={product.name}
            loading="lazy"
            onError={handleImgError}
            className={`w-full h-full object-contain transition duration-700 ease-out group-hover:scale-105 ${alternate ? 'group-hover:opacity-0' : ''} ${soldOut ? 'grayscale opacity-50' : ''}`}
          />
          {alternate && (
            <img
              src={alternate}
              alt=""
              loading="lazy"
              onError={handleImgError}
              className={`absolute inset-0 w-full h-full object-contain opacity-0 transition duration-700 ease-out group-hover:scale-105 group-hover:opacity-100 ${soldOut ? 'grayscale' : ''}`}
            />
          )}
        </Link>

        <div className="absolute top-2 left-2 flex flex-col items-start gap-1 text-[11px] sm:text-xs font-bold pointer-events-none">
          {soldOut && <span className="px-2.5 py-1 rounded-full bg-black/60 text-[#fff]">{loc("Немає в наявності", "Sold out", "Нет в наличии")}</span>}
          {!soldOut && hasDiscount && (
            <span className="px-2.5 py-1 rounded-full bg-red-600 text-[#fff]">
              -{Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)}%
            </span>
          )}
          {!soldOut && isProductNew(product) && <span className="px-2.5 py-1 rounded-full bg-[#fff] text-[#1c1917]">{loc("Нове", "New", "Новое")}</span>}
          {product.isPreOrder && <span className="px-2.5 py-1 rounded-full bg-amber-300 text-[#1c1917]">{loc("Передзамовлення", "Pre-order", "Предзаказ")}</span>}
        </div>

        <button
          type="button"
          onClick={handleWishlist}
          aria-pressed={saved}
          aria-label={loc("В обране", "Add to wishlist", "В избранное")}
          className="absolute top-2 right-2 w-9 h-9 flex items-center justify-center rounded-full bg-black/45 backdrop-blur-sm text-[#fff] hover:bg-black/70 cursor-pointer btn-press"
        >
          {saved ? <HeartSolidIcon className="w-5 h-5 text-red-500 animate-pop" /> : <HeartIcon className="w-5 h-5" />}
        </button>

        {!soldOut && sizes.length > 0 && (
          <>
            {/* На сенсорных экранах наведения нет — размеры открываются кнопкой */}
            <button
              type="button"
              onClick={() => setSizesOpen((open) => !open)}
              aria-expanded={sizesOpen}
              aria-label={loc("Швидко додати", "Quick add", "Быстро добавить")}
              className={`[@media(hover:hover)]:hidden absolute right-2 w-9 h-9 flex items-center justify-center rounded-full bg-[#fff] text-[#1c1917] shadow-lg cursor-pointer btn-press z-10 ${sizesOpen ? 'bottom-[4.5rem]' : 'bottom-2'}`}
            >
              {sizesOpen ? <XMarkIcon className="w-5 h-5" /> : <PlusIcon className="w-5 h-5" />}
            </button>

            <div className={`absolute inset-x-2 bottom-2 rounded-xl bg-black/70 backdrop-blur-md p-2 transition duration-300 group-hover:opacity-100 group-hover:translate-y-0 group-hover:pointer-events-auto focus-within:opacity-100 focus-within:translate-y-0 focus-within:pointer-events-auto ${sizesOpen ? 'opacity-100' : 'opacity-0 translate-y-2 pointer-events-none'}`}>
              <p className="mb-1.5 text-center text-[11px] font-semibold text-[#fff]/80">
                {adding ? loc("Додаємо…", "Adding…", "Добавляем…") : loc("Додати в кошик", "Add to bag", "В корзину")}
              </p>
              <div className="flex flex-wrap justify-center gap-1">
                {sizes.map((size) => (
                  <button
                    key={size}
                    type="button"
                    disabled={adding}
                    onClick={() => quickAdd(size)}
                    className="min-w-8 px-2 py-1 rounded-lg bg-[#fff]/15 text-xs font-bold text-[#fff] hover:bg-[#fff] hover:text-[#1c1917] disabled:opacity-50 cursor-pointer btn-press"
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      <Link to={url} className="mt-3 flex flex-col gap-1 px-1">
        <h3 className="text-sm font-medium text-stone-700 leading-snug line-clamp-2 group-hover:text-stone-900">{product.name}</h3>
        <div className="flex flex-wrap items-baseline gap-x-2">
          <span className={`text-base font-extrabold ${hasDiscount ? 'text-red-700' : 'text-stone-900'}`}>{formatPrice(product.price)}</span>
          {hasDiscount && <span className="text-xs text-stone-500 line-through">{formatPrice(product.oldPrice)}</span>}
        </div>
      </Link>
    </article>
  );
}
