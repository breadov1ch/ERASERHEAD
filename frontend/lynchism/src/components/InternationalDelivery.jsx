import React from 'react';
import CarrierLogo from './CarrierLogo';
import { getCarriers } from './DeliverySelector';
import { useTranslation } from '../i18n';
import { useCurrency } from '../currency';

const LOCALES = { ua: 'uk', en: 'en', ru: 'ru' };
const field = 'w-full bg-stone-100 border border-stone-200 text-stone-900 p-2.5 text-xs outline-none focus:border-stone-400 rounded-xl';

export const countryName = (destination, loc) => {
  const locale = loc(LOCALES.ua, LOCALES.en, LOCALES.ru);
  try {
    return new Intl.DisplayNames([locale], { type: 'region' }).of(destination.code);
  } catch {
    return destination.country;
  }
};

export default function InternationalDelivery({ destinations, value, onChange }) {
  const { loc } = useTranslation();
  const { formatPrice } = useCurrency();
  const carriers = getCarriers(loc);
  const destination = destinations.find((d) => d.country === value.country);
  const selected = destination?.options.find((o) => o.carrier === value.carrier) || destination?.options[0];

  const set = (key) => (e) => onChange({ ...value, [key]: e.target.value });

  const sorted = [...destinations].sort((a, b) => countryName(a, loc).localeCompare(countryName(b, loc)));

  return (
    <div className="space-y-4 text-xs">
      <label className="block">
        <span className="text-stone-600 mb-2 block font-bold">{loc('Країна', 'Country', 'Страна')}</span>
        <select value={value.country} onChange={set('country')} className={`${field} cursor-pointer`}>
          <option value="">{loc('Оберіть країну', 'Select a country', 'Выберите страну')}</option>
          {sorted.map((d) => <option key={d.code} value={d.country}>{countryName(d, loc)}</option>)}
        </select>
      </label>

      <p className="text-stone-500">
        {loc('Немає вашої країни? Напишіть нам у ', 'Your country is not listed? Message us on ', 'Нет вашей страны? Напишите нам в ')}
        <a href="https://t.me/eraserhead_store" target="_blank" rel="noreferrer" className="underline text-stone-800">Telegram</a>
        {loc(' — порахуємо доставку.', ' and we will quote the shipping.', ' — посчитаем доставку.')}
      </p>

      {destination && (
        <>
          <div>
            <span className="text-stone-600 mb-2 block font-bold">{loc('Служба доставки', 'Carrier', 'Служба доставки')}</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {destination.options.map((option) => {
                const isSelected = selected.carrier === option.carrier;
                return (
                  <button
                    key={option.carrier}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => onChange({ ...value, carrier: option.carrier })}
                    className={`flex items-center gap-2.5 p-3 text-left border transition-all cursor-pointer rounded-xl ${isSelected
                      ? 'border-stone-900 bg-white ring-1 ring-stone-900'
                      : 'border-stone-200 bg-stone-100 hover:border-stone-300'}`}
                  >
                    <CarrierLogo carrier={option.carrier} className="w-8 h-8" />
                    <span className="flex-1 min-w-0">
                      <span className="block font-bold text-stone-900">
                        {carriers.find((c) => c.id === option.carrier)?.name || option.carrier}
                      </span>
                      {option.fromDays && (
                        <span className="block text-stone-500">
                          {loc(`від ${option.fromDays} робочих днів`, `from ${option.fromDays} business days`, `от ${option.fromDays} рабочих дней`)}
                        </span>
                      )}
                    </span>
                    <span className="font-bold text-stone-900 whitespace-nowrap">{formatPrice(option.costUah)}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_9rem] gap-4">
            <label className="block">
              <span className="text-stone-500 mb-1 block">{loc('Місто латиницею *', 'City *', 'Город латиницей *')}</span>
              <input value={value.city} onChange={set('city')} className={field} autoComplete="address-level2" />
            </label>
            <label className="block">
              <span className="text-stone-500 mb-1 block">{loc('Поштовий індекс *', 'Postal code *', 'Почтовый индекс *')}</span>
              <input value={value.zip} onChange={set('zip')} className={field} autoComplete="postal-code" />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-stone-500 mb-1 block">
                {loc('Адреса латиницею: вулиця, будинок, квартира (для штатів — і штат) *', 'Address: street, building, apartment (and state, if any) *', 'Адрес латиницей: улица, дом, квартира (для США — и штат) *')}
              </span>
              <input value={value.address} onChange={set('address')} className={field} autoComplete="street-address" />
            </label>
          </div>

          <p className="border border-stone-200 bg-stone-100 p-3 text-stone-700 leading-relaxed rounded-xl">
            {loc(
              'Мито й податки вашої країни не входять у ціну — їх сплачує отримувач при отриманні. За кордон відправляємо лише після повної онлайн-оплати.',
              'Customs duties and taxes of your country are not included and are paid by the recipient. International orders require full online payment.',
              'Пошлины и налоги вашей страны не входят в цену — их платит получатель при получении. За границу отправляем только после полной онлайн-оплаты.'
            )}
          </p>
        </>
      )}
    </div>
  );
}
