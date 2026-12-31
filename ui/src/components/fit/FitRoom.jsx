// « Ma coupe » : les vêtements de la wishlist, à leurs vraies mesures, sur un mannequin aux mensurations de la personne
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pencil, Plus, RotateCw, Ruler, TriangleAlert, X, ZoomIn, ZoomOut } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';
import { PIECES, ensurePalette, mainColor, pieceOf } from '@/lib/item';
import { bestPrice, eur, eur0 } from '@/lib/wishy';
import { bodyReady } from '@/lib/fit/body';
import { beltHeight, fillMeasures, shapeOf } from '@/lib/fit/garment';
import { canFit, cleanSize, readySizes } from '@/lib/fit/sizes';
import { verdict } from '@/lib/fit/verdict';
import { cn } from '@/lib/utils';
import { BodyForm } from './BodyForm';
import { GarmentDialog } from './GarmentSizes';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const FALLBACK = { top: '#8d8f94', bottom: '#4a5568' };
const colorOf = (it, slot) => mainColor(it) || FALLBACK[slot];
const firstSize = (it) => { const r = readySizes(it), own = cleanSize(it?.size); return r.includes(own) ? own : r.includes('M') ? 'M' : r[Math.floor((r.length - 1) / 2)] || null; };
const photo = (it) => it.tryonImage || it.image;

function Thumb({ it, on, onClick }) {
  const ready = readySizes(it).length > 0;
  return (
    <button type="button" aria-pressed={on} onClick={onClick} title={it.title} aria-label={`${it.title}${ready ? '' : ', mesures à ajouter'}`}
      className={cn('relative size-[84px] shrink-0 cursor-pointer bg-photo transition-[box-shadow] duration-150', on ? 'shadow-[inset_0_0_0_2px_var(--w-ink)]' : 'hover:shadow-[inset_0_0_0_1px_var(--w-line-strong)]')}>
      {photo(it) && <img src={photo(it)} alt="" referrerPolicy="no-referrer" className={cn('photo-blend absolute inset-0 size-full object-contain p-2', !ready && 'opacity-55')} />}
      {!ready && <span className="absolute bottom-1 right-1 grid size-6 place-items-center bg-page"><Ruler className="size-4" strokeWidth={1.6} /></span>}
    </button>
  );
}

function Slot({ slot, list, it, size, body, belt, onPick, onSize, onEdit }) {
  const ready = it ? readySizes(it) : [];
  const cuts = useMemo(() => Object.fromEntries(body && it ? ready.map((s) => [s, verdict(it, slot, it.fit.sizes[s], body, belt)]) : []), [it, body, belt]);
  const v = cuts[size], est = it?.fit?.sizes?.[size]?.est;
  return (
    <section aria-label={PIECES[slot].label} className="flex flex-col gap-3 border-t border-line pt-5 first:border-t-0 first:pt-0">
      <h3 className="m-0 text-[15px] font-semibold">{PIECES[slot].label}</h3>
      {list.length ? <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">{list.map((i) => <Thumb key={i.id} it={i} on={it?.id === i.id} onClick={() => onPick(it?.id === i.id ? null : i)} />)}</div>
        : <p className="m-0 text-[15px] text-ink-2">Aucun {PIECES[slot].label.toLowerCase()} dans ta wishlist. Ajoute un vêtement, ou choisis son type dans sa fiche.</p>}
      {it && (
        <>
          <p className="m-0 truncate text-[15px] text-ink-2">{it.title}</p>
          {ready.length ? (
            <>
              <div role="group" aria-label={`Taille du ${PIECES[slot].label.toLowerCase()}`} className="flex flex-wrap gap-2">
                {ready.map((s) => (
                  <button key={s} type="button" aria-pressed={s === size} onClick={() => onSize(s)} className={cn('flex min-h-14 min-w-16 cursor-pointer flex-col items-start justify-center border px-3 py-1.5 text-left', s === size ? 'border-ink bg-cta text-cta-ink' : 'border-line-strong bg-page hover:border-ink')}>
                    <b className="text-[15px] font-semibold">{s}</b><span className={cn('text-[13px]', s === size ? 'text-cta-ink/80' : 'text-ink-2')}>{cuts[s]?.cut.split(',')[0] || ' '}</span>
                  </button>
                ))}
                <Button variant="ghost" size="icon" className="size-14" aria-label="Modifier les mesures" onClick={onEdit}><Pencil /></Button>
              </div>
              {v && (
                <div aria-live="polite" className="flex flex-col gap-1.5">
                  <p className="m-0 flex items-center gap-2 text-xl font-semibold tracking-[-.01em]">{v.bad && <TriangleAlert className="size-5 text-danger" strokeWidth={1.8} />}{v.cut}</p>
                  <ul className="m-0 flex list-none flex-col gap-1 p-0 text-[15px] tabular">{v.lines.map((l) => { const [a, b] = l.split(' : '); return <li key={a} className="flex gap-3"><span className="w-[84px] shrink-0 text-ink-2">{a}</span><span className="first-letter:uppercase">{b}</span></li>; })}</ul>
                  {est && <p className="m-0 mt-1 text-[13px] text-ink-2">D'après des mesures estimées. <button type="button" className="cursor-pointer text-ink underline underline-offset-4" onClick={onEdit}>Saisir les vraies</button></p>}
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-start gap-3 bg-soft p-4">
              <p className="m-0 text-[15px]">Il manque les mesures de ce vêtement pour le voir sur toi.</p>
              <Button size="sm" onClick={onEdit}><Ruler />Ajouter ses mesures</Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

export function FitRoom({ db, reload, startId, onStarted }) {
  const saved = db.settings?.body, has = bodyReady(saved);
  const clothes = db.items.filter(canFit), listOf = (s) => clothes.filter((i) => pieceOf(i) === s && (i.status === 'wish' || readySizes(i).length));
  const [pick, setPick] = useState(() => {
    const o = {};
    for (const s of ['top', 'bottom']) { const f = listOf(s).find((i) => readySizes(i).length); o[s] = f ? { id: f.id, size: firstSize(f) } : null; }
    const st = db.items.find((i) => i.id === startId); if (canFit(st)) o[pieceOf(st)] = { id: st.id, size: firstSize(st) };
    return o;
  });
  const [editing, setEditing] = useState(!has);
  const [dialog, setDialog] = useState(null);
  const [body, setBody] = useState(null); // corps calculé : sert aux verdicts
  const [state, setState] = useState('load'); // load | ready | none (pas de 3D)
  const [falling, setFalling] = useState(false);
  const [zoom, setZoom] = useState(1);
  const host = useRef(null), sc = useRef(null), seq = useRef(0), back = useRef(false);
  const item = (s) => db.items.find((i) => i.id === pick[s]?.id) || null;
  const top = item('top'), bottom = item('bottom');

  const applyBody = async (b) => {
    const shown = bodyReady(b) ? b : { sex: b?.sex, height: b?.height || 175, ...Object.fromEntries(['chest', 'waist', 'hips'].filter((k) => b?.[k]).map((k) => [k, b[k]])) };
    const n = ++seq.current;
    try {
      const r = sc.current ? await sc.current.setBody(shown) : await (await import('@/lib/fit/body')).buildBody(shown);
      if (r && n === seq.current) setBody(r);
    } catch (e) { console.warn(e); toast.error('Le mannequin n’a pas pu être calculé'); }
  };
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { createFitScene } = await import('@/lib/fit/scene');
        const s = await createFitScene(host.current, { reduced: reduced() });
        if (!alive) return s.dispose();
        sc.current = s; setState('ready');
      } catch (e) { console.warn('3D indisponible', e?.message); if (alive) setState('none'); }
      if (alive) applyBody(saved);
    })();
    onStarted?.();
    return () => { alive = false; sc.current?.dispose(); sc.current = null; };
  }, []);
  useEffect(() => { for (const i of [top, bottom]) if (i && !mainColor(i)) ensurePalette(i).then(() => reload()).catch(() => {}); }, [top?.id, bottom?.id]);

  // taille disparue ou nouvelles mesures : on garde une taille valable
  const sizeOf = (s) => { const i = item(s); if (!i) return null; const r = readySizes(i); return r.includes(pick[s].size) ? pick[s].size : firstSize(i); };
  const sizes = { top: sizeOf('top'), bottom: sizeOf('bottom') };
  const spec = (s) => { const i = item(s), z = sizes[s]; if (!i || !z) return null; const m = i.fit.sizes[z], color = colorOf(i, s); return { it: i, measures: m, color, sig: JSON.stringify([i.id, i.title, z, m]) }; };
  const specs = { top: spec('top'), bottom: spec('bottom') };
  useEffect(() => {
    if (!body || !sc.current) return;
    let live = true;
    setFalling(true);
    // pendant la saisie des mensurations, le mannequin reste seul
    sc.current.setOutfit(editing ? {} : specs).catch((e) => console.warn(e)).finally(() => live && setFalling(false));
    return () => { live = false; };
  }, [body, editing, specs.top?.sig, specs.bottom?.sig, specs.top?.color, specs.bottom?.color]);

  const belt = useMemo(() => (body && specs.bottom && shapeOf(bottom, 'bottom') === 'bottom' ? beltHeight(body, fillMeasures('bottom', specs.bottom.measures, bottom)) : undefined), [body, specs.bottom?.sig]);
  const choose = (s, i) => { setPick((p) => ({ ...p, [s]: i ? { id: i.id, size: firstSize(i) } : null })); navigator.vibrate?.(8); };
  const saveBody = async (b) => { await api.setSettings({ body: { ...saved, ...Object.fromEntries(['height', 'chest', 'waist', 'hips', 'shoulders', 'arm', 'inseam', 'thigh', 'biceps'].map((k) => [k, b[k] ?? null])), sex: b.sex, at: Date.now() } }); await reload(); await applyBody(b); setEditing(false); toast('Mensurations enregistrées'); window.scrollTo({ top: 0 }); };
  const clearBody = async () => { await api.setSettings({ body: { at: Date.now() } }); await reload(); applyBody(null); toast('Mensurations effacées'); };

  const outfits = (db.settings?.outfits || []).filter((o) => !o.deleted);
  const same = (o) => (o.topId || null) === (top?.id || null) && (o.bottomId || null) === (bottom?.id || null) && (o.topSize || null) === sizes.top && (o.bottomSize || null) === sizes.bottom;
  const store = (next) => api.setSettings({ outfits: next }).then(reload);
  const canSave = !!(specs.top || specs.bottom), already = canSave && outfits.some(same);
  const saveOutfit = async () => { await store([{ id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), topId: specs.top ? top.id : null, topSize: specs.top ? sizes.top : null, bottomId: specs.bottom ? bottom.id : null, bottomSize: specs.bottom ? sizes.bottom : null, at: Date.now() }, ...(db.settings?.outfits || [])]); toast('Tenue enregistrée'); };
  // effacée mais gardée comme trace, pour que l'autre appareil l'efface aussi
  const delOutfit = async (o) => { await store((db.settings?.outfits || []).map((x) => (x.id === o.id ? { id: x.id, deleted: true, at: Date.now() } : x))); toast('Tenue supprimée'); };
  const wear = (o) => { setPick({ top: o.topId ? { id: o.topId, size: o.topSize } : null, bottom: o.bottomId ? { id: o.bottomId, size: o.bottomSize } : null }); setEditing(false); window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }); };
  const total = [top, bottom].reduce((s, i) => s + (i ? bestPrice(i)?.price || 0 : 0), 0);
  const slot = (s, it) => <Slot slot={s} list={listOf(s)} it={it} size={sizes[s]} body={body} belt={s === 'top' ? belt : undefined} onPick={(i) => choose(s, i)} onSize={(z) => setPick((p) => ({ ...p, [s]: { ...p[s], size: z } }))} onEdit={() => setDialog(it)} />;
  const desc = specs.top || specs.bottom ? `Mannequin à tes mensurations avec ${[specs.top && `${top.title} en ${sizes.top}`, specs.bottom && `${bottom.title} en ${sizes.bottom}`].filter(Boolean).join(' et ')}` : 'Mannequin à tes mensurations';

  return (
    <>
      <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-12">
        <div className="md:sticky md:top-24 md:self-start">
          <div className={cn('relative w-full overflow-hidden bg-photo', state === 'none' ? 'p-6' : 'aspect-[4/5] md:aspect-[3/4] md:max-h-[calc(100dvh-130px)]')}>
            {state === 'none' ? <p className="m-0 text-[15px] text-ink-2">L'affichage 3D n'est pas disponible sur cet appareil. Les tailles et la coupe restent calculées à droite.</p>
              : <div ref={host} role="img" data-falling={falling || undefined} aria-label={desc} className="absolute inset-0 cursor-grab active:cursor-grabbing" />}
            {(state === 'load' || (state === 'ready' && !body)) && <span role="status" className="absolute inset-0 grid place-items-center text-[15px] text-ink-2">Préparation du mannequin…</span>}
            {state === 'ready' && (
              <>
                <div className="absolute right-3 top-3 flex flex-col gap-2">
                  <Button variant="outline" size="icon" className="bg-page" aria-label="Voir de face ou de dos" onClick={() => { back.current = !back.current; sc.current?.face(back.current); }}><RotateCw /></Button>
                  <Button variant="outline" size="icon" className="bg-page" aria-label={zoom === 1 ? 'Zoomer sur le haut' : 'Voir en entier'} onClick={() => { const z = zoom === 1 ? 1.7 : 1; setZoom(z); sc.current?.zoom(z); }}>{zoom === 1 ? <ZoomIn /> : <ZoomOut />}</Button>
                </div>
                {falling && !editing && (specs.top || specs.bottom) && <span role="status" className="absolute bottom-3 left-3 bg-page/90 px-2 py-1 text-[13px]">Le tissu se place…</span>}
              </>
            )}
          </div>
          <p className="m-0 mt-2 text-[13px] text-ink-2">Fais glisser pour tourner. Aperçu calculé d'après les mesures : le rendu réel dépend aussi de la matière.</p>
        </div>
        {editing ? <BodyForm key={saved?.at || 'new'} body={saved} onPreview={(b) => applyBody(b)} onSave={saveBody} onCancel={has ? () => { setEditing(false); applyBody(saved); } : null} onClear={has ? clearBody : null} /> : (
          <div className="flex flex-col gap-6">
            <div className="flex items-center justify-between gap-3 border-b border-line pb-4">
              <p className="m-0 text-[15px] tabular"><span className="text-ink-2">Toi : </span>{String(saved.height).replace('.', ',')} cm, {[saved.chest, saved.waist, saved.hips].map((x) => String(x).replace('.', ',')).join(' / ')}</p>
              <Button variant="ghost" size="sm" onClick={() => setEditing(true)}><Pencil />Modifier</Button>
            </div>
            <div className="flex flex-col gap-6">{slot('top', top)}{slot('bottom', bottom)}</div>
            <div className="flex flex-col gap-3 border-t border-line pt-4">
              <p className="m-0 flex items-baseline justify-between text-[15px]"><span className="text-ink-2">Total de la tenue</span><b className="text-xl font-semibold tabular">{eur(total)}</b></p>
              <Button size="lg" disabled={!canSave || already} onClick={saveOutfit}><Plus />{already ? 'Tenue déjà enregistrée' : 'Enregistrer cette tenue'}</Button>
            </div>
          </div>
        )}
      </div>

      {outfits.length > 0 && (
        <div className="mt-14 flex flex-col gap-5">
          <h2 className="m-0 text-2xl font-semibold tracking-[-.02em]">Tenues à ma taille</h2>
          <ul className="m-0 grid list-none grid-cols-2 gap-x-3 gap-y-6 p-0 md:grid-cols-4 lg:grid-cols-5">
            {outfits.map((o) => {
              const its = [[o.topId, o.topSize], [o.bottomId, o.bottomSize]].filter(([id]) => id).map(([id, z]) => [db.items.find((i) => i.id === id), z]);
              return (
                <li key={o.id} className="relative flex flex-col gap-2">
                  <button type="button" onClick={() => wear(o)} aria-label={`Remettre : ${its.map(([i, z]) => `${i?.title || 'article supprimé'} en ${z}`).join(' et ')}`} className="flex aspect-[3/4] w-full cursor-pointer flex-col bg-photo p-3 hover:shadow-[inset_0_0_0_1px_var(--w-ink)]">
                    {its.map(([i, z], k) => <span key={k} className="relative min-h-0 flex-1">{i && photo(i) ? <img src={photo(i)} alt="" referrerPolicy="no-referrer" className="photo-blend absolute inset-0 size-full object-contain p-1" /> : <span className="absolute inset-0 grid place-items-center text-[13px] text-ink-2">{i ? i.title : 'Article supprimé'}</span>}<b className="absolute bottom-0 left-0 bg-page px-2 py-0.5 text-[13px]">{z}</b></span>)}
                  </button>
                  <span className="flex justify-between text-[13px] text-ink-2 tabular"><b className="text-[15px] font-semibold text-ink">{eur0(its.reduce((s, [i]) => s + (i ? bestPrice(i)?.price || 0 : 0), 0))}</b>{new Date(o.at || 0).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span>
                  <Button variant="outline" size="icon" className="absolute right-2 top-2 bg-page" aria-label="Supprimer cette tenue" onClick={() => delOutfit(o)}><X /></Button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {dialog && <GarmentDialog it={db.items.find((i) => i.id === dialog.id) || dialog} open onOpenChange={(o) => !o && setDialog(null)} onSaved={async (s) => { const p = pieceOf(dialog); await reload(); setPick((x) => ({ ...x, [p]: { id: dialog.id, size: s } })); }} initial={pick[pieceOf(dialog)]?.size || undefined} />}
    </>
  );
}
