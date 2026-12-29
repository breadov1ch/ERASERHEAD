import React from 'react';
import { Link } from 'react-router-dom';
import { HeartIcon } from '@heroicons/react/24/outline';
import { useTranslation } from '../i18n';
import { useProducts } from '../useProducts';
import { useWishlist } from '../useWishlist';
import ProductCard from '../components/ProductCard';

export default function WishlistPage() {
  const { loc } = useTranslation();
  const { products, loading } = useProducts();
  const ids = useWishlist();
  const saved = products.filter((p) => ids.includes(p.id));

  return (
    <div className="bg-stone-50 min-h-[70vh] px-4 sm:px-6 lg:px-8 pt-8 sm:pt-12 pb-16">
      <div className="max-w-7xl mx-auto">
        <h1 className="poster rise text-5xl sm:text-7xl text-stone-900">{loc("Обране", "Wishlist", "Избранное")}</h1>
        <p className="mt-2 mb-8 text-sm text-stone-600">{loc("Зберігається на цьому пристрої", "Saved on this device", "Сохраняется на этом устройстве")}</p>

        {loading && products.length === 0 ? (
          <p className="text-sm text-stone-500">{loc("Завантажуємо…", "Loading…", "Загружаем…")}</p>
        ) : saved.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-stone-300 py-20 px-4 text-center">
            <HeartIcon className="mx-auto w-10 h-10 text-stone-400" />
            <p className="mt-3 text-lg font-bold text-stone-900">{loc("Тут поки порожньо", "Nothing here yet", "Здесь пока пусто")}</p>
            <p className="mt-1 text-sm text-stone-600">{loc("Натисніть на серце біля речі, щоб зберегти її", "Tap the heart on any item to save it", "Нажмите на сердце у вещи, чтобы сохранить её")}</p>
            <Link to="/catalog" className="mt-5 inline-block rounded-full bg-stone-900 text-white px-6 py-3 text-sm font-bold">
              {loc("До каталогу", "Go to catalog", "В каталог")}
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-x-3 gap-y-7 sm:gap-x-5 sm:gap-y-10">
            {saved.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        )}
      </div>
    </div>
  );
}
