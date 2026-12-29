import React from 'react';
import { useTranslation } from '../i18n';
import { XMarkIcon } from '@heroicons/react/24/outline';

export default function WelcomeModal() {
  const { hasChosenLang, setLanguage, closeLangModal, t } = useTranslation();

  if (hasChosenLang) return null;

  return (
    <div 
      onClick={closeLangModal}
      className="fixed inset-0 z-[9999] bg-white backdrop-blur-md flex items-center justify-center p-4 select-none animate-fade-in"
    >
      <div 
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-stone-200 p-8 sm:p-10 max-w-md w-full text-center relative space-y-6 rounded-xl"
      >
        {/* Кнопка закрытия [✕] */}
        <button
          onClick={closeLangModal}
          className="absolute top-4 right-4 text-stone-600 hover:text-stone-900 text-xs transition-colors cursor-pointer"
          aria-label="Close"
        >
          <XMarkIcon className="w-5 h-5" />
        </button>

        <div>
          <span className="text-xs text-stone-600 block mb-2 ">
            LOCALE_SELECTION
          </span>
          <h2 className="text-2xl font-bold text-stone-900 ">
            ERASERHEAD
          </h2>
          <p className="text-stone-700 text-xs mt-3 leading-relaxed">
            {t("lang_modal_sub")}
          </p>
        </div>

        <div className="space-y-3">
          <button
            onClick={() => setLanguage('ua')}
            className="w-full bg-stone-100 hover:bg-stone-900 hover:text-white border border-stone-200 text-stone-900 py-3.5 px-4 text-xs font-bold transition-all cursor-pointer flex items-center justify-between rounded-xl"
          >
            <span>Українська</span>
            <span className="text-xs opacity-60 ">UA</span>
          </button>

          <button
            onClick={() => setLanguage('ru')}
            className="w-full bg-stone-100 hover:bg-stone-900 hover:text-white border border-stone-200 text-stone-900 py-3.5 px-4 text-xs font-bold transition-all cursor-pointer flex items-center justify-between rounded-xl"
          >
            <span>Русский</span>
            <span className="text-xs opacity-60 ">RU</span>
          </button>

          <button
            onClick={() => setLanguage('en')}
            className="w-full bg-stone-100 hover:bg-stone-900 hover:text-white border border-stone-200 text-stone-900 py-3.5 px-4 text-xs font-bold transition-all cursor-pointer flex items-center justify-between rounded-xl"
          >
            <span>English</span>
            <span className="text-xs opacity-60 ">EN</span>
          </button>
        </div>

        <p className="text-xs text-stone-400 ">
          {t("lang_modal_footer")}
        </p>
      </div>
    </div>
  );
}
