import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRightOnRectangleIcon, ChatBubbleLeftIcon, HomeIcon, MagnifyingGlassIcon, QuestionMarkCircleIcon,
  ShoppingBagIcon, Squares2X2Icon, TicketIcon, UsersIcon
} from '@heroicons/react/24/outline';
import { authFetch } from '../../authFetch';
import { API_URL } from '../../config';
import { triggerToast } from '../../components/ToastNotification';
import QuickSearch from './panel/QuickSearch';
import Overview from './panel/Overview';
import OrdersTab from './panel/OrdersTab';
import ProductsTab from './panel/ProductsTab';
import ReviewsTab from './panel/ReviewsTab';
import PromosTab from './panel/PromosTab';
import UsersTab from './panel/UsersTab';
import HelpTab from './panel/HelpTab';
import { Loading } from './panel/ui';

const TABS = [
  ['home', 'Главная', HomeIcon],
  ['orders', 'Заказы', ShoppingBagIcon],
  ['products', 'Товары', Squares2X2Icon],
  ['reviews', 'Отзывы', ChatBubbleLeftIcon],
  ['promos', 'Промокоды', TicketIcon],
  ['users', 'Пользователи', UsersIcon, true], // только администратору
  ['help', 'Помощь', QuestionMarkCircleIcon]
];

const POLL_MS = 45000; // как часто проверять, не пришёл ли новый заказ

export default function AdminPanel() {
  const navigate = useNavigate();
  // вкладка хранится в адресе: «назад» из заказа возвращает туда же
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'home';
  const [me, setMe] = useState(null);
  const [counts, setCounts] = useState({});
  const [products, setProducts] = useState([]);
  const [loadingProducts, setLoadingProducts] = useState(true);

  const open = (key, extra) => setParams({ tab: key, ...extra });
  const [searching, setSearching] = useState(false);
  const [newOrders, setNewOrders] = useState(0); // растёт с каждым новым оплаченным заказом
  const lastSeen = useRef(null);

  useEffect(() => {
    if (!localStorage.getItem('access_token')) {
      navigate('/login');
      return;
    }
    authFetch('/Client/me')
      .then(async (res) => {
        if (!res.ok) return navigate('/login');
        const user = await res.json();
        if (!['Admin', 'Staff', 'Manager'].includes(user.role)) return navigate('/');
        setMe(user);
      })
      .catch(() => navigate('/'));
  }, [navigate]);

  const loadProducts = useCallback(async () => {
    try {
      const res = await fetch(`${API_URL}/Product/GetProducts`);
      if (res.ok) setProducts((await res.json()) || []);
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const loadCounts = useCallback(async () => {
    const json = (path) => authFetch(path).then((res) => (res.ok ? res.json() : null)).catch(() => null);
    // null — не удалось узнать (404 значит «таких заказов нет»)
    const orders = async (status) => {
      try {
        const res = await authFetch(`/Order/getAllOrders?page=1&pageSize=1&status=${status}`);
        if (res.status === 404) return { totalCount: 0, items: [] };
        return res.ok ? await res.json() : null;
      } catch {
        return null;
      }
    };
    const [paid, prepaid, shipped, reviews, requests] = await Promise.all([
      orders('Paid'), orders('Prepaid_Deposit'), orders('Shipped'), json('/Review/pending'), json('/StockRequest')
    ]);
    if (!paid || !prepaid || !shipped) return;
    const toSend = paid.totalCount + prepaid.totalCount;
    setCounts({ toSend, shipped: shipped.totalCount, reviews: reviews?.length || 0, requests: requests?.length || 0 });

    const latest = Math.max(0, ...[...paid.items, ...prepaid.items].map((o) => o.id));
    const before = lastSeen.current;
    lastSeen.current = { toSend, latest: Math.max(latest, before?.latest || 0) };
    if (before && (toSend > before.toSend || latest > before.latest)) {
      setNewOrders((n) => n + 1);
      triggerToast('Новый оплаченный заказ', { linkUrl: '/admin?tab=orders&status=ALL', linkText: 'Открыть' });
    }
  }, []);

  useEffect(() => {
    if (!me) return;
    loadProducts();
    loadCounts();
    const timer = setInterval(loadCounts, POLL_MS);
    return () => clearInterval(timer);
  }, [me, loadProducts, loadCounts]);

  // число неотправленных видно на вкладке браузера, даже когда она свёрнута
  useEffect(() => {
    const title = document.title;
    document.title = counts.toSend ? `(${counts.toSend}) Админка ERASERHEAD` : 'Админка ERASERHEAD';
    return () => { document.title = title; };
  }, [counts.toSend]);

  useEffect(() => {
    const onKey = (e) => {
      // e.code — чтобы работало и на русской раскладке
      if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK') {
        e.preventDefault();
        setSearching((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const setStock = useCallback((productId, size, quantity) => {
    setProducts((list) => list.map((p) => (p.id !== productId ? p : {
      ...p, sizes: p.sizes.map((s) => (s.size === size ? { ...s, quantity } : s))
    })));
  }, []);

  const logout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    window.dispatchEvent(new Event('authChanged'));
    navigate('/login');
  };

  const isAdmin = me?.role === 'Admin';
  const tabs = TABS.filter(([, , , adminOnly]) => !adminOnly || isAdmin);
  const badges = { orders: counts.toSend, reviews: counts.reviews };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-6 lg:flex-row lg:gap-8">
        <aside className="lg:w-56 lg:shrink-0">
          <nav aria-label="Админка" className="flex gap-1 overflow-x-auto pb-1 lg:sticky lg:top-28 lg:flex-col lg:overflow-visible lg:pb-0">
            <button type="button" onClick={() => setSearching(true)}
              className="flex shrink-0 items-center gap-3 rounded-xl border border-zinc-800 px-3.5 py-2.5 text-sm text-zinc-500 cursor-pointer hover:border-zinc-600 hover:text-white lg:mb-2">
              <MagnifyingGlassIcon className="w-5 h-5" />
              Поиск
              <kbd className="ml-auto hidden rounded bg-zinc-800 px-1.5 text-xs text-zinc-400 lg:inline">Ctrl K</kbd>
            </button>
            {tabs.map(([key, label, Icon]) => (
              <button key={key} type="button" onClick={() => open(key)} aria-current={tab === key ? 'page' : undefined}
                className={`flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold cursor-pointer transition-colors ${tab === key ? 'bg-white text-black' : 'text-zinc-400 hover:bg-zinc-900 hover:text-white'}`}>
                <Icon className="w-5 h-5" />
                {label}
                {badges[key] > 0 && <span className="ml-auto rounded-full bg-amber-400 px-2 text-xs font-bold text-black">{badges[key]}</span>}
              </button>
            ))}
            <button type="button" onClick={logout}
              className="flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold text-zinc-500 cursor-pointer hover:bg-zinc-900 hover:text-red-400 lg:mt-4">
              <ArrowRightOnRectangleIcon className="w-5 h-5" />Выйти
            </button>
            {me && <p className="hidden break-all px-3.5 pt-2 text-xs text-zinc-600 lg:block">{me.email}</p>}
          </nav>
        </aside>

        <main className="min-w-0 flex-1">
          {!me ? <Loading /> : (
            <>
              {tab === 'home' && <Overview counts={counts} products={products} open={open} refreshKey={newOrders} />}
              {tab === 'orders' && <OrdersTab isAdmin={isAdmin} onChanged={loadCounts} refreshKey={newOrders} />}
              {tab === 'products' && <ProductsTab products={products} loading={loadingProducts} reload={loadProducts} onStock={setStock} />}
              {tab === 'reviews' && <ReviewsTab onChanged={loadCounts} />}
              {tab === 'promos' && <PromosTab />}
              {tab === 'users' && isAdmin && <UsersTab />}
              {tab === 'help' && <HelpTab isAdmin={isAdmin} onPurged={loadProducts} />}
            </>
          )}
        </main>
      </div>
      {searching && me && <QuickSearch tabs={tabs} products={products} open={open} onClose={() => setSearching(false)} />}
    </div>
  );
}
