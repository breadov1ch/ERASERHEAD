import React from 'react';
import { useTranslation } from '../i18n';
import { useProducts, isSoldOut } from '../useProducts';
import ProductCard from './ProductCard';
import Reveal from './Reveal';

export default function RelatedProducts({ product }) {
  const { loc } = useTranslation();
  const { products } = useProducts();

  const sameCategory = (p) => (p.category === product.category ? 1 : 0);
  const related = products
    .filter((p) => p.id !== product.id && !isSoldOut(p))
    .sort((a, b) => sameCategory(b) - sameCategory(a))
    .slice(0, 4);

  if (related.length === 0) return null;

  return (
    <section className="max-w-6xl mx-auto mt-14">
      <h2 className="text-lg sm:text-2xl font-bold text-stone-900 border-b border-stone-200 pb-3 mb-5">
        {loc("Доповни образ", "Complete the look", "Дополни образ")}
      </h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
        {related.map((p, i) => (
          <Reveal key={p.id} delay={i * 80} className="grid">
            <ProductCard product={p} />
          </Reveal>
        ))}
      </div>
    </section>
  );
}
