// Carte article façon boutique : grande photo, prix lisible, baisse en jaune, objectif de prix cible
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { STOCK_LABEL, atTarget, bestPrice, dropOf, eur, stockOf } from '@/lib/wishy';
import { StockBadge } from '@/components/product/StockBadge';
import { catOf } from '@/lib/categories';

export function ProductCard({ it, onOpen, index = 0, selecting = false, selected = false, draggable = false }) {
  const best = bestPrice(it);
  const d = dropOf(it);
  const hit = atTarget(it);
  const stock = stockOf(it);
  const { Icon } = catOf(it);
  const goal = it.targetPrice && best?.price && !hit ? { left: best.price - it.targetPrice, pct: Math.min(100, Math.round((it.targetPrice / best.price) * 100)) } : null;
  const cheaper = best && best.store && best.store !== it.store ? best.store : null;

  return (
    <motion.button
      layout="position"
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      transition={{ duration: 0.35, ease: [0.2, 0.8, 0.2, 1], delay: Math.min(index, 8) * 0.03 }}
      onClick={() => onOpen(it.id)}
      data-id={it.id}
      role={selecting ? 'checkbox' : undefined}
      aria-checked={selecting ? selected : undefined}
      className={cn('group flex w-full cursor-pointer flex-col gap-3 text-left', draggable && 'select-none [-webkit-touch-callout:none] [&_img]:pointer-events-none')}
      aria-label={`${it.title}, ${best ? eur(best.price) : 'prix à saisir'}${d ? `, en baisse de ${d.pct} %` : ''}${stock ? `, ${STOCK_LABEL[stock].toLowerCase()}` : ''}`}
    >
      <div className={cn('relative aspect-[4/5] w-full overflow-hidden bg-photo transition-shadow duration-150', selected && 'shadow-[inset_0_0_0_3px_var(--w-ink)]')}>
        {selecting && <span aria-hidden="true" className={cn('absolute right-3 top-3 z-10 grid size-7 place-items-center border-2 transition-colors', selected ? 'border-ink bg-cta text-cta-ink' : 'border-line-strong bg-page')}>{selected && <Check className="size-4" strokeWidth={3} />}</span>}
        {it.image ? (
          <img src={it.image} alt="" loading="lazy" draggable="false"
            className="photo-blend absolute inset-0 size-full object-contain p-[9%] transition-transform duration-500 ease-out-soft group-hover:scale-[1.06]" />
        ) : (
          <div className="absolute inset-0 grid place-items-center text-ink-2"><Icon className="size-10" strokeWidth={1.3} /></div>
        )}
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {d && <span className="bg-promo px-2 py-1 text-[13px] font-bold leading-none text-promo-ink tabular">−{d.pct} %</span>}
          {hit && <span className="bg-cta px-2 py-1 text-[13px] font-semibold leading-none text-cta-ink">Prix cible atteint</span>}
          <StockBadge it={it} />
          {it.status === 'bought' && <span className="border border-ink bg-page px-2 py-1 text-[13px] font-semibold leading-none">Acheté</span>}
        </div>
        <div className={cn('absolute inset-x-0 bottom-0 hidden h-12 translate-y-full items-center justify-center bg-cta text-[15px] font-semibold text-cta-ink transition-transform duration-200 group-hover:translate-y-0 group-focus-visible:translate-y-0 md:flex', selecting && 'md:hidden')}>
          Aperçu rapide
        </div>
      </div>
      <div className="flex flex-col gap-1">
        <span className="truncate text-[13px] text-ink-2">{it.store || catOf(it).label}</span>
        <span className="line-clamp-2 text-[15px] leading-snug group-hover:underline group-hover:underline-offset-[3px] md:text-base">{it.title}</span>
        <span className="mt-1 flex flex-wrap items-baseline gap-x-2.5 tabular">
          {best ? <b className="text-base font-semibold md:text-[17px]">{eur(best.price)}</b> : <span className="text-[15px] font-semibold text-danger">Prix à saisir</span>}
          {d && <s className="text-sm text-ink-2">{eur(d.from)}</s>}
        </span>
        {cheaper && <span className="text-[13px] text-ink-2">Moins cher chez {cheaper}</span>}
        {goal && (
          <span className="mt-1.5 flex flex-col gap-1.5">
            <span className="h-1 w-full bg-line"><span className="block h-1 bg-ink" style={{ width: goal.pct + '%' }} /></span>
            <span className="text-[13px] text-ink-2 tabular">Plus que {eur(goal.left)} pour ton prix cible</span>
          </span>
        )}
      </div>
    </motion.button>
  );
}

export function CardSkeleton() {
  return (
    <div aria-busy="true" aria-label="Ajout de l'article en cours" className="flex flex-col gap-3">
      {['aspect-[4/5] w-full', 'h-3 w-2/5', 'h-4 w-[85%]', 'h-4 w-1/3'].map((c) => (
        <div key={c} className={`${c} animate-shimmer bg-[linear-gradient(90deg,var(--w-soft)_25%,var(--w-line)_50%,var(--w-soft)_75%)] bg-[length:200%_100%]`} />
      ))}
    </div>
  );
}
