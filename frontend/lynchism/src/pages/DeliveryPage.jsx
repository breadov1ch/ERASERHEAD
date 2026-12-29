import React from 'react';
import { ChevronDownIcon } from '@heroicons/react/24/outline';
import { useTranslation } from '../i18n';
import { useCurrency } from '../currency';
import TrustBadges from '../components/TrustBadges';

// Тексты повторяют условия, которые покупатель принимает при оформлении заказа
export default function DeliveryPage() {
  const { loc } = useTranslation();
  const { formatPrice } = useCurrency();

  const groups = [
    {
      title: loc("Доставка", "Delivery", "Доставка"),
      items: [
        [loc("Скільки їде посилка?", "How long does delivery take?", "Сколько идёт посылка?"),
          loc("Нова Пошта: 1–2 дні по Україні, відправка в день замовлення. Відправляємо й за кордон.", "Nova Poshta: 1–2 days across Ukraine, shipped the day you order. We ship abroad too.", "Новая Почта: 1–2 дня по Украине, отправка в день заказа. Отправляем и за границу.")],
        [loc("Як працює доставка за кордон?", "How does international delivery work?", "Как работает доставка за границу?"),
          loc("Оберіть «За кордон» під час оформлення: побачите доступні країни, пошту та вартість. Потрібна повна онлайн-оплата. Мито й податки вашої країни сплачує отримувач.", "Choose “International” at checkout to see the available countries, carriers and prices. Full online payment is required. Duties and taxes of your country are paid by the recipient.", "Выберите «За границу» при оформлении: увидите доступные страны, почту и стоимость. Нужна полная онлайн-оплата. Пошлины и налоги вашей страны платит получатель.")],
        [loc("Коли доставка безкоштовна?", "When is delivery free?", "Когда доставка бесплатная?"),
          loc(`По Україні — від ${formatPrice(2000)} при повній оплаті онлайн.`, `Within Ukraine, from ${formatPrice(2000)} when paid in full online.`, `По Украине — от ${formatPrice(2000)} при полной оплате онлайн.`)],
        [loc("Як відстежити замовлення?", "How do I track my order?", "Как отследить заказ?"),
          loc("Номер ТТН з’являється в особистому кабінеті після формування накладної.", "The tracking number appears in your account once the waybill is created.", "Номер ТТН появляется в личном кабинете после формирования накладной.")]
      ]
    },
    {
      title: loc("Оплата", "Payment", "Оплата"),
      items: [
        [loc("Як можна оплатити?", "How can I pay?", "Как можно оплатить?"),
          loc("Онлайн через WayForPay (Visa, Mastercard, Apple Pay, Google Pay) або при отриманні.", "Online via WayForPay (Visa, Mastercard, Apple Pay, Google Pay) or on delivery.", "Онлайн через WayForPay (Visa, Mastercard, Apple Pay, Google Pay) или при получении.")],
        [loc("Навіщо передплата при оплаті на пошті?", "Why a deposit for cash on delivery?", "Зачем предоплата при оплате на почте?"),
          loc(`Передплата ${formatPrice(150)} покриває доставку в обидва боки, якщо ви відмовитеся від посилки. У цьому разі вона не повертається.`, `The ${formatPrice(150)} deposit covers round-trip shipping if you refuse the parcel. In that case it is not refunded.`, `Предоплата ${formatPrice(150)} покрывает доставку в обе стороны, если вы откажетесь от посылки. В этом случае она не возвращается.`)]
      ]
    },
    {
      title: loc("Обмін і повернення", "Exchange and returns", "Обмен и возврат"),
      items: [
        [loc("Що перевірити на пошті?", "What should I check at pickup?", "Что проверить на почте?"),
          loc("Обов’язково огляньте річ у відділенні. Якщо посилку забрано без огляду, претензії щодо пошкоджень чи комплектації не приймаються.", "Inspect the item at the branch. If accepted without inspection, claims about damage or missing parts are not accepted.", "Обязательно осмотрите вещь в отделении. Если посылка забрана без осмотра, претензии по повреждениям или комплектации не принимаются.")],
        [loc("Чи можна повернути або обміняти?", "Can I return or exchange?", "Можно вернуть или обменять?"),
          loc("Так, протягом 14 днів, якщо річ не ношена, з усіма бірками та в оригінальному пакуванні. Кошти повертаємо на картку за 1–3 робочих дні після перевірки.", "Yes, within 14 days if unworn, with all tags and original packaging. Refunds reach your card within 1–3 business days after inspection.", "Да, в течение 14 дней, если вещь не ношена, со всеми бирками и в оригинальной упаковке. Деньги возвращаем на карту за 1–3 рабочих дня после проверки.")],
        [loc("Хто платить за доставку при поверненні?", "Who pays for return shipping?", "Кто платит за доставку при возврате?"),
          loc("Якщо не підійшов розмір чи фасон, доставку сплачує покупець. Якщо це брак або наша помилка, сплачуємо ми.", "If size or style did not fit, the customer pays. If it is a defect or our mistake, we pay.", "Если не подошёл размер или фасон, доставку платит покупатель. Если это брак или наша ошибка, платим мы.")]
      ]
    },
    {
      title: loc("Передзамовлення", "Pre-order", "Предзаказ"),
      items: [
        [loc("Як це працює?", "How does it work?", "Как это работает?"),
          loc("Відправка за 10–14 робочих днів. Потрібна повна оплата або передплата 50%. Коли річ уже прямує в Україну, скасувати замовлення не можна, але обмін і повернення протягом 14 днів діють.", "Ships in 10–14 business days. Requires full payment or a 50% deposit. Once the item is on its way to Ukraine it cannot be cancelled, but the 14-day exchange and return still applies.", "Отправка за 10–14 рабочих дней. Нужна полная оплата или предоплата 50%. Когда вещь уже едет в Украину, отменить заказ нельзя, но обмен и возврат в течение 14 дней действуют.")]
      ]
    }
  ];

  return (
    <div className="bg-stone-50 min-h-screen px-4 sm:px-6 pt-8 sm:pt-12 pb-16">
      <div className="max-w-3xl mx-auto">
        <h1 className="rise text-3xl sm:text-5xl font-black tracking-tight text-stone-900">{loc("Доставка, оплата та повернення", "Delivery, payment and returns", "Доставка, оплата и возврат")}</h1>
        <TrustBadges className="grid-cols-1 sm:grid-cols-2 mt-6 rounded-2xl bg-stone-100 p-5" />

        {groups.map((group) => (
          <section key={group.title} className="mt-10">
            <h2 className="mb-2 text-xl font-extrabold text-stone-900">{group.title}</h2>
            <div className="divide-y divide-stone-200 border-y border-stone-200">
              {group.items.map(([question, answer]) => (
                <details key={question} className="group">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 text-sm font-bold text-stone-900 [&::-webkit-details-marker]:hidden">
                    {question}
                    <ChevronDownIcon className="w-4 h-4 shrink-0 transition-transform group-open:rotate-180" />
                  </summary>
                  <p className="pb-4 text-sm leading-relaxed text-stone-600">{answer}</p>
                </details>
              ))}
            </div>
          </section>
        ))}

        <div className="mt-10 rounded-2xl border border-stone-200 bg-white p-5 text-sm text-stone-700">
          <p className="font-bold text-stone-900">{loc("Залишилися питання?", "Still have questions?", "Остались вопросы?")}</p>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
            <a href="https://t.me/eraserhead_store" target="_blank" rel="noreferrer" className="underline">Telegram</a>
            <a href="https://instagram.com/eraserhead.store" target="_blank" rel="noreferrer" className="underline">Instagram</a>
            <a href="mailto:eraserhead.store@gmail.com" className="underline break-all">eraserhead.store@gmail.com</a>
          </p>
        </div>
      </div>
    </div>
  );
}
