// Promos : tout ce qui a baissé ou atteint le prix cible, la plus grosse baisse d'abord
import { AnimatePresence } from 'motion/react';
import { Tag } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProductCard } from '@/components/ProductCard';
import { atTarget, dropOf, eur0, wishItems } from '@/lib/wishy';

export function Promos({ db, onOpen, onBack }) {
  const items = wishItems(db).filter((i) => dropOf(i) || atTarget(i)).sort((a, b) => (dropOf(b)?.pct || 0) - (dropOf(a)?.pct || 0));
  const saved = items.reduce((s, i) => { const d = dropOf(i); return s + (d ? d.from - d.to : 0); }, 0);
  const hits = items.filter(atTarget).length;
  return (
    <section className="mx-auto max-w-[1400px] px-4 pb-32 pt-8 md:px-12 md:pb-20 md:pt-12">
      <header className="mb-8 flex flex-col gap-3 border-b border-line pb-8 md:mb-10 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-3">
          <h1 className="m-0 text-[38px] font-semibold leading-none tracking-[-.035em] md:text-[56px]">Promos</h1>
          <p className="m-0 max-w-[52ch] text-base text-ink-2 md:text-[17px]">
            {items.length ? <>{items.length} article{items.length > 1 ? 's' : ''} moins cher{items.length > 1 ? 's' : ''} qu'au moment de l'ajout{hits ? `, dont ${hits} à ton prix cible` : ''}.</> : "Rien n'a baissé pour l'instant. Wishy vérifie les prix en continu et te prévient dès que ça bouge."}
          </p>
        </div>
        {saved > 0 && <p className="m-0 text-ink-2 md:text-right"><span className="block text-[13px]">Si tu achetais tout maintenant</span><b className="text-[28px] font-semibold text-ink tabular md:text-[34px]">−{eur0(Math.round(saved))}</b></p>}
      </header>
      {items.length ? (
        <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-6 md:gap-y-10 lg:grid-cols-4">
          <AnimatePresence mode="popLayout">{items.map((it, i) => <ProductCard key={it.id} it={it} index={i} onOpen={onOpen} />)}</AnimatePresence>
        </div>
      ) : (
        <div className="flex flex-col items-start gap-5 bg-soft px-6 py-10 md:px-10">
          <Tag className="size-8" strokeWidth={1.4} />
          <p className="m-0 max-w-[48ch] text-base text-ink-2">Astuce : fixe un prix cible sur les articles qui comptent. Tu seras prévenu dès qu'ils passent dessous.</p>
          <Button variant="outline" onClick={onBack}>Voir ma wishlist</Button>
        </div>
      )}
    </section>
  );
}
