import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { XMarkIcon } from '@heroicons/react/24/outline';

export const triggerToast = (message, options = {}) => {
  window.dispatchEvent(new CustomEvent("showToast", {
    detail: { message, ...options }
  }));
};

export default function ToastNotification() {
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let timer = null;
    const handleToast = (e) => {
      setToast(e.detail);
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        setToast(null);
      }, 4000);
    };

    window.addEventListener("showToast", handleToast);
    return () => {
      window.removeEventListener("showToast", handleToast);
      if (timer) clearTimeout(timer);
    };
  }, []);

  if (!toast) return null;

  return (
    <div className="fixed top-4 left-4 right-4 sm:top-auto sm:left-auto sm:bottom-6 sm:right-6 z-[9999] animate-fade-in sm:max-w-sm sm:w-full">
      <div className="bg-white border border-stone-200 text-stone-900 p-4 flex items-center justify-between gap-4 rounded-xl">
        <div className="space-y-1">
          <p className="text-xs text-stone-800">
            {toast.message}
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {toast.linkUrl && (
            <Link
              to={toast.linkUrl}
              onClick={() => setToast(null)}
              className="bg-stone-900 text-white text-xs font-bold px-3 py-1.5 hover:bg-stone-300 transition-colors rounded-xl"
            >
              {toast.linkText || "VIEW"}
            </Link>
          )}
          <button
            onClick={() => setToast(null)}
            className="text-stone-400 hover:text-stone-900 text-xs "
          >
            <XMarkIcon className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
