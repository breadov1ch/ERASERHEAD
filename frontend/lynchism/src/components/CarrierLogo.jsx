import React from 'react';

// В заказе лежит название службы на языке покупателя, поэтому ищем по обрывкам всех трёх
const CARRIERS = [
  [/meest/i, 'meest'],
  [/ukr|укр/i, 'ukrposhta'],
  [/nova|нова/i, 'nova-poshta']
];

export const carrierKey = (carrier) => CARRIERS.find(([pattern]) => pattern.test(carrier || ''))?.[1] || null;

export default function CarrierLogo({ carrier, className = 'w-6 h-6' }) {
  const key = carrierKey(carrier);
  if (!key) return null;

  // Белый кружок задан цветом, а не bg-white: в тёмной теме white перекрашивается
  return (
    <img
      src={`${process.env.PUBLIC_URL}/carriers/${key}.png`}
      alt=""
      className={`${className} shrink-0 rounded-full bg-[#fff] object-contain p-[3px] border border-stone-200`}
    />
  );
}

// Номер Новой Почты — 14 цифр; только такие ведём на её сайт
export const isNpNumber = (number) => /^\d{14}$/.test((number || '').trim());

// Накладная через API Новой Почты бывает только у её заказов по Украине,
// остальным номер вносят вручную
export const usesNpWaybill = (order) =>
  (!order?.country || order.country === 'Ukraine') && (!order?.carrier || carrierKey(order.carrier) === 'nova-poshta');
