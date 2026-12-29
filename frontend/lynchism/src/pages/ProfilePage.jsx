import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { refreshTokens } from '../api';
import { useTranslation } from '../i18n';
import { useCurrency } from '../currency';
import { API_URL } from '../config';
import { startWayForPayPayment } from '../wayforpay';
import { triggerToast } from '../components/ToastNotification';
import CarrierLogo, { isNpNumber, usesNpWaybill } from '../components/CarrierLogo';

const AVATAR_PRESETS = [
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80",
  "https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=400&q=80",
  "https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=400&q=80"
];

export default function ProfilePage() {
  const { formatPrice } = useCurrency();
  const [orders, setOrders] = useState([]);
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [user, setUser] = useState({});
  const [editingNick, setEditingNick] = useState(false);
  const [newNick, setNewNick] = useState('');
  const [editingAvatar, setEditingAvatar] = useState(false);
  const [newAvatarUrl, setNewAvatarUrl] = useState('');
  const [editingPwd, setEditingPwd] = useState(false);
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pwdMsg, setPwdMsg] = useState({ text: '', isError: false });
  const [profileMsg, setProfileMsg] = useState('');
  const [imgError, setImgError] = useState(false);
  const [copiedTtnId, setCopiedTtnId] = useState(null);
  const [payingOrderId, setPayingOrderId] = useState(null);
  const [cancellingOrderId, setCancellingOrderId] = useState(null);
  const ttnPollAttemptsRef = useRef(0);

  const navigate = useNavigate();
  const { t, lang, loc } = useTranslation();

  const fetchMe = useCallback(async () => {
    const token = localStorage.getItem('access_token');
    if (!token) return navigate('/login');

    try {
      let response = await fetch(`${API_URL}/Client/me`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 401) {
        const isRefreshed = await refreshTokens();
        if (isRefreshed) {
          const freshToken = localStorage.getItem('access_token');
          response = await fetch(`${API_URL}/Client/me`, {
            method: 'GET',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${freshToken}`,
            },
          });
        } else {
          return navigate('/login');
        }
      }

      if (response.ok) {
        const data = await response.json();
        setUser(data);
        setNewNick(data.name || '');
        setNewAvatarUrl(data.avatarUrl || '');
        setImgError(false);
      }
    } catch (e) {
      console.error(e);
    }
  }, [navigate]);

  const fetchOrders = useCallback(async () => {
    const token = localStorage.getItem('access_token');
    if (!token) return;

    try {
      let response = await fetch(`${API_URL}/Order/getOrders`, {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.status === 401) {
        const isRefreshed = await refreshTokens();
        if (isRefreshed) {
          const freshToken = localStorage.getItem('access_token');
          response = await fetch(`${API_URL}/Order/getOrders`, {
            headers: { Authorization: `Bearer ${freshToken}` }
          });
        }
      }

      if (response.ok) {
        const data = await response.json();
        const list = Array.isArray(data) ? data : [];
        setOrders(list);
        if (list.length > 0) {
          setExpandedOrderId((prev) => prev || list[0].id);
        }
      }
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    fetchMe();
    fetchOrders();
  }, [fetchMe, fetchOrders]);

  // Автоматичне опитування замовлень, якщо є оплачене замовлення без ТТН (не більше 6 спроб)
  useEffect(() => {
    const hasPaidPendingTtn = orders.some(o =>
      (o.status === 'Paid' || o.status === 'Prepaid_Deposit') && !o.trackingNumber
    );

    if (!hasPaidPendingTtn || ttnPollAttemptsRef.current >= 6) return;

    const timer = setTimeout(() => {
      ttnPollAttemptsRef.current += 1;
      fetchOrders();
    }, 3000);

    return () => clearTimeout(timer);
  }, [orders, fetchOrders]);

  const handleUpdateProfile = async (updatedFields) => {
    const token = localStorage.getItem('access_token');
    if (!token) return;

    try {
      const response = await fetch(`${API_URL}/Client/update-profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          name: updatedFields.name !== undefined ? updatedFields.name : user.name,
          avatarUrl: updatedFields.avatarUrl !== undefined ? updatedFields.avatarUrl : user.avatarUrl
        })
      });

      if (response.ok) {
        const updated = await response.json();
        setUser(updated);
        setEditingNick(false);
        setEditingAvatar(false);
        setImgError(false);
        setProfileMsg(t("profile_updated") || "Профіль успішно оновлено");
        window.dispatchEvent(new Event("authChanged"));
        setTimeout(() => setProfileMsg(''), 3000);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwdMsg({ text: '', isError: false });

    const token = localStorage.getItem('access_token');
    if (!token) return;

    try {
      const response = await fetch(`${API_URL}/Client/change-password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ oldPassword, newPassword })
      });

      const text = await response.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        // Not JSON
      }

      if (!response.ok) {
        let msg = loc("Не вдалося змінити пароль", "Failed to change password", "Не удалось сменить пароль");
        if (typeof data === 'string') msg = data;
        else if (data?.message) msg = data.message;
        else if (data?.title) msg = data.title;
        else if (text && text.trim()) msg = text;

        const lower = msg.toLowerCase();
        if (lower.includes("current") || lower.includes("incorrect") || lower.includes("wrong") || lower.includes("неверн") || lower.includes("невірн")) {
          msg = t("profile_pwd_err_wrong_current") || loc("Поточний пароль введено невірно", "Current password is incorrect", "Текущий пароль введен неверно");
        }
        throw new Error(msg);
      }

      setPwdMsg({ text: t("profile_pwd_updated") || loc("Пароль успішно оновлено", "Password updated successfully", "Пароль успешно обновлен"), isError: false });
      setOldPassword('');
      setNewPassword('');
      setTimeout(() => {
        setEditingPwd(false);
        setPwdMsg({ text: '', isError: false });
      }, 2500);
    } catch (err) {
      setPwdMsg({ text: typeof err === 'string' ? err : err.message || t("profile_pwd_error") || loc("Помилка при зміні пароля", "Error changing password", "Ошибка при смене пароля"), isError: true });
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    window.dispatchEvent(new Event("authChanged"));
    navigate('/login');
  };

  const toggleExpandOrder = (id) => {
    setExpandedOrderId(prev => prev === id ? null : id);
  };

  const handlePayUnpaidOrder = async (e, orderId) => {
    e.stopPropagation();
    setPayingOrderId(orderId);
    await startWayForPayPayment({
      orderId,
      onWidgetOpened: () => setPayingOrderId(null),
      onError: (err) => {
        triggerToast(err?.message || loc("Помилка запуску оплати", "Payment launch failed", "Ошибка запуска оплаты"));
        setPayingOrderId(null);
      }
    });
  };

  const handleCancelUnpaidOrder = async (e, orderId) => {
    e.stopPropagation();
    setCancellingOrderId(orderId);
    try {
      const res = await fetch(`${API_URL}/Order/cancel-pending/${orderId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('access_token')}` }
      });
      if (res.ok) {
        setOrders((prev) => prev.filter((o) => o.id !== orderId));
        triggerToast(loc(`Замовлення #${orderId} скасовано`, `Order #${orderId} cancelled`, `Заказ #${orderId} отменен`));
      } else {
        const data = await res.json().catch(() => null);
        triggerToast(data?.message || loc("Не вдалося скасувати замовлення", "Failed to cancel order", "Не удалось отменить заказ"));
      }
    } catch {
      triggerToast(loc("Помилка мережі при скасуванні", "Network error while cancelling", "Ошибка сети при отмене"));
    } finally {
      setCancellingOrderId(null);
    }
  };

  const getStatusBadge = (status) => {
    switch (status?.toLowerCase()) {
      case 'completed':
        return <span className="border border-emerald-300 bg-emerald-50 text-emerald-700 text-[13px] px-2.5 py-0.5 rounded-xl ">{t("profile_status_delivered")}</span>;
      case 'shipped':
        return <span className="border border-sky-300 bg-sky-50 text-sky-700 text-[13px] px-2.5 py-0.5 rounded-xl ">{t("profile_status_in_transit")}</span>;
      case 'paid':
        return <span className="border border-emerald-300 bg-emerald-50 text-emerald-700 text-[13px] px-2.5 py-0.5 rounded-xl ">{loc("Оплачено", "Paid", "Оплачено")}</span>;
      case 'prepaid_deposit':
        return <span className="border border-emerald-300 bg-emerald-50 text-emerald-700 text-[13px] px-2.5 py-0.5 rounded-xl ">{loc("Передплата сплачена", "Deposit Paid", "Предоплата внесена")}</span>;
      case 'draft':
      case 'pending':
      case 'awaiting_payment':
        return <span className="border border-amber-300 bg-amber-50 text-amber-700 text-[13px] px-2.5 py-0.5 rounded-xl ">{loc("Очікує оплати", "Awaiting Payment", "Ожидает оплаты")}</span>;
      case 'cancelled':
        return <span className="border border-red-300 bg-red-50 text-red-700 text-[13px] px-2.5 py-0.5 rounded-xl ">{loc("Скасовано", "Cancelled", "Отменено")}</span>;
      default:
        return <span className="border border-stone-200 bg-stone-100 text-stone-700 text-[13px] px-2.5 py-0.5 rounded-xl ">{t("profile_status_processing")}</span>;
    }
  };

  const userInitials = (user.name || user.email || "E")
    .split(' ')
    .map(w => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const isBrokenAvatar = !user.avatarUrl || user.avatarUrl.includes('photo-2026-03-31-20-27-30-1.jpg') || user.avatarUrl.includes('ibb.co') || imgError;

  return (
    <div className="bg-stone-50 text-stone-800 min-h-screen py-10 px-4 sm:px-6 lg:px-8 ">
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Карточка пользователя */}
        <div className="bg-white border border-stone-200 p-6 sm:p-8 rounded-xl ">
          <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
            
            {/* Аватарка */}
            <div className="relative group">
              <div className="w-24 h-24 sm:w-28 sm:h-28 overflow-hidden bg-stone-100 border border-stone-200 flex items-center justify-center">
                {!isBrokenAvatar ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.name || "User Avatar"}
                    onError={() => setImgError(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-stone-100 border border-stone-200 flex items-center justify-center text-2xl font-bold text-stone-900 ">
                    {userInitials}
                  </div>
                )}
              </div>
              <button
                onClick={() => setEditingAvatar(!editingAvatar)}
                className="mt-2 text-[13px] text-stone-500 hover:text-stone-900 transition-colors block text-center w-full cursor-pointer"
              >
                {t("profile_change_avatar")}
              </button>
            </div>

            {/* Имя и данные */}
            <div className="flex-1 text-center sm:text-left space-y-2">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3">
                {editingNick ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newNick}
                      onChange={(e) => setNewNick(e.target.value)}
                      className="bg-white border border-stone-200 text-stone-900 px-3 py-1.5 text-sm outline-none focus:border-stone-900 rounded-xl "
                      placeholder={t("profile_name_placeholder")}
                    />
                    <button
                      onClick={() => handleUpdateProfile({ name: newNick })}
                      className="bg-stone-900 text-white px-3 py-1.5 text-xs font-bold hover:bg-stone-700 rounded-xl"
                    >
                      {t("profile_save")}
                    </button>
                    <button
                      onClick={() => { setEditingNick(false); setNewNick(user.name); }}
                      className="text-stone-500 text-xs hover:text-stone-900 px-2 py-1 "
                    >
                      {t("profile_cancel")}
                    </button>
                  </div>
                ) : (
                  <>
                    <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 ">
                      {user.name || user.email?.split('@')[0]}
                    </h1>
                    <button
                      onClick={() => setEditingNick(true)}
                      className="text-[13px] text-stone-600 hover:text-stone-900 transition-colors border border-stone-200 hover:border-stone-200 px-2.5 py-1 rounded-xl "
                    >
                      {t("profile_edit_nick")}
                    </button>
                  </>
                )}
              </div>

              <p className="text-xs text-stone-600 ">
                {user.email}
              </p>

              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                <span className="text-xs px-2 py-0.5 bg-stone-100 text-stone-600 border border-stone-200 rounded-xl">
                  {user.role === 'Admin' ? t("profile_role_admin") : t("profile_role_client")}
                </span>
                {profileMsg && (
                  <span className="text-xs text-emerald-700 font-medium animate-fade-in">
                    {profileMsg}
                  </span>
                )}
              </div>

              {/* Кнопки действий */}
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 pt-4">
                <button
                  onClick={() => setEditingPwd(!editingPwd)}
                  className="bg-white hover:bg-stone-100 text-stone-900 text-xs px-4 py-2 border border-stone-200 transition-colors rounded-xl"
                >
                  {editingPwd ? t("profile_cancel") : t("profile_change_pwd")}
                </button>
                <button
                  onClick={handleLogout}
                  className="bg-red-50 hover:bg-red-50 text-red-700 text-xs px-4 py-2 border border-red-300 transition-colors rounded-xl"
                >
                  {t("profile_logout")}
                </button>
              </div>
            </div>
          </div>

          {/* Форма смены аватарки */}
          {editingAvatar && (
            <div className="mt-6 pt-6 border-t border-stone-200 space-y-4 animate-fade-in">
              <span className="text-xs text-stone-600 block">
                {t("profile_avatar_select_tip")}
              </span>
              <div className="flex flex-wrap gap-3">
                {AVATAR_PRESETS.map((preset, idx) => (
                  <img
                    key={idx}
                    src={preset}
                    alt={`Preset ${idx}`}
                    onClick={() => handleUpdateProfile({ avatarUrl: preset })}
                    className="w-14 h-14 object-cover border border-stone-200 hover:border-stone-900 cursor-pointer transition-all"
                  />
                ))}
              </div>
              <div className="flex gap-2">
                <input
                  type="url"
                  value={newAvatarUrl}
                  onChange={(e) => setNewAvatarUrl(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                  className="flex-1 bg-white border border-stone-200 px-3 py-2 text-xs text-stone-900 outline-none focus:border-stone-400 rounded-xl "
                />
                <button
                  onClick={() => handleUpdateProfile({ avatarUrl: newAvatarUrl })}
                  className="bg-stone-900 text-white px-4 py-2 text-xs font-bold hover:bg-stone-700 rounded-xl"
                >
                  {t("profile_save")}
                </button>
              </div>
            </div>
          )}

          {/* Форма смены пароля */}
          {editingPwd && (
            <form onSubmit={handleChangePassword} className="mt-6 pt-6 border-t border-stone-200 space-y-4 max-w-md animate-fade-in">
              <span className="text-xs text-stone-700 block">
                {t("profile_change_pwd")}
              </span>

              {pwdMsg.text && (
                <div className={`p-3 text-xs ${
                  pwdMsg.isError 
                    ? 'bg-red-50 border border-red-300 text-red-700' 
                    : 'bg-emerald-50 border border-emerald-300 text-emerald-700'
                }`}>
                  {pwdMsg.text}
                </div>
              )}

              <div>
                <label className="text-[13px] text-stone-600 block mb-1 ">{t("profile_old_pwd")}</label>
                <input
                  type="password"
                  required
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  placeholder={t("profile_pwd_current_placeholder")}
                  className="w-full bg-white border border-stone-200 px-3 py-2 text-xs text-stone-900 outline-none focus:border-stone-400 rounded-xl "
                />
              </div>

              <div>
                <label className="text-[13px] text-stone-600 block mb-1 ">{t("profile_new_pwd")}</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={t("profile_pwd_new_placeholder")}
                  className="w-full bg-white border border-stone-200 px-3 py-2 text-xs text-stone-900 outline-none focus:border-stone-400 rounded-xl "
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  className="bg-stone-900 text-white px-5 py-2 text-xs font-bold hover:bg-stone-700 rounded-xl"
                >
                  {t("profile_save")}
                </button>
                <button
                  type="button"
                  onClick={() => setEditingPwd(false)}
                  className="bg-stone-100 text-stone-700 hover:text-stone-900 px-4 py-2 text-xs border border-stone-200 rounded-xl"
                >
                  {t("profile_cancel")}
                </button>
              </div>
            </form>
          )}
        </div>

        {/* Секция заказов */}
        <div className="space-y-4">
          <div className="flex justify-between items-center pb-2 border-b border-stone-200">
            <h2 className="text-base font-bold text-stone-900">
              {t("profile_orders")} ({orders.length})
            </h2>
            <span className="text-[13px] text-stone-500 ">
              {t("profile_order_click_tip")}
            </span>
          </div>

          {orders.length > 0 ? (
            <div className="space-y-3">
              {orders.map((order) => {
                const isExpanded = expandedOrderId === order.id;
                const dateLocale = lang === 'ua' ? 'uk-UA' : (lang === 'en' ? 'en-US' : 'ru-RU');
                const formattedDate = new Date(order.date).toLocaleDateString(dateLocale, {
                  day: '2-digit',
                  month: '2-digit',
                  year: 'numeric'
                });

                return (
                  <div
                    key={order.id}
                    className="bg-white border border-stone-200 hover:border-stone-400 transition-colors shadow-md"
                  >
                    {/* Заголовок заказа */}
                    <div
                      onClick={() => toggleExpandOrder(order.id)}
                      className="p-5 flex flex-wrap items-center justify-between gap-4 cursor-pointer select-none"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-sm font-bold text-stone-900 ">
                            #{order.id.toString().padStart(6, '0')}
                          </span>
                          {getStatusBadge(order.status)}
                          {order.trackingNumber ? (
                            <span className="border border-amber-300 bg-amber-50 text-amber-700 text-[13px] px-2 py-0.5 font-bold flex items-center gap-1 rounded-xl">
                              <span>ТТН:</span>
                              <span className="">{order.trackingNumber}</span>
                            </span>
                          ) : (order.status === 'Paid' || order.status === 'Prepaid_Deposit') ? (
                            <span className="border border-amber-300 bg-stone-100 text-amber-700 text-xs px-2 py-0.5 flex items-center gap-1.5 rounded-xl">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                              <span>{loc('ТТН ще немає', 'No TTN yet', 'ТТН пока нет')}</span>
                            </span>
                          ) : null}
                        </div>
                        <span className="text-[13px] text-stone-600 block ">
                          {loc('Дата:', 'Date:', 'Дата:')} {formattedDate}
                        </span>
                      </div>

                      <div className="flex items-center gap-4">
                        <span className="text-sm sm:text-base font-bold text-stone-900 ">
                          {formatPrice(order.totalSum)}
                        </span>
                        <span className={`text-stone-600 text-xs transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`}>
                          ▼
                        </span>
                      </div>
                    </div>

                    {/* Развернутые детали заказа */}
                    {isExpanded && (
                      <div className="border-t border-stone-200 bg-white p-5 space-y-6 animate-fade-in rounded-xl">
                        
                        {/* Список товаров */}
                        <div>
                          <span className="text-xs text-stone-600 block mb-3 font-bold">
                            {t("profile_order_items_title")}
                          </span>
                          <div className="divide-y divide-stone-200 border border-stone-200 bg-stone-100">
                            {order.items && order.items.length > 0 ? (
                              order.items.map((item, idx) => (
                                <div key={idx} className="p-4 flex items-center justify-between gap-4">
                                  <div className="flex items-center gap-4">
                                    <div className="w-14 h-16 sm:w-16 sm:h-20 bg-stone-100 border border-stone-200 flex-shrink-0 flex items-center justify-center">
                                      {item.imageURL ? (
                                        <img
                                          src={(!item.imageURL || item.imageURL.includes('ibb.co')) ? 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1000&q=85' : item.imageURL}
                                          alt={item.productName}
                                          onError={(e) => {
                                            e.target.onerror = null;
                                            e.target.src = 'https://images.unsplash.com/photo-1551028719-00167b16eac5?auto=format&fit=crop&w=1000&q=85';
                                          }}
                                          className="w-full h-full object-contain"
                                        />
                                      ) : (
                                        <span className="text-xs text-stone-400 ">Item</span>
                                      )}
                                    </div>
                                    <div>
                                      <h3 className="text-xs sm:text-sm font-bold text-stone-900 ">
                                        {item.productName}
                                      </h3>
                                      <div className="flex items-center gap-3 mt-1 text-[13px] text-stone-600">
                                        <span>{t("product_size")} <strong className="text-stone-900">{item.size}</strong></span>
                                        <span>{t("cart_qty") || "Кількість"}: <strong className="text-stone-900">{item.quantity} {t("items_count")}</strong></span>
                                      </div>
                                    </div>
                                  </div>
                                  <div className="text-right">
                                    <span className="text-xs sm:text-sm font-bold text-stone-900 block">
                                      {formatPrice(item.price * item.quantity)}
                                    </span>
                                    <span className="text-xs text-stone-400">
                                      {formatPrice(item.price)} / {t("items_piece")}
                                    </span>
                                  </div>
                                </div>
                              ))
                            ) : (
                              <div className="p-4 text-xs text-stone-400 ">
                                {t("profile_order_details_pending") || "—"}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Блок трекінгу посилки (ТТН) */}
                        {order.trackingNumber ? (
                          <div className="bg-stone-100 border border-amber-300 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg rounded-xl">
                            <div>
                              <div className="flex items-center gap-2">
                                <CarrierLogo carrier={order.carrier} />
                                <span className="text-[13px] text-amber-700 font-bold">
                                  {isNpNumber(order.trackingNumber)
                                    ? loc('ТТН Нової Пошти', 'Nova Poshta tracking', 'ТТН Новой Почты')
                                    : loc('Трек-номер', 'Tracking number', 'Трек-номер')}
                                </span>
                              </div>
                              <div className="flex items-center gap-3 mt-1.5 flex-wrap">
                                <span className="text-lg sm:text-xl font-bold text-stone-900 select-all">
                                  {order.trackingNumber}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigator.clipboard.writeText(order.trackingNumber);
                                    setCopiedTtnId(order.id);
                                    setTimeout(() => setCopiedTtnId(null), 2000);
                                  }}
                                  className="text-xs bg-stone-100 hover:bg-stone-200 text-stone-700 hover:text-stone-900 px-2.5 py-1 border border-stone-200 transition-colors cursor-pointer rounded-xl"
                                  title={loc('Скопіювати ТТН', 'Copy TTN', 'Скопировать ТТН')}
                                >
                                  {copiedTtnId === order.id ? loc('Скопійовано!', 'Copied!', 'Скопировано!') : loc('Копіювати', 'Copy', 'Копировать')}
                                </button>
                              </div>
                            </div>
                            {isNpNumber(order.trackingNumber) && <div className="flex items-center gap-2 flex-wrap">
                              <a
                                href={`https://novaposhta.ua/tracking/${order.trackingNumber}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="bg-amber-400 hover:bg-amber-300 text-[#1c1917] px-4 py-2 text-xs font-bold cursor-pointer transition-colors shadow-md inline-flex items-center gap-2"
                              >
                                {loc('Відстежити на Новій Пошті ↗', 'Track on Nova Poshta ↗', 'Отследить на Новой Почте ↗')}
                              </a>
                            </div>}
                          </div>
                        ) : (order.status === 'Paid' || order.status === 'Prepaid_Deposit') ? (
                          <div className="bg-stone-100 border border-amber-300 p-3.5 flex items-center justify-between gap-3 text-xs rounded-xl">
                            <div className="flex items-center gap-2">
                              <span className="w-2.5 h-2.5 shrink-0 bg-amber-400 rounded-full"></span>
                              <span className="text-amber-700 font-bold ">
                                {usesNpWaybill(order)
                                  ? loc('Оплата підтверджена. ТТН Нової Пошти з’явиться тут, щойно її створять.', 'Payment confirmed. The Nova Poshta tracking number will appear here once it is created.', 'Оплата подтверждена. ТТН Новой Почты появится здесь, как только её создадут.')
                                  : loc('Оплата підтверджена. Трек-номер з’явиться тут після відправки.', 'Payment confirmed. The tracking number will appear here once the parcel is sent.', 'Оплата подтверждена. Трек-номер появится здесь после отправки.')}
                              </span>
                            </div>
                          </div>
                        ) : (order.status === 'Draft' || order.status === 'Pending' || order.status === 'Awaiting_Payment') ? (
                          <div className="bg-stone-100 border border-amber-300 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs rounded-xl">
                            <div className="space-y-1">
                              <span className="text-amber-700 font-bold block">
                                ○ {loc('Замовлення очікує оплати', 'Order awaiting payment', 'Заказ ожидает оплаты')}
                              </span>
                              <span className="text-[13px] text-stone-600 block">
                                {usesNpWaybill(order)
                                  ? loc('Після оплати ми миттєво сформуємо ТТН Нової Пошти та передамо у відправку.', 'Once paid, a Nova Poshta TTN will be generated automatically.', 'После оплаты мы автоматически создадим ТТН Новой Почты и отправим заказ.')
                                  : loc('Після оплати відправимо замовлення й покажемо тут трек-номер.', 'Once paid, we will send your order and show the tracking number here.', 'После оплаты отправим заказ и покажем здесь трек-номер.')}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 flex-wrap shrink-0">
                              <button
                                type="button"
                                disabled={payingOrderId === order.id}
                                onClick={(e) => handlePayUnpaidOrder(e, order.id)}
                                className="bg-stone-900 hover:bg-stone-900 text-white px-4 py-2 text-xs font-bold cursor-pointer transition-colors disabled:opacity-50 rounded-xl"
                              >
                                {payingOrderId === order.id
                                  ? loc('Перехід...', 'Redirecting...', 'Переход...')
                                  : loc('Оплатити зараз', 'Pay now', 'Оплатить сейчас')}
                              </button>
                              <button
                                type="button"
                                disabled={cancellingOrderId === order.id}
                                onClick={(e) => handleCancelUnpaidOrder(e, order.id)}
                                className="border border-red-300 bg-red-50 hover:bg-red-50 text-red-700 px-3 py-2 text-xs font-bold cursor-pointer transition-colors disabled:opacity-50 rounded-xl"
                              >
                                {cancellingOrderId === order.id
                                  ? '...'
                                  : loc('Скасувати', 'CANCEL', 'Отменить')}
                              </button>
                            </div>
                          </div>
                        ) : null}

                        {/* Данные доставки и оплаты */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-stone-200 text-xs">
                          {order.streetAddress && (
                            <div className="space-y-1">
                              <span className="text-stone-500 text-xs block">{t("profile_order_delivery_addr")}</span>
                              <p className="text-stone-800">{order.streetAddress}</p>
                            </div>
                          )}
                          {order.phone && (
                            <div className="space-y-1">
                              <span className="text-stone-500 text-xs block">{t("profile_order_phone")}</span>
                              <p className="text-stone-800">{order.phone}</p>
                            </div>
                          )}
                          {order.paymentMethod && (
                            <div className="space-y-1">
                              <span className="text-stone-500 text-xs block">{t("profile_order_payment_method")}</span>
                              <p className="text-stone-800">{order.paymentMethod}</p>
                            </div>
                          )}
                          <div className="space-y-1">
                            <span className="text-stone-500 text-xs block">{t("profile_order_total")}</span>
                            <p className="text-stone-900 font-bold text-sm">
                              {formatPrice(order.totalSum)}
                            </p>
                          </div>
                        </div>

                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-10 border border-stone-200 bg-white text-center space-y-4 shadow-md rounded-xl">
              <p className="text-xs text-stone-600 ">{t("profile_orders_empty")}</p>
              <button
                onClick={() => navigate('/catalog')}
                className="bg-stone-900 text-white px-6 py-2.5 text-xs font-bold hover:bg-stone-700 transition-colors rounded-xl"
              >
                {t("profile_to_catalog")}
              </button>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
