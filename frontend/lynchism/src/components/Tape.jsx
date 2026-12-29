import React from 'react';
import { useTranslation } from '../i18n';

/** Красная «сигнальная» лента с бегущим текстом между блоками главной. */
export default function Tape() {
  const { loc } = useTranslation();
  const phrases = [
    'ERASERHEAD',
    loc('Зроблено в Дніпрі', 'Made in Dnipro', 'Сделано в Днепре'),
    loc('Відправка в день замовлення', 'Ships the day you order', 'Отправка в день заказа'),
    loc('14 днів на обмін', '14-day exchange', '14 дней на обмен')
  ];

  // половина ленты должна быть шире экрана, а вторая повторяет первую — тогда шва не видно
  const half = (key) => (
    <span key={key} className="flex shrink-0">
      {[...phrases, ...phrases, ...phrases].map((phrase, i) => (
        <span key={i} className="poster flex items-center gap-6 pr-6 text-xl sm:text-3xl whitespace-nowrap">
          {phrase}
          <span className="h-2 w-6 -skew-x-[30deg] bg-[#111]" />
        </span>
      ))}
    </span>
  );

  // края наклонённой ленты расходятся по высоте тем сильнее, чем шире экран, — отступ растёт вместе с ней
  return (
    <div className="overflow-x-clip py-[calc(1.31vw+8px)]">
      <p className="sr-only">{phrases.join('. ')}</p>
      <div aria-hidden="true" className="-mx-4 -rotate-[1.5deg] overflow-hidden bg-red-600 py-2.5 text-[#fff]">
        <div className="animate-marquee-smooth">{[half('a'), half('b')]}</div>
      </div>
    </div>
  );
}
