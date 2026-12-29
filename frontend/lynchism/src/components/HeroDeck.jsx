import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeftIcon, ArrowRightIcon } from '@heroicons/react/24/outline';
import { useTranslation } from '../i18n';
import { useCurrency } from '../currency';

const SWIPE = 70;       // px, после которых карточка уходит в конец стопки
const MAX_DRAG = 110;   // px, дальше карточку не оттянуть
const AUTOPLAY = 4500;  // мс

/** До порога карточка идёт за курсором, дальше упирается всё сильнее и не уходит за MAX_DRAG. */
const limitDrag = (dx) => {
  const extra = Math.abs(dx) - SWIPE;
  if (extra <= 0) return dx;
  const room = MAX_DRAG - SWIPE;
  return Math.sign(dx) * (SWIPE + room * (1 - Math.exp(-extra / room)));
};

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Положение карточки по месту в стопке: 0 — верхняя. */
const POSES = [
  { x: 0, y: 0, r: 0, s: 1, o: 1, shade: 0 },
  { x: 10, y: -2, r: 5, s: 0.93, o: 1, shade: 0.4 },
  { x: -10, y: -2, r: -5, s: 0.93, o: 1, shade: 0.55 },
  { x: 0, y: -6, r: 0, s: 0.86, o: 0, shade: 0.7 }
];

/** Стопка товаров: тянуть в сторону, чтобы листать; верхняя наклоняется за курсором. */
export default function HeroDeck({ items }) {
  const { loc } = useTranslation();
  const { formatPrice } = useCurrency();
  const [index, setIndex] = useState(0);
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const [paused, setPaused] = useState(false);
  const startX = useRef(null);
  const moved = useRef(false);
  const count = items.length;

  const step = (dir) => setIndex((i) => (i + dir + count) % count);

  useEffect(() => {
    if (paused || count < 2 || reducedMotion()) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % count), AUTOPLAY);
    return () => clearInterval(timer);
  }, [paused, count, index]);

  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    startX.current = e.clientX;
    moved.current = false;
    setPaused(true);
  };

  const onPointerMove = (e) => {
    if (startX.current !== null) {
      const dx = e.clientX - startX.current;
      if (!moved.current && Math.abs(dx) > 8) {
        moved.current = true;
        setDragging(true);
        // захватываем только при перетаскивании, иначе клик не дойдёт до ссылки
        e.currentTarget.setPointerCapture(e.pointerId);
      }
      if (moved.current) setDrag(limitDrag(dx));
    }
    if (e.pointerType === 'mouse' && !reducedMotion()) {
      const box = e.currentTarget.getBoundingClientRect();
      setTilt({
        x: (e.clientX - box.left) / box.width - 0.5,
        y: (e.clientY - box.top) / box.height - 0.5
      });
    }
  };

  const release = (e) => {
    if (startX.current === null) return;
    startX.current = null;
    if (moved.current && Math.abs(drag) > SWIPE) step(drag < 0 ? 1 : -1);
    setDrag(0);
    setDragging(false);
    if (e.pointerType !== 'mouse') setPaused(false);
  };

  const onClickCapture = (e) => {
    if (moved.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const onLeave = (e) => {
    release(e);
    setTilt({ x: 0, y: 0 });
    setPaused(false);
  };

  if (count === 0) {
    return <div className="mx-auto w-[72%] max-w-[360px] aspect-[3/4] rounded-[2rem] bg-stone-100 animate-pulse" />;
  }

  return (
    <div
      className="select-none"
      role="group"
      aria-roledescription="carousel"
      aria-label={loc("Новинки", "New arrivals", "Новинки")}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="relative">
      {/* мягкая подсветка в цветах верхней карточки */}
      <img key={items[index % count].id} src={items[index % count].image} alt="" aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 w-[70%] max-w-[340px] aspect-[3/4] -translate-x-1/2 -translate-y-1/2 scale-110 object-cover opacity-30 blur-3xl animate-fade-in" />
      <div
        className={`relative mx-auto w-[80%] sm:w-[72%] max-w-[360px] aspect-[3/4] touch-pan-y ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{ perspective: '1000px' }}
        onPointerEnter={(e) => e.pointerType === 'mouse' && setPaused(true)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={release}
        onPointerCancel={onLeave}
        onPointerLeave={onLeave}
        onClickCapture={onClickCapture}
      >
        {items.map((item, i) => {
          const place = (i - index + count) % count;
          const pose = POSES[Math.min(place, POSES.length - 1)];
          const top = place === 0;
          const transform = top
            ? `translateX(${drag}px) rotate(${drag / 18}deg) rotateY(${tilt.x * 12}deg) rotateX(${-tilt.y * 10}deg)`
            : `translate(${pose.x}%, ${pose.y}%) rotate(${pose.r}deg) scale(${pose.s})`;

          const discount = Number(item.oldPrice) > Number(item.price)
            ? Math.round((1 - item.price / item.oldPrice) * 100)
            : 0;
          const badge = discount ? `−${discount}%`
            : item.isPreOrder ? loc("Передзамовлення", "Pre-order", "Предзаказ")
            : item.isNew ? loc("Новинка", "New", "Новинка")
            : null;

          return (
            <Link
              key={item.id}
              to={`/product/${item.id}`}
              draggable="false"
              tabIndex={top ? 0 : -1}
              aria-hidden={!top}
              className={`group absolute inset-0 overflow-hidden rounded-[2rem] bg-stone-100 text-[#fff] shadow-[0_30px_60px_-20px_rgba(0,0,0,0.55)] ${top ? '' : '!outline-none'}`}
              style={{
                transform,
                opacity: pose.o,
                zIndex: count - place,
                pointerEvents: top ? 'auto' : 'none',
                transition: dragging && top ? 'none' : 'transform 0.55s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.4s'
              }}
            >
              <img src={item.image} alt={item.name} draggable="false" className="w-full h-full object-cover pointer-events-none transition-transform duration-700 group-hover:scale-105" />
              <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/85 via-black/40 to-transparent" />
              {/* блик под курсором */}
              <span aria-hidden="true" className="absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                style={{ background: `radial-gradient(circle at ${(tilt.x + 0.5) * 100}% ${(tilt.y + 0.5) * 100}%, rgba(255,255,255,0.16), transparent 55%)` }} />

              <span className={`absolute inset-x-4 top-4 flex items-start justify-between gap-3 transition-opacity ${top ? 'opacity-100' : 'opacity-0'}`}>
                {badge ? <span className="rounded-full bg-[#fff] px-3 py-1.5 text-xs font-bold text-[#111]">{badge}</span> : <span />}
                <span className="rounded-full bg-black/45 backdrop-blur-md px-3 py-1.5 text-xs font-semibold tabular-nums">{i + 1} / {count}</span>
              </span>

              <span className={`absolute inset-x-5 bottom-5 flex items-end justify-between gap-3 transition-opacity ${top ? 'opacity-100' : 'opacity-0'}`}>
                <span className="min-w-0">
                  <span className="line-clamp-2 text-lg sm:text-xl font-bold leading-tight">{item.name}</span>
                  <span className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
                    <span className="text-xl sm:text-2xl font-black">{formatPrice(item.price)}</span>
                    {discount > 0 && <span className="text-sm text-[#fff]/60 line-through">{formatPrice(item.oldPrice)}</span>}
                  </span>
                </span>
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#fff] text-[#111] transition-transform duration-300 group-hover:-rotate-45">
                  <ArrowRightIcon className="w-5 h-5" aria-hidden="true" />
                </span>
              </span>

              <span aria-hidden="true" className="absolute inset-0 bg-black transition-opacity duration-500" style={{ opacity: pose.shade }} />
              <span aria-hidden="true" className="absolute inset-0 rounded-[2rem] ring-1 ring-inset ring-[#fff]/10" />
            </Link>
          );
        })}
      </div>
      </div>

      {count > 1 && (
        <div className="mt-6 flex items-center justify-center gap-4">
          <button type="button" onClick={() => step(-1)} aria-label={loc("Попередній", "Previous", "Предыдущий")}
            className="w-10 h-10 flex items-center justify-center rounded-full border border-stone-300 text-stone-800 hover:bg-stone-100 cursor-pointer btn-press">
            <ArrowLeftIcon className="w-4 h-4" />
          </button>
          <div className="flex gap-1.5">
            {items.map((item, i) => (
              <button key={item.id} type="button" onClick={() => setIndex(i)} aria-label={item.name}
                className={`h-2 overflow-hidden rounded-full bg-stone-300 transition-all cursor-pointer ${i === index ? 'w-8' : 'w-2'}`}>
                {/* полоска показывает, когда карточка сменится сама */}
                {i === index && (
                  <span key={`${index}-${paused}`} className={`block h-full bg-stone-900 ${paused ? '' : 'deck-progress'}`}
                    style={{ animationDuration: `${AUTOPLAY}ms` }} />
                )}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => step(1)} aria-label={loc("Наступний", "Next", "Следующий")}
            className="w-10 h-10 flex items-center justify-center rounded-full border border-stone-300 text-stone-800 hover:bg-stone-100 cursor-pointer btn-press">
            <ArrowRightIcon className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
