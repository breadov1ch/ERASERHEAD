import React, { useEffect, useState } from 'react';

/**
 * Панель покупки на телефоне: появляется, когда основные кнопки уехали с экрана,
 * и прячется у подвала, чтобы не закрывать его.
 */
export default function StickyBuyBar({ anchorRef, price, note, label, disabled, onClick }) {
  const [anchorVisible, setAnchorVisible] = useState(true);
  const [footerVisible, setFooterVisible] = useState(false);

  useEffect(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const footer = document.querySelector('footer');
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.target === anchor) setAnchorVisible(entry.isIntersecting);
        else setFooterVisible(entry.isIntersecting);
      });
    });
    observer.observe(anchor);
    if (footer) observer.observe(footer);
    return () => observer.disconnect();
  }, [anchorRef]);

  if (anchorVisible || footerVisible) return null;

  return (
    <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 flex items-center gap-3 border-t border-stone-200 bg-white/95 backdrop-blur-md px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] animate-fade-in">
      <div className="min-w-0">
        <p className="text-base font-extrabold text-stone-900 whitespace-nowrap">{price}</p>
        <p className="text-[13px] text-stone-600 truncate">{note}</p>
      </div>
      <button
        type="button"
        disabled={disabled}
        onClick={onClick}
        className="ml-auto flex-1 max-w-[240px] py-3.5 bg-stone-900 text-white text-xs font-bold disabled:opacity-50 btn-press cursor-pointer rounded-xl"
      >
        {label}
      </button>
    </div>
  );
}
