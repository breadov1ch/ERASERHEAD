import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { refreshTokens } from '../../api';
import { API_URL } from '../../config';
import CarrierLogo, { usesNpWaybill } from '../../components/CarrierLogo';
import TrackingForm from './panel/TrackingForm';

export default function OrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

  // Состояние создания ТТН Новой Почты
  const [customPhone, setCustomPhone] = useState('');
  const [customWeight, setCustomWeight] = useState(100);
  const [ttnLoading, setTtnLoading] = useState(false);
  const [ttnMessage, setTtnMessage] = useState({ text: '', isError: false });
  const [copied, setCopied] = useState(false);
  const [isRecreating, setIsRecreating] = useState(false);

  // API ключ Нової Пошти
  const [apiKeyStatus, setApiKeyStatus] = useState({ hasKey: false, maskedKey: '' });
  const [inputApiKey, setInputApiKey] = useState('');
  const [savingKey, setSavingKey] = useState(false);
  const [keySaveMsg, setKeySaveMsg] = useState({ text: '', isError: false });

  const navigate = useNavigate();

  const formatter = new Intl.NumberFormat('uk-UA', {
    style: 'currency',
    currency: 'UAH',
    minimumFractionDigits: 0,
  });

  const fetchKeyStatus = async () => {
    const token = localStorage.getItem("access_token");
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/api/delivery/get-np-key`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setApiKeyStatus(data);
      }
    } catch {}
  };

  const handleSaveApiKey = async (e) => {
    e?.preventDefault();
    if (!inputApiKey.trim()) return;
    setSavingKey(true);
    setKeySaveMsg({ text: '', isError: false });

    const token = localStorage.getItem("access_token");
    try {
      const res = await fetch(`${API_URL}/api/delivery/save-np-key`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ apiKey: inputApiKey.trim() })
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setKeySaveMsg({ text: 'API-ключ успішно збережено!', isError: false });
        fetchKeyStatus();
      } else {
        setKeySaveMsg({ text: data.message || 'Помилка збереження ключа', isError: true });
      }
    } catch (err) {
      setKeySaveMsg({ text: 'Помилка з\'єднання з сервером', isError: true });
    } finally {
      setSavingKey(false);
    }
  };

  const fetchOrder = async () => {
    const token = localStorage.getItem("access_token");
    if (!token) return navigate("/login");
    try {
      const response = await fetch(`${API_URL}/Order/getOrderById/${id}`, {
        method: "GET",
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (!response.ok) {
        if (response.status === 401) {
          const isRefreshed = await refreshTokens();
          if (isRefreshed) return fetchOrder();
          return navigate("/login");
        }
        const errorText = await response.text();
        console.error("Server Message:", errorText);
        return;
      }

      const data = await response.json();
      setOrder(data);
      setProducts(data.products || []);
      setCustomPhone(data.phone || '0669368037');
      setCustomWeight(data.totalWeight > 0 ? data.totalWeight : 100);
    } catch (err) {
      console.error("Помилка завантаження замовлення:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) {
      fetchOrder();
      fetchKeyStatus();
    }
  }, [id]);

  const handleCreateTtn = async (e) => {
    e.preventDefault();
    setTtnLoading(true);
    setTtnMessage({ text: '', isError: false });

    const token = localStorage.getItem("access_token");
    if (!token) return navigate("/login");

    try {
      let res = await fetch(`${API_URL}/api/delivery/create-ttn`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          orderId: parseInt(id, 10),
          recipientPhone: customPhone,
          weightGrams: parseFloat(customWeight) || 100,
          recipientCity: order?.deliveryCity,
          recipientAddressOrBranch: order?.deliveryBranch || order?.streetAddress,
          apiKeyOverride: inputApiKey.trim() || undefined,
          forceRecreate: Boolean(isRecreating)
        })
      });

      if (res.status === 401) {
        const isRefreshed = await refreshTokens();
        if (isRefreshed) {
          const freshToken = localStorage.getItem("access_token");
          res = await fetch(`${API_URL}/api/delivery/create-ttn`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${freshToken}`
            },
            body: JSON.stringify({
              orderId: parseInt(id, 10),
              recipientPhone: customPhone,
              weightGrams: parseFloat(customWeight) || 100,
              recipientCity: order?.deliveryCity,
              recipientAddressOrBranch: order?.deliveryBranch || order?.streetAddress,
              apiKeyOverride: inputApiKey.trim() || undefined,
              forceRecreate: Boolean(isRecreating)
            })
          });
        } else {
          return navigate("/login");
        }
      }

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Помилка при створенні ТТН');
      }

      setTtnMessage({ text: data.message || `ТТН ${data.trackingNumber} успішно згенеровано!`, isError: false });
      setOrder(prev => ({
        ...prev,
        trackingNumber: data.trackingNumber,
        totalWeight: data.weightGrams || customWeight,
        status: 'Shipped'
      }));
      setIsRecreating(false);
    } catch (err) {
      setTtnMessage({ text: err.message || 'Помилка звернення до API Нової Пошти', isError: true });
    } finally {
      setTtnLoading(false);
    }
  };

  const copyToClipboard = (text) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#131313] text-zinc-300 font-mono p-10 flex items-center justify-center">
        <span className="text-sm tracking-widest text-zinc-500 animate-pulse">{"//"} LOADING_ORDER_DATA...</span>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen bg-[#131313] text-zinc-300 font-mono p-10 flex flex-col items-center justify-center space-y-4">
        <span className="text-red-500 text-sm tracking-widest">[ERR: ORDER_NOT_FOUND]</span>
        <Link to="/admin" className="text-xs uppercase underline text-zinc-400 hover:text-white">← Повернутися в адмінку</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#131313] text-zinc-300 font-mono p-5">
      <h1 className="text-white text-1xl font-black tracking-[0.5em] uppercase mb-10 border-b border-zinc-700 pb-4">
        VOID_CONTROL {"//"} <Link to="/admin" className="hover:text-white underline">ORDERS</Link> {"//"} ORDER#{id}
      </h1>

      <div className='w-full flex justify-center'>
        <div className='w-full max-w-6xl flex flex-col lg:flex-row gap-6'>

          {/* Левая колонка: товары заказа */}
          <div className="w-full">
            {products.map((item) => (
              <div key={item.id} className='flex flex-col lg:flex-row text-white my-2 bg-[#181818] border border-zinc-700 p-3 hover:border-zinc-500 gap-4 shadow-md'>
                <div className='w-full lg:w-[200px] shrink-0 bg-[#111111] border border-zinc-700/60 p-1'>
                  <img src={item.product?.imageURL} className='w-full h-auto object-cover rounded-none' alt={item.product?.name} />
                </div>
                <div className='flex flex-col justify-between w-full'>
                  <div className='flex justify-between w-full'>
                    <div className='flex flex-col'>
                      <span className='lg:text-[9px] tracking-[0.25em] text-zinc-400 mt-1'>PRODUCT ID: {item.productId}</span>
                      <span className='lg:text-[18px] font-bold tracking-[0.05em] uppercase text-white cursor-pointer hover:underline' onClick={() => navigate(`/product/${item.productId}`)}>
                        {item.product?.name}
                      </span>
                      <span className='uppercase lg:text-[13px] font-medium text-zinc-300 mt-1'>Size: {item.size}</span>
                      {item.color && <span className='uppercase lg:text-[12px] font-mono text-zinc-400'>Color: {item.color}</span>}
                      <p className='uppercase lg:text-[13px] font-medium text-zinc-400'>QTY: {item.quantity}</p>
                      <p className='text-zinc-400 text-xs mt-1'>Вага одиниці: <span className="text-amber-400 font-bold">{item.product?.weight || 100}г</span></p>
                      <p className='text-zinc-200 font-mono lg:text-[15px] mt-2'>{formatter.format(item.price)}</p>
                    </div>
                    <div className='flex flex-col'>
                      <p className='text-white font-mono lg:text-[20px] text-end m-2'>{formatter.format(item.price * item.quantity)}</p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Правая колонка: детали доставки, ТТН Нова Пошта и сумма */}
          <div className='w-full lg:w-[380px] space-y-4 shrink-0'>

            {/* БЛОК НАЛАШТУВАННЯ API КЛЮЧА НОВОЇ ПОШТИ */}
            <div className="bg-[#141414] border border-zinc-700 p-4 shadow-md">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider">
                  API-КЛЮЧ НОВОЇ ПОШТИ
                </span>
                {apiKeyStatus.hasKey ? (
                  <span className="text-[10px] bg-emerald-950/80 border border-emerald-600 text-emerald-400 px-2 py-0.5 font-bold">
                    ПІДКЛЮЧЕНО ({apiKeyStatus.maskedKey})
                  </span>
                ) : (
                  <span className="text-[10px] bg-amber-950/80 border border-amber-600 text-amber-400 px-2 py-0.5 font-bold">
                    НЕ ВКАЗАНО
                  </span>
                )}
              </div>
              <p className="text-[11px] text-zinc-400 leading-snug mb-2">
                Щоб накладна створилась у реальному додатку Нова Пошта, вкажіть ключ із вашого кабінету <a href="https://my.novaposhta.ua/settings/index#api" target="_blank" rel="noopener noreferrer" className="text-amber-400 underline font-bold">my.novaposhta.ua</a> (Безпека → Створити ключ):
              </p>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={inputApiKey}
                  onChange={(e) => setInputApiKey(e.target.value)}
                  placeholder="Вставте 32-значний ключ..."
                  className="w-full bg-black border border-zinc-700 px-2.5 py-1.5 text-xs text-white font-mono outline-none focus:border-amber-400"
                />
                <button
                  type="button"
                  disabled={savingKey || !inputApiKey.trim()}
                  onClick={handleSaveApiKey}
                  className="bg-zinc-800 hover:bg-zinc-700 text-white text-[11px] uppercase font-bold px-3 py-1.5 border border-zinc-600 transition-colors shrink-0 disabled:opacity-40 cursor-pointer"
                >
                  {savingKey ? '...' : 'Зберегти'}
                </button>
              </div>
              {keySaveMsg.text && (
                <p className={`text-[10px] mt-1.5 font-mono ${keySaveMsg.isError ? 'text-red-400' : 'text-emerald-400'}`}>
                  {keySaveMsg.text}
                </p>
              )}
            </div>

            {/* Посылки не через API Новой Почты: номер вносится вручную */}
            {!usesNpWaybill(order) && (
              <div className="bg-[#181818] border border-zinc-700 p-5 space-y-3">
                <p className="flex items-center gap-2 text-sm font-bold text-white">
                  <CarrierLogo carrier={order.carrier} />
                  {order.carrier}{order.country && order.country !== 'Ukraine' ? ` · ${order.country}` : ''}
                </p>
                {order.trackingNumber
                  ? <p className="font-mono text-lg text-amber-400 select-all">{order.trackingNumber}</p>
                  : <p className="text-xs text-zinc-400">Оформите посылку на сайте или в отделении службы и внесите номер: покупателю уйдёт письмо об отправке.</p>}
                <TrackingForm orderId={order.id} onSaved={(data) => setOrder((prev) => ({ ...prev, ...data }))} />
              </div>
            )}

            {/* БЛОК ТТН НОВОЙ ПОЧТЫ (Накладные и трекинг) */}
            {usesNpWaybill(order) && <div className="bg-[#181818] border-2 border-amber-500/70 p-5 shadow-lg relative overflow-hidden">
              <div className="flex justify-between items-center border-b border-zinc-700 pb-3 mb-4">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 bg-red-600 rounded-full animate-pulse"></span>
                  <p className="text-white tracking-[0.2em] text-xs font-black uppercase">NOVA_POSHTA {"//"} ТТН</p>
                </div>
                <span className="text-[10px] text-amber-400 font-mono border border-amber-500/40 px-2 py-0.5">
                  {order.carrier || 'Нова Пошта'}
                </span>
              </div>

              {order.trackingNumber && !isRecreating ? (
                <div className="space-y-3">
                  <div className="bg-black/80 border border-zinc-700 p-3.5">
                    <span className="text-[10px] text-zinc-400 tracking-widest block uppercase font-mono">НОМЕР ТТН (ЕКСПРЕС-НАКЛАДНА)</span>
                    <div className="flex items-center justify-between mt-1">
                      <span className="text-lg font-black tracking-widest text-amber-400 font-mono select-all">
                        {order.trackingNumber}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyToClipboard(order.trackingNumber)}
                        className="text-[10px] uppercase font-bold tracking-wider px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-600 transition-colors"
                      >
                        {copied ? '✓ СКОПІЙОВАНО' : 'КОПІЯ'}
                      </button>
                    </div>
                    <div className="text-[11px] text-zinc-400 mt-2 space-y-0.5">
                      <p>Вага відправлення: <strong className="text-zinc-200">{order.totalWeight || 100} г</strong> ({(Math.max(0.1, (order.totalWeight || 100) / 1000)).toFixed(2)} кг)</p>
                      <p>Одержувач: <strong className="text-zinc-200">{order.phone}</strong></p>
                    </div>
                  </div>

                  <div>
                    <a
                      href={`https://novaposhta.ua/tracking/${order.trackingNumber}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-center py-2.5 px-3 text-xs font-bold uppercase tracking-wider bg-amber-400 text-black hover:bg-amber-300 font-mono transition-colors block shadow-md"
                    >
                      Відкрити на сайті Нової Пошти ↗
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsRecreating(true)}
                    className="w-full mt-2 text-[11px] text-zinc-400 hover:text-amber-400 underline font-mono text-center block cursor-pointer"
                  >
                    Створити нову ТТН через реальний API Нової Пошти
                  </button>
                </div>
              ) : (
                <form onSubmit={handleCreateTtn} className="space-y-3">
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    Створення реальної ТТН Нової Пошти з появою в мобільному додатку.
                  </p>

                  <div className="space-y-1">
                    <label className="text-[11px] text-zinc-400 uppercase font-mono block">Номер телефону одержувача *</label>
                    <input
                      type="text"
                      required
                      value={customPhone}
                      onChange={(e) => setCustomPhone(e.target.value)}
                      placeholder="0669368037"
                      className="w-full bg-black border border-zinc-700 px-3 py-2 text-xs text-white font-mono outline-none focus:border-amber-400"
                    />
                    <span className="text-[10px] text-zinc-500 font-mono block">Вкажіть номер телефону (наприклад, 0669368037 для перевірки у вашому додатку).</span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <label className="text-[11px] text-zinc-400 uppercase font-mono">Вага посилки (грами) *</label>
                      <span className="text-[10px] text-amber-400 font-mono font-bold">
                        {((parseFloat(customWeight) || 100) / 1000).toFixed(2)} кг
                      </span>
                    </div>
                    <input
                      type="number"
                      required
                      min="10"
                      step="10"
                      value={customWeight}
                      onChange={(e) => setCustomWeight(e.target.value)}
                      className="w-full bg-black border border-zinc-700 px-3 py-2 text-xs text-white font-mono outline-none focus:border-amber-400"
                    />
                    <span className="text-[10px] text-zinc-500 font-mono block">Мінімальна вага для НП: 100г (0.1 кг).</span>
                  </div>

                  <button
                    type="submit"
                    disabled={ttnLoading}
                    className="w-full py-2.5 px-4 bg-amber-400 hover:bg-amber-300 text-black font-black text-xs uppercase tracking-widest font-mono transition-colors disabled:opacity-50 cursor-pointer shadow-md"
                  >
                    {ttnLoading ? 'ЗВ\'ЯЗОК З НОВОЮ ПОШТОЮ...' : 'Створити ТТН у Новій Пошті'}
                  </button>

                  {isRecreating && (
                    <button
                      type="button"
                      onClick={() => setIsRecreating(false)}
                      className="w-full text-[11px] text-zinc-400 hover:text-white underline font-mono text-center block pt-1"
                    >
                      Скасувати
                    </button>
                  )}
                </form>
              )}

              {ttnMessage.text && (
                <div className={`mt-3 p-2.5 text-xs font-mono border leading-relaxed ${ttnMessage.isError ? 'bg-red-950/80 border-red-600 text-red-200' : 'bg-emerald-950/80 border-emerald-600 text-emerald-200'}`}>
                  {ttnMessage.text}
                </div>
              )}
            </div>}

            {/* ДЕТАЛИ ДОСТАВКИ */}
            <div className='p-6 bg-[#181818] border border-zinc-700 shadow-md'>
              <div className='text-zinc-300 border-b border-zinc-700/80 mb-5 pb-5'>
                <p className='text-zinc-400 tracking-[0.2em] mb-3 text-xs font-bold uppercase'>SHIPPING_DETAILS</p>
                <div className='pl-3 space-y-1 text-sm'>
                  <p className="flex items-center gap-2 flex-wrap"><CarrierLogo carrier={order?.carrier} className="w-5 h-5" /><span className="text-zinc-500 text-xs">ПЕРЕВІЗНИК:</span> <strong className="text-amber-400">{order?.carrier || 'Нова Пошта'}</strong> ({order?.deliveryType || 'Відділення'})</p>
                  {order?.deliveryCity && <p><span className="text-zinc-500 text-xs">МІСТО:</span> {order.deliveryCity}</p>}
                  {order?.deliveryBranch && <p><span className="text-zinc-500 text-xs">ВІДДІЛЕННЯ:</span> {order.deliveryBranch}</p>}
                  <p><span className="text-zinc-500 text-xs">АДРЕСА:</span> {order?.streetAddress}</p>
                  <p><span className="text-zinc-500 text-xs">КРАЇНА / ІНДЕКС:</span> {order?.country} {order?.zipCode}</p>
                  <p><span className="text-zinc-500 text-xs">ЗАГАЛЬНА ВАГА:</span> <strong className="text-amber-400">{order?.totalWeight || 100} г</strong></p>
                </div>
              </div>

              <div className='text-zinc-300'>
                <p className='text-zinc-400 tracking-[0.2em] mb-3 text-xs font-bold uppercase'>CONTACT_INFO</p>
                <div className='pl-3 space-y-1 text-sm'>
                  <p className='text-white font-black'>{order?.firstName} {order?.lastName}</p>
                  <p>{order?.phone}</p>
                  <p className='text-zinc-300 break-all'>{order?.client?.email}</p>
                </div>
              </div>
            </div>

            {/* ФИНАНСОВЫЙ ИТОГ */}
            <div className='bg-[#181818] border border-zinc-700 p-6 shadow-md'>
              <div className='flex justify-between text-sm'>
                <span className="text-zinc-400">СУМА ТОВАРІВ</span>
                <span className='text-zinc-200 font-mono'>{formatter.format(order.sum - (order.deliveryCost || 0) + (order.discountSum || 0))}</span>
              </div>
              {order?.deliveryCost > 0 && (
                <div className='flex justify-between text-sm mt-1'>
                  <span className="text-zinc-400">ДОСТАВКА ({order.carrier})</span>
                  <span className='text-amber-400 font-mono'>+{formatter.format(order.deliveryCost)}</span>
                </div>
              )}
              {order?.promoCode && (
                <div className='flex justify-between text-sm mt-1 text-emerald-400'>
                  <span>ПРОМОКОД ({order.promoCode})</span>
                  <span className='font-mono'>-{formatter.format(order.discountSum || 0)}</span>
                </div>
              )}
              <div className='flex justify-between mt-2 border-b border-zinc-700 pb-3 mb-3 text-sm'>
                <span className='uppercase text-zinc-400'>Payment method</span>
                <span className='text-zinc-200'>{order.paymentMethod}</span>
              </div>
              <div className='flex justify-between mt-1 items-end'>
                <span className='uppercase text-sm font-bold'>Total</span>
                <span className='text-white font-mono text-2xl font-black'>{formatter.format(order.sum)}</span>
              </div>
            </div>

            {/* СТАТУС ЗАКАЗА */}
            <div className='flex justify-center items-center uppercase text-black text-xl font-black bg-white px-8 py-3 tracking-widest'>
              <h1>{order.status}</h1>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
