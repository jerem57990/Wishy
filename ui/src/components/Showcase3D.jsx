// Vitrine 3D : les articles qui comptent le plus tournent sur un carrousel.
// Tourne seule (sauf si l'utilisateur demande moins d'animations), s'arrête au survol,
// se fait glisser au doigt, et un clic sur l'article de devant ouvre l'aperçu.
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { bestPrice, dropOf, eur } from '@/lib/wishy';
import { useReducedMotion } from '@/lib/useDb';

export function Showcase3D({ items, onOpen }) {
  const [rot, setRot] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useReducedMotion();
  const drag = useRef(null);
  const n = items.length;

  useEffect(() => {
    if (reduced || paused || n < 2) return;
    const t = setInterval(() => { if (document.visibilityState === 'visible') setRot((r) => r + 1); }, 3500);
    return () => clearInterval(t);
  }, [reduced, paused, n]);

  if (n < 3) return null;
  const idx = ((rot % n) + n) % n;
  const front = items[idx];
  const d = dropOf(front);

  const onDown = (e) => { drag.current = { x: e.clientX, moved: false }; };
  const onUp = (e) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    if (Math.abs(dx) > 40) { setRot((r) => r + (dx < 0 ? 1 : -1)); drag.current.moved = true; }
    setTimeout(() => (drag.current = null), 0);
  };

  return (
    <div className="flex w-full flex-col items-center gap-5 md:w-[460px] md:flex-none"
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      <div className="relative h-[230px] w-full touch-pan-y select-none [perspective:1100px] md:h-[300px]" onPointerDown={onDown} onPointerUp={onUp}>
        <div data-ring className="absolute inset-0 [transform-style:preserve-3d]">
          {items.map((it, i) => {
            // présentoir en éventail : l'article de devant, un de chaque côté, les autres cachés derrière
            let k = (i - idx + n) % n; if (k > n / 2) k -= n;
            const isFront = k === 0, far = Math.abs(k) > 1;
            const dd = dropOf(it);
            return (
              <button key={it.id} tabIndex={isFront ? 0 : -1} aria-hidden={!isFront}
                aria-label={isFront ? `Aperçu de ${it.title}` : undefined}
                onClick={() => { if (drag.current?.moved) return; if (isFront) return onOpen(it.id); setRot((r) => r + k); }}
                className="absolute left-1/2 top-1/2 -ml-[75px] -mt-[95px] h-[190px] w-[150px] cursor-pointer overflow-hidden bg-photo shadow-[0_30px_50px_-30px_rgba(0,0,0,.5)] transition-[transform,opacity] duration-700 ease-out-soft md:-ml-[100px] md:-mt-[125px] md:h-[250px] md:w-[200px]"
                style={{ transform: `translateX(calc(${k} * var(--rz))) translateZ(${-Math.abs(k) * 140}px) rotateY(${-k * 32}deg)`, opacity: far ? 0 : isFront ? 1 : 0.9, zIndex: 10 - Math.abs(k), pointerEvents: far ? 'none' : undefined }}>
                {it.image ? <img src={it.image} alt="" draggable="false" className="photo-blend size-full object-contain p-4" /> : null}
                {dd && <span className="absolute left-2.5 top-2.5 bg-promo px-2 py-0.5 text-[13px] font-bold text-promo-ink tabular">−{dd.pct} %</span>}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex items-center gap-3">
        <Button variant="chip" size="icon" aria-label="Article précédent" onClick={() => setRot((r) => r - 1)}><ChevronLeft /></Button>
        <div aria-live="polite" className="w-[220px] text-center md:w-[250px]">
          <div className="truncate text-[15px] font-semibold">{front.title}</div>
          <div className="text-sm text-ink-2 tabular">{eur(bestPrice(front)?.price)}{d ? `, −${d.pct} %` : ''}</div>
        </div>
        <Button variant="chip" size="icon" aria-label="Article suivant" onClick={() => setRot((r) => r + 1)}><ChevronRight /></Button>
      </div>
    </div>
  );
}
