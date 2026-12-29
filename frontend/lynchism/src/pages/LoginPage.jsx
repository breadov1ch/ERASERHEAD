import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import loadingGif1 from '../assets/loading.gif';
import { API_URL } from '../config';
import { useTranslation } from '../i18n';
import { mergeGuestCartWithServer } from '../cartManager';
import GoogleAuthButton from '../components/GoogleAuthButton';

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { t, loc } = useTranslation();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loginUser = async (e) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const response = await fetch(`${API_URL}/Client/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email: email.trim(), password })
      });
      if (!response.ok) {
        if (response.status === 401) {
          throw new Error(t("auth_invalid_credentials") || "Неверный email или пароль");
        }
        const text = await response.text();
        let errMsg = "Ошибка авторизации";
        try {
          const parsed = JSON.parse(text);
          errMsg = parsed.message || parsed.title || text;
        } catch {
          if (text) errMsg = text;
        }
        throw new Error(errMsg);
      }
      const data = await response.json();
      localStorage.setItem("access_token", data.accessToken);
      localStorage.setItem("refresh_token", data.refreshToken);
      localStorage.setItem("token_timestamp", String(Date.now()));
      await mergeGuestCartWithServer(data.accessToken).catch(() => {});
      window.dispatchEvent(new Event("authChanged"));
      window.dispatchEvent(new Event("cartUpdated"));

      navigate("/");
    } catch (err) {
      setError(typeof err === 'string' ? err : err.message || "Ошибка входа");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className='min-h-screen flex justify-center bg-stone-50 flex '>
      <div className='hidden lg:flex w-full items-start justify-center flex-col px-[5%]'>
        <h1 className="font-display text-[5vw] xl:text-[80px] font-bold text-stone-900 
               leading-none">
          ERASERHEAD
        </h1>
        <p className='max-w-[900px] text-[13px] text-stone-500 leading-relaxed mt-3'>
          
          DESIGNED & CRAFTED IN DNIPRO, UKRAINE.
        </p>
      </div>
      <div className='bg-white w-full lg:w-1/2 lg:max-w-[550px] lg:mr-[5%] flex flex-col items-start justify-center p-8 sm:p-14 xl:p-20 border border-stone-200 rounded-xl '>
        <h1 className='text-stone-900 text-2xl font-bold '>
          {loc('Вхід', 'Authentication', 'Вход')}
        </h1>
        <p className='text-stone-500 text-xs mt-1'>
          {loc('Вхід до особистого кабінету', 'Identity Verification', 'Вход в личный кабинет')}
        </p>

        <form className='flex flex-col mt-8 w-full' onSubmit={loginUser}>
          <label className="font-bold text-stone-500 text-xs block">
            {loc('Електронна пошта', 'Email Address', 'Электронная почта')}
          </label>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="bg-transparent text-stone-800 text-sm outline-none placeholder:text-stone-300 border-b border-stone-200 focus:border-stone-900 py-2 transition-colors"
            placeholder="user@eraserhead.com"
            required
          />

          <label className="font-bold text-stone-500 text-xs block mt-6">
            {loc('Пароль', 'Password', 'Пароль')}
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="bg-transparent text-stone-800 text-sm outline-none placeholder:text-stone-300 border-b border-stone-200 focus:border-stone-900 py-2 transition-colors"
            placeholder="•••••••••••"
            required
          />

          {error && (
            <span className="text-red-700 text-xs mt-3 block border border-red-300 bg-red-50 p-2 rounded-xl">
              {error}
            </span>
          )}

          <button
            type="submit"
            className="w-full bg-stone-900 text-white py-4 font-bold text-xs hover:bg-stone-700 transition-colors mt-8 flex items-center justify-center cursor-pointer active:scale-[0.99] rounded-xl"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <img src={loadingGif1} className="w-5 h-5" alt="Loading..." />
            ) :
              (t("auth_signin_btn") || loc("Увійти", "Sign In", "Войти"))
            }
          </button>

          {/* Разделитель ИЛИ */}
          <div className="relative flex items-center justify-center my-6">
            <div className="border-t border-stone-200 w-full"></div>
            <span className="bg-white px-3 text-xs text-stone-500 rounded-xl">
              {loc('АБО', 'OR', 'ИЛИ')}
            </span>
          </div>

          {/* Вход через Google красиво */}
          <GoogleAuthButton 
            text="signin" 
            onError={(msg) => setError(msg)} 
          />

          <div className="flex justify-between items-center pt-6 mt-2 border-t border-stone-200">
            <span
              onClick={() => navigate('/forgot-password')}
              className="text-stone-500 hover:text-stone-900 text-xs cursor-pointer transition-colors"
            >
              {t("auth_forgot_pwd") || loc("Забули пароль?", "Forgot password?", "Забыли пароль?")}
            </span>
            <span
              onClick={() => navigate(`/register`)}
              className="text-stone-900 hover:text-stone-700 text-xs font-bold border-b border-stone-900 pb-0.5 cursor-pointer transition-colors"
            >
              {t("auth_register_btn") || loc("Реєстрація", "Register", "Регистрация")}
            </span>
          </div>
        </form>

      </div>
    </div>
  )
}