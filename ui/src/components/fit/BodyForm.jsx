// Mensurations saisies à la main (rangées dans settings.body, jamais dans une liste partagée)
import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { BODY_FIELDS, bodyReady, cleanBody } from '@/lib/fit/body';
import { cn } from '@/lib/utils';
import { MeasureInput, rangeError } from './GarmentSizes';

export function BodyForm({ body, onPreview, onSave, onCancel, onClear }) {
  const [v, setV] = useState(() => ({ sex: body?.sex || 'male', ...Object.fromEntries(BODY_FIELDS.map((f) => [f.key, body?.[f.key] != null ? String(body[f.key]).replace('.', ',') : ''])) }));
  const [more, setMore] = useState(() => BODY_FIELDS.some((f) => !f.need && body?.[f.key]));
  const clean = cleanBody(v), ok = bodyReady(clean), bad = BODY_FIELDS.some((f) => rangeError(f, v[f.key]));
  // le mannequin suit la saisie
  useEffect(() => { const t = setTimeout(() => onPreview?.(clean), 350); return () => clearTimeout(t); }, [JSON.stringify(clean)]);
  const field = (f) => <MeasureInput key={f.key} field={f} value={v[f.key]} error={rangeError(f, v[f.key])} onChange={(x) => setV((o) => ({ ...o, [f.key]: x }))} />;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (ok && !bad) onSave(clean); }} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1">
        <h2 className="m-0 text-2xl font-semibold tracking-[-.02em]">Tes mensurations</h2>
        <p className="m-0 text-[15px] text-ink-2">Avec un mètre ruban, sans serrer. Le mannequin se met à tes proportions pendant que tu écris.</p>
      </div>
      <fieldset className="m-0 border-0 p-0">
        <legend className="mb-1.5 p-0 text-[13px]">Silhouette de départ</legend>
        <div className="flex">
          {[['male', 'Homme'], ['female', 'Femme']].map(([k, l]) => (
            <button key={k} type="button" aria-pressed={v.sex === k} onClick={() => setV((o) => ({ ...o, sex: k }))} className={cn('-ml-px h-11 flex-1 cursor-pointer border px-5 text-[15px] font-medium first:ml-0', v.sex === k ? 'z-10 border-ink bg-cta text-cta-ink' : 'border-line-strong bg-page hover:border-ink')}>{l}</button>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-x-4 gap-y-4 sm:grid-cols-2">{BODY_FIELDS.filter((f) => f.need).map(field)}</div>
      <div className="border-y border-line">
        <button type="button" aria-expanded={more} onClick={() => setMore((m) => !m)} className="flex min-h-14 w-full cursor-pointer items-center justify-between text-left text-[15px] font-semibold">Plus de précision<ChevronDown className={cn('size-5 transition-transform', more && 'rotate-180')} /></button>
        {more && <div className="grid gap-x-4 gap-y-4 pb-5 sm:grid-cols-2">{BODY_FIELDS.filter((f) => !f.need).map(field)}</div>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={!ok || bad}>Enregistrer mes mensurations</Button>
        {onCancel && <Button type="button" variant="ghost" onClick={onCancel}>Annuler</Button>}
        {onClear && <Button type="button" variant="ghost" className="text-danger" onClick={onClear}>Effacer</Button>}
      </div>
      <p className="m-0 text-[13px] text-ink-2">Elles restent dans ton compte Wishy et n'apparaissent dans aucune liste partagée.</p>
    </form>
  );
}
