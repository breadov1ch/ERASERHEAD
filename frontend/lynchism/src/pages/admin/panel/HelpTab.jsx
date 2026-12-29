import React from 'react';
import { authFetch } from '../../../authFetch';
import { triggerToast } from '../../../components/ToastNotification';
import { card, Title } from './ui';

const STEPS = [
  ['Добавить товар', '«Товары» → «Добавить товар»: название, цена, категория, фото и таблица размеров. Остатки указываются по каждому размеру.'],
  ['Отправить заказ', 'После оплаты ТТН обычно создаётся сама. Если нет — нажмите «Создать ТТН» в заказе. Когда клиент получил посылку, нажмите «Получен клиентом».'],
  ['Письма покупателю', 'Сайт сам пишет, когда посылка поехала и когда прибыла в отделение. Отправлять вручную не нужно.'],
  ['Остатки', 'В разделе «Товары» жмите + и − у размера или впишите число и нажмите Enter. Сохраняется сразу.'],
  ['Быстрый поиск', 'Ctrl+K из любого раздела админки: найти товар, заказ или перейти в нужный раздел.'],
  ['Новые заказы', 'Пока админка открыта, она сама проверяет оплаты: показывает уведомление и число на вкладке браузера.'],
  ['Отзывы', 'Новые отзывы ждут в разделе «Отзывы». Пока не опубликуете, на сайте их не видно.'],
  ['Цены', 'Все цены указываются в гривнах. Доллары и евро сайт считает сам.']
];

export default function HelpTab({ isAdmin, onPurged }) {
  const purge = async () => {
    if (window.prompt('Будут удалены ВСЕ товары. Чтобы подтвердить, введите DELETE') !== 'DELETE') return;
    const res = await authFetch('/Product/clear-everything', { method: 'DELETE' });
    if (!res.ok) return triggerToast('Не удалось очистить каталог');
    triggerToast('Каталог очищен');
    onPurged();
  };

  return (
    <>
      <Title>Как пользоваться</Title>
      <ol className={`${card} divide-y divide-zinc-800 px-5`}>
        {STEPS.map(([title, text], i) => (
          <li key={title} className="flex gap-4 py-4">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-sm font-bold text-white">{i + 1}</span>
            <span>
              <span className="block font-bold text-white">{title}</span>
              <span className="mt-1 block text-sm leading-relaxed text-zinc-400">{text}</span>
            </span>
          </li>
        ))}
      </ol>

      {isAdmin && (
        <details className="mt-8 rounded-2xl border border-red-950 p-5">
          <summary className="cursor-pointer text-sm font-semibold text-red-400">Опасные действия</summary>
          <p className="mt-3 text-sm text-zinc-400">Удаляет все товары из каталога. Отменить это нельзя.</p>
          <button type="button" onClick={purge} className="mt-3 rounded-xl border border-red-700 px-4 py-2.5 text-sm font-semibold text-red-300 hover:bg-red-950/50 cursor-pointer">
            Удалить все товары
          </button>
        </details>
      )}
    </>
  );
}
