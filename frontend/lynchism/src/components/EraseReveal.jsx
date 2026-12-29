import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../i18n';
import { useCurrency } from '../currency';
import { isSoldOut } from '../useProducts';
import { productImages } from './ProductCard';

// Какая часть «бумаги» должна быть стёрта, чтобы остальное исчезло само
const REVEAL_AT = 0.55;

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** «Ластик»: посетитель стирает слой пальцем или мышью и открывает вещь под ним. */
export default function EraseReveal({ products }) {
  const { loc } = useTranslation();
  const { formatPrice } = useCurrency();
  const [index, setIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const [revealed, setRevealed] = useState(false);

  const boxRef = useRef(null);
  const coverRef = useRef(null);
  const crumbsRef = useRef(null);
  const crumbs = useRef([]);
  const frame = useRef(0);
  const last = useRef(null);
  const moves = useRef(0);
  const touched = useRef(false);

  const items = products.filter((p) => !isSoldOut(p) && productImages(p).length > 0);
  const product = items.length ? items[index % items.length] : null;
  const hint = loc("ЗІТРИ МЕНЕ", "ERASE ME", "СОТРИ МЕНЯ");

  const paint = useCallback(() => {
    const canvas = coverRef.current;
    const box = boxRef.current;
    if (!canvas || !box) return;
    const { width, height } = box.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#f2efea';
    ctx.fillRect(0, 0, width, height);

    // Фон из названия бренда
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-0.21);
    ctx.font = '900 34px "Archivo Black", Inter, sans-serif';
    ctx.textBaseline = 'middle';
    const word = 'ERASERHEAD  ';
    const step = ctx.measureText(word).width;
    const reach = Math.hypot(width, height) / 2 + step;
    for (let row = 0, y = -reach; y < reach; y += 46, row += 1) {
      ctx.fillStyle = row % 4 === 0 ? '#dc2626' : '#d6d1ca';
      for (let x = -reach - (row % 2) * (step / 2); x < reach; x += step) ctx.fillText(word, x, y);
    }
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 22px Inter, sans-serif';
    const pill = ctx.measureText(hint).width + 48;
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect((width - pill) / 2, height / 2 - 28, pill, 56, 28);
    else ctx.rect((width - pill) / 2, height / 2 - 28, pill, 56);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(hint, width / 2, height / 2 + 1);

    setProgress(0);
    last.current = null;
  }, [hint]);

  // Рисуем слой заново при смене вещи, языка и ширины блока
  const hasProduct = Boolean(product);
  const productId = product?.id;
  useEffect(() => {
    if (!hasProduct) return;
    let width = 0;
    let alive = true;
    const repaint = () => {
      if (!alive || !boxRef.current) return;
      width = boxRef.current.offsetWidth;
      paint();
    };
    repaint();
    document.fonts?.ready.then(() => { if (alive && !touched.current) repaint(); });
    const observer = new ResizeObserver(() => {
      if (boxRef.current && Math.abs(boxRef.current.offsetWidth - width) > 1) repaint();
    });
    observer.observe(boxRef.current);
    return () => {
      alive = false;
      observer.disconnect();
    };
  }, [paint, productId, hasProduct]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  const animateCrumbs = () => {
    const canvas = crumbsRef.current;
    if (!canvas) { frame.current = 0; return; }
    const ctx = canvas.getContext('2d');
    if (canvas.width !== canvas.offsetWidth || canvas.height !== canvas.offsetHeight) {
      canvas.width = canvas.offsetWidth;
      canvas.height = canvas.offsetHeight;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    crumbs.current = crumbs.current.filter((c) => c.life > 0 && c.y < canvas.height + 10);
    crumbs.current.forEach((c) => {
      c.vy += 0.35;
      c.x += c.vx;
      c.y += c.vy;
      c.angle += c.spin;
      c.life -= 0.016;
      ctx.save();
      ctx.globalAlpha = Math.max(0, Math.min(1, c.life * 2));
      ctx.translate(c.x, c.y);
      ctx.rotate(c.angle);
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w / 2, -2, c.w, 4);
      ctx.restore();
    });
    frame.current = crumbs.current.length ? requestAnimationFrame(animateCrumbs) : 0;
  };

  const addCrumbs = (x, y) => {
    if (reducedMotion() || crumbs.current.length > 140) return;
    for (let i = 0; i < 2; i += 1) {
      crumbs.current.push({
        x: x + (Math.random() - 0.5) * 40,
        y: y + (Math.random() - 0.5) * 40,
        vx: (Math.random() - 0.5) * 4,
        vy: -Math.random() * 3,
        w: 4 + Math.random() * 9,
        angle: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.3,
        life: 0.9,
        color: ['#f2efea', '#d6d1ca', '#f87171'][Math.floor(Math.random() * 3)]
      });
    }
    if (!frame.current) frame.current = requestAnimationFrame(animateCrumbs);
  };

  const measure = () => {
    const canvas = coverRef.current;
    if (!canvas) return;
    const sample = document.createElement('canvas');
    sample.width = 32;
    sample.height = 40;
    const ctx = sample.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0, 32, 40);
    const data = ctx.getImageData(0, 0, 32, 40).data;
    let clear = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i] < 128) clear += 1;
    const share = clear / (32 * 40);
    setProgress(Math.min(1, share / REVEAL_AT));
    if (share >= REVEAL_AT) setRevealed(true);
  };

  const eraseTo = (x, y) => {
    const canvas = coverRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const from = last.current || { x, y };
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineWidth = Math.max(56, boxRef.current.offsetWidth * 0.17);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(x + 0.1, y);
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    last.current = { x, y };
    addCrumbs(x, y);
    moves.current += 1;
    if (moves.current % 6 === 0) measure();
  };

  const onPointer = (e) => {
    // Мышью стираем простым движением, пальцем — ведя по экрану
    if (e.pointerType !== 'mouse' && e.type === 'pointermove' && !e.buttons) return;
    touched.current = true;
    const box = boxRef.current.getBoundingClientRect();
    eraseTo(e.clientX - box.left, e.clientY - box.top);
  };

  const stopStroke = () => {
    last.current = null;
    if (touched.current) measure();
  };

  // Один пробный мазок, когда блок появляется на экране: видно, что его можно стирать
  useEffect(() => {
    const box = boxRef.current;
    if (!hasProduct || !box || reducedMotion()) return;
    let raf = 0;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      const start = performance.now() + 400;
      const step = (now) => {
        if (touched.current) return;
        const t = Math.min(1, Math.max(0, (now - start) / 900));
        if (t > 0) {
          const { width, height } = box.getBoundingClientRect();
          eraseTo(width * (0.12 + 0.76 * t), height * (0.22 + 0.07 * Math.sin(t * Math.PI * 3)));
        }
        if (t < 1) raf = requestAnimationFrame(step);
        else last.current = null;
      };
      raf = requestAnimationFrame(step);
    }, { threshold: 0.6 });
    observer.observe(box);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasProduct]);

  if (!product) return null;

  const next = () => {
    touched.current = false;
    setRevealed(false);
    setIndex((i) => i + 1);
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10">
      <div className="grid gap-6 md:gap-12 md:grid-cols-2 md:items-center">
        <div>
          <h2 className="poster text-5xl sm:text-7xl text-stone-900">
            {loc("Зітри, щоб побачити", "Erase to reveal", "Сотри, чтобы увидеть")}
          </h2>
          <p className="mt-3 max-w-md text-stone-600">
            {loc(
              "Під цим шаром захована річ із дропу. Веди пальцем або мишкою, як ластиком.",
              "A piece from the drop hides under this layer. Drag your finger or mouse like an eraser.",
              "Под этим слоем спрятана вещь из дропа. Веди пальцем или мышкой, как ластиком."
            )}
          </p>

          <div className="mt-5 h-2 max-w-sm rounded-full bg-stone-200 overflow-hidden" aria-hidden="true">
            <div className="h-full rounded-full bg-red-500 transition-all duration-300" style={{ width: `${(revealed ? 1 : progress) * 100}%` }} />
          </div>

          <div className="mt-5 min-h-[3.5rem]" aria-live="polite">
            {revealed && (
              <div className="rise">
                <p className="text-lg font-bold text-stone-900">{product.name}</p>
                <p className="text-2xl font-black text-stone-900">{formatPrice(product.price)}</p>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-3">
            {revealed ? (
              <Link to={`/product/${product.id}`} className="rounded-full bg-stone-900 text-white px-7 py-3.5 text-sm font-bold btn-press">
                {loc("Дивитись річ", "View item", "Смотреть вещь")}
              </Link>
            ) : (
              <button type="button" onClick={() => { touched.current = true; setRevealed(true); }} className="rounded-full bg-stone-900 text-white px-7 py-3.5 text-sm font-bold cursor-pointer btn-press">
                {loc("Стерти все", "Erase it all", "Стереть всё")}
              </button>
            )}
            {items.length > 1 && (
              <button type="button" onClick={next} className="rounded-full border border-stone-300 text-stone-800 px-7 py-3.5 text-sm font-semibold hover:bg-stone-100 cursor-pointer btn-press">
                {loc("Інша річ", "Another one", "Другая вещь")}
              </button>
            )}
          </div>
        </div>

        <div ref={boxRef} className="relative w-full max-w-md mx-auto aspect-[4/5] overflow-hidden rounded-3xl bg-stone-100 select-none touch-pan-y overscroll-x-none">
          <img key={product.id} src={productImages(product)[0]} alt={revealed ? product.name : ''} className="w-full h-full object-contain" draggable="false" />
          <canvas
            key={`cover-${product.id}`}
            ref={coverRef}
            onPointerDown={onPointer}
            onPointerMove={onPointer}
            onPointerUp={stopStroke}
            onPointerLeave={stopStroke}
            onPointerCancel={stopStroke}
            aria-hidden="true"
            // Вертикальный свайп прокручивает страницу, горизонтальный стирает (touch-pan-y на всём блоке)
            className={`absolute inset-0 w-full h-full touch-pan-y cursor-crosshair transition-opacity duration-700 ${revealed ? 'opacity-0 pointer-events-none' : ''}`}
          />
          <canvas ref={crumbsRef} aria-hidden="true" className="absolute inset-0 w-full h-full pointer-events-none" />
        </div>
      </div>
    </section>
  );
}
