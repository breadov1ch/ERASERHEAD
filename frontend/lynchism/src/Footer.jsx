import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowPathIcon, ArrowUpIcon, ArrowUpRightIcon, CreditCardIcon, EnvelopeIcon, TruckIcon } from '@heroicons/react/24/outline';
import { useTranslation } from './i18n';
import { SELLER } from './seller';

const PAYMENTS = ['Visa', 'Mastercard', 'Apple Pay', 'Google Pay'];

export default function Footer() {
  const { t, loc } = useTranslation();

  const perks = [
    ['shipping', TruckIcon],
    ['guarantee', ArrowPathIcon],
    ['payment', CreditCardIcon]
  ];

  const columns = [
    [loc('Магазин', 'Shop', 'Магазин'), [
      ['/catalog', t("nav_catalog")],
      ['/wishlist', loc('Обране', 'Wishlist', 'Избранное')],
      ['/cart', t("nav_cart")],
      ['/profile', t("nav_profile")],
      ['/about', t("nav_about")]
    ]],
    [loc('Покупцям', 'Help', 'Покупателям'), [
      ['/delivery', loc('Доставка та повернення', 'Delivery and returns', 'Доставка и возврат')],
      ['/offer', loc('Публічна оферта', 'Public offer', 'Публичная оферта')],
      ['/privacy', loc('Конфіденційність', 'Privacy policy', 'Конфиденциальность')]
    ]]
  ];

  const heading = "text-xs font-bold uppercase tracking-widest text-stone-500 mb-4";
  // подчёркивание «выезжает» слева при наведении
  const link = "bg-gradient-to-r from-current to-current bg-[length:0%_1px] bg-left-bottom bg-no-repeat pb-0.5 transition-[background-size,color] duration-300 hover:bg-[length:100%_1px] hover:text-stone-900";
  const social = "group btn-press inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-bold transition-colors";
  const arrow = "w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5";

  return (
    <footer className="w-full overflow-hidden bg-white border-t border-stone-200 text-sm text-stone-600">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-10 sm:pt-14">
        <div className="flex flex-col gap-6 rounded-3xl bg-stone-100 p-6 sm:p-10 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-2xl sm:text-3xl font-black tracking-tight text-stone-900">
              {loc('Будьте в курсі нових дропів', 'Catch every new drop', 'Будьте в курсе новых дропов')}
            </p>
            <p className="mt-2 max-w-md leading-relaxed">
              {loc('Новинки та відповіді на питання — у наших соцмережах.', 'New arrivals and answers to your questions are on our socials.', 'Новинки и ответы на вопросы — в наших соцсетях.')}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <a href="https://t.me/eraserhead_store" target="_blank" rel="noreferrer" className={`${social} bg-stone-900 text-white hover:bg-stone-700`}>
              Telegram <ArrowUpRightIcon className={arrow} />
            </a>
            <a href="https://instagram.com/eraserhead.store" target="_blank" rel="noreferrer" className={`${social} border border-stone-300 text-stone-900 hover:bg-white`}>
              Instagram <ArrowUpRightIcon className={arrow} />
            </a>
          </div>
        </div>

        <ul className="grid gap-5 py-10 border-b border-stone-200 md:grid-cols-3">
          {perks.map(([key, Icon]) => (
            <li key={key} className="flex gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-stone-200 text-stone-900">
                <Icon className="w-5 h-5" />
              </span>
              <p className="leading-relaxed">
                <strong className="block font-bold text-stone-900">{t(`footer_${key}_label`).replace(/:$/, '')}</strong>
                {t(`footer_${key}_desc`)}
              </p>
            </li>
          ))}
        </ul>

        <div className="grid grid-cols-2 gap-x-6 gap-y-10 py-10 lg:grid-cols-[1.6fr_1fr_1fr_1.2fr]">
          <div className="col-span-2 lg:col-span-1">
            <p className="text-lg font-extrabold text-stone-900 mb-3">ERASERHEAD</p>
            <p className="max-w-sm leading-relaxed">{t("footer_desc")}</p>
          </div>

          {columns.map(([title, items]) => (
            <nav key={title} aria-label={title} className="flex flex-col items-start gap-2.5">
              <h3 className={heading}>{title}</h3>
              {items.map(([to, label]) => (
                <Link key={to} to={to} className={link}>{label}</Link>
              ))}
            </nav>
          ))}

          <div className="col-span-2 flex flex-col items-start gap-2.5 lg:col-span-1">
            <h3 className={heading}>{t("footer_contacts_title")}</h3>
            <a href={`mailto:${SELLER.email}`} className={`${link} inline-flex items-center gap-2 break-all`}>
              <EnvelopeIcon className="w-4 h-4 shrink-0" /> {SELLER.email}
            </a>
            {SELLER.phone && <a href={`tel:${SELLER.phone.replace(/[^+0-9]/g, '')}`} className={link}>{SELLER.phone}</a>}
          </div>
        </div>

        <svg viewBox="0 0 1000 118" aria-hidden="true" className="block w-full select-none fill-stone-200">
          <text x="0" y="112" textLength="1000" lengthAdjust="spacingAndGlyphs" className="font-display" fontSize="150">ERASERHEAD</text>
        </svg>

        <div className="flex flex-col-reverse gap-5 border-t border-stone-200 py-6 text-xs text-stone-500 sm:flex-row sm:items-center sm:justify-between">
          <p>
            {t("footer_all_rights")}
            {SELLER.name && (
              <span className="block mt-1">
                {[SELLER.name, SELLER.taxId && `РНОКПП ${SELLER.taxId}`, SELLER.legalAddress].filter(Boolean).join(' · ')}
              </span>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {PAYMENTS.map((name) => (
              <span key={name} className="rounded-md border border-stone-200 px-2.5 py-1 font-semibold text-stone-600">{name}</span>
            ))}
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              aria-label={loc('Нагору', 'Back to top', 'Наверх')}
              className="btn-press ml-auto sm:ml-2 flex h-9 w-9 items-center justify-center rounded-full border border-stone-200 text-stone-900 cursor-pointer hover:bg-stone-100"
            >
              <ArrowUpIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
