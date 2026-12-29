import React, { useEffect, useState } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { useTranslation } from '../i18n';
import { startWayForPayPayment } from '../wayforpay';
import { API_URL } from '../config';
import { isNpNumber } from '../components/CarrierLogo';

export default function ConfirmationPage(){
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { t, lang, loc } = useTranslation();

  const savedAccount = (() => {
    try {
      return JSON.parse(sessionStorage.getItem("lastOrderAccount") || "{}");
    } catch {
      return {};
    }
  })();

  const clientCreated = location.state?.clientCreated || savedAccount.clientCreated;
  const clientEmail = location.state?.email || savedAccount.email;

  const searchParams = new URLSearchParams(location.search);
  const isApprovedFromUrl = 
    searchParams.get("paid") === "1" || 
    searchParams.get("status") === "Approved" ||
    searchParams.get("transactionStatus") === "Approved";
  const wasApproved = isApprovedFromUrl || Boolean(location.state?.paid);

  const [orderStatus, setOrderStatus] = useState("Pending");
  // Адресу можно подделать, поэтому оплату подтверждает только статус с сервера
  const [verifying, setVerifying] = useState(wasApproved);
  const [paymentMethod, setPaymentMethod] = useState(location.state?.paymentMethod || "WayForPay");
  const [orderData, setOrderData] = useState(null);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    let timer;

    const syncStatus = async (attempt) => {
      let status = null;
      let trackingNumber = null;
      try {
        const res = await fetch(`${API_URL}/Order/getOrderStatus/${id}`);
        if (res.ok) {
          const data = await res.json();
          if (cancelled) return;
          status = data.status;
          trackingNumber = data.trackingNumber;
          setOrderData(data);
          setOrderStatus(status);
          if (data.paymentMethod) setPaymentMethod(data.paymentMethod);
        }
      } catch (err) {
        console.error("Fetch status error:", err);
      }
      if (cancelled) return;

      // Подтверждение от WayForPay может прийти чуть позже редиректа
      const unpaid = !status || ["Draft", "Pending", "Awaiting_Payment"].includes(status);
      // ТТН формируется уже после оплаты, в фоне — дожидаемся и его
      const waitingTtn = ["Paid", "Prepaid_Deposit"].includes(status) && !trackingNumber;
      if (!(wasApproved && unpaid && attempt < 5)) setVerifying(false);
      if ((wasApproved && unpaid && attempt < 5) || (waitingTtn && attempt < 15)) {
        timer = setTimeout(() => syncStatus(attempt + 1), 2000);
      }
    };

    syncStatus(0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [id, wasApproved]);

  const isCod = paymentMethod === "Cash on Delivery" || paymentMethod === "COD" || paymentMethod === "PreOrder_Deposit";
  const isPaid = ["Paid", "Shipped", "Completed"].includes(orderStatus);
  const isPrepaid = orderStatus === "Prepaid_Deposit";
  const isPending = !isPaid && !isPrepaid && !verifying;
  const hasPreOrder = Boolean(orderData?.hasPreOrder);
  const requiredDeposit = orderData?.requiredDeposit || (hasPreOrder ? Math.round((orderData?.preOrderSum || 0) * 0.5) : 150);
  const dueOnDelivery = orderData?.dueOnDelivery ?? 0;

  const handlePayWayForPay = () => {
    setPaying(true);
    startWayForPayPayment({
      orderId: id,
      onError: (err) => {
        alert(err.message || "Помилка при запуску оплати");
        setPaying(false);
      }
    });
  };

  const SuccessIcon = () => {
    return (
      <div className="relative flex items-center justify-center w-32 h-32">
        <div className="absolute w-40 h-40 border border-stone-200 rotate-[30deg]"></div>
        <div className="absolute w-40 h-40 border border-stone-200 rotate-[15deg]"></div>
        <div className={`absolute w-40 h-40 border ${isPaid || isPrepaid ? 'border-emerald-300 bg-emerald-50' : 'border-stone-400 bg-stone-100'} flex items-center justify-center`}>
          <svg 
            width="34" 
            height="34" 
            viewBox="0 0 24 24" 
            fill="none" 
            stroke={isPaid || isPrepaid ? "#34d399" : "white"} 
            strokeWidth="1.5" 
            strokeLinecap="round" 
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
        </div>
      </div>
    );
  };

  return (
    <div className='w-full flex justify-center bg-stone-50 min-h-screen py-12'>
      <div className='flex flex-col items-center justify-center w-full max-w-2xl px-6'>
        
        <SuccessIcon />

        <p className='mt-14 font-bold text-stone-900 text-3xl text-center'>
          {lang === 'ua' ? 'Замовлення' : lang === 'ru' ? 'Заказ' : 'ORDER'}{' '}
          <span className='text-stone-500'>#{id?.padStart(6, '0')}</span>{' '}
          {lang === 'ua' ? 'Прийнято' : lang === 'ru' ? 'Принят' : 'ACCEPTED'}
        </p>

        {verifying && (
          <p className="mt-4 text-xs text-amber-700 animate-pulse">
            {loc('Перевіряємо оплату…', 'Verifying payment…', 'Проверяем оплату…')}
          </p>
        )}

        {/* Статус оплаты */}
        <div className="mt-4">
          {isPaid ? (
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-emerald-50 border border-emerald-300 text-emerald-700 text-xs font-bold rounded-xl ">
              <span>●</span> {loc('Повністю оплачено · WayForPay approved', 'Fully paid · WayForPay approved', 'Полностью оплачено · WayForPay approved')}
            </span>
          ) : isPrepaid ? (
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-emerald-50 border border-emerald-300 text-emerald-700 text-xs font-bold rounded-xl ">
              <span>●</span> {hasPreOrder 
                ? loc('Передоплата 50% сплачена · передзамовлення', '50% Deposit paid · pre-order', 'Предоплата 50% оплачена · предзаказ')
                : loc('Передоплата 150 ₴ сплачена · оплата при отриманні', '150 ₴ Deposit paid · cash on delivery', 'Предоплата 150 ₴ оплачена · оплата при получении')}
            </span>
          ) : isCod ? (
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-stone-100 border border-stone-200 text-stone-700 text-xs font-bold rounded-xl ">
              <span>○</span> {hasPreOrder 
                ? loc(`Очікується передоплата 50% (${requiredDeposit} ₴)`, `Awaiting 50% deposit (${requiredDeposit} ₴)`, `Ожидается предоплата 50% (${requiredDeposit} ₴)`)
                : loc('Очікується передоплата 150 ₴ за одяг', 'Awaiting 150 ₴ garment deposit', 'Ожидается предоплата 150 ₴ за одежду')}
            </span>
          ) : (
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-stone-100 border border-stone-200 text-stone-700 text-xs font-bold rounded-xl ">
              <span>○</span> {loc('Очікується оплата · awaiting WayForPay', 'Awaiting payment · WayForPay', 'Ожидается оплата · awaiting WayForPay')}
            </span>
          )}
        </div>

        <div className='mt-4 w-full max-w-md text-center'>
          <p className='text-stone-600 text-xs leading-relaxed'>
            {isPaid
              ? loc(
                  'Оплату успішно підтверджено. Замовлення передано на збірку та відправку.',
                  'Payment successfully confirmed. Your order has been dispatched to fulfillment.',
                  'Оплата успешно подтверждена. Заказ передан на комплектацию и отправку.'
                )
              : isPrepaid
              ? (hasPreOrder
                  ? loc(
                      `Передоплату 50% (${requiredDeposit} ₴) успішно отримано! Замовлення передано у виробництво. Залишок вартості одягу (${dueOnDelivery} ₴) ви сплатите при отриманні у відділенні (доставка сплачується окремо за тарифами перевізника).`,
                      `50% deposit (${requiredDeposit} ₴) received! Your order is queued for tailoring. The remaining ${dueOnDelivery} ₴ is paid upon delivery (shipping is paid separately per carrier rates).`,
                      `Предоплата 50% (${requiredDeposit} ₴) успешно получена! Заказ запущен в производство. Остаток стоимости одежды (${dueOnDelivery} ₴) вы оплатите при получении в отделении (доставка оплачивается отдельно по тарифам перевозчика).`
                    )
                  : loc(
                      `Передоплату 150 ₴ за одяг успішно отримано! Замовлення підтверджено. Фінальну суму зменшено на 150 ₴. Залишок вартості товару (${dueOnDelivery} ₴) ви сплатите при отриманні на пошті (доставка сплачується окремо за тарифами перевізника).`,
                      `150 ₴ garment deposit received! Order confirmed. The order total was reduced by 150 ₴. The balance (${dueOnDelivery} ₴) is paid upon pickup at post office (shipping is paid per carrier rates).`,
                      `Предоплата 150 ₴ за одежду успешно получена! Заказ подтвержден. Финальная сумма уменьшена на 150 ₴. Остаток стоимости товара (${dueOnDelivery} ₴) вы оплатите при получении на почте (доставка оплачивается отдельно по тарифам перевозчика).`
                    ))
              : isCod
              ? (hasPreOrder
                  ? loc(
                      `Для замовлень із передзамовленням обов'язкова передоплата складає 50% від вартості одягу (${requiredDeposit} ₴). Фінальна сума при отриманні буде зменшена на цю суму.`,
                      `For pre-order items, mandatory deposit is 50% of the garment cost (${requiredDeposit} ₴). Remaining balance upon pickup will be credited with this deposit.`,
                      `Для заказов с предзаказом обязательная предоплата составляет 50% от стоимости одежды (${requiredDeposit} ₴). Финальная сумма при получении будет уменьшена на эту сумму.`
                    )
                  : loc(
                      `Ваше замовлення зареєстровано. Для відправки необхідно внести обов’язкову передоплату 150 ₴ за одяг. Залишок (${dueOnDelivery} ₴) оплачується при отриманні.`,
                      `Your order has been logged. To dispatch, a mandatory 150 ₴ garment deposit is required. Balance (${dueOnDelivery} ₴) is due upon delivery.`,
                      `Ваш заказ зарегистрирован. Для отправки необходимо внести обязательную предоплату 150 ₴ за одежду. Остаток (${dueOnDelivery} ₴) оплачивается при получении.`
                    ))
              : loc(
                  'Ваше замовлення успішно зареєстровано в системі. Очікується онлайн-оплата.',
                  'Your order has been successfully logged. Awaiting online payment.',
                  'Ваш заказ успешно зарегистрирован в системе. Ожидается онлайн-оплата.'
                )}
          </p>

          {/* Кнопка повторной быстрой оплаты WayForPay если заказ еще не оплачен */}
          {isPending && (
            <div className="mt-6 p-4 bg-white border border-stone-200 space-y-3 shadow-lg rounded-xl">
              <span className="text-[13px] text-stone-700 block font-bold ">
                {isCod 
                  ? (hasPreOrder ? loc(`Внесіть передоплату 50% (${requiredDeposit} ₴) за одяг:`, `Deposit 50% (${requiredDeposit} ₴) for garment:`, `Внесите предоплату 50% (${requiredDeposit} ₴) за одежду:`) : loc('Внесіть передоплату 150 ₴ за одяг:', 'Deposit 150 ₴ for garment:', 'Внесите предоплату 150 ₴ за одежду:'))
                  : loc('Бажаєте завершити оплату зараз?', 'Complete payment now?', 'Желаете завершить оплату сейчас?')}
              </span>
              <button
                type="button"
                disabled={paying}
                onClick={handlePayWayForPay}
                className="w-full py-3.5 bg-stone-900 text-white text-xs font-bold hover:bg-stone-700 transition-colors cursor-pointer rounded-xl"
              >
                {paying 
                  ? loc('Запуск WayForPay...', 'Launching WayForPay...', 'Запуск WayForPay...') 
                  : isCod 
                  ? loc(`Сплатити передоплату ${requiredDeposit} ₴ (WayForPay)`, `Pay ${requiredDeposit} ₴ deposit (WayForPay)`, `Оплатить предоплату ${requiredDeposit} ₴ (WayForPay)`) 
                  : loc('Оплатити через WayForPay', 'Pay via WayForPay', 'Оплатить через WayForPay')}
              </button>
            </div>
          )}

          {clientCreated && (
            <div className="mt-6 border border-stone-200 bg-white p-5 text-left shadow-lg rounded-xl">
              <p className="text-xs text-stone-600 leading-relaxed">
                {lang === 'ua' ? 'Для вас створено акаунт покупця: ' : lang === 'ru' ? 'Для вас создан аккаунт покупателя: ' : 'Customer account created: '}
                <strong className="text-stone-900">{clientEmail}</strong>.
              </p>
              <p className="text-[13px] text-stone-500 mt-2">
                {lang === 'ua' 
                  ? 'Згенерований пароль для входу надіслано на вашу пошту. Ви можете використовувати його для перегляду статусу замовлення.'
                  : lang === 'ru'
                  ? 'Сгенерированный пароль для входа отправлен на вашу почту. Вы можете использовать его для отслеживания заказа.'
                  : 'An access password has been dispatched to your email. You can use it to track your orders.'}
              </p>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-4 mt-7">
          {isNpNumber(orderData?.trackingNumber) ? (
            <a 
              href={`https://novaposhta.ua/tracking/${orderData.trackingNumber}`}
              target="_blank"
              rel="noopener noreferrer"
              className='bg-amber-400 text-[#1c1917] py-4 px-8 hover:bg-amber-300 transition-colors active:scale-95 cursor-pointer font-bold text-[13px] shadow-md inline-flex items-center gap-2'>
              {loc('Відстежити на Новій Пошті ↗', 'Track on Nova Poshta ↗', 'Отследить на Новой Почте ↗')}
            </a>
          ) : (
            <button 
              onClick={() => navigate("/profile")}
              className='bg-stone-100 text-stone-800 border border-stone-200 py-4 px-8 hover:bg-stone-200 hover:text-stone-900 transition-colors active:scale-95 cursor-pointer font-bold text-[13px] rounded-xl '>
              {loc('Мої замовлення', 'My orders', 'Мои заказы')}
            </button>
          )}

          <button 
            onClick={() => navigate("/catalog")}
            className='bg-stone-900 text-white py-4 px-10 hover:bg-stone-700 transition-colors active:scale-95 cursor-pointer font-bold text-[13px] rounded-xl '>
            {t("catalog_title") || "CATALOG"}
          </button>
        </div>
      </div>
    </div>
  );
}
