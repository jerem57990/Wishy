// Achat : saisie (prix, date, boutique) puis moment « Bien joué ! » avec les euros économisés
import { useState } from 'react';
import { motion } from 'motion/react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import api from '@/lib/api';
import { bestPrice, eur, maxPrice } from '@/lib/wishy';

export function BuyForm({ item, onCancel, onDone }) {
  const best = bestPrice(item);
  const [f, setF] = useState({ price: best?.price ?? item.price ?? '', date: new Date().toLocaleDateString('sv-SE'), store: best?.store || item.store || '' });
  const [saving, setSaving] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const price = +f.price;
    await api.buyItem(item.id, { price, date: new Date(f.date + 'T12:00:00').toISOString(), store: f.store });
    setSaving(false);
    onDone({ price, saved: Math.max(0, maxPrice(item) - price) });
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4 border-t border-line pt-5">
      <p className="m-0 text-[17px] font-semibold">Note ton achat</p>
      <div className="grid grid-cols-2 gap-3">
        <label className="flex flex-col gap-1.5 text-[13px] text-ink-2">Prix payé (€)<Input type="number" inputMode="decimal" step="0.01" min="0" required value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} /></label>
        <label className="flex flex-col gap-1.5 text-[13px] text-ink-2">Date<Input type="date" required value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></label>
      </div>
      <label className="flex flex-col gap-1.5 text-[13px] text-ink-2">Boutique<Input value={f.store} onChange={(e) => setF({ ...f, store: e.target.value })} /></label>
      <div className="flex flex-col gap-2">
        <Button type="submit" size="lg" disabled={saving || f.price === ''}>{saving ? 'Enregistrement…' : "Confirmer l'achat"}</Button>
        <Button type="button" variant="link" onClick={onCancel}>Annuler</Button>
      </div>
    </form>
  );
}

export function Celebration({ result, onClose, Title = 'h2' }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 py-16 text-center">
      <motion.div initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 14 }} className="grid size-24 place-items-center rounded-full bg-promo text-promo-ink">
        <Check className="size-11" strokeWidth={2.6} />
      </motion.div>
      <Title className="m-0 text-[32px] font-semibold tracking-[-.03em]">Bien joué !</Title>
      <p className="m-0 max-w-[32ch] text-[17px] leading-relaxed text-ink-2 tabular">
        {result.saved >= 1 ? <>Tu l'as eu à {eur(result.price)} : <b className="text-ink">{eur(result.saved)} économisés</b> par rapport au prix le plus haut repéré.</> : <>Achat noté à {eur(result.price)}. Tes dépenses du mois sont à jour.</>}
      </p>
      <Button className="mt-2" onClick={onClose}>Retour à la wishlist</Button>
    </div>
  );
}
