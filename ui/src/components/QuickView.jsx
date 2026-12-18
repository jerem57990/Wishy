// Aperçu rapide d'un article : photo, prix, courbe, prix cible, achat avec un vrai moment de fin
import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Check, ExternalLink } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import api from '@/lib/api';
import { atTarget, bestPrice, cleanHistory, dropOf, eur, maxPrice } from '@/lib/wishy';
import { catOf } from '@/lib/categories';

function PriceChart({ it }) {
  const pts = useMemo(() => {
    const h = cleanHistory(it);
    const cur = bestPrice(it)?.price;
    const data = [...h.map((x) => ({ t: +new Date(x.d), p: x.p })), ...(cur ? [{ t: Date.now(), p: cur }] : [])];
    if (data.length < 2) return null;
    const W = 432, H = 96, t0 = data[0].t, t1 = data.at(-1).t || t0 + 1;
    const ps = data.map((x) => x.p), lo = Math.min(...ps), hi = Math.max(...ps), span = hi - lo || 1;
    return { d: data.map((x, i) => `${i ? 'L' : 'M'}${(((x.t - t0) / (t1 - t0 || 1)) * W).toFixed(1)},${(8 + (1 - (x.p - lo) / span) * (H - 16)).toFixed(1)}`).join(' '), lo, hi, from: data[0] };
  }, [it]);
  if (!pts) return <p className="text-sm text-ink-2">La courbe apparaîtra après quelques vérifications du prix.</p>;
  return (
    <figure className="m-0 flex flex-col gap-2">
      <svg viewBox="0 0 432 96" className="h-24 w-full overflow-visible" role="img" aria-label={`Prix entre ${eur(pts.lo)} et ${eur(pts.hi)} depuis le ${new Date(pts.from.t).toLocaleDateString('fr-FR')}`}>
        <line x1="0" y1="95" x2="432" y2="95" stroke="var(--w-line)" />
        <motion.path d={pts.d} fill="none" stroke="var(--w-ink)" strokeWidth="2" strokeLinejoin="round" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, delay: 0.15, ease: [0.4, 0, 0.2, 1] }} />
      </svg>
      <figcaption className="flex justify-between text-[13px] text-ink-2 tabular"><span>Plus bas {eur(pts.lo)}</span><span>Plus haut {eur(pts.hi)}</span></figcaption>
    </figure>
  );
}

export function QuickView({ item, onClose, onChanged }) {
  const [step, setStep] = useState('view');
  const [buy, setBuy] = useState(null);
  const [saving, setSaving] = useState(false);
  useEffect(() => { setStep('view'); }, [item?.id]);
  if (!item) return <Sheet open={false} />;

  const best = bestPrice(item);
  const d = dropOf(item);
  const hit = atTarget(item);
  const { Icon } = catOf(item);

  const startBuy = () => { setBuy({ price: best?.price ?? '', date: new Date().toISOString().slice(0, 10), store: best?.store || item.store || '' }); setStep('buy'); };
  const confirmBuy = async (e) => {
    e.preventDefault();
    setSaving(true);
    const price = +buy.price;
    await api.buyItem(item.id, { price, date: new Date(buy.date + 'T12:00:00').toISOString(), store: buy.store });
    setSaving(false);
    setBuy({ ...buy, saved: Math.max(0, maxPrice(item) - price) });
    setStep('done');
    onChanged?.();
  };

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent aria-describedby={undefined}>
        {step === 'done' ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 py-16 text-center">
            <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 14 }} className="grid size-24 place-items-center rounded-full bg-promo text-promo-ink">
              <Check className="size-11" strokeWidth={2.6} />
            </motion.div>
            <SheetTitle className="m-0 text-[32px] font-semibold tracking-[-.03em]">Bien joué !</SheetTitle>
            <p className="m-0 max-w-[32ch] text-[17px] leading-relaxed text-ink-2 tabular">
              {buy.saved >= 1 ? <>Tu l'as eu à {eur(+buy.price)} : <b className="text-ink">{eur(buy.saved)} économisés</b> par rapport au prix le plus haut repéré.</> : <>Achat noté à {eur(+buy.price)}. Tes dépenses du mois sont à jour.</>}
            </p>
            <Button className="mt-2" onClick={onClose}>Retour à la wishlist</Button>
          </div>
        ) : (
          <>
            <div className="relative mx-4 mt-14 aspect-square shrink-0 bg-photo md:mx-6 md:aspect-[4/4.2]">
              {item.image ? <img src={item.image} alt={item.title} className="photo-blend absolute inset-0 size-full object-contain p-[10%]" /> : <div className="absolute inset-0 grid place-items-center text-ink-2"><Icon className="size-14" strokeWidth={1.2} /></div>}
              {d && <span className="absolute left-3 top-3 bg-promo px-2 py-1 text-[13px] font-bold text-promo-ink tabular">−{d.pct} %</span>}
            </div>
            <div className="flex flex-col gap-2 px-4 pb-8 pt-6 md:px-6">
              <span className="text-sm text-ink-2">{item.store}</span>
              <SheetTitle className="m-0 text-2xl font-semibold leading-tight tracking-[-.02em] md:text-[26px]">{item.title}</SheetTitle>
              <SheetDescription asChild>
                <div className="flex flex-wrap items-baseline gap-3 tabular">
                  <b className="text-2xl font-semibold text-ink">{best ? eur(best.price) : 'Prix à saisir'}</b>
                  {d && <s className="text-[17px] text-ink-2">{eur(d.from)}</s>}
                  {hit && <span className="bg-cta px-2 py-1 text-[13px] font-semibold text-cta-ink">Prix cible atteint</span>}
                </div>
              </SheetDescription>
              {best?.store && best.store !== item.store && <p className="m-0 text-sm text-ink-2">Le moins cher en ce moment : {best.store}</p>}

              {step === 'buy' ? (
                <form onSubmit={confirmBuy} className="mt-5 flex flex-col gap-4 border-t border-line pt-5">
                  <p className="m-0 text-[17px] font-semibold">Note ton achat</p>
                  <div className="grid grid-cols-2 gap-3">
                    <label className="flex flex-col gap-1.5 text-[13px] text-ink-2">Prix payé (€)<Input type="number" inputMode="decimal" step="0.01" min="0" required value={buy.price} onChange={(e) => setBuy({ ...buy, price: e.target.value })} /></label>
                    <label className="flex flex-col gap-1.5 text-[13px] text-ink-2">Date<Input type="date" required value={buy.date} onChange={(e) => setBuy({ ...buy, date: e.target.value })} /></label>
                  </div>
                  <label className="flex flex-col gap-1.5 text-[13px] text-ink-2">Boutique<Input value={buy.store} onChange={(e) => setBuy({ ...buy, store: e.target.value })} /></label>
                  <div className="flex flex-col gap-3">
                    <Button type="submit" size="lg" disabled={saving || buy.price === ''}>{saving ? 'Enregistrement…' : "Confirmer l'achat"}</Button>
                    <Button type="button" variant="link" onClick={() => setStep('view')}>Annuler</Button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="mt-4"><PriceChart it={item} /></div>
                  {item.targetPrice && best?.price && !hit && (
                    <div className="mt-3 flex flex-col gap-2">
                      <div className="h-1.5 w-full bg-line"><motion.div className="h-1.5 bg-ink" initial={{ width: 0 }} animate={{ width: Math.min(100, (item.targetPrice / best.price) * 100) + '%' }} transition={{ duration: 0.7, delay: 0.2 }} /></div>
                      <span className="text-sm text-ink-2 tabular">Prix cible {eur(item.targetPrice)} : plus que {eur(best.price - item.targetPrice)}</span>
                    </div>
                  )}
                  <div className="mt-6 flex flex-col gap-3">
                    {(best?.url || item.url) && <Button size="lg" onClick={() => api.open(best?.url || item.url)}>Voir sur {best?.store || item.store}<ExternalLink /></Button>}
                    {item.status === 'wish' && <Button size="lg" variant="outline" onClick={startBuy}>Je l'ai acheté</Button>}
                  </div>
                </>
              )}
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
