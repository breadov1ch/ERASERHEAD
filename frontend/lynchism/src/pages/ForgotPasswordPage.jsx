import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from '../i18n';
import { API_URL } from '../config';
import VerificationCodeInput from '../components/VerificationCodeInput';

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { t, loc } = useTranslation();

  const [step, setStep] = useState(1); // 1 = request code, 2 = enter code & new pwd
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const handleSendCode = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      const res = await fetch(`${API_URL}/Client/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      const text = await res.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        // Not JSON
      }

      if (!res.ok) {
        let msg = loc('Не вдалося надіслати код відновлення', 'Failed to dispatch recovery code', 'Не удалось отправить код восстановления');
        if (res.status === 404) {
          msg = loc('Сервер відновлення не знайдено (404).', 'Recovery server not found (404).', 'Сервер восстановления не найден (404).');
        } else if (typeof data === 'string') {
          msg = data;
        } else if (data?.message) {
          msg = data.message;
        } else if (data?.title) {
          msg = data.title;
        } else if (text && text.trim()) {
          msg = text;
        }
        throw new Error(msg);
      }

      setInfo(data?.message || loc('Код відновлення надіслано на вашу пошту.', 'Recovery code dispatched to your email.', 'Код восстановления отправлен на вашу почту.'));
      setStep(2);
    } catch (err) {
      setError(typeof err === 'string' ? err : err.message || loc('Помилка надсилання коду', 'Error sending code', 'Ошибка отправки кода'));
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setLoading(true);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    try {
      const res = await fetch(`${API_URL}/Client/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          code: code.trim(),
          newPassword: newPassword
        }),
        signal: controller.signal
      });
      clearTimeout(timeoutId);

      const text = await res.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        // Not JSON
      }

      if (!res.ok) {
        let msg = loc('Не вдалося скинути пароль', 'Failed to reset password', 'Не удалось сбросить пароль');
        if (typeof data === 'string') msg = data;
        else if (data?.message) msg = data.message;
        else if (data?.title) msg = data.title;
        else if (text && text.trim()) msg = text;
        throw new Error(msg);
      }

      setInfo(data?.message || loc('Пароль успішно змінено.', 'Password successfully changed.', 'Пароль успешно изменен.'));
      setStep(3);
    } catch (err) {
      setError(typeof err === 'string' ? err : err.message || loc('Помилка скидання пароля', 'Password reset error', 'Ошибка сброса пароля'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white border border-stone-200 p-8 sm:p-10 relative rounded-xl">
        <h1 className="text-2xl font-bold mb-2">
          {t("recovery_title")}
        </h1>
        <p className="text-xs text-stone-600 mb-8 leading-relaxed">
          {step === 1 ? t("recovery_sub") : "Enter confirmation code and choose your new password."}
        </p>

        {error && (
          <div className="p-3 bg-red-50 border border-red-300 text-red-700 text-xs mb-6 rounded-xl ">
            {typeof error === 'string' ? error : (error?.message || JSON.stringify(error))}
          </div>
        )}

        {info && (
          <div className="p-3 bg-stone-100 border border-stone-200 text-stone-800 text-xs mb-6 rounded-xl ">
            {info}
          </div>
        )}

        {step === 1 && (
          <form onSubmit={handleSendCode} className="space-y-6">
            <div className="flex flex-col gap-2">
              <label className="text-stone-600 text-xs font-bold">
                {t("auth_email")} *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="your.email@address.com"
                className="bg-stone-100 border border-stone-200 text-stone-900 p-2.5 text-xs outline-none focus:border-stone-900 transition-colors rounded-xl"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-stone-900 text-white py-4 text-xs font-bold hover:bg-stone-700 transition-colors cursor-pointer disabled:opacity-50 rounded-xl"
            >
              {loading ? "Dispatching..." : t("recovery_send_code")}
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleResetPassword} className="space-y-6">
            <div className="flex flex-col gap-2">
              <label className="text-stone-500 text-xs text-center">
                {t("recovery_code")} *
              </label>
              <VerificationCodeInput
                length={6}
                value={code}
                onChange={setCode}
                disabled={loading}
                hasError={Boolean(error)}
              />
              <p className="text-xs text-stone-500 text-center mt-1">
                {loc('ⓘ Якщо лист не з\'явився у Вхідних, перевірте папку «Спам»', 'ⓘ If not in Inbox, check your "Spam" folder', 'ⓘ Если не появилось во Входящих, проверьте папку «Спам»')}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <label className="text-stone-500 text-xs ">
                {t("recovery_new_pwd")} *
              </label>
              <input
                type="password"
                required
                minLength="6"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="bg-transparent border-b border-stone-200 text-stone-900 p-2 text-xs outline-none focus:border-stone-900 transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-stone-900 text-white py-4 text-xs font-bold hover:bg-stone-700 transition-colors cursor-pointer disabled:opacity-50 rounded-xl"
            >
              {loading ? "Committing..." : t("recovery_confirm_btn")}
            </button>
          </form>
        )}

        {step === 3 && (
          <div className="space-y-6 text-center">
            <button
              onClick={() => navigate('/login')}
              className="w-full bg-stone-900 text-white py-4 text-xs font-bold hover:bg-stone-700 transition-colors cursor-pointer rounded-xl"
            >
              {t("nav_login")} →
            </button>
          </div>
        )}

        <div className="mt-8 pt-4 border-t border-stone-200 text-center">
          <Link
            to="/login"
            className="text-xs text-stone-500 hover:text-stone-900 transition-colors"
          >
            {t("recovery_back_to_login")}
          </Link>
        </div>
      </div>
    </div>
  );
}
