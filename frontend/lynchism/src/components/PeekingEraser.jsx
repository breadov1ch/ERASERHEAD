import React, { useEffect, useRef } from 'react';

const EYES = [37, 59];  // центры глаз по горизонтали
const REACH = 6;        // насколько далеко уходит взгляд

/**
 * Тихий наблюдатель за кнопкой оплаты: следит за курсором (на телефоне — за пальцем
 * и полем, в которое пишут), а когда всё заполнено, поднимается и щурится. Чисто украшение.
 */
export default function PeekingEraser({ happy }) {
  const svg = useRef(null);
  const eyes = useRef(null);

  useEffect(() => {
    const look = (x, y) => {
      const box = svg.current?.getBoundingClientRect();
      if (!box?.width || !eyes.current) return;
      const dx = x - (box.left + box.width / 2);
      const dy = y - (box.top + box.height / 2);
      const distance = Math.hypot(dx, dy) || 1;
      const step = Math.min(REACH, distance / 18);
      eyes.current.style.transform = `translate(${(dx / distance) * step}px, ${(dy / distance) * step}px)`;
    };

    const onPointer = (e) => look(e.clientX, e.clientY);
    const onFocus = (e) => {
      if (!e.target.matches?.('input, select, textarea')) return;
      const box = e.target.getBoundingClientRect();
      look(box.left + box.width / 2, box.top + box.height / 2);
    };

    window.addEventListener('pointermove', onPointer, { passive: true });
    window.addEventListener('pointerdown', onPointer, { passive: true });
    window.addEventListener('focusin', onFocus);
    return () => {
      window.removeEventListener('pointermove', onPointer);
      window.removeEventListener('pointerdown', onPointer);
      window.removeEventListener('focusin', onFocus);
    };
  }, []);

  return (
    // низ фигуры уходит под кнопку: у кнопки должен быть свой слой выше
    <svg ref={svg} viewBox="0 0 96 52" width="96" height="52" aria-hidden="true"
      className={`mx-auto -mb-3 block pointer-events-none transition-transform duration-500 ease-out ${happy ? 'translate-y-0' : 'translate-y-1'}`}>
      <path d="M6 52V34C6 14 24 4 48 4S90 14 90 34V52Z" className="fill-stone-900" />

      <g ref={eyes} style={{ transition: 'transform 0.12s ease-out' }}>
        {EYES.map((x) => happy
          ? <path key={x} d={`M${x - 5} 27Q${x} 19 ${x + 5} 27`} className="stroke-white" strokeWidth="3.5" strokeLinecap="round" fill="none" />
          : <rect key={x} x={x - 3.5} y="17" width="7" height="13" rx="3.5" className="eraser-blink fill-white" />)}
      </g>
    </svg>
  );
}
