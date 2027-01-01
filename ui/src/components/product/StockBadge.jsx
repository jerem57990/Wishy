// Stock d'un vêtement : badge sur les photos, et phrase complète dans la fiche
import { cn } from '@/lib/utils';
import { STOCK_LABEL, ago, stockOf } from '@/lib/wishy';

export function StockBadge({ it }) {
  const s = stockOf(it);
  if (!s) return null;
  return <span className={cn('px-2 py-1 text-[13px] font-semibold leading-none', s === 'back' ? 'bg-cta text-cta-ink' : 'border border-ink bg-page text-ink')}>{STOCK_LABEL[s]}</span>;
}

export function StockLine({ it }) {
  const s = stockOf(it);
  if (!s) return null;
  const size = (it.size || '').trim();
  const others = (it.sizesAvailable || []).join(', ');
  const elsewhere = (it.alternatives || []).filter((a) => a.inStock).map((a) => a.store);
  return (
    <p className="m-0 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[15px] text-ink-2">
      <StockBadge it={it} />
      <span>
        {s === 'back'
          ? `${size ? `Taille ${size} de nouveau en stock` : 'De nouveau en stock'}${it.restockAlt ? ` chez ${it.restockAlt.store}` : ''}, ${ago(it.lastRestockAt)}.`
          : `${size && others ? `Ta taille (${size}) est épuisée. En stock : ${others}.` : `Épuisé chez ${it.store}.`}${elsewhere.length ? ` Disponible chez ${elsewhere.join(', ')}.` : " Wishy te prévient dès qu'il revient."}`}
      </span>
    </p>
  );
}
