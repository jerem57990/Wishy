// Fiche article complète, façon page produit : galerie à gauche, infos et sections repliables à droite
import { useEffect, useRef, useState } from 'react';
import * as DM from '@radix-ui/react-dropdown-menu';
import * as D from '@radix-ui/react-dialog';
import { motion } from 'motion/react';
import { ArrowLeft, Camera, Check, ExternalLink, Pencil, PersonStanding, Plus, RefreshCw, RotateCcw, Ruler, Star, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, Select, Textarea } from '@/components/ui/field';
import { Accordion, AccordionItem } from '@/components/ui/accordion';
import { PriceChart } from '@/components/product/PriceChart';
import { BuyForm, Celebration } from '@/components/product/Purchase';
import { ColorsSection, JerseySection, ScentSection } from '@/components/product/Rich';
import api from '@/lib/api';
import { CATS, catOf } from '@/lib/categories';
import { GarmentDialog } from '@/components/fit/GarmentSizes';
import { canFit, fieldsOf, sizesOf } from '@/lib/fit/sizes';
import { Shots } from '@/components/product/Shots';
import { PIECES, SHOPS, cleanQuery, isClothing, photoToDataUrl, pieceOf, updateItem } from '@/lib/item';
import { ago, atTarget, bestPrice, dropOf, eur, sectionIdOf, sectionsOf, userLists } from '@/lib/wishy';
import { isJersey } from '@legacy/jersey.js';
import { cn } from '@/lib/utils';

function Title({ it, reload }) {
  const [v, setV] = useState(it.title);
  const ref = useRef(null);
  useEffect(() => setV(it.title), [it.title]);
  useEffect(() => { const t = ref.current; if (t) { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; } }, [v]);
  const commit = async () => {
    const t = v.replace(/\s+/g, ' ').trim();
    if (!t) return setV(it.title);
    if (t === it.title) return;
    await updateItem(it.id, { title: t, titleEdited: true }); reload(); toast('Article renommé');
  };
  return (
    <label className="group relative block">
      <span className="sr-only">Nom de l'article (modifiable)</span>
      <textarea ref={ref} rows={1} spellCheck={false} value={v} onChange={(e) => setV(e.target.value)} onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } if (e.key === 'Escape') { setV(it.title); setTimeout(() => e.target.blur()); } }}
        className="block w-full resize-none overflow-hidden border-0 bg-transparent p-0 pr-8 text-[28px] font-semibold leading-[1.12] tracking-[-.025em] text-ink outline-none md:text-[34px] focus:shadow-[0_2px_0_var(--w-ink)]" />
      <Pencil aria-hidden="true" className="absolute right-0 top-2 size-5 text-ink-2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-0" strokeWidth={1.6} />
    </label>
  );
}

function PriceBlock({ it, reload }) {
  const best = bestPrice(it);
  const d = dropOf(it);
  const [edit, setEdit] = useState(false);
  const [val, setVal] = useState('');
  const save = async (e) => {
    e?.preventDefault();
    const v = Math.round(+val * 100) / 100;
    setEdit(false);
    if (it.manual) { await updateItem(it.id, { price: val === '' ? null : v }); return reload(); }
    if (it.price == null) { if (v > 0) { await updateItem(it.id, { price: v }); reload(); } return; }
    if (!(v > 0) || v === it.price) return;
    // le prix corrigé remplace le relevé erroné et met le suivi automatique en pause (comme avant)
    await updateItem(it.id, { price: v, priceManual: true, history: [{ d: new Date().toISOString(), p: v }], listPrice: null, lastDrop: null });
    reload(); toast('Prix corrigé');
  };
  const needsInput = it.manual ? false : it.price == null;
  if (edit || needsInput) {
    return (
      <form onSubmit={save} className="flex flex-col gap-2">
        <div className="flex max-w-xs">
          <label className="relative flex-1"><span className="sr-only">{needsInput ? 'Saisir le prix' : 'Prix réel'}</span>
            <Input autoFocus={edit} type="number" inputMode="decimal" step="0.01" min="0" value={val} onChange={(e) => setVal(e.target.value)} placeholder="Prix en €" className="border-r-0 text-lg tabular" />
          </label>
          <Button type="submit">Valider</Button>
        </div>
        <p className="m-0 text-[13px] text-ink-2">{needsInput ? "Le site n'a pas laissé lire le prix. Saisis-le une fois ; Wishy réessaiera à chaque vérification." : it.manual ? 'Article créé à la main : son prix ne change que si tu le modifies.' : "Tape le bon prix. Wishy arrêtera de le relire sur le site pour ne plus l'écraser."}</p>
        {edit && <Button type="button" variant="link" className="self-start px-0" onClick={() => setEdit(false)}>Annuler</Button>}
      </form>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 tabular">
        <b className="text-[28px] font-semibold tracking-[-.01em]">{best ? eur(best.price) : '—'}</b>
        {d && <s className="text-lg text-ink-2">{eur(d.from)}</s>}
        {d && <span className="bg-promo px-2 py-1 text-[13px] font-bold text-promo-ink">−{d.pct} %{d.onSite ? ' sur le site' : ''}</span>}
        {atTarget(it) && <span className="bg-cta px-2 py-1 text-[13px] font-semibold text-cta-ink">Prix cible atteint</span>}
        <Button variant="ghost" size="icon" aria-label="Corriger le prix" title="Corriger le prix" onClick={() => { setVal(it.price ?? ''); setEdit(true); }}><Pencil /></Button>
      </div>
      {best && best.store !== it.store && <p className="m-0 text-[15px] text-ink-2">Le moins cher en ce moment : <b className="font-semibold text-ink">{best.store}</b></p>}
      {it.priceManual && !it.manual && (
        <p className="m-0 flex flex-wrap items-center gap-x-2 text-[15px] text-ink-2">Prix saisi à la main : le suivi automatique est en pause.
          <button className="cursor-pointer font-semibold text-ink underline underline-offset-4" onClick={async () => { await updateItem(it.id, { priceManual: false }); reload(); toast('Suivi du prix réactivé'); }}>Reprendre le suivi</button>
        </p>
      )}
    </div>
  );
}

function Gallery({ it, reload }) {
  const { Icon } = catOf(it);
  const d = dropOf(it);
  const onFile = async (e) => {
    const img = await photoToDataUrl(e.target.files[0]);
    e.target.value = '';
    if (!img) return toast.error('Image illisible');
    const patch = { image: img, imageEdited: true };
    // on garde la photo de la boutique pour pouvoir y revenir
    if (!it.manual && !it.imageOrig && it.image && !String(it.image).startsWith('data:')) patch.imageOrig = it.image;
    await updateItem(it.id, patch); reload(); toast('Photo mise à jour');
  };
  return (
    <div className="flex flex-col gap-3 md:sticky md:top-[100px]">
      <motion.div layoutId={`img-${it.id}`} className="relative aspect-square w-full bg-photo md:aspect-[4/5]">
        {it.image ? <img src={it.image} alt={it.title} referrerPolicy="no-referrer" className="photo-blend absolute inset-0 size-full object-contain p-[10%]" /> : <div className="absolute inset-0 grid place-items-center text-ink-2"><Icon className="size-16" strokeWidth={1.1} /></div>}
        {d && <span className="absolute left-4 top-4 bg-promo px-2 py-1 text-[13px] font-bold text-promo-ink tabular">−{d.pct} %</span>}
      </motion.div>
      <div className="flex flex-wrap gap-2">
        <label className="inline-flex h-11 cursor-pointer items-center gap-2 border border-line-strong px-4 text-[15px] font-medium transition-colors hover:border-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
          <Camera className="size-[18px]" strokeWidth={1.6} />{it.image ? 'Changer la photo' : 'Ajouter une photo'}
          <input type="file" accept="image/*" className="sr-only" onChange={onFile} />
        </label>
        {it.imageOrig && <Button variant="ghost" size="sm" onClick={async () => { await updateItem(it.id, { image: it.imageOrig, imageOrig: null, imageEdited: false }); reload(); toast("Photo d'origine remise"); }}><RotateCcw />Photo d'origine</Button>}
      </div>
      <div className="mt-3 border-t border-line pt-5"><Shots it={it} reload={reload} /></div>
    </div>
  );
}

function Alternatives({ it, reload }) {
  const best = bestPrice(it);
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const alts = [{ store: it.store, price: it.price, url: it.url, main: true }, ...(it.alternatives || []).map((a, i) => ({ ...a, idx: i }))];
  const many = alts.filter((x) => x.price).length > 1;
  const q = cleanQuery(it.title);
  const shops = [...(SHOPS[it.category] || []), ...SHOPS.common].filter((s, i, a) => a.findIndex((x) => x.name === s.name) === i && !it.store?.includes(s.name.toLowerCase().replace(/\s/g, '')));
  const add = async (e) => {
    e.preventDefault();
    if (!/^https?:\/\//.test(url.trim())) return toast.error('Colle un lien complet (https://…)');
    setBusy(true);
    const r = await api.addAlt(it.id, url.trim());
    setBusy(false); setUrl(''); reload();
    r.error ? toast.error(r.error) : toast(`Site suivi : ${eur(r.price)}`);
  };
  return (
    <div className="flex flex-col gap-5">
      <ul className="m-0 list-none divide-y divide-line border-y border-line p-0">
        {alts.map((a) => (
          <li key={a.main ? 'main' : a.idx} className="flex min-h-14 items-center gap-3">
            <button className="flex-1 cursor-pointer truncate text-left text-[15px] hover:underline" onClick={() => a.url && api.open(a.url)}>
              {a.store}{a.main && <span className="text-ink-2"> (lien d'origine)</span>}
            </button>
            {many && best && a.price === best.price && <span className="bg-promo px-2 py-0.5 text-xs font-bold text-promo-ink">Le moins cher</span>}
            <b className="font-semibold tabular">{eur(a.price)}</b>
            {!a.main && <Button variant="ghost" size="icon" aria-label={`Ne plus suivre ${a.store}`} onClick={async () => { await api.removeAlt(it.id, a.idx); reload(); }}><X /></Button>}
          </li>
        ))}
      </ul>
      <form onSubmit={add} className="flex">
        <label className="flex-1"><span className="sr-only">Lien du même article sur un autre site</span><Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Lien du même article ailleurs" className="border-r-0" /></label>
        <Button type="submit" disabled={busy}>{busy ? 'Lecture…' : 'Suivre'}</Button>
      </form>
      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-ink-2">Chercher sur des sites fiables</span>
        <div className="flex flex-wrap gap-2">{shops.map((s) => <Button key={s.name} variant="chip" size="sm" onClick={() => api.open(s.url(q))}>{s.name}</Button>)}</div>
      </div>
    </div>
  );
}

function Settings({ it, reload }) {
  const best = bestPrice(it);
  const set = async (patch) => { await updateItem(it.id, patch); reload(); };
  const piece = pieceOf(it);
  return (
    <div className="grid grid-cols-2 gap-4">
      <Field label="Prix cible (€)" hint="Wishy te prévient quand le prix passe dessous.">
        <Input key={'t' + it.targetPrice} type="number" inputMode="decimal" step="0.01" min="0" defaultValue={it.targetPrice ?? ''} placeholder={`ex. ${best?.price ? Math.round(best.price * 0.8) : 50}`} onBlur={(e) => { const v = e.target.value ? +e.target.value : null; if (v !== (it.targetPrice ?? null)) set({ targetPrice: v }); }} />
      </Field>
      <Field label="Catégorie">
        <Select value={it.category} onChange={(e) => set({ category: e.target.value, categoryEdited: true })}>{Object.entries(CATS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select>
      </Field>
      {it.category === 'vetements' && (
        <>
          <Field label="Type"><Select value={piece || ''} onChange={(e) => set({ piece: e.target.value || null })}><option value="">Autre / accessoire</option>{Object.entries(PIECES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
          <Field label="Taille"><Input key={'s' + it.size} defaultValue={it.size || ''} placeholder="M, 42, W32…" onBlur={(e) => e.target.value !== (it.size || '') && set({ size: e.target.value })} /></Field>
          <Field label="Photo pour la cabine (lien d'image, facultatif)" hint="Idéalement le vêtement seul, sur fond blanc." className="col-span-2">
            <Input key={'y' + it.tryonImage} defaultValue={it.tryonImage || ''} inputMode="url" onBlur={(e) => e.target.value.trim() !== (it.tryonImage || '') && set({ tryonImage: e.target.value.trim() || null })} />
          </Field>
        </>
      )}
      <Field label="Note (visible dans l'export et le partage)" className="col-span-2">
        <Textarea key={'n' + it.notes} defaultValue={it.notes || ''} placeholder="Couleur, coupe, idée cadeau…" onBlur={(e) => e.target.value.trim() !== (it.notes || '') && set({ notes: e.target.value.trim() })} />
      </Field>
      <div className="col-span-2 flex flex-col gap-1.5 text-[13px] text-ink-2">
        <span id="prio-l">Priorité</span>
        <div role="radiogroup" aria-labelledby="prio-l" className="flex">
          {[1, 2, 3].map((n) => (
            <button key={n} role="radio" aria-checked={it.priority === n} aria-label={`Priorité ${n} sur 3`} onClick={() => set({ priority: n === it.priority ? 0 : n })}
              className="grid size-11 cursor-pointer place-items-center text-ink transition-transform active:scale-90">
              <Star className="size-6" strokeWidth={1.5} fill={n <= (it.priority || 0) ? 'var(--color-promo)' : 'none'} />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// Mesures du vêtement par taille, et accès à « Ma coupe »
function FitSection({ it, reload, onFit }) {
  const [open, setOpen] = useState(false);
  const sizes = sizesOf(it), fields = fieldsOf(it).filter((f) => sizes.some((s) => it.fit.sizes[s][f.key] != null));
  const show = (v) => (v == null ? '' : String(v).replace('.', ','));
  return (
    <div className="flex flex-col gap-4">
      {sizes.length ? (
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[15px] tabular">
            <caption className="mb-2 text-left text-[13px] text-ink-2">En cm, vêtement à plat{sizes.some((s) => it.fit.sizes[s].est) ? '. * : estimé' : ''}</caption>
            <thead><tr className="border-y border-line"><th className="h-11 pr-3 text-left text-[13px] font-normal text-ink-2">Taille</th>{sizes.map((s) => <th key={s} className="h-11 px-3 text-right font-semibold">{s}{it.fit.sizes[s].est ? '*' : ''}</th>)}</tr></thead>
            <tbody>{fields.map((f) => <tr key={f.key} className="border-b border-line"><th className="h-11 pr-3 text-left font-normal text-ink-2">{f.label}</th>{sizes.map((s) => <td key={s} className="px-3 text-right">{show(it.fit.sizes[s][f.key])}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : <p className="m-0 text-[15px] text-ink-2">Ajoute les mesures du vêtement pour voir comment chaque taille tombe sur toi.</p>}
      <div className="flex flex-wrap gap-2">
        {sizes.length > 0 && <Button size="sm" onClick={() => onFit(it.id)}><PersonStanding />Voir sur moi</Button>}
        <Button size="sm" variant={sizes.length ? 'outline' : 'default'} onClick={() => setOpen(true)}><Ruler />{sizes.length ? 'Modifier les mesures' : 'Ajouter les mesures'}</Button>
      </div>
      <GarmentDialog it={it} open={open} onOpenChange={setOpen} onSaved={reload} />
    </div>
  );
}

function ManualDetails({ it, reload }) {
  const set = async (patch) => { await updateItem(it.id, patch); reload(); };
  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-2 gap-4">
        <Field label="Boutique / enseigne"><Input key={'b' + it.store} defaultValue={it.store || ''} placeholder="Fnac, Sephora…" onBlur={(e) => e.target.value.trim() !== (it.store || '') && set({ store: e.target.value.trim() || null })} /></Field>
        <Field label="Lien (facultatif)"><Input key={'u' + it.url} defaultValue={it.url || ''} placeholder="https://…" inputMode="url" onBlur={(e) => { const v = e.target.value.trim(); if (v !== (it.url || '')) set({ url: /^https?:\/\//i.test(v) ? v : null }); }} /></Field>
      </div>
      <p className="m-0 text-[13px] text-ink-2">Article créé à la main : son prix n'est pas suivi automatiquement.</p>
    </div>
  );
}

function Lists({ it, db, reload, onGoList }) {
  const lists = userLists(db);
  const mine = lists.filter((l) => l.itemIds.includes(it.id));
  const others = lists.filter((l) => !l.itemIds.includes(it.id) && !l.advent);
  const save = async (next) => { await api.setLists(next); reload(); };
  const addTo = async (L) => { await save((db.lists || []).map((l) => (l.id === L.id ? { ...l, itemIds: [...new Set([...l.itemIds, it.id])] } : l))); toast(`Ajouté à « ${L.name} »`); };
  const setSec = (L, sid) => save((db.lists || []).map((l) => { if (l.id !== L.id) return l; const sectionOf = { ...(l.sectionOf || {}) }; if (sid) sectionOf[it.id] = sid; else delete sectionOf[it.id]; return { ...l, sectionOf }; }));
  const remove = async (L) => { await save((db.lists || []).map((l) => (l.id === L.id ? { ...l, itemIds: l.itemIds.filter((x) => x !== it.id) } : l))); toast(`Retiré de « ${L.name} »`); };
  return (
    <div className="flex flex-col gap-3">
      {mine.length === 0 && <p className="m-0 text-[15px] text-ink-2">Cet article n'est dans aucune liste.</p>}
      {mine.map((L) => (
        <div key={L.id} className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
          <button className="flex-1 cursor-pointer text-left text-[15px] font-semibold hover:underline" onClick={() => onGoList(L.id)}>{L.name}</button>
          {sectionsOf(L).length > 0 && (
            <label className="w-44"><span className="sr-only">Sous-catégorie dans {L.name}</span>
              <Select value={sectionIdOf(L, it.id) || ''} onChange={(e) => setSec(L, e.target.value || null)} className="h-11 text-[15px]">
                <option value="">Sans sous-catégorie</option>{sectionsOf(L).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
            </label>
          )}
          <Button variant="ghost" size="icon" aria-label={`Retirer de ${L.name}`} onClick={() => remove(L)}><X /></Button>
        </div>
      ))}
      {others.length > 0 && (
        <DM.Root>
          <DM.Trigger asChild><Button variant="outline" size="sm" className="self-start"><Plus />Ajouter à une liste</Button></DM.Trigger>
          <DM.Portal>
            <DM.Content align="start" sideOffset={6} className="z-50 min-w-56 border border-line bg-page p-1 text-ink shadow-[0_12px_32px_-8px_rgba(0,0,0,.25)]">
              {others.map((L) => <DM.Item key={L.id} onSelect={() => addTo(L)} className="flex h-11 cursor-pointer items-center px-3 text-[15px] outline-none data-[highlighted]:bg-soft">{L.name}</DM.Item>)}
            </DM.Content>
          </DM.Portal>
        </DM.Root>
      )}
    </div>
  );
}

function ConfirmDelete({ it, onDeleted }) {
  return (
    <D.Root>
      <D.Trigger asChild><Button variant="ghost" className="self-start px-0 text-danger hover:bg-transparent hover:underline"><Trash2 />Retirer de la wishlist</Button></D.Trigger>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-black/45 data-[state=open]:animate-[fade-in_.2s_ease]" />
        <D.Content className="fixed left-1/2 top-1/2 z-50 w-[min(420px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 bg-page p-6 text-ink data-[state=open]:animate-[fade-in_.2s_ease]">
          <D.Title className="m-0 text-xl font-semibold">Retirer cet article ?</D.Title>
          <D.Description className="mb-6 mt-2 text-[15px] text-ink-2">« {it.title} » ne sera plus suivi et disparaîtra de tes listes.</D.Description>
          <div className="flex justify-end gap-2">
            <D.Close asChild><Button variant="ghost">Garder</Button></D.Close>
            <Button className="bg-danger text-white hover:bg-danger/85" onClick={async () => { await api.deleteItem(it.id); onDeleted(); toast('Retiré de la wishlist'); }}>Retirer</Button>
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function Product({ db, id, reload, onBack, onOpen, onGoList, onFit }) {
  const it = db.items.find((i) => i.id === id);
  const [step, setStep] = useState('view');
  const [result, setResult] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  useEffect(() => { setStep('view'); window.scrollTo({ top: 0 }); }, [id]);
  if (!it) return (
    <section className="mx-auto max-w-[1400px] px-4 pb-32 pt-16 md:px-12">
      <p className="text-ink-2">Cet article n'existe plus.</p><Button variant="outline" onClick={onBack}>Retour</Button>
    </section>
  );
  const best = bestPrice(it);
  const c = catOf(it);
  const jersey = isJersey(it), perfume = it.category === 'parfums', clothing = isClothing(it);
  const defaultOpen = ['price', jersey && 'jersey', perfume && 'scent'].filter(Boolean);

  if (step === 'done') return <div className="mx-auto max-w-xl pb-32"><Celebration result={result} onClose={onBack} Title="h1" /></div>;

  return (
    <article className="mx-auto max-w-[1400px] px-4 pb-32 pt-4 md:px-12 md:pb-20 md:pt-8">
      <nav aria-label="Fil d'Ariane" className="mb-4 flex items-center gap-2 text-[15px] text-ink-2 md:mb-8">
        <Button variant="ghost" size="icon" className="-ml-3" aria-label="Retour" onClick={onBack}><ArrowLeft /></Button>
        <button className="cursor-pointer hover:text-ink hover:underline" onClick={onBack}>Wishlist</button><span aria-hidden="true">/</span><span className="text-ink">{c.label}</span>
      </nav>
      <div className="grid gap-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] md:gap-16">
        <Gallery it={it} reload={reload} />
        <div className="flex min-w-0 flex-col gap-6">
          <div className="flex flex-col gap-3">
            <p className="m-0 text-[15px] text-ink-2">{it.store ? `${it.store}, ` : ''}{it.manual ? 'créé à la main' : `vérifié ${ago(it.lastCheck)}`}</p>
            <Title it={it} reload={reload} />
            <PriceBlock it={it} reload={reload} />
          </div>

          {step === 'buy' ? <BuyForm item={it} onCancel={() => setStep('view')} onDone={(r) => { setResult(r); setStep('done'); reload(); }} /> : (
            <div className="flex flex-col gap-3">
              {(best?.url || it.url) && <Button size="lg" onClick={() => api.open(best?.url || it.url)}>Voir sur {best?.store || it.store}<ExternalLink /></Button>}
              {it.status === 'wish'
                ? <Button size="lg" variant="outline" onClick={() => setStep('buy')}>Je l'ai acheté</Button>
                : <p className="m-0 flex items-center gap-2 border border-line px-4 py-3 text-[15px]"><Check className="size-5" />Acheté le {new Date(it.boughtAt).toLocaleDateString('fr-FR')} à {eur(it.boughtPrice)}</p>}
              {!it.manual && !it.priceManual && (
                <Button variant="ghost" size="sm" className="self-start" disabled={refreshing} onClick={async () => { setRefreshing(true); await api.refreshItem(it.id); await reload(); setRefreshing(false); toast('Prix actualisé'); }}>
                  <RefreshCw className={cn(refreshing && 'animate-spin')} />{refreshing ? 'Vérification…' : 'Vérifier le prix maintenant'}
                </Button>
              )}
            </div>
          )}

          <Accordion type="multiple" defaultValue={defaultOpen} key={it.id}>
            {it.manual ? <AccordionItem value="details" title="Détails"><ManualDetails it={it} reload={reload} /></AccordionItem>
              : <AccordionItem value="price" title="Évolution du prix"><PriceChart it={it} /></AccordionItem>}
            {jersey && <AccordionItem value="jersey" title="Flocage et patchs"><JerseySection it={it} reload={reload} /></AccordionItem>}
            {perfume && <AccordionItem value="scent" title="Pyramide olfactive"><ScentSection it={it} db={db} reload={reload} /></AccordionItem>}
            {canFit(it) && <AccordionItem value="fit" title="Mesures et coupe" meta={sizesOf(it).join(', ') || null}><FitSection it={it} reload={reload} onFit={onFit} /></AccordionItem>}
            {clothing && <AccordionItem value="colors" title="Couleurs et combos Pantone"><ColorsSection it={it} db={db} reload={reload} onOpen={onOpen} /></AccordionItem>}
            {!it.manual && <AccordionItem value="alts" title="Le même ailleurs" meta={(it.alternatives || []).length ? `${(it.alternatives || []).length + 1} boutiques` : null}><Alternatives it={it} reload={reload} /></AccordionItem>}
            <AccordionItem value="settings" title="Prix cible, note et priorité"><Settings it={it} reload={reload} /></AccordionItem>
            <AccordionItem value="lists" title="Listes" meta={String(userLists(db).filter((l) => l.itemIds.includes(it.id)).length || '') || null}><Lists it={it} db={db} reload={reload} onGoList={onGoList} /></AccordionItem>
          </Accordion>
          <ConfirmDelete it={it} onDeleted={async () => { await reload(); onBack(); }} />
        </div>
      </div>
    </article>
  );
}
