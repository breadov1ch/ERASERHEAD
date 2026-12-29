import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { refreshTokens } from '../api';
import { API_URL } from '../config';
import { useTranslation } from '../i18n';
import { useCurrency } from '../currency';
import { getGuestCart, updateGuestCartQuantity, removeFromGuestCart, clearGuestCart } from '../cartManager';
import { triggerToast } from '../components/ToastNotification';
import { CheckIcon } from '@heroicons/react/24/outline';

export default function CartPage({ removeItem }) {
  const navigate = useNavigate();
  const { t, lang, loc } = useTranslation();
  const { formatPrice } = useCurrency();
  const [cartItems, setCartItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchCart = async () => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      setCartItems(getGuestCart());
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      let response = await fetch(`${API_URL}/Cart/get-cart`, {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        }
      });

      if (response.status === 401) {
        const isRefreshed = await refreshTokens();
        if (isRefreshed) {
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
      } else {
        // Fallback to guest cart if server fails
        setCartItems(getGuestCart());
      }
    } catch (err) {
      console.error("Cart fetch error:", err);
      setCartItems(getGuestCart());
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCart();

    const handleSync = () => {
      const token = localStorage.getItem("access_token");
      if (!token) {
        setCartItems(getGuestCart());
      }
    };
    window.addEventListener("cartUpdated", handleSync);
    return () => window.removeEventListener("cartUpdated", handleSync);
  }, []);

  const handleChangeCount = async (id, num) => {
    const targetItem = cartItems.find(it => it.id === id);
    if (!targetItem) return false;

    // Проверка лимита склада при увеличении
    if (num > targetItem.quantity && !targetItem.isPreOrder && targetItem.maxStock !== undefined && num > targetItem.maxStock) {
      triggerToast(`${t("cart_stock_limit_reached")} (${targetItem.maxStock} шт.)`);
      return false;
    }

    const token = localStorage.getItem("access_token");
    if (!token) {
      const updated = updateGuestCartQuantity(id, num);
      setCartItems(updated);
      if (removeItem) removeItem();
      return true;
    }

    try {
      let response = await fetch(`${API_URL}/Cart/change-quantity?id=${id}&quantity=${num}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        }
      });

      if (response.status === 401) {
        const isRefreshed = await refreshTokens();
        if (isRefreshed) {
          const freshToken = localStorage.getItem("access_token");
          response = await fetch(`${API_URL}/Cart/change-quantity?id=${id}&quantity=${num}`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${freshToken}`
            }
          });
        }
      }

      if (response.ok) {
        setCartItems(prev => prev.map(item => item.id === id ? { ...item, quantity: num } : item));
        if (removeItem) removeItem();
        return true;
      } else {
        triggerToast(t("cart_stock_limit_reached"));
      }
    } catch (err) {
      console.error("Error changing count:", err);
      triggerToast(t("cart_stock_limit_reached"));
    }
    return false;
  };

  const handleRemove = async (id) => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      const updated = removeFromGuestCart(id);
      setCartItems(updated);
      if (removeItem) removeItem();
      return;
    }

    setCartItems(prev => prev.filter(item => item.id !== id));
    try {
      let response = await fetch(`${API_URL}/Cart/${id}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        }
      });

      if (response.status === 401) {
        const isRefreshed = await refreshTokens();
        if (isRefreshed) {
          const freshToken = localStorage.getItem("access_token");
          response = await fetch(`${API_URL}/Cart/${id}`, {
            method: "DELETE",
            headers: {
              "Content-Type": "application/json",
              "Authorization": `Bearer ${freshToken}`
            }
          });
        }
      }
    } catch (err) {
      console.error("Error removing item:", err);
    }

    if (removeItem) removeItem();
  };

  const handleClearAll = async () => {
    const token = localStorage.getItem("access_token");
    clearGuestCart();
    setCartItems([]);
    if (token) {
      try {
        await fetch(`${API_URL}/Cart/clear-cart`, {
          method: "DELETE",
          headers: { "Authorization": `Bearer ${token}` }
        });
      } catch (err) {
        console.error("Clear cart error:", err);
      }
    }
    if (removeItem) removeItem();
    window.dispatchEvent(new Event("cartUpdated"));
    triggerToast(loc("Кошик очищено", "Shopping bag cleared", "Корзина очищена"));
  };

  const subtotal = cartItems.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  const total = subtotal;

  return (
    <div className='bg-stone-50 min-h-screen p-6 sm:p-12 text-stone-900'>
      <div className="max-w-[1700px] mx-auto">
        <div className="mb-8 border-b border-stone-200 pb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Link
              to="/catalog"
              className="text-[13px] text-stone-600 hover:text-stone-900 mb-2 inline-block transition-colors"
            >
              ← {loc("Продовжити покупки", "Continue shopping", "Продолжить покупки")}
            </Link>
            <h1 className="poster text-stone-900 text-5xl sm:text-7xl">
              {t("cart_title")}
            </h1>
          </div>
          {cartItems.length > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="text-[13px] text-stone-600 hover:text-red-700 border border-stone-200 hover:border-red-300 px-3.5 py-2 transition-colors cursor-pointer rounded-xl"
            >
              {loc("Очистити кошик", "Clear bag", "Очистить корзину")}
            </button>
          )}
        </div>

        <div className='lg:flex gap-10 w-full'>
          {/* Список товаров */}
          <div className='flex-grow min-h-[400px]'>
            {loading ? (
              Array.from({ length: 2 }).map((_, index) => (
                <div key={index} className='flex border border-stone-200 p-4 mb-3 animate-pulse bg-white rounded-xl'>
                  <div className='w-[120px] aspect-[4/3] bg-stone-100 mr-4 rounded-xl' />
                  <div className='flex flex-col justify-between w-full py-1'>
                    <div className='flex justify-between w-full'>
                      <div className='flex flex-col gap-2 w-2/3'>
                        <div className='h-3 bg-stone-100 w-1/3' />
                        <div className='h-5 bg-stone-200 w-3/4' />
                        <div className='h-3 bg-stone-100 w-1/4' />
                      </div>
                      <div className='h-5 bg-stone-200 w-16' />
                    </div>
                  </div>
                </div>
              ))
            ) : cartItems.length > 0 ? (
              cartItems.map((item) => {
                const displayName = item.productName || item.name || "Archive item";
                const displayImg = (!item.imageURL || item.imageURL.includes('ibb.co')) 
                  ? 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1000&q=85' 
                  : item.imageURL;

                const targetProductId = item.productId || item.id;
                return (
                  <div key={item.id} className='flex text-stone-900 mb-3 border border-stone-200 bg-white p-4 hover:border-stone-400 transition-colors shadow-md rounded-xl'>
                    <Link
                      to={`/product/${targetProductId}`}
                      className="shrink-0 mr-4 w-[110px] sm:w-[130px] aspect-[4/5] bg-stone-100 overflow-hidden border border-stone-200/80 block"
                    >
                      <img 
                        src={displayImg} 
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1000&q=85';
                        }}
                        className='w-full h-full object-cover rounded-xl hover:scale-105 transition-transform duration-300' 
                        alt={displayName} 
                      />
                    </Link>

                    <div className='flex flex-col justify-between w-full'>
                      <div className='flex justify-between w-full gap-4'>
                        <div className='flex flex-col'>
                          <Link
                            to={`/product/${targetProductId}`}
                            className='text-base sm:text-lg text-stone-900 font-bold mt-1 hover:underline'
                          >
                            {displayName}
                          </Link>
                          <div className='flex flex-wrap items-center gap-2 text-xs text-stone-600 mt-1'>
                            <span>{loc("Розмір", "Size", "Размер")}: <strong className="text-stone-900">{item.size || "ONE SIZE"}</strong></span>
                            {item.color && (
                              <span>• {loc("Колір", "Color", "Цвет")}: <strong className="text-stone-900">{item.color}</strong></span>
                            )}
                          </div>
                          {item.isPreOrder && (
                            <span className="text-xs px-2 py-0.5 bg-stone-100 text-stone-700 border border-stone-200 font-bold inline-block w-fit mt-1 rounded-xl">
                              {t("preorder_badge")}
                            </span>
                          )}
                        </div>
                        <div className="shrink-0 text-right">
                          <span className='text-stone-900 text-base sm:text-xl font-bold block'>
                            {formatPrice(item.price * item.quantity)}
                          </span>
                          {item.quantity > 1 && (
                            <span className="text-xs text-stone-600 block">
                              {item.quantity} × {formatPrice(item.price)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className='flex items-center justify-between gap-6 mt-4 pt-3 border-t border-stone-200/60'>
                        <div className='flex items-center bg-stone-100 border border-stone-200 h-8'>
                          <button 
                            onClick={() => {
                              if (item.quantity > 1) handleChangeCount(item.id, item.quantity - 1);
                            }} 
                            className='flex items-center justify-center w-8 h-full hover:bg-stone-100 transition-colors text-stone-700 hover:text-stone-900 border-r border-stone-200 cursor-pointer '
                          >
                            -
                          </button>
                          <span className='text-stone-900 text-xs px-3 font-bold min-w-[32px] text-center'>
                            {item.quantity}
                          </span>
                          {(() => {
                            const isAtStockLimit = !item.isPreOrder && item.maxStock !== undefined && item.quantity >= item.maxStock;
                            return (
                              <button 
                                disabled={isAtStockLimit}
                                onClick={() => {
                                  if (isAtStockLimit) {
                                    triggerToast(`${t("cart_stock_limit_reached")} (${item.maxStock} шт.)`);
                                    return;
                                  }
                                  handleChangeCount(item.id, item.quantity + 1);
                                }} 
                                className={`flex items-center justify-center w-8 h-full transition-colors border-l border-stone-200 ${
                                  isAtStockLimit 
                                    ? 'opacity-25 text-stone-400 cursor-not-allowed bg-stone-100' 
                                    : 'hover:bg-stone-100 text-stone-700 hover:text-stone-900 cursor-pointer'
                                }`}
                                title={isAtStockLimit ? t("cart_stock_limit_reached") : ""}
                              >
                                +
                              </button>
                            );
                          })()}
                        </div>

                        <button 
                          onClick={() => handleRemove(item.id)}
                          className='text-stone-600 hover:text-red-700 text-xs transition-colors underline underline-offset-4 cursor-pointer '
                        >
                          {t("cart_remove")}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="flex flex-col items-center justify-center min-h-[350px] border border-dashed border-stone-200 bg-white p-8 shadow-md rounded-xl">
                <span className="text-stone-600 text-xs mb-4 ">
                  {t("cart_empty")}
                </span>
                <button 
                  onClick={() => navigate("/catalog")} 
                  className="bg-stone-900 text-white px-6 py-3 text-xs font-bold hover:bg-stone-300 transition-colors cursor-pointer rounded-xl"
                >
                  {t("cart_explore")}
                </button>
              </div>
            )}
          </div>

          {/* Сводка заказа */}
          <div className='bg-white text-stone-800 p-8 lg:w-[480px] border border-stone-200 flex flex-col justify-between h-fit lg:sticky lg:top-24 mt-6 lg:mt-0 rounded-xl '>
            <div>
              <h2 className="text-lg font-bold mb-8 border-b border-stone-200 pb-3">
                {t("cart_summary")}
              </h2>

              {/* Прогресс / Индикатор бесплатной доставки */}
              {subtotal >= 2000 ? (
                <div className="mb-6 p-3 bg-emerald-50 border border-emerald-300 text-emerald-700 text-xs flex items-center gap-2 rounded-xl">
                  <CheckIcon className="w-5 h-5 shrink-0" />
                  <span className="font-bold text-[13px]">
                    {loc(
                      'Доставка по Україні безкоштовна при оплаті онлайн',
                      'Free shipping in Ukraine with online payment',
                      'Доставка по Украине бесплатная при оплате онлайн'
                    )}
                  </span>
                </div>
              ) : subtotal > 0 && (
                <div className="mb-6 p-3 bg-white border border-stone-200 text-stone-600 text-[13px] space-y-1.5 rounded-xl">
                  <div className="flex justify-between ">
                    <span>{loc('До безкоштовної доставки:', 'For free shipping:', 'До бесплатной доставки:')}</span>
                    <span className="text-stone-900 font-bold">{loc(`ще ${formatPrice(2000 - subtotal)}`, `add ${formatPrice(2000 - subtotal)}`, `еще ${formatPrice(2000 - subtotal)}`)}</span>
                  </div>
                  <div className="w-full bg-stone-100 h-1 overflow-hidden">
                    <div 
                      className="bg-stone-900 h-full transition-all duration-300"
                      style={{ width: `${Math.min(100, Math.round((subtotal / 2000) * 100))}%` }}
                    />
                  </div>
                  <p className="text-xs text-stone-600 ">
                    {loc(
                      'Діє при замовленні від 2000 ₴ та повній оплаті онлайн',
                      'Applies to orders from 2000 ₴ with 100% online payment',
                      'Действует при заказе от 2000 ₴ и полной оплате онлайн'
                    )}
                  </p>
                </div>
              )}

              <div className="space-y-4 text-xs">
                <div className="flex justify-between items-center">
                  <span className="text-stone-500 ">{t("cart_subtotal")}</span>
                  <span className="text-sm font-bold text-stone-900">{formatPrice(subtotal)}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-stone-500 ">{t("cart_shipping")}</span>
                  <span className="text-xs font-bold ">
                    {subtotal >= 2000 ? (
                      <span className="text-emerald-700">
                        0 ₴ {loc('(Безкоштовно при 100% оплаті)', '(Free on 100% payment)', '(Бесплатно при 100% оплате)')}
                      </span>
                    ) : (
                      <span className="text-stone-600 ">
                        {loc('За тарифами перевізника', 'Carrier rates', 'По тарифам перевозчика')}
                      </span>
                    )}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-stone-500 ">{t("cart_tax")}</span>
                  <span className="text-xs text-stone-600 ">{t("product_taxes_included")}</span>
                </div>

                <div className="border-t border-stone-200 my-6 pt-6 flex justify-between items-baseline font-sans">
                  <span className="text-sm font-bold text-stone-900">{t("cart_total")}</span>
                  <span className="text-2xl font-bold text-stone-900">{formatPrice(total)}</span>
                </div>
              </div>

              {cartItems.some(it => it.isPreOrder) && (
                <div className="mt-5 p-3.5 bg-white border border-stone-200 text-stone-800 text-xs space-y-1 rounded-xl">
                  <div className="font-bold flex items-center gap-1.5 text-stone-900">
                    {loc("Предзамовлення", "Pre-order", "Предзаказ")}
                  </div>
                  <p className="text-[13px] text-stone-700 leading-relaxed">
                    {lang === 'ua' 
                      ? "У кошику є товари за передзамовленням. Орієнтовний термін відправки: 10–14 робочих днів. Для оформлення діє повна оплата або передплата 50% (накладений платіж без передплати недоступний)."
                      : lang === 'ru'
                      ? "В корзине есть товары по предзаказу. Ориентировочный срок отправки: 10–14 рабочих дней. Действует полная оплата или предоплата 50% (наложенный платеж без предоплаты недоступен)."
                      : "Cart contains on-demand pre-order items. Estimated dispatch: 10–14 business days. Requires full payment or 50% deposit."}
                  </p>
                </div>
              )}
            </div>

            <div className="w-full mt-8">
              <button 
                disabled={cartItems.length === 0}
                onClick={() => navigate("/checkout")} 
                className="w-full bg-stone-900 text-white py-4 text-xs font-bold hover:bg-stone-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer rounded-xl"
              >
                {t("cart_checkout")}
              </button>
              
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
