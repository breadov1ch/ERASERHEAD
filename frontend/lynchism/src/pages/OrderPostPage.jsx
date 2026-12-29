import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { refreshTokens } from '../api';
import { getGuestCart, clearGuestCart, mergeGuestCartWithServer } from '../cartManager';
import { API_URL } from '../config';
import { useTranslation } from '../i18n';
import { useCurrency } from '../currency';
import { startWayForPayPayment } from '../wayforpay';
import DeliverySelector, { getCarriers } from '../components/DeliverySelector';
import InternationalDelivery, { countryName } from '../components/InternationalDelivery';
import CarrierLogo from '../components/CarrierLogo';
import { XMarkIcon } from '@heroicons/react/24/outline';
import PeekingEraser from '../components/PeekingEraser';

const getUserEmailFromToken = () => {
  try {
    const token = localStorage.getItem("access_token");
    if (!token) return "";
    const base64Url = token.split('.')[1];
    if (!base64Url) return "";
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const decoded = JSON.parse(jsonPayload);
    return (
      decoded?.email ||
      decoded?.emailaddress ||
      decoded?.["http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress"] ||
      ""
    );
  } catch (e) {
    return "";
  }
};

const CHECKOUT_DRAFT_KEY = "eraserhead_checkout_draft";

const readCheckoutDraft = () => {
  try {
    const raw = localStorage.getItem(CHECKOUT_DRAFT_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
};

export default function OrderPostPage({ removeItem }) {
  const { t, loc } = useTranslation();
  const { formatPrice } = useCurrency();
  const initialDraft = readCheckoutDraft();
  const [cartItems, setCartItems] = useState([]);
  const [loadingCart, setLoadingCart] = useState(true);
  const [email, setEmail] = useState(() => getUserEmailFromToken() || initialDraft.email || "");
  const [phoneNumber, setPhoneNumber] = useState(() => initialDraft.phoneNumber || "");
  const [firstName, setFirstName] = useState(() => initialDraft.firstName || "");
  const [lastName, setLastName] = useState(() => initialDraft.lastName || "");
  const [middleName, setMiddleName] = useState(() => initialDraft.middleName || "");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const isLoggedIn = Boolean(localStorage.getItem("access_token"));

  // Автозбереження контактних даних для зручності при повторних замовленнях
  useEffect(() => {
    try {
      localStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify({
        email,
        phoneNumber,
        firstName,
        lastName,
        middleName
      }));
    } catch {}
  }, [email, phoneNumber, firstName, lastName, middleName]);

  // Сброс блокировки при закрытии виджета оплаты WayForPay
  useEffect(() => {
    const handleWfpMessage = (event) => {
      const data = event.data;
      if (
        data === "WfpWidgetClose" ||
        data === "close" ||
        (typeof data === "object" && (data?.type === "WfpWidgetClose" || data?.reason === "WfpWidgetEventClose"))
      ) {
        setSubmitting(false);
      }
    };
    window.addEventListener("message", handleWfpMessage);
    return () => window.removeEventListener("message", handleWfpMessage);
  }, []);

  // Доставка перевозчиком (Нова Пошта / Укрпошта / Meest)
  const [deliveryInfo, setDeliveryInfo] = useState({
    carrier: 'Нова Пошта',
    carrierId: 'Nova Poshta',
    deliveryType: 'Відділення',
    deliveryTypeId: 'Warehouse',
    city: 'Дніпро',
    branch: 'Відділення №1: вул. Повітряна, 2',
    fullAddress: 'Дніпро, Відділення №1: вул. Повітряна, 2',
    deliveryCost: 0,
    timeEstimate: '1-2 дні'
  });

  const handleDeliveryChange = useCallback((newInfo) => {
    setDeliveryInfo(newInfo);
  }, []);

  // Доставка за кордон: країни й тарифи віддає сервер, він же рахує вартість замовлення
  const [isAbroad, setIsAbroad] = useState(false);
  const [destinations, setDestinations] = useState([]);
  const [abroad, setAbroad] = useState({ country: '', carrier: '', city: '', zip: '', address: '' });

  useEffect(() => {
    fetch(`${API_URL}/Delivery/international`)
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setDestinations(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, []);

  const destination = destinations.find((d) => d.country === abroad.country);
  const abroadOption = destination?.options.find((o) => o.carrier === abroad.carrier) || destination?.options[0];
  const abroadCarrierName = abroadOption && (getCarriers(loc).find((c) => c.id === abroadOption.carrier)?.name || abroadOption.carrier);
  const abroadCost = isAbroad && abroadOption ? abroadOption.costUah : 0;
  const carrierLabel = isAbroad
    ? [abroadCarrierName, destination && countryName(destination, loc)].filter(Boolean).join(', ')
    : deliveryInfo.carrier;

  // Промокоды
  const [promoInput, setPromoInput] = useState("");
  const [appliedPromo, setAppliedPromo] = useState(null);
  const [promoMsg, setPromoMsg] = useState("");
  const [promoError, setPromoError] = useState("");
  const [checkingPromo, setCheckingPromo] = useState(false);

  // Расчет стоимости товаров
  const subtotal = cartItems.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const hasPreOrder = cartItems.some(item => Boolean(item.isPreOrder || item.product?.isPreOrder));

  // Способ оплаты:
  // Для обычных товаров: "WayForPay" (100%) или "Cash on Delivery" (наложка с 150 грн)
  // Для предзаказа: только 100% (WayForPay) или 50% (PreOrder_Deposit)
  const [paymentMethod, setPaymentMethod] = useState("WayForPay");

  // За кордон — тільки повна онлайн-оплата
  useEffect(() => {
    if (isAbroad && paymentMethod !== "WayForPay") setPaymentMethod("WayForPay");
  }, [isAbroad, paymentMethod]);

  useEffect(() => {
    if (hasPreOrder) {
      if (paymentMethod !== "WayForPay" && paymentMethod !== "PreOrder_Deposit") {
        setPaymentMethod("WayForPay");
      }
    } else {
      if (paymentMethod === "PreOrder_Deposit") {
        setPaymentMethod("Cash on Delivery");
      }
    }
  }, [hasPreOrder, paymentMethod]);

  const discountAmount = appliedPromo ? Number(appliedPromo.discount || 0) : 0;
  const discountedSubtotal = Math.max(0, subtotal - discountAmount);

  // Бесплатная доставка строго от 2000 ₴ при 100% полной оплате (WayForPay)
  const isFreeDeliveryEligible = !isAbroad && discountedSubtotal >= 2000;
  const isFreeDeliveryApplied = isFreeDeliveryEligible && paymentMethod === "WayForPay";

  // Расчет предоплаты строго:
  // Для обычных товаров: 150 ₴ (покрывает доставку в обе стороны)
  // Для предзаказа: 50% от суммы со скидкой
  const depositDueNow = hasPreOrder
    ? Math.round(discountedSubtotal * 0.5)
    : 150;

  // Остаток к доплате при получении посылки на почте
  const dueOnDelivery = Math.max(0, discountedSubtotal - depositDueNow);

  // Полная итоговая сумма заказа
  const total = discountedSubtotal + abroadCost;

  const phoneDigits = phoneNumber.replace(/\D/g, '');
  const isPhoneValid = phoneDigits.length >= 10 && phoneDigits.length <= 15;
  const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const needsMiddleName = !isAbroad && deliveryInfo.carrierId === 'Ukrposhta';
  const isMiddleNameValid = needsMiddleName ? Boolean(middleName.trim()) : true;

  // Міжнародні накладні заповнюються латиницею, а телефон потрібен з кодом країни
  const hasCyrillic = /[\u0400-\u04FF]/.test(`${firstName}${lastName}${abroad.city}${abroad.address}`);
  const abroadError = !isAbroad ? "" :
    !abroadOption ? loc("Оберіть країну доставки", "Select a delivery country", "Выберите страну доставки") :
    !abroad.city.trim() || !abroad.zip.trim() || !abroad.address.trim() ? loc("Вкажіть місто, поштовий індекс та адресу", "Enter city, postal code and address", "Укажите город, почтовый индекс и адрес") :
    hasCyrillic ? loc("Для відправки за кордон пишіть ім'я, прізвище та адресу латиницею", "Use Latin letters for your name and address", "Для отправки за границу пишите имя, фамилию и адрес латиницей") :
    !phoneNumber.trim().startsWith("+") ? loc("Вкажіть телефон з кодом країни (+...)", "Enter the phone number with country code (+...)", "Укажите телефон с кодом страны (+...)") :
    "";
  const hasAddress = isAbroad ? !abroadError : Boolean(deliveryInfo.fullAddress);

  const isFormValid = Boolean(
    isEmailValid &&
    isPhoneValid &&
    firstName.trim() &&
    lastName.trim() &&
    isMiddleNameValid &&
    hasAddress &&
    cartItems.length > 0 &&
    termsAccepted
  );

  useEffect(() => {
    const loadCart = async () => {
      setLoadingCart(true);
      const token = localStorage.getItem("access_token");

      if (!token) {
        const guestItems = getGuestCart().map(item => ({
          productId: item.productId,
          productName: item.name,
          price: item.price,
          size: item.size,
          color: item.color || "",
          quantity: item.quantity,
          isPreOrder: Boolean(item.isPreOrder)
        }));
        setCartItems(guestItems);
        setLoadingCart(false);
        return;
      }

      await mergeGuestCartWithServer(token);

      try {
        let response = await fetch(`${API_URL}/Cart/get-cart`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          }
        });

        if (response.status === 401) {
          const refreshed = await refreshTokens();
          if (refreshed) {
            const freshToken = localStorage.getItem("access_token");
            response = await fetch(`${API_URL}/Cart/get-cart`, {
              method: "GET",
              headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${freshToken}`
              }
            });
          }
        }

        if (response.ok) {
          const data = await response.json();
          setCartItems(data);
        }
      } catch (err) {
        console.error("Cart fetch error:", err);
      } finally {
        setLoadingCart(false);
      }
    };

    loadCart();
  }, []);

  // Автоматическая подстановка email и имени пользователя, если он вошел в аккаунт
  useEffect(() => {
    const loadUserData = async () => {
      const token = localStorage.getItem("access_token");
      if (!token) return;

      const fastEmail = getUserEmailFromToken();
      if (fastEmail) {
        setEmail(prev => prev || fastEmail);
      }

      try {
        let response = await fetch(`${API_URL}/Client/me`, {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${token}`
          }
        });

        if (response.status === 401) {
          const refreshed = await refreshTokens();
          if (refreshed) {
            const freshToken = localStorage.getItem("access_token");
            response = await fetch(`${API_URL}/Client/me`, {
              method: "GET",
              headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${freshToken}`
              }
            });
          }
        }

        if (response.ok) {
          const profile = await response.json();
          if (profile?.email) {
            setEmail(prev => prev || profile.email);
          }
          if (profile?.name) {
            const parts = profile.name.trim().split(/\s+/);
            if (parts.length >= 2) {
              setFirstName(prev => prev || parts[0]);
              setLastName(prev => prev || parts.slice(1).join(" "));
            } else if (parts.length === 1 && parts[0]) {
              setFirstName(prev => prev || parts[0]);
            }
          }
        }
      } catch (err) {
        console.error("Profile fetch error in checkout:", err);
      }
    };

    loadUserData();

    const handleAuthChange = () => {
      loadUserData();
    };
    window.addEventListener("authChanged", handleAuthChange);
    return () => window.removeEventListener("authChanged", handleAuthChange);
  }, []);

  // Применение промокода
  const handleApplyPromo = async () => {
    if (!promoInput.trim()) return;
    setCheckingPromo(true);
    setPromoError("");
    setPromoMsg("");

    try {
      const res = await fetch(`${API_URL}/PromoCode/apply`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: promoInput.trim().toUpperCase(),
          orderAmount: subtotal
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || loc("Недійсний промокод", "Invalid promo code", "Недействительный промокод"));
      }

      setAppliedPromo({
        code: data.code,
        discount: data.discountAmount,
        discountPercent: data.discountPercent
      });
      setPromoMsg(loc(`Промокод застосовано! Знижка: ${data.discountAmount} ₴`, `Promo code applied! Discount: ${data.discountAmount} ₴`, `Промокод применен! Скидка: ${data.discountAmount} ₴`));
    } catch (err) {
      setPromoError(err.message);
    } finally {
      setCheckingPromo(false);
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
    setPromoInput("");
    setPromoMsg("");
    setPromoError("");
  };

  const fetchConfirmOrder = async () => {
    if (!cartItems.length) {
      setErrorMsg(t("checkout_empty_cart") || loc("Ваш кошик порожній", "Your bag is empty", "Ваша корзина пуста"));
      return;
    }
    if (!isEmailValid) {
      setErrorMsg(loc("Введіть коректну електронну пошту (напр. name@gmail.com)", "Enter a valid email address", "Введите корректную электронную почту"));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!isPhoneValid) {
      setErrorMsg(loc("Введіть коректний номер телефону (мінімум 10 цифр, напр. +380...)", "Enter a valid phone number (min 10 digits)", "Введите корректный номер телефона (минимум 10 цифр)"));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!firstName.trim() || !lastName.trim()) {
      setErrorMsg(loc("Введіть ім'я та прізвище отримувача", "Enter recipient first and last name", "Введите имя и фамилию получателя"));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!isMiddleNameValid) {
      setErrorMsg(loc("Для відправки Укрпоштою обов'язково вкажіть по батькові", "Middle name is required for Ukrposhta", "Для отправки Укрпочтой обязательно укажите отчество"));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (abroadError) {
      setErrorMsg(abroadError);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!hasAddress) {
      setErrorMsg(loc("Оберіть місто та відділення / адресу доставки", "Select city and delivery branch / address", "Выберите город и отделение / адрес доставки"));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (!termsAccepted) {
      setErrorMsg(loc("Підтвердіть згоду з умовами доставки та повернення перед оплатою", "Please accept the delivery and return terms before paying", "Подтвердите согласие с условиями доставки и возврата перед оплатой"));
      return;
    }

    setSubmitting(true);
    setErrorMsg("");

    const items = cartItems.map(item => ({
      productId: item.product?.id || item.productId,
      size: item.size,
      color: item.color || "",
      quantity: item.quantity
    }));

    const combinedLastName = !isAbroad && middleName.trim()
      ? `${lastName.trim()} ${middleName.trim()}`
      : lastName.trim();

    const payload = {
      email: email.trim(),
      phone: phoneNumber.trim(),
      firstName: firstName.trim(),
      lastName: combinedLastName,
      middleName: isAbroad ? "" : middleName.trim(),
      ...(isAbroad ? {
        country: abroad.country,
        zipCode: abroad.zip.trim(),
        carrier: abroadOption.carrier,
        deliveryType: "Courier",
        deliveryBranch: abroad.address.trim(),
        deliveryCity: abroad.city.trim(),
        streetAddress: `${abroad.address.trim()}, ${abroad.city.trim()}, ${abroad.zip.trim()}, ${abroad.country}`
      } : {
        country: "Ukraine",
        zipCode: "49000",
        carrier: deliveryInfo.carrier,
        deliveryType: deliveryInfo.deliveryType,
        deliveryBranch: deliveryInfo.branch,
        deliveryCity: deliveryInfo.city,
        streetAddress: deliveryInfo.fullAddress
      }),
      paymentMethod: paymentMethod,
      // вартість доставки рахує сервер
      deliveryCost: 0,
      promoCode: appliedPromo ? appliedPromo.code : null,
      items: items
    };

    try {
      const response = await fetch(`${API_URL}/Order/guest_checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.message || t("checkout_error_failed") || "Failed to place order");
      }

      const createdOrderId = data.orderId;

      // Одразу повністю очищуємо кошик користувача
      clearGuestCart();
      localStorage.removeItem("guest_cart");
      try {
        const token = localStorage.getItem("access_token");
        if (token) {
          fetch(`${API_URL}/Cart/clear-cart`, {
            method: "DELETE",
            headers: { "Authorization": `Bearer ${token}` }
          }).catch(() => {});
        }
      } catch (e) {}
      if (removeItem) removeItem();
      window.dispatchEvent(new Event("cartUpdated"));

      try {
        if (data?.clientCreated) {
          sessionStorage.setItem("lastOrderAccount", JSON.stringify({
            clientCreated: data.clientCreated,
            email: data.email
          }));
        }
      } catch (e) { }

      // Запускаем оплату через WayForPay
      await startWayForPayPayment({
        orderId: createdOrderId,
        onWidgetOpened: () => {
          setSubmitting(false);
        },
        onError: async (err) => {
          setErrorMsg(loc(
            `Помилка платіжного шлюзу: ${err?.message || "не вдалося відкрити оплату"}. Замовлення #${createdOrderId} збережено.`,
            `Payment gateway error: ${err?.message || "failed to open payment"}. Order #${createdOrderId} is saved.`,
            `Ошибка платежного шлюза: ${err?.message || "не удалось открыть оплату"}. Заказ #${createdOrderId} сохранен.`
          ));
          setSubmitting(false);
        }
      });
    } catch (err) {
      setErrorMsg(err.message || loc("Помилка оформлення замовлення", "Order placement failed", "Ошибка оформления заказа"));
      setSubmitting(false);
    }
  };

  return (
    <div className='bg-stone-50 text-stone-900 min-h-screen p-4 sm:p-10'>
      <div className="max-w-6xl mx-auto">
        <div className="mb-4">
          <Link
            to="/cart"
            className="inline-flex items-center gap-2 text-[13px] text-stone-600 hover:text-stone-900 transition-colors cursor-pointer py-1 "
          >
            ← {loc("Повернутися до кошика", "Back to shopping bag", "Вернуться в корзину")}
          </Link>
        </div>

        <div className="border-b border-stone-200 pb-4 mb-8">
          <span className="text-xs text-stone-600 block">
            {t("checkout_subheading")}
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold text-stone-900 mt-1">
            {t("checkout_heading")}
          </h1>
        </div>

        {errorMsg && (
          <div className="p-3.5 bg-red-50 border border-red-300 text-red-700 text-xs mb-6 rounded-xl ">
            {errorMsg}
          </div>
        )}

        {loadingCart ? (
          <div className="p-12 border border-stone-200 bg-white text-center text-xs text-stone-600 animate-pulse rounded-xl">
            {loc("Завантаження кошика...", "Loading shopping bag...", "Загрузка корзины...")}
          </div>
        ) : cartItems.length === 0 ? (
          <div className="p-10 sm:p-16 border border-dashed border-stone-200 bg-white text-center space-y-5 rounded-xl ">
            <h2 className="text-xl sm:text-2xl font-bold text-stone-900 ">
              {t("cart_empty") || loc("Ваш кошик порожній", "Your shopping bag is empty", "Ваша корзина пуста")}
            </h2>
            <p className="text-xs text-stone-600 max-w-md mx-auto leading-relaxed">
              {loc(
                "Якщо ви вже оформили замовлення, перейдіть у свій профіль для перегляду та оплати. Або оберіть нові речі в каталозі.",
                "If you already placed an order, check your profile to view or pay for it. Or browse items in the catalog.",
                "Если вы уже оформили заказ, перейдите в профиль для просмотра и оплаты. Или выберите новые вещи в каталоге."
              )}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/catalog"
                className="bg-stone-900 text-white px-8 py-3.5 text-xs font-bold hover:bg-stone-700 transition-colors rounded-xl"
              >
                {t("cart_explore") || loc("До каталогу", "Explore catalog", "В каталог")}
              </Link>
              {isLoggedIn && (
                <Link
                  to="/profile"
                  className="border border-stone-200 hover:border-stone-900 text-stone-900 px-6 py-3.5 text-xs font-bold transition-colors rounded-xl"
                >
                  {loc("Мої замовлення", "My orders", "Мои заказы")}
                </Link>
              )}
            </div>
          </div>
        ) : (
        <div className='flex flex-col lg:flex-row gap-10 items-start'>
          <div className='w-full space-y-8 bg-white border border-stone-200 p-6 sm:p-8 rounded-xl '>

            {/* 01. КОНТАКТНАЯ ИНФОРМАЦИЯ */}
            <div>
              <div className='font-bold text-sm text-stone-700 border-b border-stone-200/80 pb-2 mb-4'>
                {t("checkout_contact_step")}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className='text-stone-500 text-xs mb-1'>
                    {t("checkout_email_label")}
                  </p>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className='w-full bg-stone-100 border border-stone-200 text-stone-900 p-2.5 text-xs outline-none focus:border-stone-400 rounded-xl'
                    placeholder="order@void.com"
                    required
                  />
                </div>
                <div>
                  <p className='text-stone-500 text-xs mb-1'>
                    {t("checkout_phone_label")}
                  </p>
                  <input
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    className='w-full bg-stone-100 border border-stone-200 text-stone-900 p-2.5 text-xs outline-none focus:border-stone-400 rounded-xl'
                    placeholder="+380..."
                    required
                  />
                </div>
                <div>
                  <p className='text-stone-500 text-xs mb-1'>
                    {t("checkout_firstname_label")}
                  </p>
                  <input
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className='w-full bg-stone-100 border border-stone-200 text-stone-900 p-2.5 text-xs outline-none focus:border-stone-400 rounded-xl'
                    required
                  />
                </div>
                <div>
                  <p className='text-stone-500 text-xs mb-1'>
                    {t("checkout_lastname_label")}
                  </p>
                  <input
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className='w-full bg-stone-100 border border-stone-200 text-stone-900 p-2.5 text-xs outline-none focus:border-stone-400 rounded-xl'
                    required
                  />
                </div>
                <div className={`sm:col-span-2 ${isAbroad ? 'hidden' : ''}`}>
                  <p className='text-stone-500 text-xs mb-1 flex justify-between items-center'>
                    <span>
                      {loc("По батькові", "Middle name", "Отчество")} {deliveryInfo.carrierId === 'Ukrposhta' ? '*' : loc('(необов\'язково)', '(optional)', '(необязательно)')}
                    </span>
                    {deliveryInfo.carrierId === 'Ukrposhta' && (
                      <span className="text-stone-700 text-xs lowercase font-bold">
                        {loc("• обов'язково для ТТН Укрпошти", "• required for Ukrposhta TTN", "• обязательно для ТТН Укрпочты")}
                      </span>
                    )}
                  </p>
                  <input
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value)}
                    className='w-full bg-stone-100 border border-stone-200 text-stone-900 p-2.5 text-xs outline-none focus:border-stone-400 rounded-xl'
                    placeholder={loc("Іванович / Олександрівна...", "Middle name...", "Иванович / Александровна...")}
                    required={deliveryInfo.carrierId === 'Ukrposhta'}
                  />
                </div>
              </div>
            </div>

            {/* 02. ВЫБОР ПЕРЕВОЗЧИКА И ОТДЕЛЕНИЯ */}
            <div>
              <div className='font-bold text-sm text-stone-700 border-b border-stone-200/80 pb-2 mb-4'>
                {t("checkout_delivery_step")}
              </div>
              {destinations.length > 0 && (
                <div className="grid grid-cols-2 gap-1 p-1 mb-4 bg-stone-100 border border-stone-200 rounded-xl">
                  {[false, true].map((value) => (
                    <button
                      key={String(value)}
                      type="button"
                      aria-pressed={isAbroad === value}
                      onClick={() => setIsAbroad(value)}
                      className={`py-2 text-xs font-bold rounded-lg cursor-pointer transition-colors ${isAbroad === value ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900'}`}
                    >
                      {value ? loc('За кордон', 'International', 'За границу') : loc('По Україні', 'Within Ukraine', 'По Украине')}
                    </button>
                  ))}
                </div>
              )}
              {/* Лишається в DOM, щоб обране відділення не губилося при перемиканні */}
              <div className={isAbroad ? 'hidden' : ''}>
                <DeliverySelector
                  hasPreOrder={hasPreOrder}
                  initialCity="Дніпро"
                  onChange={handleDeliveryChange}
                />
              </div>
              {isAbroad && (
                <InternationalDelivery destinations={destinations} value={abroad} onChange={setAbroad} />
              )}
            </div>

            {/* 03. СПОСОБ ОПЛАТЫ */}
            <div>
              <div className='font-bold text-sm text-stone-700 border-b border-stone-200/80 pb-2 mb-4'>
                {t("checkout_payment_step")}
              </div>

              {hasPreOrder ? (
                /* Режим для предзаказа: 100% или 50% */
                <div className="space-y-3 ">
                  <div className="p-3 bg-white border border-stone-200 text-stone-800 text-xs space-y-1 rounded-xl">
                    <div className="font-bold flex items-center gap-1.5 text-stone-900 text-[13px]">
                      {loc('Предзамовлення · термін відправки: 10–14 робочих днів', 'Pre-order · estimated dispatch: 10–14 business days', 'Предзаказ · срок отправки: 10–14 рабочих дней')}
                    </div>
                    <p className="text-[13px] text-stone-700 leading-relaxed">
                      {loc(
                        'Поставка під замовлення (бронювання позиції). Термін відправки: 10–14 робочих днів. Для оформлення діє 100% повна оплата або передплата від 50%. Накладений платіж без передплати недоступний.',
                        'On-demand supply (item reservation). Dispatch timeframe: 10–14 business days. Requires 100% full payment or a minimum 50% deposit. Cash on delivery without prepayment is not available.',
                        'Поставка под заказ (бронирование позиции). Срок отправки: 10–14 рабочих дней. Действует 100% полная оплата или предоплата от 50%. Наложенный платеж без предоплаты недоступен.'
                      )}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5">
                    {/* Вариант 1: Полная 100% оплата предзаказа */}
                    <label
                      onClick={() => setPaymentMethod("WayForPay")}
                      className={`flex items-start gap-3 p-3.5 border cursor-pointer transition-all ${paymentMethod === "WayForPay"
                        ? 'border-stone-900 bg-white'
                        : 'border-stone-200 bg-stone-100 hover:border-stone-200'
                        }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === "WayForPay"}
                        onChange={() => setPaymentMethod("WayForPay")}
                        className="mt-0.5 accent-white cursor-pointer w-4 h-4"
                      />
                      <div className="flex-1">
                        <div className="flex justify-between items-center flex-wrap gap-2">
                          <span className="font-bold text-xs text-stone-900">
                            {loc('Повна оплата при оформленні передзамовлення (100%)', 'Full Payment on Pre-order Checkout (100%)', 'Полная оплата при оформлении предзаказа (100%)')}
                          </span>
                          {isFreeDeliveryEligible && (
                            <span className="text-xs font-bold text-emerald-700 border border-emerald-300 px-1.5 py-0.5 bg-emerald-50 rounded-xl">
                              {t("checkout_free_shipping_badge")}
                            </span>
                          )}
                        </div>
                        <p className="text-[13px] text-stone-600 mt-1 leading-relaxed">
                          WayForPay • Apple Pay • Google Pay • Visa / Mastercard
                        </p>
                      </div>
                    </label>

                    {/* Вариант 2: Предоплата 50% */}
                    {!isAbroad && <label
                      onClick={() => setPaymentMethod("PreOrder_Deposit")}
                      className={`flex items-start gap-3 p-3.5 border cursor-pointer transition-all ${paymentMethod === "PreOrder_Deposit"
                        ? 'border-stone-900 bg-white'
                        : 'border-stone-200 bg-stone-100 hover:border-stone-200'
                        }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === "PreOrder_Deposit"}
                        onChange={() => setPaymentMethod("PreOrder_Deposit")}
                        className="mt-0.5 accent-white cursor-pointer w-4 h-4"
                      />
                      <div className="flex-1">
                        <span className="font-bold text-xs text-stone-900 block">
                          {loc(`Передплата 50% (${depositDueNow} ₴)`, `50% Deposit (${depositDueNow} ₴)`, `Предоплата 50% (${depositDueNow} ₴)`)}
                        </span>
                        <p className="text-[13px] text-stone-600 mt-1 leading-relaxed">
                          {loc(
                            `Бронювання позиції після 50% передплати. Залишок (${dueOnDelivery} ₴) сплачуєте при отриманні на пошті`,
                            `Item reservation upon 50% deposit. The remaining ${dueOnDelivery} ₴ is paid upon parcel receipt`,
                            `Бронирование позиции после 50% предоплаты. Остаток (${dueOnDelivery} ₴) оплачиваете при получении на почте`
                          )}
                        </p>
                      </div>
                    </label>}
                  </div>
                </div>
              ) : (
                /* Режим для обычного заказа: 100% или 150 грн */
                <div className="grid grid-cols-1 gap-2.5 ">
                  {/* Вариант 1: Онлайн-оплата карткою 100% */}
                  <label
                    onClick={() => setPaymentMethod("WayForPay")}
                    className={`flex items-start gap-3 p-3.5 border cursor-pointer transition-all ${paymentMethod === "WayForPay"
                      ? 'border-stone-900 bg-white'
                      : 'border-stone-200 bg-stone-100 hover:border-stone-200'
                      }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === "WayForPay"}
                      onChange={() => setPaymentMethod("WayForPay")}
                      className="mt-0.5 accent-white cursor-pointer w-4 h-4"
                    />
                    <div className="flex-1">
                      <div className="flex justify-between items-center flex-wrap gap-2">
                        <span className="font-bold text-xs text-stone-900">
                          {loc('Онлайн-оплата карткою (100%)', 'Online Card Payment (100%)', 'Онлайн-оплата картой (100%)')}
                        </span>
                        {isFreeDeliveryEligible && (
                          <span className="text-xs font-bold text-emerald-700 border border-emerald-300 px-1.5 py-0.5 bg-emerald-50 rounded-xl">
                            {t("checkout_free_shipping_badge")}
                          </span>
                        )}
                      </div>
                      <p className="text-[13px] text-stone-600 mt-1 leading-relaxed">
                        WayForPay • Apple Pay • Google Pay • {loc('Без комісії за накладений платіж', 'Zero COD fees', 'Без комиссии за наложенный платеж')}
                      </p>
                    </div>
                  </label>

                  {/* Вариант 2: Оплата при получении (предоплата 150 грн) */}
                  {!isAbroad && <label
                    onClick={() => setPaymentMethod("Cash on Delivery")}
                    className={`flex items-start gap-3 p-3.5 border cursor-pointer transition-all ${paymentMethod === "Cash on Delivery"
                      ? 'border-stone-900 bg-white'
                      : 'border-stone-200 bg-stone-100 hover:border-stone-200'
                      }`}
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === "Cash on Delivery"}
                      onChange={() => setPaymentMethod("Cash on Delivery")}
                      className="mt-0.5 accent-white cursor-pointer w-4 h-4"
                    />
                    <div className="flex-1">
                      <span className="font-bold text-xs text-stone-900 block">
                        {loc('Оплата при отриманні (передплата 150 грн)', 'Cash on Delivery (150 ₴ deposit)', 'Оплата при получении (предоплата 150 грн)')}
                      </span>
                      <p className="text-[13px] text-stone-600 mt-1 leading-relaxed">
                        {loc(
                          `Передплата 150 ₴ за замовлення (покриває доставку в обидва боки). Залишок (${dueOnDelivery} ₴) — при отриманні на пошті`,
                          `150 ₴ order deposit due now (secures round-trip shipping). The balance (${dueOnDelivery} ₴) is paid upon pickup at branch`,
                          `Предоплата 150 ₴ за заказ (покрывает доставку в обе стороны). Остаток (${dueOnDelivery} ₴) — при получении на почте`
                        )}
                      </p>
                    </div>
                  </label>}
                </div>
              )}
            </div>

          </div>

          {/* СВОДКА ЗАКАЗА И ПРОМОКОД */}
          <div className='bg-white border border-stone-200 p-6 sm:p-8 w-full lg:w-[440px] shrink-0 sticky top-24 space-y-6 rounded-xl '>
            <h2 className="text-sm font-bold text-stone-900 border-b border-stone-200 pb-3">
              {t("checkout_bag_contents")} ({cartItems.length})
            </h2>

            {/* Список товаров */}
            <div className="space-y-3 max-h-56 overflow-y-auto pr-2 divide-y divide-stone-200/60">
              {cartItems.map((item, idx) => (
                <div key={idx} className="pt-2 flex justify-between text-xs">
                  <div>
                    <span className="font-bold text-stone-900 block truncate max-w-[200px]">
                      {item.productName}
                    </span>
                    <span className="text-xs text-stone-600 ">
                      {t("checkout_size_label")} {item.size} × {item.quantity}
                      {item.isPreOrder && (
                        <span className="text-stone-700 font-bold ml-1.5 block sm:inline">
                          • {loc('Передзамовлення (10–14 днів)', 'Pre-order (10–14 days)', 'Предзаказ (10–14 дней)')}
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-stone-800 block">
                      {formatPrice(item.price * item.quantity)}
                    </span>
                    {item.quantity > 1 && (
                      <span className="text-xs text-stone-500 block">
                        {item.quantity} × {formatPrice(item.price)}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Блок промокода */}
            <div className="border-t border-stone-200 pt-4">
              <label className="text-xs text-stone-600 block mb-1.5 font-bold">
                {t("checkout_promo_label")}
              </label>
              {appliedPromo ? (
                <div className="flex items-center justify-between p-2.5 bg-emerald-50 border border-emerald-300 text-emerald-700 text-xs rounded-xl ">
                  <div>
                    <span className="font-bold ">{appliedPromo.code}</span>
                    <span className="text-[13px] block text-emerald-700">
                      -{discountAmount} ₴ ({appliedPromo.discountPercent ? `${appliedPromo.discountPercent}%` : loc('фіксована', 'fixed', 'фиксированная')})
                    </span>
                  </div>
                  <button
                    onClick={handleRemovePromo}
                    className="text-stone-600 hover:text-stone-900 text-xs underline ml-2 cursor-pointer"
                  >
                    {t("checkout_promo_remove")}
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={promoInput}
                    onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                    placeholder="Void10"
                    className="w-full bg-stone-100 border border-stone-200 text-stone-900 px-3 py-2 text-xs outline-none focus:border-stone-400 rounded-xl"
                  />
                  <button
                    type="button"
                    disabled={checkingPromo || !promoInput.trim()}
                    onClick={handleApplyPromo}
                    className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-900 text-xs font-bold cursor-pointer disabled:opacity-50 transition-colors rounded-xl"
                  >
                    {checkingPromo ? '...' : t("checkout_promo_apply")}
                  </button>
                </div>
              )}
              {promoError && (
                <div className="text-[13px] text-red-700 mt-1 ">
                  {promoError}
                </div>
              )}
              {promoMsg && (
                <div className="text-[13px] text-emerald-700 mt-1 ">
                  {promoMsg}
                </div>
              )}
            </div>

            {/* Финансовый итог */}
            <div className="space-y-2.5 text-xs border-t border-stone-200 pt-4">
              <div className="flex justify-between">
                <span className="text-stone-600 ">{t("checkout_subtotal_label")}</span>
                <span className="text-stone-800">{formatPrice(subtotal)}</span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold">
                  <span className="">{t("checkout_promo_discount_label")}</span>
                  <span>-{formatPrice(discountAmount)}</span>
                </div>
              )}

              <div className="flex justify-between items-center">
                <span className="flex items-center gap-2 text-stone-600">
                  <CarrierLogo carrier={isAbroad ? abroadOption?.carrier : deliveryInfo.carrierId} className="w-5 h-5" />
                  {loc('Доставка', 'Shipping', 'Доставка')}{carrierLabel ? ` (${carrierLabel})` : ''}
                </span>
                {isAbroad ? (
                  <span className="text-stone-900 font-bold text-xs whitespace-nowrap">
                    {abroadCost ? formatPrice(abroadCost) : '—'}
                  </span>
                ) : isFreeDeliveryApplied ? (
                  <div className="text-right">
                    <span className="text-emerald-700 font-bold text-xs">
                      {t("checkout_free_shipping_applied")}
                    </span>
                  </div>
                ) : (
                  <span className="text-stone-700 text-xs ">
                    {t("checkout_carrier_rates")}
                  </span>
                )}
              </div>

              {isFreeDeliveryEligible && !isFreeDeliveryApplied && (
                <div className="text-xs text-stone-800 bg-white border border-stone-200 p-2.5 leading-relaxed rounded-xl">
                  {loc(
                    'Підказка: оберіть 100% повну оплату (WayForPay), щоб отримати безкоштовну доставку!',
                    'Tip: Choose 100% full payment (WayForPay) to get free shipping!',
                    'Подсказка: выберите 100% полную оплату (WayForPay), чтобы получить бесплатную доставку!'
                  )}
                </div>
              )}

              {!isAbroad && !isFreeDeliveryEligible && (
                <div className="text-xs flex justify-between items-center bg-white border border-stone-200 p-2 text-stone-600 rounded-xl">
                  <span className="">
                    {loc('До безкоштовної доставки:', 'For free shipping:', 'До бесплатной доставки:')}
                  </span>
                  <span className="text-stone-900 font-bold ">
                    {loc(
                      `ще ${formatPrice(2000 - discountedSubtotal)} (при 100% оплаті)`,
                      `add ${formatPrice(2000 - discountedSubtotal)} (with 100% payment)`,
                      `еще ${formatPrice(2000 - discountedSubtotal)} (при 100% оплате)`
                    )}
                  </span>
                </div>
              )}

              {hasPreOrder && (
                <div className="flex justify-between items-center text-xs text-stone-900 ">
                  <span className="">{loc('Термін доставки:', 'Dispatch timeframe:', 'Срок доставки:')}</span>
                  <span className="font-bold ">{loc('10–14 Робочих днів (поставка)', '10–14 Business days (supply)', '10–14 Рабочих дней (поставка)')}</span>
                </div>
              )}

              <div className="flex justify-between items-baseline border-t border-stone-200 pt-3">
                <span className="font-bold text-sm text-stone-800">{isAbroad ? loc('Разом до сплати', 'Total to pay', 'Итого к оплате') : t("checkout_total_label")}</span>
                <span className="text-2xl font-bold text-stone-900">{formatPrice(total)}</span>
              </div>

              {/* Расчет предоплаты / наложенного платежа */}
              {paymentMethod !== "WayForPay" && (
                <div className="mt-3 pt-3 border-t border-dashed border-stone-200 space-y-2 bg-white p-3.5 border border-stone-200 rounded-xl ">
                  <div className="flex justify-between items-center text-stone-700 text-[13px] ">
                    <span>{hasPreOrder ? t("checkout_preorder_deposit_label") : t("checkout_delivery_deposit_label")}</span>
                    <span className="text-stone-900 font-bold">{formatPrice(depositDueNow)}</span>
                  </div>
                  <div className="flex justify-between items-center text-stone-900 font-bold text-[13px] border-t border-stone-200 pt-2">
                    <span>{t("checkout_due_now")}</span>
                    <span className="text-sm font-bold text-stone-900">{formatPrice(depositDueNow)}</span>
                  </div>
                  <div className="flex justify-between items-center text-stone-700 text-[13px] ">
                    <span>{t("checkout_due_delivery")}</span>
                    <span className="text-sm font-bold text-stone-900 ">{formatPrice(dueOnDelivery)}</span>
                  </div>
                  <p className="text-xs text-stone-500 leading-relaxed pt-1.5 border-t border-stone-200/80">
                    {loc(
                      `• Залишок за одяг (${formatPrice(dueOnDelivery)}) зменшено на суму передплати. Доставка сплачується окремо при отриманні.`,
                      `• Garment balance due (${formatPrice(dueOnDelivery)}) has been credited with your prepayment. Shipping is settled separately upon pickup.`,
                      `• Остаток за одежду (${formatPrice(dueOnDelivery)}) уменьшен на сумму предоплаты. Доставка оплачивается отдельно при получении.`
                    )}
                  </p>
                </div>
              )}
            </div>

            {/* Чекбокс згоди з умовами доставки та повернення (14 днів) */}
            <div className={`border bg-stone-100 p-3.5 space-y-2 transition-colors ${termsAccepted ? 'border-stone-200' : 'border-stone-200'} rounded-xl`}>
              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={termsAccepted}
                  onChange={(e) => {
                    setTermsAccepted(e.target.checked);
                    if (e.target.checked && errorMsg) setErrorMsg("");
                  }}
                  className="mt-0.5 accent-white w-4 h-4 cursor-pointer shrink-0"
                />
                <span className="text-[13px] text-stone-700 leading-snug">
                  {t("checkout_terms_checkbox")}
                </span>
              </label>

              <button
                type="button"
                onClick={() => setShowTermsModal(true)}
                className="text-xs text-stone-700 hover:text-stone-900 underline cursor-pointer block pl-6 transition-colors"
              >
                {t("checkout_terms_link")}
              </button>
              <p className="flex flex-wrap gap-x-4 pl-6 text-xs">
                <a href="/offer" target="_blank" rel="noreferrer" className="underline text-stone-700 hover:text-stone-900">
                  {loc('Публічна оферта', 'Public offer', 'Публичная оферта')}
                </a>
                <a href="/privacy" target="_blank" rel="noreferrer" className="underline text-stone-700 hover:text-stone-900">
                  {loc('Політика конфіденційності', 'Privacy policy', 'Политика конфиденциальности')}
                </a>
              </p>
            </div>

            <div>
              <PeekingEraser happy={isFormValid} />
              <button
                type="button"
                onClick={fetchConfirmOrder}
                disabled={submitting}
                className={`relative z-10 w-full py-4 text-xs font-bold transition-all ${!submitting && isFormValid
                  ? 'bg-stone-900 text-white hover:bg-stone-700 cursor-pointer active:scale-[0.99]'
                  : submitting
                    ? 'bg-stone-100 text-stone-500 cursor-not-allowed'
                    : 'bg-stone-200 text-stone-800 hover:bg-stone-300 cursor-pointer'
                  }`}
              >
                {submitting
                  ? t("checkout_btn_processing")
                  : paymentMethod !== 'WayForPay'
                    ? (hasPreOrder
                      ? loc(`Сплатити передплату 50% (${formatPrice(depositDueNow)})`, `Pay 50% deposit (${formatPrice(depositDueNow)})`, `Оплатить предоплату 50% (${formatPrice(depositDueNow)})`)
                      : loc(`Сплатити передплату ${formatPrice(depositDueNow)}`, `Pay ${formatPrice(depositDueNow)} deposit`, `Оплатить предоплату ${formatPrice(depositDueNow)}`))
                    : (hasPreOrder
                      ? loc(`Оформити передзамовлення (${formatPrice(total)})`, `Pre-order now (${formatPrice(total)})`, `Оформить предзаказ (${formatPrice(total)})`)
                      : loc(`Оплатити ${formatPrice(total)} (WayForPay)`, `Pay ${formatPrice(total)} (WayForPay)`, `Оплатить ${formatPrice(total)} (WayForPay)`))}
              </button>
            </div>

            <p className="text-xs text-stone-500 text-center leading-relaxed ">
              {t("checkout_disclaimer")}
            </p>
          </div>
        </div>
        )}
      </div>

      {/* Модальне вікно: Умови доставки, огляду на пошті та повернення (14 днів) */}
      {showTermsModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in" onClick={() => setShowTermsModal(false)}>
          <div
            className="w-full max-w-2xl bg-white border border-stone-200 p-6 space-y-5 max-h-[85vh] overflow-y-auto text-stone-800 rounded-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex justify-between items-start border-b border-stone-200 pb-3">
              <div>
                <span className="text-xs text-stone-600 block font-bold">
                  {"// ERASERHEAD logistics & return policy"}
                </span>
                <h3 className="text-base font-bold text-stone-900 mt-0.5">
                  {t("checkout_terms_modal_title")}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                className="text-stone-600 hover:text-stone-900 p-1 text-lg font-bold cursor-pointer"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs leading-relaxed">
              {/* 1. Огляд на пошті */}
              <div className="border border-stone-200 bg-stone-100 p-4 space-y-1.5 rounded-xl">
                <div className="font-bold text-stone-900 flex items-center gap-2">
                  <span className="text-stone-600 ">01</span>
                  <span>{loc('Огляд на пошті (головне правило)', 'Inspection upon pickup (Golden Rule)', 'Осмотр на почте (главное правило)')}</span>
                </div>
                <p className="text-stone-700">
                  {loc(
                    "Обов'язково перевіряйте товар у відділенні Нової Пошти при отриманні. Якщо ви забрали посилку додому без огляду, претензії щодо механічних пошкоджень чи комплектації не приймаються.",
                    "Always inspect your items at the postal branch upon pickup. If the parcel is accepted without inspection, claims regarding external damage or missing parts cannot be accepted.",
                    "Обязательно проверяйте товар в отделении Новой Почты при получении. Если вы забрали посылку домой без осмотра, претензии по механическим повреждениям или комплектации не принимаются."
                  )}
                </p>
              </div>

              {/* 2. Хто платить за доставку */}
              <div className="border border-stone-200 bg-stone-100 p-4 space-y-1.5 rounded-xl">
                <div className="font-bold text-stone-900 flex items-center gap-2">
                  <span className="text-stone-600 ">02</span>
                  <span>{loc('Транспортні витрати при поверненні', 'Return shipping expenses', 'Транспортные расходы при возврате')}</span>
                </div>
                <p className="text-stone-700">
                  {loc(
                    "Якщо не підійшов розмір, фасон або ви передумали: всі транспортні витрати (повернення та повторна відправка на обмін) сплачує покупець. При відмові на пошті від замовлення з накладеним платежем передплата 150 грн не повертається, оскільки покриває послуги логістики в обидва боки. Якщо виявлено виробничий брак або помилку магазину (надіслали інший колір чи розмір) — доставку в обидва боки сплачує магазин.",
                    "If the size or style does not fit or you change your mind: all return shipping costs are covered by the customer. In case of refusal upon delivery for COD orders, the 150 ₴ prepayment is non-refundable as it covers round-trip carrier logistics. If a manufacturing defect or store mistake occurs — all shipping is covered by ERASERHEAD.",
                    "Если не подошел размер, фасон или вы передумали: все транспортные расходы (возврат и повторная отправка на обмен) оплачивает покупатель. При отказе на почте от заказа с наложенным платежом предоплата 150 грн не возвращается, так как покрывает логистику в обе стороны. Если производственный брак или ошибка магазина — доставку в обе стороны оплачивает магазин."
                  )}
                </p>
              </div>

              {/* 3. Умови прийому повернення */}
              <div className="border border-stone-200 bg-stone-100 p-4 space-y-1.5 rounded-xl">
                <div className="font-bold text-stone-900 flex items-center gap-2">
                  <span className="text-stone-600 ">03</span>
                  <span>{loc('Вимоги до товару (14 днів)', 'Item condition requirements (14 days)', 'Требования к возврату (14 дней)')}</span>
                </div>
                <p className="text-stone-700">
                  {loc(
                    "Повернення можливе протягом 14 днів з моменту отримання за умови збереження товарного вигляду, оригінального пакування, наявності всіх бірок та відсутності слідів носіння (запаху парфумів, шерсті, плям). Кошти повертаються на вашу банківську картку протягом 1–3 робочих днів після перевірки товару на нашому складі.",
                    "Returns are accepted within 14 days of delivery provided the item is unworn, unwashed, with all original tags attached and original packaging intact. Refunds are issued to your payment card within 1–3 business days after warehouse inspection.",
                    "Возврат возможен в течение 14 дней с момента получения при условии сохранения товарного вида, оригинальной упаковки, наличия всех бирок и отсутствия следов носки (запаха духов, шерсти, пятен). Средства возвращаются на карту в течение 1–3 рабочих дней после проверки товара на складе."
                  )}
                </p>
              </div>

              {/* 4. Нюанс для передзамовлення */}
              <div className="border border-stone-200 bg-stone-100 p-4 space-y-1.5 rounded-xl">
                <div className="font-bold text-stone-900 flex items-center gap-2">
                  <span className="text-stone-600 ">04</span>
                  <span>{loc('Нюанс для передзамовлень (Pre-order)', 'Pre-order conditions', 'Нюанс для предзаказов (Pre-order)')}</span>
                </div>
                <p className="text-stone-700">
                  {loc(
                    "Якщо оформлено передзамовлення, а товар уже викуплений у виробника та прямує в Україну — скасування до прибуття в Україну неможливе. Після отримання замовлення ви стандартно можете оформити обмін або повернення протягом 14 днів.",
                    "For custom pre-orders already dispatched into production, cancellation prior to parcel arrival in Ukraine is not possible. After receipt, you can exchange or return the item within standard 14 days.",
                    "Если оформлен предзаказ, а товар уже выкуплен у производителя и едет в Украину — отмена до приезда в Украину невозможна. После получения вы стандартно можете оформить возврат или обмен в течение 14 дней."
                  )}
                </p>
              </div>
            </div>

            <div className="border-t border-stone-200 pt-4 flex justify-between items-center flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  setTermsAccepted(true);
                  setShowTermsModal(false);
                }}
                className="px-6 py-3 bg-stone-900 text-white text-xs font-bold hover:bg-stone-700 transition-colors cursor-pointer rounded-xl"
              >
                {t("checkout_terms_btn_agree")}
              </button>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                className="text-xs text-stone-600 hover:text-stone-900 cursor-pointer"
              >
                {t("checkout_terms_btn_close")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
