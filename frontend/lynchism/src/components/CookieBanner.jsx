import React, { useState, useEffect } from 'react';
import { useTranslation } from '../i18n';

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
    <div className="fixed bottom-3 right-3 left-3 sm:left-auto sm:max-w-md z-[60] bg-[#161616]/95 backdrop-blur-md border border-zinc-700 p-3.5 font-mono text-zinc-300 shadow-2xl animate-fade-in">
      <div className="flex flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5">
            <span className="text-[9px] text-zinc-500 uppercase tracking-[0.25em] block">
              {t("cookie_title")}
            </span>
            <p className="text-[11px] text-zinc-400 leading-snug">
              {t("cookie_desc")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => handleAccept('necessary')}
            className="text-zinc-500 hover:text-white text-xs cursor-pointer shrink-0 p-0.5"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="flex gap-2 justify-end">
          <button
            type="button"
            onClick={() => handleAccept('necessary')}
            className="border border-zinc-700 hover:border-zinc-500 text-zinc-400 hover:text-white px-3 py-1.5 text-[10px] uppercase tracking-wider transition-colors cursor-pointer"
          >
            {t("cookie_necessary")}
          </button>
          <button
            type="button"
            onClick={() => handleAccept('all')}
            className="bg-white text-black hover:bg-zinc-200 px-4 py-1.5 text-[10px] uppercase font-bold tracking-wider transition-colors cursor-pointer"
          >
            {t("cookie_accept")}
          </button>
        </div>
      </div>
    </div>
  );
}
