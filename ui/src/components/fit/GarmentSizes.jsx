// Mesures d'un vêtement, taille par taille (posé à plat, en cm)
import { useEffect, useState } from 'react';
import { Plus, Ruler, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { updateItem } from '@/lib/item';
import { LETTERS, cleanSize, complete, estimate, fieldsOf, sizesOf } from '@/lib/fit/sizes';

const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const show = (v) => (v == null ? '' : String(v).replace('.', ','));

export function MeasureInput({ field, value, onChange, error }) {
  const id = `m-${field.key}`;
  return (
    <div className="flex flex-col gap-1.5 text-[13px] text-ink-2">
      <label htmlFor={id} className="text-ink">{field.label}{field.need ? '' : <span className="text-ink-2"> (facultatif)</span>}</label>
      <span className="relative block">
        <Input id={id} inputMode="decimal" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={!!error} aria-describedby={`${id}-h`} className="pr-12 tabular" />
        <span aria-hidden="true" className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[15px]">cm</span>
      </span>
      <span id={`${id}-h`} className={error ? 'text-danger' : ''}>{error || field.hint}</span>
    </div>
  );
}
export const rangeError = (f, v) => { if (v === '' || v == null) return null; const n = num(v); return n == null || n < f.min || n > f.max ? `Entre ${f.min} et ${f.max} cm.` : null; };

export function GarmentDialog({ it, open, onOpenChange, onSaved, initial }) {
  const fields = fieldsOf(it) || [];
  const [draft, setDraft] = useState({}); // taille → { champ: texte, est }
  const [cur, setCur] = useState(null);
  const [custom, setCustom] = useState('');
  useEffect(() => {
    if (!open) return;
    const d = Object.fromEntries(sizesOf(it).map((s) => [s, { ...Object.fromEntries(Object.entries(it.fit.sizes[s]).map(([k, v]) => [k, typeof v === 'number' ? show(v) : v])) }]));
    const first = initial || Object.keys(d)[0] || cleanSize(it.size) || 'M';
    d[first] ||= {}; setDraft(d); setCur(first); setCustom('');
  }, [open]);
  if (!open || !cur) return null;
  const val = draft[cur] || {};
  const parsed = (d) => { const o = {}; for (const f of fields) { const n = num(d[f.key]); if (n != null) o[f.key] = n; } if (d.est) o.est = true; return o; };
  const live = { ...it, fit: { ...it.fit, sizes: Object.fromEntries(Object.entries(draft).filter(([, d]) => fields.some((f) => num(d[f.key]) != null)).map(([s, d]) => [s, parsed(d)])) } };
  const names = [...new Set([...sizesOf(live), cur])].sort((a, b) => LETTERS.indexOf(a) - LETTERS.indexOf(b) || a.localeCompare(b, 'fr', { numeric: true }));
  const free = (names.every((s) => LETTERS.includes(s)) ? LETTERS : []).filter((s) => !names.includes(s) && !['XXS', '3XL'].includes(s));
  const add = (s) => { const n = cleanSize(s); if (!n) return; setDraft((d) => ({ ...d, [n]: d[n] || {} })); setCur(n); setCustom(''); };
  const fill = () => { const e = estimate(live, cur); if (!e) return toast.error('Pas d’estimation possible pour cette taille'); setDraft((d) => ({ ...d, [cur]: { ...Object.fromEntries(Object.entries(e).map(([k, v]) => [k, show(v)])), est: true } })); };
  const filled = Object.entries(draft).filter(([, d]) => fields.some((f) => String(d[f.key] ?? '').trim()));
  const save = async (e) => {
    e.preventDefault();
    for (const [s, d] of filled) if (!complete(it, parsed(d)) || fields.some((f) => rangeError(f, d[f.key]))) { setCur(s); return toast.error(`Taille ${s} : ${fields.filter((f) => f.need).map((f) => f.label.toLowerCase()).join(' et ')} à remplir ou à corriger`); }
    // les autres informations de fit et de chaque taille restent telles quelles
    const sizes = Object.fromEntries(filled.map(([s, d]) => { const old = { ...(it.fit?.sizes?.[s] || {}) }; for (const f of fields) delete old[f.key]; delete old.est; return [s, { ...old, ...parsed(d) }]; }));
    await updateItem(it.id, { fit: { ...it.fit, sizes } });
    onOpenChange(false); await onSaved?.(cur); toast('Mesures enregistrées');
  };
  return (
    <Dialog open onOpenChange={onOpenChange} wide title="Mesures du vêtement" description="Prends-les à plat, vêtement fermé et sans l’étirer. Le guide « produit » de la boutique convient aussi, mais pas celui des mensurations du corps.">
      <form onSubmit={save} className="flex flex-col gap-5">
        <div className="flex flex-col gap-2">
          <span className="text-[13px] text-ink-2" id="sizes-l">Taille</span>
          <div role="group" aria-labelledby="sizes-l" className="flex flex-wrap gap-2">
            {names.map((s) => <Button key={s} type="button" variant="chip" size="sm" aria-pressed={s === cur} onClick={() => setCur(s)}>{s}</Button>)}
            {free.map((s) => <Button key={s} type="button" variant="ghost" size="sm" className="px-3 text-ink-2" onClick={() => add(s)}><Plus />{s}</Button>)}
          </div>
          <div className="flex max-w-[280px]">
            <label className="flex-1"><span className="sr-only">Autre taille</span><Input value={custom} onChange={(e) => setCustom(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(custom); } }} placeholder="Autre : W32, 42…" className="h-11 border-r-0" /></label>
            <Button type="button" variant="outline" size="sm" disabled={!custom.trim()} onClick={() => add(custom)}>Ajouter</Button>
          </div>
        </div>
        <div className="grid gap-x-4 gap-y-4 border-t border-line pt-5 sm:grid-cols-2">
          {fields.map((f) => <MeasureInput key={cur + f.key} field={f} value={val[f.key] ?? ''} error={rangeError(f, val[f.key])} onChange={(v) => setDraft((d) => ({ ...d, [cur]: { ...d[cur], [f.key]: v, est: undefined } }))} />)}
        </div>
        {val.est && <p className="m-0 bg-soft px-4 py-3 text-[15px]">Mesures estimées par Wishy : remplace-les par les vraies dès que tu les as.</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" size="sm" onClick={fill}><Ruler />Estimer le {cur}</Button>
            {names.length > 1 && <Button type="button" variant="ghost" size="sm" onClick={() => { setDraft((d) => { const n = { ...d }; delete n[cur]; return n; }); setCur(names.find((s) => s !== cur)); }}><Trash2 />Retirer le {cur}</Button>}
          </div>
          <Button type="submit" disabled={!filled.length && !sizesOf(it).length}>Enregistrer</Button>
        </div>
      </form>
    </Dialog>
  );
}
