import React, { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import { refreshTokens, initTokenRefresher } from './api';
import { API_URL } from './config';
import { getGuestCartCount } from './cartManager';
import { LanguageProvider } from './i18n';
import { CurrencyProvider } from './currency';
import ScrollToTop from './ScrollToTop';

// Общие модальные окна
import CookieBanner from './components/CookieBanner';
import ToastNotification from './components/ToastNotification';

// Стили
import './App.css';
import './Fades.css';

// Общие компоненты интерфейса
import Header from './Header';
import Footer from './Footer';

// Страницы
import Home from './pages/Home';
import Catalog from './pages/Catalog';
import ProductPage from './pages/ProductPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import CartPage from './pages/CartPage';
import OrderPostPage from './pages/OrderPostPage';
import ConfirmationPage from './pages/ConfirmationPage';
import ProfilePage from './pages/ProfilePage';
import About from './pages/About';
import WishlistPage from './pages/WishlistPage';
import DeliveryPage from './pages/DeliveryPage';
import OfferPage from './pages/OfferPage';
import PrivacyPage from './pages/PrivacyPage';

// Админские страницы
import AdminPanel from './pages/admin/AdminPanel';
import OrderDetail from './pages/admin/OrderDetail';
import ChangeProduct from './pages/admin/ChangeProduct';
import CreateProduct from './pages/admin/CreateProduct';

import ErrorPage from './pages/ErrorPage';

function PageTransition({ children }) {
  const { pathname } = useLocation();
  return <div key={pathname} className="page-enter">{children}</div>;
}

function StoreFooter() {
  return useLocation().pathname.startsWith('/admin') ? null : <Footer />;
}

function AppContent() {
  const [cartItemsCount, setCartItemsCount] = useState(0);

  const refreshCartCount = async () => {
    const guestCount = getGuestCartCount();
    const token = localStorage.getItem("access_token");

    if (!token) {
      setCartItemsCount(guestCount);
      return;
    }

    try {
      let response = await fetch(`${API_URL}/Cart/get-cartItem-count`, {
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
          response = await fetch(`${API_URL}/Cart/get-cartItem-count`, {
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
        setCartItemsCount(Number(data) + guestCount);
      } else {
        setCartItemsCount(guestCount);
      }
    } catch (error) {
      setCartItemsCount(guestCount);
    }
  };

  useEffect(() => {
    refreshCartCount();

    const stopRefresher = initTokenRefresher();

    const handleSync = () => refreshCartCount();
    window.addEventListener("cartUpdated", handleSync);
    return () => {
      window.removeEventListener("cartUpdated", handleSync);
      if (stopRefresher) stopRefresher();
    };
  }, []);

  return (
    <BrowserRouter>
      <Header cartCount={cartItemsCount} />
      <ScrollToTop />
      <PageTransition>
      <Routes>
        <Route path='/' element={<Home />} />
        <Route path='/catalog' element={<Catalog />} />
        <Route path='/product/:id' element={<ProductPage updateCart={refreshCartCount} />} />
        <Route path='/about' element={<About />} />
        <Route path='/wishlist' element={<WishlistPage />} />
        <Route path='/delivery' element={<DeliveryPage />} />
        <Route path='/offer' element={<OfferPage />} />
        <Route path='/privacy' element={<PrivacyPage />} />
        <Route path='/login' element={<LoginPage />} />
        <Route path='/register' element={<RegisterPage />} />
        <Route path='/forgot-password' element={<ForgotPasswordPage />} />
        <Route path='/checkout' element={<OrderPostPage removeItem={refreshCartCount} />} />
        <Route path='/cart' element={<CartPage removeItem={refreshCartCount} />} />
        
        {/* Страницы подтверждения заказа */}
        <Route path='/confirmation/:id' element={<ConfirmationPage />} />
        <Route path='/confirmation_page/:id' element={<ConfirmationPage />} />
        
        <Route path='/profile' element={<ProfilePage updateCart={refreshCartCount} />} />
        <Route path='/tracking' element={<Navigate to='/profile' replace />} />
        <Route path='/track/*' element={<Navigate to='/profile' replace />} />
        
        {/* Админские роуты */}
        <Route path='/admin' element={<div className="theme-light"><AdminPanel /></div>} />
        <Route path="/admin/order/:id" element={<div className="theme-light"><OrderDetail /></div>} />
        <Route path="/admin/change-product/:id" element={<div className="theme-light"><ChangeProduct /></div>} />
        <Route path="/admin/feedback" element={<Navigate to="/admin?tab=reviews" replace />} />
        <Route path="/admin/create-product" element={<div className="theme-light"><CreateProduct /></div>} />
        
        {/* Ошибка 404 */}
        <Route path='*' element={<ErrorPage />} />
      </Routes>
      </PageTransition>
      <StoreFooter />
      <CookieBanner />
      <ToastNotification />
    </BrowserRouter>
  );
}

function App() {
  return (
    <LanguageProvider>
      <CurrencyProvider>
        <AppContent />
      </CurrencyProvider>
    </LanguageProvider>
  );
}

export default App;
