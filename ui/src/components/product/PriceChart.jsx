// Courbe du prix : se dessine à l'ouverture, avec la ligne du prix cible
import { useMemo } from 'react';
import { motion } from 'motion/react';
import { bestPrice, cleanHistory, eur } from '@/lib/wishy';

export function PriceChart({ it, height = 120 }) {
  const c = useMemo(() => {
    const h = cleanHistory(it);
    const cur = bestPrice(it)?.price;
    const data = [...h.map((x) => ({ t: +new Date(x.d), p: x.p }))];
    if (cur && (!data.length || data.at(-1).p !== cur)) data.push({ t: Date.now(), p: cur });
    if (data.length < 2) return null;
    const W = 432, H = height, P = 6;
    const ps = data.map((x) => x.p).concat(it.targetPrice ? [it.targetPrice] : []);
    const lo = Math.min(...ps) * 0.97, hi = Math.max(...ps) * 1.03, t0 = data[0].t, t1 = data.at(-1).t;
    const X = (t) => P + ((t - t0) / (t1 - t0 || 1)) * (W - 2 * P);
    const Y = (p) => H - P - ((p - lo) / (hi - lo || 1)) * (H - 2 * P);
    // marches d'escalier : le prix reste le même jusqu'au relevé suivant
    let d = '';
    data.forEach((x, i) => { d += i ? `H${X(x.t).toFixed(1)}V${Y(x.p).toFixed(1)}` : `M${X(x.t).toFixed(1)} ${Y(x.p).toFixed(1)}`; });
    const real = data.map((x) => x.p);
    return { d, area: `${d}V${H}H${P}Z`, W, H, target: it.targetPrice ? Y(it.targetPrice) : null, lo: Math.min(...real), hi: Math.max(...real), n: h.length, from: data[0].t };
  }, [it, height]);

  if (!c) return <p className="m-0 text-[15px] text-ink-2">L'historique se construit à chaque vérification. Reviens dans quelques jours.</p>;
  return (
    <figure className="m-0 flex flex-col gap-3">
      <svg viewBox={`0 0 ${c.W} ${c.H}`} preserveAspectRatio="none" className="w-full overflow-visible" style={{ height: c.H }} role="img" aria-label={`Prix entre ${eur(c.lo)} et ${eur(c.hi)} depuis le ${new Date(c.from).toLocaleDateString('fr-FR')}`}>
        <motion.path d={c.area} fill="var(--w-soft)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6, delay: 0.4 }} />
        {c.target != null && <line x1="0" x2={c.W} y1={c.target} y2={c.target} stroke="var(--w-ink-2)" strokeDasharray="4 5" vectorEffect="non-scaling-stroke" />}
        <motion.path d={c.d} fill="none" stroke="var(--w-ink)" strokeWidth="2" vectorEffect="non-scaling-stroke" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, delay: 0.1, ease: [0.4, 0, 0.2, 1] }} />
      </svg>
      <figcaption className="flex flex-wrap justify-between gap-x-4 gap-y-1 text-[13px] text-ink-2 tabular">
        <span>Plus bas <b className="font-semibold text-ink">{eur(c.lo)}</b></span>
        <span>Plus haut <b className="font-semibold text-ink">{eur(c.hi)}</b></span>
        <span>{c.n} relevé{c.n > 1 ? 's' : ''} depuis le {new Date(c.from).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span>
        {it.targetPrice && <span className="flex items-center gap-1.5"><span className="inline-block w-4 border-t border-dashed border-ink-2" />Prix cible {eur(it.targetPrice)}</span>}
      </figcaption>
    </figure>
  );
}
