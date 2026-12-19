// Dépenses : mois par mois, budget, économies (tirelire 3D), répartition par catégorie, achats annulables
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';
import { CATS, catOf } from '@/lib/categories';
import { eur, eur0, maxPrice, monthKey, totalSaved } from '@/lib/wishy';
import { cn } from '@/lib/utils';

const monthName = (d, opt = { month: 'long', year: 'numeric' }) => new Date(d).toLocaleDateString('fr-FR', opt);
const months = () => { const n = new Date(); return Array.from({ length: 12 }, (_, i) => new Date(n.getFullYear(), n.getMonth() - 11 + i, 1)); };

function Piggy({ saved }) {
  const host = useRef(null), pig = useRef(null);
  const [note, setNote] = useState('');
  const [motionBtn, setMotionBtn] = useState(false);
  const [hint, setHint] = useState('Touche-la pour la secouer');
  useEffect(() => {
    let alive = true;
    let prev = null;
    try { const s = localStorage.getItem('wishy-piggy-seen'); prev = s == null ? null : +s; } catch (_) {}
    setNote(prev != null && saved > prev ? `+${eur0(saved - prev)} depuis ta dernière visite` : saved ? '' : 'Les pièces tombent ici à chaque promo de ta wishlist.');
    try { localStorage.setItem('wishy-piggy-seen', String(saved)); } catch (_) {}
    (async () => {
      const t = await import('@legacy/touch.js');
      if (!alive) return;
      setMotionBtn(t.hasMotion() && t.needsMotionPermission());
      setHint(t.hasMotion() ? 'Penche ou secoue ton téléphone' : 'Touche-la pour la secouer');
      try {
        const { createPiggy } = await import('@legacy/piggy.js');
        if (!alive || !host.current) return;
        pig.current = createPiggy(host.current);
        pig.current.setAmount(saved, { animateFrom: prev ?? Math.max(0, saved - 12) });
      } catch (e) { console.warn('Tirelire 3D indisponible', e); }
    })();
    return () => { alive = false; pig.current?.dispose(); pig.current = null; };
  }, []);
  useEffect(() => { pig.current?.setAmount(saved, { animateFrom: saved }); }, [saved]);
  return (
    <div className="grid items-center gap-4 bg-soft p-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:p-8">
      <div ref={host} className="aspect-square w-full max-w-[320px] justify-self-center [&_canvas]:size-full" role="img" aria-label={`Tirelire contenant ${eur0(saved)} d'économies`} onClick={() => pig.current?.shake()} />
      <div className="flex flex-col gap-2">
        <p className="m-0 text-[15px] text-ink-2">Économisé grâce aux promos</p>
        <p className="m-0 text-[44px] font-semibold leading-none tracking-[-.03em] tabular md:text-[56px]">{eur0(saved)}</p>
        {note && <p className="m-0 text-[15px] text-ink-2">{note}</p>}
        <p className="m-0 text-[13px] text-ink-2">{hint}</p>
        {motionBtn && <Button variant="outline" size="sm" className="mt-2 self-start" onClick={async () => { const t = await import('@legacy/touch.js'); if (await t.enableMotion()) { setMotionBtn(false); pig.current?.shake(); } else toast.error('Mouvements refusés : réautorise-les dans Réglages › Safari'); }}>Activer les mouvements</Button>}
      </div>
    </div>
  );
}

export function Depenses({ db, reload, onSettings }) {
  const ms = useMemo(months, []);
  const [idx, setIdx] = useState(11);
  const sums = ms.map((m) => db.purchases.filter((p) => monthKey(p.date) === monthKey(m)).reduce((s, p) => s + p.price, 0));
  const m = ms[idx];
  const list = db.purchases.filter((p) => monthKey(p.date) === monthKey(m)).sort((a, b) => b.date.localeCompare(a.date));
  const total = list.reduce((s, p) => s + p.price, 0);
  const budget = Number(db.settings?.monthlyBudget) || 0;
  const over = budget && total > budget;
  let saved = 0;
  for (const p of list) { const it = db.items.find((i) => i.id === p.itemId); if (it) saved += Math.max(0, maxPrice(it) - p.price); }
  const byCat = Object.entries(list.reduce((a, p) => ((a[p.category] = (a[p.category] || 0) + p.price), a), {})).sort((a, b) => b[1] - a[1]);
  const top = Math.max(budget, ...sums, 1);
  const cancel = async (p) => { await api.deletePurchase(p.id); await reload(); toast("Achat annulé, l'article est revenu dans ta wishlist"); };

  return (
    <section className="mx-auto max-w-[1400px] px-4 pb-32 pt-8 md:px-12 md:pb-20 md:pt-12">
      <header className="mb-8 flex flex-col gap-4 border-b border-line pb-8 md:mb-10 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-3">
          <h1 className="m-0 text-[38px] font-semibold leading-none tracking-[-.035em] md:text-[56px]">Dépenses</h1>
          <p className="m-0 text-base text-ink-2 md:text-[17px]">Tout ce que tu as acheté depuis Wishy, mois par mois.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="chip" size="icon" aria-label="Mois précédent" disabled={idx === 0} onClick={() => setIdx(idx - 1)}><ChevronLeft /></Button>
          <b className="min-w-40 text-center text-[17px] font-semibold capitalize" aria-live="polite">{monthName(m)}</b>
          <Button variant="chip" size="icon" aria-label="Mois suivant" disabled={idx === 11} onClick={() => setIdx(idx + 1)}><ChevronRight /></Button>
        </div>
      </header>

      <div className="grid gap-x-12 gap-y-10 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-10">
          {/* Mois choisi */}
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="m-0 text-[15px] text-ink-2">Dépensé {idx === 11 ? 'ce mois-ci' : `en ${monthName(m, { month: 'long' })}`}</p>
                <p className="m-0 text-[44px] font-semibold leading-none tracking-[-.03em] tabular md:text-[56px]">{eur(total)}</p>
              </div>
              <dl className="m-0 flex gap-8 tabular">
                {[['Achats', list.length], ['Panier moyen', eur0(list.length ? Math.round(total / list.length) : 0)], ['Économisé', eur0(Math.round(saved))]].map(([k, v]) => (
                  <div key={k}><dt className="text-[13px] text-ink-2">{k}</dt><dd className="m-0 text-xl font-semibold">{v}</dd></div>
                ))}
              </dl>
            </div>
            {budget ? (
              <div className="flex flex-col gap-2">
                <div className="h-2 bg-line"><motion.div className={cn('h-2', over ? 'bg-danger' : 'bg-ink')} initial={{ width: 0 }} animate={{ width: Math.min(100, (total / budget) * 100) + '%' }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }} /></div>
                <p className={cn('m-0 text-[15px] tabular', over ? 'font-semibold text-danger' : 'text-ink-2')}>{over ? `${eur0(total - budget)} au-dessus de ton budget de ${eur0(budget)}` : `Il te reste ${eur0(budget - total)} sur ${eur0(budget)}`}</p>
              </div>
            ) : <p className="m-0 text-[15px] text-ink-2">Pas encore de budget mensuel. <button className="cursor-pointer font-semibold text-ink underline underline-offset-4" onClick={onSettings}>En définir un</button></p>}
          </div>

          {/* 12 mois */}
          <figure className="m-0 flex flex-col gap-3">
            <figcaption className="text-[17px] font-semibold">12 derniers mois</figcaption>
            <div className="relative flex h-44 items-end gap-1.5 border-b border-line md:gap-2.5" role="group" aria-label="Dépenses des 12 derniers mois">
              {budget > 0 && <div className="pointer-events-none absolute inset-x-0 border-t border-dashed border-ink-2" style={{ bottom: `${(budget / top) * 100}%` }}><span className="absolute -top-5 right-0 text-[11px] text-ink-2">budget</span></div>}
              {ms.map((mm, i) => (
                <button key={i} onClick={() => setIdx(i)} aria-pressed={i === idx} aria-label={`${monthName(mm)} : ${eur(sums[i])}`} className="group relative flex h-full flex-1 cursor-pointer items-end">
                  <motion.span className={cn('block w-full transition-colors', i === idx ? (budget && sums[i] > budget ? 'bg-danger' : 'bg-ink') : 'bg-line-strong group-hover:bg-ink-2')}
                    initial={{ height: 0 }} animate={{ height: `${Math.max(sums[i] ? 3 : 1, (sums[i] / top) * 100)}%` }} transition={{ duration: 0.5, delay: i * 0.03, ease: [0.2, 0.8, 0.2, 1] }} />
                </button>
              ))}
            </div>
            <div className="flex gap-1.5 md:gap-2.5" aria-hidden="true">{ms.map((mm, i) => <span key={i} className={cn('flex-1 text-center text-[11px] capitalize', i === idx ? 'font-semibold text-ink' : 'text-ink-2')}>{monthName(mm, { month: 'narrow' })}</span>)}</div>
          </figure>

          {/* Par catégorie */}
          <div className="flex flex-col gap-4">
            <h2 className="m-0 text-[17px] font-semibold">Par catégorie</h2>
            {byCat.length ? byCat.map(([k, v]) => { const c = CATS[k] || CATS.autre; return (
              <div key={k} className="grid grid-cols-[24px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1.5">
                <c.Icon className="size-5" strokeWidth={1.5} /><span className="text-[15px]">{c.label}</span><b className="text-[15px] font-semibold tabular">{eur0(v)}</b>
                <span className="col-span-2 col-start-2 h-1 bg-line"><motion.span className="block h-1 bg-ink" initial={{ width: 0 }} animate={{ width: (v / total) * 100 + '%' }} /></span>
              </div>
            ); }) : <p className="m-0 text-[15px] text-ink-2">Aucun achat ce mois-ci.</p>}
          </div>
        </div>

        <div className="flex flex-col gap-10">
          <Piggy saved={Math.round(totalSaved(db))} />
          <div className="flex flex-col gap-3">
            <h2 className="m-0 text-[17px] font-semibold">Achats {idx === 11 ? 'du mois' : `de ${monthName(m, { month: 'long' })}`}</h2>
            {list.length ? (
              <ul className="m-0 list-none divide-y divide-line border-y border-line p-0">
                {list.map((p) => { const { Icon } = catOf(p); return (
                  <li key={p.id} className="flex items-center gap-3 py-3">
                    <span className="relative grid size-14 shrink-0 place-items-center bg-photo text-ink-2">{p.image ? <img src={p.image} alt="" className="photo-blend absolute inset-0 size-full object-contain p-1.5" /> : <Icon className="size-5" strokeWidth={1.5} />}</span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-[15px]">{p.title}</span><span className="block text-[13px] text-ink-2">{new Date(p.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}{p.store ? `, ${p.store}` : ''}</span></span>
                    <b className="text-[15px] font-semibold tabular">{eur(p.price)}</b>
                    <Button variant="ghost" size="icon" aria-label={`Annuler l'achat de ${p.title} (l'article revient dans la wishlist)`} title="Annuler cet achat" onClick={() => cancel(p)}><X /></Button>
                  </li>
                ); })}
              </ul>
            ) : <p className="m-0 text-[15px] text-ink-2">Rien d'acheté en {monthName(m, { month: 'long' })}. Quand tu achètes un article, ouvre-le et touche « Je l'ai acheté ».</p>}
          </div>
        </div>
      </div>
    </section>
  );
}
