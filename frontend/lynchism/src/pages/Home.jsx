import React from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from '../i18n';
import { isProductMatchingCategory } from './Catalog';
import { useProducts, isSoldOut } from '../useProducts';
import ProductCard from '../components/ProductCard';
import TrustBadges from '../components/TrustBadges';
import Reveal from '../components/Reveal';
import HeroDeck from '../components/HeroDeck';
import OutfitBuilder from '../components/OutfitBuilder';
import EraseReveal from '../components/EraseReveal';
import Tape from '../components/Tape';
import { productImages } from '../components/ProductCard';
import { isProductNew } from './Catalog';

export default function Home() {
  const navigate = useNavigate();
  const { products, loading } = useProducts();
  const { t, loc } = useTranslation();

  const allCategories = [
    {
      title: t("home_cat_headwear_title"),
      subtitle: t("home_cat_headwear_sub"),
      tag: t("home_cat_headwear_tag"),
      categoryParam: "Headwear",
      img: "https://img.pddpic.com/open-gw/2024-03-05/5254050f-2707-4040-9db7-7cc7a57d116d.jpeg?imageMogr2/quality/90/thumbnail/1300x9999%3E"
    },
    {
      title: t("home_cat_outerwear_title"),
      subtitle: t("home_cat_outerwear_sub"),
      tag: t("home_cat_outerwear_tag"),
      categoryParam: "Outerwear",
      img: "https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=800&q=85"
    },
    {
      title: t("home_cat_pants_title"),
      subtitle: t("home_cat_pants_sub"),
      tag: t("home_cat_pants_tag"),
      categoryParam: "Pants",
      img: "https://images.unsplash.com/photo-1624378439575-d8705ad7ae80?auto=format&fit=crop&w=800&q=85"
    },
    {
      title: t("home_cat_tops_title"),
      subtitle: t("home_cat_tops_sub"),
      tag: t("home_cat_tops_tag"),
      categoryParam: "Tops",
      img: "https://i.postimg.cc/VLXtMqpN/photo-1-2026-03-24-16-48-12.png"
    },
    {
      title: t("home_cat_accessories_title"),
      subtitle: t("home_cat_accessories_sub"),
      tag: t("home_cat_accessories_tag"),
      categoryParam: "Accessories",
      img: "https://images.unsplash.com/photo-1576053139778-7e32f2ae3cfd?auto=format&fit=crop&w=800&q=85"
    }
  ];

  // Показываем только непустые категории, если каталог уже загружен
  const categories = products.length > 0
    ? allCategories.filter((c) => products.some((p) => isProductMatchingCategory(p, c.categoryParam)))
    : allCategories;

  // Распроданное не должно занимать витрину
  const featuredProducts = [...products].sort((a, b) => isSoldOut(a) - isSoldOut(b)).slice(0, 8);

  const deckItems = featuredProducts
    .map((p) => ({ id: p.id, name: p.name, price: p.price, oldPrice: p.oldPrice, isPreOrder: p.isPreOrder, isNew: isProductNew(p), image: productImages(p)[0] }))
    .filter((p) => p.image)
    .slice(0, 5);

  return (
    <div className="bg-stone-50 text-stone-900 min-h-screen">
      
      {/* HERO */}
      <section className="relative overflow-hidden">
        {/* красный отсвет на фоне */}
        <div aria-hidden="true" className="pointer-events-none absolute -top-40 right-[-10%] w-[560px] h-[560px] rounded-full bg-red-600/20 blur-[120px]" />

        <div className="relative max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-16 grid gap-8 md:gap-10 md:grid-cols-[1.1fr_1fr] md:items-center">
          <div>
            <p className="rise inline-flex items-center gap-2 rounded-full border border-stone-300 px-3 py-1 text-xs font-semibold text-stone-700">
              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
              {loc("Зроблено в Дніпрі", "Made in Dnipro", "Сделано в Днепре")}
            </p>
            <h1 style={{ animationDelay: "80ms" }} className="poster rise mt-5 text-7xl sm:text-8xl lg:text-9xl text-stone-900">
              {t("home_drop_title")}
            </h1>
            <p style={{ animationDelay: "160ms" }} className="rise mt-4 max-w-md text-base sm:text-lg leading-relaxed text-stone-600">
              {t("home_drop_sub")}
            </p>
            <div style={{ animationDelay: "240ms" }} className="rise flex flex-wrap gap-3 mt-6 sm:mt-8">
              <button
                onClick={() => navigate("/catalog")}
                className="rounded-full bg-stone-900 text-white px-6 sm:px-8 py-3.5 sm:py-4 text-sm font-bold hover:scale-105 transition-transform cursor-pointer"
              >
                {t("home_explore_btn")} →
              </button>
              <button
                onClick={() => navigate("/about")}
                className="rounded-full border border-stone-300 text-stone-800 px-6 sm:px-8 py-3.5 sm:py-4 text-sm font-semibold hover:bg-stone-100 transition-colors cursor-pointer"
              >
                {t("home_manifesto_btn")}
              </button>
            </div>
          </div>

          <div className="page-enter">
            <HeroDeck items={deckItems} />
          </div>
        </div>
      </section>

      <Tape />

      <EraseReveal products={featuredProducts} />

      <OutfitBuilder products={products} />

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-8">
        <TrustBadges className="grid-cols-2 lg:grid-cols-4 rounded-2xl border border-stone-200 bg-white p-5" />
      </div>

      {/* АКТУАЛЬНИЙ ДРОП (РЕАЛЬНІ ТОВАРИ ВІДРАЗУ НА ГОЛОВНІЙ) */}
      {(featuredProducts.length > 0 || loading) && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-12 pb-4">
          <div className="flex justify-between items-baseline border-b border-stone-200 pb-4 mb-8">
            <div>
              <h2 className="poster text-4xl sm:text-6xl text-stone-900 mt-1">
                {loc("Актуальні позиції", "Featured archive", "Актуальные позиции")}
              </h2>
            </div>
            <button
              onClick={() => navigate("/catalog")}
              className="text-xs text-stone-700 hover:text-stone-900 underline cursor-pointer "
            >
              {t("home_all_items")}
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
            {loading && featuredProducts.length === 0 ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="bg-white border border-stone-200 p-4 animate-pulse rounded-xl">
                  <div className="aspect-[3/4] bg-stone-100 mb-3" />
                  <div className="h-4 bg-stone-100 w-3/4 mb-2" />
                  <div className="h-3 bg-stone-100 w-1/3" />
                </div>
              ))
            ) : (
              featuredProducts.map((product, i) => (
                <Reveal key={product.id} delay={(i % 4) * 80} className="grid">
                  <ProductCard product={product} />
                </Reveal>
              ))
            )}
          </div>
        </div>
      )}

      {/* КАТЕГОРИИ */}
      {categories.length > 0 && (
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
          <h2 className="poster text-4xl sm:text-6xl text-stone-900 mb-6">{t("home_divisions")}</h2>
          <div className="grid grid-cols-2 lg:grid-cols-4 auto-rows-[220px] sm:auto-rows-[280px] gap-3 sm:gap-5">
            {categories.map((cat, i) => {
              // при пяти категориях первая крупная и сетка заполняется без дыр
              const big = i === 0 && categories.length === 5;
              return (
                <Reveal key={cat.categoryParam} delay={i * 70} className={`grid ${big ? 'col-span-2 lg:row-span-2' : ''}`}>
                  <Link to={`/catalog?category=${cat.categoryParam}`} className="group relative block overflow-hidden rounded-3xl bg-stone-100">
                    <img src={cat.img} alt="" loading="lazy" className="absolute inset-0 w-full h-full object-cover group-hover:scale-110 transition-transform duration-700" />
                    <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                    <span className="absolute inset-x-4 bottom-4 flex items-end justify-between gap-2 text-[#fff]">
                      <span className={`poster ${big ? 'text-4xl sm:text-5xl' : 'text-2xl sm:text-3xl'}`}>{cat.title}</span>
                      <span className="shrink-0 w-9 h-9 rounded-full bg-[#fff] text-[#1c1917] flex items-center justify-center -rotate-45 group-hover:rotate-0 transition-transform duration-300">→</span>
                    </span>
                  </Link>
                </Reveal>
              );
            })}
          </div>
        </section>
      )}

    </div>
  );
}
