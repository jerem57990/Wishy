// Aperçu rapide (PC) : l'essentiel d'un article sans quitter la grille
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowRight, Camera, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { Sheet, SheetContent, SheetTitle, SheetDescription } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { PriceChart } from '@/components/product/PriceChart';
import { StockLine } from '@/components/product/StockBadge';
import { Shots } from '@/components/product/Shots';
import { photoToDataUrl, updateItem } from '@/lib/item';
import { BuyForm, Celebration } from '@/components/product/Purchase';
import api from '@/lib/api';
import { atTarget, bestPrice, dropOf, eur } from '@/lib/wishy';
import { catOf } from '@/lib/categories';

export function QuickView({ item, onClose, onChanged, onDetails }) {
  const [step, setStep] = useState('view');
  const [result, setResult] = useState(null);
  useEffect(() => { setStep('view'); }, [item?.id]);
  if (!item) return null;

  const best = bestPrice(item);
  const d = dropOf(item);
  const hit = atTarget(item);
  const { Icon } = catOf(item);

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent aria-describedby={undefined}>
        {step === 'done' ? <Celebration result={result} onClose={onClose} Title={SheetTitle} /> : (
          <>
            <div className="relative mx-4 mt-14 aspect-square shrink-0 bg-photo md:mx-6 md:aspect-[4/4.2]">
              {item.image ? <img src={item.image} alt={item.title} className="photo-blend absolute inset-0 size-full object-contain p-[10%]" /> : <div className="absolute inset-0 grid place-items-center text-ink-2"><Icon className="size-14" strokeWidth={1.2} /></div>}
              {d && <span className="absolute left-3 top-3 bg-promo px-2 py-1 text-[13px] font-bold text-promo-ink tabular">−{d.pct} %</span>}
              <label className="absolute bottom-3 right-3 inline-flex h-11 cursor-pointer items-center gap-2 bg-page/90 px-3 text-sm font-medium text-ink backdrop-blur hover:bg-page focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
                <Camera className="size-4" strokeWidth={1.6} />{item.image ? 'Changer la photo' : 'Ajouter une photo'}
                <input type="file" accept="image/*" className="sr-only" onChange={async (e) => {
                  const img = await photoToDataUrl(e.target.files[0]); e.target.value = '';
                  if (!img) return toast.error('Image illisible');
                  const patch = { image: img, imageEdited: true };
                  if (!item.manual && !item.imageOrig && item.image && !String(item.image).startsWith('data:')) patch.imageOrig = item.image;
                  await updateItem(item.id, patch); await onChanged?.(); toast('Photo mise à jour');
                }} />
              </label>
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
              <StockLine it={item} />
              {best?.store && best.store !== item.store && <p className="m-0 text-sm text-ink-2">Le moins cher en ce moment : {best.store}</p>}
              {step === 'buy' ? (
                <div className="mt-5"><BuyForm item={item} onCancel={() => setStep('view')} onDone={(r) => { setResult(r); setStep('done'); onChanged?.(); }} /></div>
              ) : (
                <>
                  {!item.manual && <div className="mt-4"><PriceChart it={item} height={96} /></div>}
                  {item.targetPrice && best?.price && !hit && (
                    <div className="mt-3 flex flex-col gap-2">
                      <div className="h-1.5 w-full bg-line"><motion.div className="h-1.5 bg-ink" initial={{ width: 0 }} animate={{ width: Math.min(100, (item.targetPrice / best.price) * 100) + '%' }} transition={{ duration: 0.7, delay: 0.2 }} /></div>
                      <span className="text-sm text-ink-2 tabular">Prix cible {eur(item.targetPrice)} : plus que {eur(best.price - item.targetPrice)}</span>
                    </div>
                  )}
                  <div className="mt-6 flex flex-col gap-3">
                    {(best?.url || item.url) && <Button size="lg" onClick={() => api.open(best?.url || item.url)}>Voir sur {best?.store || item.store}<ExternalLink /></Button>}
                    {item.status === 'wish' && <Button size="lg" variant="outline" onClick={() => setStep('buy')}>Je l'ai acheté</Button>}
                  </div>
                  <div className="mt-6 border-t border-line pt-5"><Shots it={item} reload={onChanged} compact /></div>
                  <div className="mt-4 flex flex-col">
                    <Button variant="link" className="self-center" onClick={() => onDetails(item.id)}>Tous les détails et réglages<ArrowRight /></Button>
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
