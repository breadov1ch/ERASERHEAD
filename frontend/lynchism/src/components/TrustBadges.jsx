import React from 'react';
import { TruckIcon, ArrowPathIcon, LockClosedIcon, BanknotesIcon } from '@heroicons/react/24/outline';
import { useTranslation } from '../i18n';
import { useCurrency } from '../currency';

export default function TrustBadges({ className = "" }) {
  const { loc } = useTranslation();
  const { formatPrice } = useCurrency();

  const items = [
    {
      Icon: TruckIcon,
      title: loc("Безкоштовна доставка по Україні", "Free shipping in Ukraine", "Бесплатная доставка по Украине"),
      text: loc(`від ${formatPrice(2000)} при оплаті онлайн`, `from ${formatPrice(2000)} paid online`, `от ${formatPrice(2000)} при оплате онлайн`)
    },
    {
      Icon: ArrowPathIcon,
      title: loc("14 днів на обмін", "14-day exchange", "14 дней на обмен"),
      text: loc("та повернення після отримання", "and returns after delivery", "и возврат после получения")
    },
    {
      Icon: LockClosedIcon,
      title: loc("Захищена оплата", "Secure payment", "Защищённая оплата"),
      text: "WayForPay: Visa, Mastercard, Apple Pay, Google Pay"
    },
    {
      Icon: BanknotesIcon,
      title: loc("Оплата при отриманні", "Cash on delivery", "Оплата при получении"),
      text: loc(`з передплатою ${formatPrice(150)}`, `with a ${formatPrice(150)} deposit`, `с предоплатой ${formatPrice(150)}`)
    }
  ];

  return (
    <ul className={`grid gap-4 ${className}`}>
      {items.map(({ Icon, title, text }) => (
        <li key={title} className="flex items-start gap-3 min-w-0">
          <Icon className="w-5 h-5 shrink-0 text-stone-700" aria-hidden="true" />
          <span className="min-w-0">
            <span className="block text-xs font-bold text-stone-900">{title}</span>
            <span className="block text-xs text-stone-600 leading-snug">{text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
