import React from 'react';
import { ArchiveBoxXMarkIcon, BellAlertIcon, ChatBubbleLeftIcon, CreditCardIcon, TruckIcon } from '@heroicons/react/24/outline';
import { isSoldOut } from '../../../useProducts';
import SalesSummary from './SalesSummary';
import { card, Title } from './ui';

export default function Overview({ counts, products, open, refreshKey }) {
  const soldOut = products.filter(isSoldOut).length;

  const tasks = [
    { icon: CreditCardIcon, value: counts.toSend, label: 'Оплачены, ещё без отправки', hint: 'Создайте ТТН и соберите посылку', go: () => open('orders', { status: 'Paid' }) },
    { icon: ChatBubbleLeftIcon, value: counts.reviews, label: 'Отзывы на проверке', hint: 'Их не видно на сайте, пока не опубликуете', go: () => open('reviews') },
    { icon: ArchiveBoxXMarkIcon, value: soldOut, label: 'Товары закончились', hint: 'Пополните остатки', go: () => open('products', { stock: 'out' }) },
    { icon: BellAlertIcon, value: counts.requests, label: 'Ждут поступления', hint: 'Письмо уйдёт само, когда появится размер', go: () => open('reviews') },
    { icon: TruckIcon, value: counts.shipped, label: 'В отправке', hint: 'ТТН создана, посылка ещё не получена', go: () => open('orders', { status: 'Shipped' }) }
  ];

  return (
    <>
      <Title hint="Нажмите на карточку, чтобы перейти к делу">Что сделать</Title>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {tasks.map(({ icon: Icon, value, label, hint, go }) => (
          <button key={label} type="button" onClick={go}
            className={`${card} p-5 text-left cursor-pointer transition-colors hover:border-zinc-500`}>
            <span className="flex items-center justify-between">
              <span className={`text-4xl font-black tabular-nums ${value ? 'text-white' : 'text-zinc-600'}`}>{value ?? '…'}</span>
              <Icon className={`w-6 h-6 ${value ? 'text-amber-300' : 'text-zinc-600'}`} />
            </span>
            <span className="mt-3 block font-bold text-white">{label}</span>
            <span className="mt-1 block text-sm text-zinc-400">{hint}</span>
          </button>
        ))}
      </div>
      <div className="mt-10">
        <SalesSummary refreshKey={refreshKey} />
      </div>
    </>
  );
}
