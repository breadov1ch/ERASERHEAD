import React, { useState, useEffect, useCallback } from 'react';
import { UserIcon, ShoppingBagIcon, SunIcon, MoonIcon, Bars3Icon, XMarkIcon, MagnifyingGlassIcon, HeartIcon } from '@heroicons/react/24/outline';
import { Link, useLocation } from 'react-router-dom';
import { useTranslation } from './i18n';
import { useCurrency } from './currency';
import { useTheme } from './theme';
import { API_URL } from './config';
import SearchOverlay from './components/SearchOverlay';
import { useWishlist } from './useWishlist';

const Header = ({ cartCount }) => {
  const location = useLocation();
  const [isOpen, setIsOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = useCallback(() => setSearchOpen(false), []);
  const wishlist = useWishlist();
  const { lang, setLanguage, t, loc } = useTranslation();
  const { currency, setCurrency } = useCurrency();
  const { theme, toggleTheme } = useTheme();
  const fetchUser = async () => {
    const token = localStorage.getItem("access_token");
    if (!token) {
      setUser(null);
      return;
    }

    try {
      const res = await fetch(`${API_URL}/Client/me`, {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setUser(data);
      } else {
        setUser(null);
      }
    } catch (e) {
      setUser(null);
    }
  };

  useEffect(() => {
    fetchUser();
    const handleAuthChange = () => fetchUser();
    window.addEventListener("authChanged", handleAuthChange);
    return () => window.removeEventListener("authChanged", handleAuthChange);
  }, [location.pathname]);

  const navItems = [
    { name: t("nav_home"), path: '/' },
    { name: t("nav_catalog"), path: '/catalog' },
    { name: t("nav_about"), path: '/about' },
  ];

  return (
    <header className="sticky top-0 z-[100] bg-white border-b border-stone-200 transition-all duration-300 shadow-md w-full max-w-full">
      <p className="bg-stone-100 text-stone-700 text-center text-xs px-4 py-1.5 truncate">
        {t("home_ticker")}
      </p>

      <div className="flex items-center justify-between px-3 sm:px-8 py-3 sm:py-3.5 max-w-[1700px] mx-auto w-full relative z-[101]">
        
        {/* ЛЕВАЯ ЧАСТЬ: Логотип и Навигация */}
        <div className="flex items-center gap-8 lg:gap-12">
          <Link 
            to="/" 
            onClick={() => setIsOpen(false)}
            className="glitch text-stone-900 text-xl sm:text-2xl font-bold cursor-pointer relative z-[102]"
          >
            ERASERHEAD
          </Link>
          
          {/* Десктопная навигация */}
          <nav className="hidden lg:flex items-center gap-7 text-xs font-bold relative z-[102]">
            {navItems.map((item) => {
              const currentFull = location.pathname + location.search;
              const isActive = item.path === '/' 
                ? location.pathname === '/' 
                : item.path.includes('?') 
                  ? currentFull === item.path 
                  : location.pathname === item.path && !location.search;

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`cursor-pointer transition-colors duration-200 py-1 ${
                    isActive ? 'text-stone-900 border-b-2 border-stone-900 pb-0.5 font-bold' : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}

            {/* Быстрый доступ к админке для персонала */}
            {user && (user.role === 'Admin' || user.role === 'Staff' || user.role === 'Manager') && (
              <Link
                to="/admin"
                className="text-xs font-bold px-2.5 py-0.5 border border-stone-200 text-stone-700 hover:text-stone-900 hover:border-stone-900 transition-colors bg-stone-100 cursor-pointer rounded-xl"
              >
                Адмінка
              </Link>
            )}
          </nav>
        </div>

        {/* ПРАВАЯ ЧАСТЬ: Валюта, Язык, Профиль, Корзина, Бургер */}
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Переключатель валюты (UAH | USD | EUR) */}
          <div className="hidden md:flex items-center gap-0.5 p-0.5 rounded-full bg-stone-100 text-xs font-bold">
            {['UAH', 'USD', 'EUR'].map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCurrency(c)}
                className={`px-2 rounded-full py-1 transition-colors cursor-pointer ${
                  currency === c ? 'bg-stone-900 text-white font-bold' : 'text-stone-500 hover:text-stone-800'
                }`}
                title={`Валюта: ${c}`}
              >
                {c === 'UAH' ? '₴ UAH' : c === 'USD' ? '$ USD' : '€ EUR'}
              </button>
            ))}
          </div>

          {/* Переключатель языков (UA | RU | EN) */}
          <div className="hidden sm:flex items-center gap-0.5 p-0.5 rounded-full bg-stone-100 text-xs font-bold">
            {['ua', 'ru', 'en'].map((l) => (
              <button
                key={l}
                onClick={() => setLanguage(l)}
                className={`px-2.5 rounded-full py-1 transition-colors cursor-pointer ${
                  lang === l ? 'bg-stone-900 text-white font-bold' : 'text-stone-500 hover:text-stone-800'
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => { setIsOpen(false); setSearchOpen(true); }}
            className="p-1 text-stone-600 hover:text-stone-900 cursor-pointer relative z-[102]"
            aria-label={loc('Пошук', 'Search', 'Поиск')}
          >
            <MagnifyingGlassIcon className="w-5 h-5" />
          </button>

          <Link
            to="/wishlist"
            onClick={() => setIsOpen(false)}
            className="relative p-1 text-stone-600 hover:text-stone-900 cursor-pointer z-[102]"
            aria-label={`${loc('Обране', 'Wishlist', 'Избранное')}: ${wishlist.length}`}
          >
            <HeartIcon className="w-5 h-5" />
            {wishlist.length > 0 && (
              <span key={wishlist.length} className="animate-pop absolute -top-0.5 -right-1 min-w-[16px] h-4 px-1 flex items-center justify-center rounded-full bg-red-600 text-[10px] font-bold leading-none text-[#fff]">
                {wishlist.length}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            className="p-1 text-stone-600 hover:text-stone-900 cursor-pointer relative z-[102]"
            aria-label={theme === 'dark' ? loc('Світла тема', 'Light theme', 'Светлая тема') : loc('Темна тема', 'Dark theme', 'Тёмная тема')}
          >
            {theme === 'dark' ? <SunIcon className="w-5 h-5" /> : <MoonIcon className="w-5 h-5" />}
          </button>

          {/* Профиль / Вход */}
          {user ? (
            <Link 
              to="/profile" 
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2 text-stone-700 hover:text-stone-900 transition-colors p-1 group cursor-pointer relative z-[102]"
              aria-label="Profile"
            >
              <div className="w-5 h-5 rounded-xl bg-stone-100 border border-stone-200 group-hover:border-stone-900 flex items-center justify-center text-xs font-bold text-stone-900 overflow-hidden">
                {user.avatarUrl ? (
                  <img 
                    src={user.avatarUrl} 
                    alt="Avatar" 
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  (user.name || "U")[0].toUpperCase()
                )}
              </div>
              <span className="hidden md:inline text-[13px] font-bold max-w-[120px] truncate text-stone-700 group-hover:text-stone-900">
                {user.name}
              </span>
            </Link>
          ) : (
            <Link 
              to="/login" 
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-1.5 text-stone-600 hover:text-stone-900 transition-colors p-1 cursor-pointer relative z-[102]"
              aria-label="Sign In"
            >
              <UserIcon className="w-4 h-4 stroke-[1.6]" />
              <span className="hidden md:inline text-xs font-bold">
                {t("nav_login")}
              </span>
            </Link>
          )}

          {/* Иконка корзины */}
          <Link 
            to="/cart" 
            onClick={() => setIsOpen(false)}
            className="flex items-center gap-2 text-stone-700 hover:text-stone-900 transition-colors p-1 group cursor-pointer relative z-[102]"
            aria-label="Shopping Bag"
          >
            <div className="relative flex items-center">
              <ShoppingBagIcon className="w-5 h-5 stroke-[1.6]" />
              {cartCount > 0 && (
                <span className="md:hidden absolute -top-1 -right-1 bg-stone-900 text-white text-xs font-bold min-w-[14px] h-[14px] px-0.5 flex items-center justify-center leading-none rounded-xl">
                  <span key={cartCount} className="animate-pop">{cartCount}</span>
                </span>
              )}
            </div>
            <span className="hidden md:flex items-center gap-1.5 text-xs font-bold">
              <span>{t("nav_cart")}</span>
              {cartCount > 0 && (
                <span className="text-stone-600 group-hover:text-stone-900 font-bold">
                  (<span key={cartCount} className="animate-pop">{cartCount}</span>)
                </span>
              )}
            </span>
          </Link>

          {/* Бургер меню для мобильных */}
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="lg:hidden text-stone-700 hover:text-stone-900 p-1 cursor-pointer focus:outline-none"
            aria-label="Toggle Menu"
          >
            {isOpen ? <XMarkIcon className="w-6 h-6" /> : <Bars3Icon className="w-6 h-6" />}
          </button>
        </div>

      </div>

      {/* Мобильное выпадающее меню */}
      {isOpen && (
        <div className="lg:hidden border-t border-stone-200 bg-white/98 px-6 py-8 space-y-6 animate-fade-in ">
          <nav className="flex flex-col space-y-4">
            {navItems.map((item) => {
              const currentFull = location.pathname + location.search;
              const isActive = item.path === '/' 
                ? location.pathname === '/' 
                : item.path.includes('?') 
                  ? currentFull === item.path 
                  : location.pathname === item.path && !location.search;

              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setIsOpen(false)}
                  className={`text-sm font-bold transition-colors ${
                    isActive ? 'text-stone-900 border-l-2 border-stone-900 pl-2' : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {item.name}
                </Link>
              );
            })}

            {user && (user.role === 'Admin' || user.role === 'Staff' || user.role === 'Manager') && (
              <Link
                to="/admin"
                onClick={() => setIsOpen(false)}
                className="text-sm font-bold text-stone-900 pt-2 border-t border-stone-200"
              >
                Адмінка
              </Link>
            )}
          </nav>

          {/* Переключатель валюты на мобильном */}
          <div className="pt-4 border-t border-stone-200 flex items-center justify-between">
            <span className="text-xs text-stone-600 font-bold">
              {loc('Валюта:', 'Currency:', 'Валюта:')}
            </span>
            <div className="flex border border-stone-200">
              {['UAH', 'USD', 'EUR'].map((c) => (
                <button
                  key={c}
                  onClick={() => {
                    setCurrency(c);
                  }}
                  className={`px-2.5 py-1 text-xs font-bold ${
                    currency === c ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {c === 'UAH' ? '₴ UAH' : c === 'USD' ? '$ USD' : '€ EUR'}
                </button>
              ))}
            </div>
          </div>

          {/* Переключатель языка на мобильном */}
          <div className="pt-3 border-t border-stone-200 flex items-center justify-between">
            <span className="text-xs text-stone-600 font-bold">
              {loc('Мова:', 'Language:', 'Язык:')}
            </span>
            <div className="flex border border-stone-200">
              {['ua', 'ru', 'en'].map((l) => (
                <button
                  key={l}
                  onClick={() => {
                    setLanguage(l);
                    setIsOpen(false);
                  }}
                  className={`px-3 py-1 text-xs font-bold ${
                    lang === l ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {l}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      {searchOpen && <SearchOverlay onClose={closeSearch} />}
    </header>
  );
};

export default Header;
