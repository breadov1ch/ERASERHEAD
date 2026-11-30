import React, { useState, useEffect } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { useTranslation } from '../i18n';
import { API_URL } from '../config';

export default function TrackingPage() {
  const { trackingNumber: paramTtn } = useParams();
  const [searchParams] = useSearchParams();
  const { loc } = useTranslation();

  const [ttnInput, setTtnInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [trackingData, setTrackingData] = useState(null);
  const [copied, setCopied] = useState(false);

  // Демонстрационные номера для быстрого тестирования разных статусов
  const DEMO_PRESETS = [
    { label: loc('В дорозі', 'In transit', 'В пути'), ttn: '20450918237461', step: 2 },
    { label: loc('У відділенні', 'At branch', 'В отделении'), ttn: '20450982736452', step: 3 },
    { label: loc('Отримано', 'Delivered', 'Получено'), ttn: '20450192837465', step: 4 }
  ];

  const fetchTracking = async (numberToTrack) => {
    const cleanNumber = (numberToTrack || ttnInput).trim().replace(/[\s-]/g, '');
    if (!cleanNumber) {
      setError(loc('Введіть номер ТТН', 'Please enter waybill number', 'Введите номер ТТН'));
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await fetch(`${API_URL}/api/delivery/track/${cleanNumber}`);
      if (!response.ok) {
        const errJson = await response.json().catch(() => null);
        throw new Error(errJson?.message || loc('Посилку за цим номером не знайдено', 'Shipment not found for this number', 'Посылка по этому номеру не найдена'));
      }

      const data = await response.json();
      setTrackingData(data);
      setTtnInput(cleanNumber);
    } catch (err) {
      console.error(err);
      setError(err.message || loc('Помилка отримання даних трекінгу', 'Error fetching tracking details', 'Ошибка получения данных трекинга'));
      setTrackingData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const queryTtn = searchParams.get('ttn');
    const target = paramTtn || queryTtn;
    if (target) {
      setTtnInput(target);
      fetchTracking(target);
    } else {
      // По умолчанию подставляем тестовый номер "В дорозі"
      const defaultTtn = '20450918237461';
      setTtnInput(defaultTtn);
      fetchTracking(defaultTtn);
    }
  }, [paramTtn, searchParams]);

  const handleSubmit = (e) => {
    e.preventDefault();
    fetchTracking(ttnInput);
  };

  const copyTtn = () => {
    if (!trackingData?.trackingNumber) return;
    navigator.clipboard.writeText(trackingData.trackingNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const getStepProgressPercent = (step) => {
    switch (step) {
      case 1: return 12;
      case 2: return 50;
      case 3: return 85;
      case 4: return 100;
      default: return 50;
    }
  };

  return (
    <div className="min-h-screen bg-[#0e0e0e] text-zinc-200 font-mono py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Заголовок страницы */}
        <div className="border-b border-zinc-800 pb-5">
          <div className="flex items-center gap-3">
            <span className="w-2.5 h-2.5 bg-amber-400 rounded-full animate-ping"></span>
            <span className="text-[11px] tracking-[0.3em] uppercase text-zinc-500 font-bold">
              LOGISTICS // PARCEL_STATUS
            </span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-black uppercase text-white mt-2 tracking-tight">
            {loc('Відстеження посилки', 'Parcel Tracking', 'Отслеживание посылки')}
          </h1>
          <p className="text-xs text-zinc-400 mt-2 max-w-2xl leading-relaxed">
            {loc(
              'Дізнайтесь статус та місцезнаходження вашого замовлення ERASERHEAD у реальному часі за 14-значним номером експрес-накладної Нової Пошти.',
              'Track your ERASERHEAD parcel status and real-time transit location using the 14-digit Nova Poshta waybill number.',
              'Узнайте статус и местонахождение вашего заказа ERASERHEAD в реальном времени по 14-значному номеру экспресс-накладной Новой Почты.'
            )}
          </p>
        </div>

        {/* Форма ввода номера ТТН */}
        <div className="bg-[#141414] border border-zinc-800 p-4 sm:p-6 shadow-xl relative">
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-grow">
              <input
                type="text"
                value={ttnInput}
                onChange={(e) => setTtnInput(e.target.value)}
                placeholder="20450918237461"
                className="w-full bg-black border border-zinc-700 px-4 py-3 text-sm sm:text-base text-white tracking-widest font-mono outline-none focus:border-amber-400 uppercase transition-colors"
              />
              <span className="absolute right-3 top-3.5 text-xs text-zinc-500 font-mono">
                ТТН
              </span>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="py-3 px-8 bg-amber-400 hover:bg-amber-300 text-black font-black text-xs uppercase tracking-[0.2em] font-mono transition-colors disabled:opacity-50 cursor-pointer shadow-md shrink-0"
            >
              {loading ? loc('ПОШУК...', 'SEARCHING...', 'ПОИСК...') : loc('ВІДСТЕЖИТИ', 'TRACK PARCEL', 'ОТСЛЕДИТЬ')}
            </button>
          </form>

          {/* Быстрые демо-кнопки */}
          <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-zinc-800/80">
            <span className="text-[10px] text-zinc-500 uppercase tracking-widest mr-1">
              {loc('Швидкий тест:', 'Quick test:', 'Быстрый тест:')}
            </span>
            {DEMO_PRESETS.map((demo) => (
              <button
                key={demo.ttn}
                type="button"
                onClick={() => {
                  setTtnInput(demo.ttn);
                  fetchTracking(demo.ttn);
                }}
                className={`text-[11px] px-2.5 py-1 border transition-colors font-mono cursor-pointer ${
                  trackingData?.trackingNumber === demo.ttn
                    ? 'bg-amber-400/10 border-amber-400 text-amber-400 font-bold'
                    : 'bg-zinc-900 border-zinc-700 text-zinc-400 hover:border-zinc-500 hover:text-white'
                }`}
              >
                {demo.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="mt-4 p-3 bg-red-950/60 border border-red-700/80 text-red-300 text-xs font-mono">
              [ERROR]: {error}
            </div>
          )}
        </div>

        {/* Результаты отслеживания */}
        {trackingData && (
          <div className="space-y-6 animate-fadeIn">
            
            {/* Карточка основного статуса */}
            <div className="bg-[#141414] border border-zinc-700 p-6 shadow-xl relative overflow-hidden">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
                <div>
                  <span className="text-[10px] text-zinc-500 uppercase tracking-widest block font-mono">
                    {loc('ЕКСПРЕС-НАКЛАДНА', 'WAYBILL NUMBER', 'ЭКСПРЕСС-НАКЛАДНАЯ')}
                  </span>
                  <div className="flex items-center gap-3 mt-1">
                    <span className="text-xl sm:text-2xl font-black text-amber-400 tracking-widest font-mono">
                      {trackingData.trackingNumber}
                    </span>
                    <button
                      type="button"
                      onClick={copyTtn}
                      className="text-[10px] uppercase font-bold tracking-wider px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-600 transition-colors"
                    >
                      {copied ? '✓ ' + loc('СКОПІЙОВАНО', 'COPIED', 'СКОПИРОВАНО') : loc('КОПІЯ', 'COPY', 'КОПИЯ')}
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-emerald-400 rounded-full animate-pulse"></span>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 font-mono bg-emerald-950/60 border border-emerald-800/80 px-3 py-1">
                    {trackingData.statusName}
                  </span>
                </div>
              </div>

              {/* ИНТЕРАКТИВНЫЙ ТАЙМЛАЙН / СТЕППЕР ЭТАПОВ ДОСТАВКИ */}
              <div className="py-8">
                <div className="relative">
                  {/* Фоновая линия прогресса */}
                  <div className="absolute top-1/2 left-0 right-0 h-1 bg-zinc-800 -translate-y-1/2"></div>
                  {/* Активная светящаяся линия прогресса */}
                  <div 
                    className="absolute top-1/2 left-0 h-1 bg-amber-400 -translate-y-1/2 transition-all duration-700 shadow-[0_0_12px_rgba(251,191,36,0.5)]"
                    style={{ width: `${getStepProgressPercent(trackingData.currentStep)}%` }}
                  ></div>

                  {/* Точки этапов */}
                  <div className="relative flex justify-between">
                    {[
                      { step: 1, label: loc('Оформлено', 'Created', 'Оформлено'), code: '01' },
                      { step: 2, label: loc('В дорозі', 'In transit', 'В пути'), code: '02' },
                      { step: 3, label: loc('У відділенні', 'At branch', 'В отделении'), code: '03' },
                      { step: 4, label: loc('Отримано', 'Delivered', 'Получено'), code: '04' }
                    ].map((s) => {
                      const isPassed = trackingData.currentStep >= s.step;
                      const isCurrent = trackingData.currentStep === s.step;

                      return (
                        <div key={s.step} className="flex flex-col items-center">
                          <div 
                            className={`w-9 h-9 flex items-center justify-center font-black text-xs font-mono border-2 transition-all duration-300 ${
                              isCurrent
                                ? 'bg-amber-400 text-black border-amber-300 scale-110 shadow-[0_0_15px_rgba(251,191,36,0.7)]'
                                : isPassed
                                  ? 'bg-zinc-900 text-amber-400 border-amber-500'
                                  : 'bg-black text-zinc-600 border-zinc-800'
                            }`}
                          >
                            {isPassed && !isCurrent ? '✓' : s.code}
                          </div>
                          <span className={`text-[11px] font-bold uppercase tracking-wider mt-2 font-mono text-center max-w-[80px] sm:max-w-none ${
                            isCurrent ? 'text-amber-400' : isPassed ? 'text-zinc-200' : 'text-zinc-600'
                          }`}>
                            {s.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Детализированные этапы с описанием */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-4 border-t border-zinc-800">
                {trackingData.stages?.map((stage) => (
                  <div 
                    key={stage.step}
                    className={`p-3.5 border transition-all ${
                      stage.isCurrent
                        ? 'bg-amber-950/20 border-amber-500/80 shadow-md'
                        : stage.isCompleted
                          ? 'bg-zinc-900/60 border-zinc-700/80'
                          : 'bg-black/40 border-zinc-800/60 opacity-50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className={stage.isCurrent ? 'text-amber-400' : stage.isCompleted ? 'text-white' : 'text-zinc-500'}>
                        {stage.step}. {stage.title}
                      </span>
                      <span className="text-[10px] text-zinc-400 font-mono">{stage.date}</span>
                    </div>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-snug">
                      {stage.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Сетка ключевых параметров посылки */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              
              {/* Маршрут */}
              <div className="bg-[#141414] border border-zinc-800 p-4">
                <span className="text-[10px] text-zinc-500 uppercase tracking-widest block font-mono">
                  {loc('МАРШРУТ ДОСТАВКИ', 'DELIVERY ROUTE', 'МАРШРУТ ДОСТАВКИ')}
                </span>
                <p className="text-white font-bold text-sm mt-1">
                  {trackingData.citySender || 'Дніпро'} → {trackingData.cityRecipient || 'Київ'}
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">Нова Пошта (Express)</p>
              </div>

              {/* Пункт выдачи */}
              <div className="bg-[#141414] border border-zinc-800 p-4">
                <span className="text-[10px] text-zinc-500 uppercase tracking-widest block font-mono">
                  {loc('ПУНКТ ВИДАЧІ / ВІДДІЛЕННЯ', 'PICKUP BRANCH', 'ПУНКТ ВЫДАЧИ / ОТДЕЛЕНИЕ')}
                </span>
                <p className="text-white font-bold text-xs mt-1 leading-snug">
                  {trackingData.warehouseRecipient || loc('Відділення №1: вул. Хрещатик, 22', 'Branch #1: Khreshchatyk str. 22', 'Отделение №1: ул. Крещатик, 22')}
                </p>
              </div>

              {/* Дата доставки */}
              <div className="bg-[#141414] border border-zinc-800 p-4">
                <span className="text-[10px] text-zinc-500 uppercase tracking-widest block font-mono">
                  {loc('ОРІЄНТОВНА ДОСТАВКА', 'ESTIMATED DELIVERY', 'ОРИЕНТИРОВОЧНАЯ ДОСТАВКА')}
                </span>
                <p className="text-amber-400 font-black text-sm mt-1">
                  {trackingData.actualDeliveryDate || trackingData.scheduledDeliveryDate || '30.11.2026'}
                </p>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  {trackingData.actualDeliveryDate ? loc('Посилку видано', 'Package delivered', 'Посылка выдана') : loc('Очікується прибуття', 'Expected arrival', 'Ожидается прибытие')}
                </p>
              </div>

              {/* Вес посылки */}
              <div className="bg-[#141414] border border-zinc-800 p-4">
                <span className="text-[10px] text-zinc-500 uppercase tracking-widest block font-mono">
                  {loc('ВАГА ВІДПРАВЛЕННЯ', 'PARCEL WEIGHT', 'ВЕС ОТПРАВЛЕНИЯ')}
                </span>
                <p className="text-white font-black text-sm mt-1">
                  {trackingData.weightKg ? `${trackingData.weightKg} кг` : '0.10 кг'} 
                  <span className="text-xs text-zinc-400 font-normal ml-1">
                    ({Math.round((trackingData.weightKg || 0.1) * 1000)} г)
                  </span>
                </p>
              </div>

              {/* Оголошена вартість */}
              <div className="bg-[#141414] border border-zinc-800 p-4">
                <span className="text-[10px] text-zinc-500 uppercase tracking-widest block font-mono">
                  {loc('ОГОЛОШЕНА ВАРТІСТЬ', 'DECLARED VALUE', 'ОБЪЯВЛЕННАЯ СТОИМОСТЬ')}
                </span>
                <p className="text-white font-black text-sm mt-1 font-mono">
                  {trackingData.declaredCost ? `${trackingData.declaredCost} ₴` : '3 200 ₴'}
                </p>
              </div>

              {/* Доплата при отриманні (післяплата) */}
              {trackingData.redeliverySum > 0 && (
                <div className="bg-amber-950/20 border border-amber-600/60 p-4">
                  <span className="text-[10px] text-amber-400 uppercase tracking-widest block font-mono font-bold">
                    {loc('ДО СПЛАТИ ПРИ ОТРИМАННІ', 'PAY UPON PICKUP', 'К ОПЛАТЕ ПРИ ПОЛУЧЕНИИ')}
                  </span>
                  <p className="text-amber-400 font-black text-base mt-1 font-mono">
                    {trackingData.redeliverySum} ₴
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-0.5">
                    {loc('Залишок 50% / Післяплата за одяг', 'Remaining 50% / Balance on delivery', 'Остаток 50% / Наложенный платеж')}
                  </p>
                </div>
              )}

              {/* Вартість доставки */}
              <div className="bg-[#141414] border border-zinc-800 p-4">
                <span className="text-[10px] text-zinc-500 uppercase tracking-widest block font-mono">
                  {loc('ДОСТАВКА (ПЕРЕВІЗНИК)', 'DELIVERY FEE', 'ДОСТАВКА (ПЕРЕВОЗЧИК)')}
                </span>
                <p className="text-white font-black text-sm mt-1 font-mono">
                  {trackingData.deliveryCost ? `${trackingData.deliveryCost} ₴` : '70 ₴'}
                </p>
                <p className="text-[11px] text-zinc-500 mt-0.5">
                  {loc('Сплачується окремо на пошті', 'Paid separately at branch', 'Оплачивается отдельно на почте')}
                </p>
              </div>

              {/* Офіційний сайт Нової Пошти */}
              <div className="bg-[#141414] border border-zinc-800 p-4 flex flex-col justify-between">
                <span className="text-[10px] text-zinc-500 uppercase tracking-widest block font-mono">
                  {loc('ОФІЦІЙНИЙ ТРЕКІНГ', 'OFFICIAL TRACKING', 'ОФИЦИАЛЬНЫЙ ТРЕКИНГ')}
                </span>
                <a
                  href={`https://novaposhta.ua/tracking/?cargo_number=${trackingData.trackingNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 text-xs uppercase font-bold text-amber-400 hover:text-amber-300 underline font-mono inline-flex items-center gap-1"
                >
                  Перевірити на novaposhta.ua ↗
                </a>
              </div>
            </div>

            {/* Кнопка возврата в каталог */}
            <div className="flex justify-center pt-4">
              <Link
                to="/catalog"
                className="text-xs uppercase tracking-widest font-bold px-6 py-3 border border-zinc-700 bg-black hover:bg-white hover:text-black transition-colors"
              >
                ← {loc('ПОВЕРНУТИСЯ ДО КАТАЛОГУ', 'BACK TO CATALOG', 'ВЕРНУТЬСЯ В КАТАЛОГ')}
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
