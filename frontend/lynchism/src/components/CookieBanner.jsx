import React, { useState, useEffect } from 'react';
import { useTranslation } from '../i18n';
import { XMarkIcon } from '@heroicons/react/24/outline';

export default function CookieBanner() {
  const [visible, setVisible] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    const consent = localStorage.getItem("eraserhead_cookie_consent");
    if (!consent) {
      setVisible(true);
    }
  }, []);

  const handleAccept = (type) => {
    localStorage.setItem("eraserhead_cookie_consent", type);
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-3 right-3 left-3 sm:left-auto sm:max-w-md z-[60] bg-white/95 backdrop-blur-md border border-stone-200 p-3.5 text-stone-700 animate-fade-in">
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <span className="text-xs text-stone-500 block">
              {t("cookie_title")}
            </span>
            <p className="text-[13px] text-stone-600 leading-snug">
              {t("cookie_desc")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleAccept('necessary')}
            className="text-stone-500 hover:text-stone-900 text-xs cursor-pointer shrink-0 p-0.5"
            aria-label="Close"
          >
            <XMarkIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="flex gap-2 justify-end">
          <button
            type="button"
            onClick={() => handleAccept('necessary')}
            className="border border-stone-200 hover:border-stone-400 text-stone-600 hover:text-stone-900 px-3 py-1.5 text-xs transition-colors cursor-pointer rounded-xl"
          >
            {t("cookie_necessary")}
          </button>
          <button
            type="button"
            onClick={() => handleAccept('all')}
            className="bg-stone-900 text-white hover:bg-stone-700 px-4 py-1.5 text-xs font-bold transition-colors cursor-pointer rounded-xl"
          >
            {t("cookie_accept")}
          </button>
        </div>
      </div>
    </div>
  );
}
