// Outils des listes : en-tête de liste (partage, export Word, renommer, supprimer, sous-catégories),
// création manuelle, barre de sélection et calendrier de l'Avent. Logique reprise de l'appli actuelle.
import { useState } from 'react';
import * as DM from '@radix-ui/react-dropdown-menu';
import { motion } from 'motion/react';
import { Camera, Check, FileText, Link2, MoreHorizontal, Pencil, Plus, Share2, ShoppingBasket, Trash2, Unlink, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, Select, Textarea } from '@/components/ui/field';
import { Dialog } from '@/components/ui/dialog';
import api from '@/lib/api';
import { CATS, LEGACY_CATS, catOf } from '@/lib/categories';
import { PIECES, photoToDataUrl, pieceOf, updateItem } from '@/lib/item';
import { ShotsEditor } from '@/components/product/Shots';
import { bestPrice, dropOf, eur, eur0, listItems, sectionIdOf, sectionsOf, userLists } from '@/lib/wishy';
import { cn } from '@/lib/utils';

export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
export const adventYear = () => { const n = new Date(); return n.getMonth() === 11 && n.getDate() > 24 ? n.getFullYear() + 1 : n.getFullYear(); };
export const dayIds = (L, d) => { const v = L.advent?.days?.[d]; return v ? [].concat(v) : []; };
export const adventDayOf = (L, id) => { const e = Object.keys(L.advent?.days || {}).find((d) => dayIds(L, d).includes(id)); return e ? +e : null; };
const itemValue = (i) => (i.status === 'bought' ? i.boughtPrice || 0 : bestPrice(i)?.price || 0);
const ADVENT_ORDER = [7, 18, 3, 22, 11, 1, 15, 24, 9, 5, 20, 13, 2, 17, 10, 23, 6, 14, 19, 4, 12, 21, 8, 16];

// ---------- Opérations sur les listes ----------
export function listOps(db, reload) {
  const saveLists = async (lists) => { await api.setLists(lists); await reload(); };
  const map = (id, fn) => saveLists((db.lists || []).map((l) => (l.id === id ? fn(l) : l)));
  return {
    saveLists,
    addToList: async (listId, ids) => { await map(listId, (l) => ({ ...l, itemIds: [...new Set([...l.itemIds, ...ids])] })); toast(`Ajouté à « ${(db.lists || []).find((l) => l.id === listId)?.name} »`); },
    removeFromList: (listId, ids) => map(listId, (l) => ({ ...l, itemIds: l.itemIds.filter((x) => !ids.includes(x)) })),
    setSection: (listId, ids, sid) => map(listId, (l) => { const sectionOf = { ...(l.sectionOf || {}) }; for (const id of ids) { if (sid) sectionOf[id] = sid; else delete sectionOf[id]; } return { ...l, sectionOf }; }),
    addSection: async (listId, name) => { const sec = { id: newId(), name }; await map(listId, (l) => ({ ...l, sections: [...(l.sections || []), sec] })); return sec; },
    renameSection: (listId, sid, name) => map(listId, (l) => ({ ...l, sections: l.sections.map((x) => (x.id === sid ? { ...x, name } : x)) })),
    deleteSection: (listId, sid) => map(listId, (l) => ({ ...l, sections: l.sections.filter((x) => x.id !== sid), sectionOf: Object.fromEntries(Object.entries(l.sectionOf || {}).filter(([, v]) => v !== sid)) })),
    editAdventDay: (listId, day, fn) => map(listId, (l) => {
      const days = { ...(l.advent?.days || {}) };
      const ids = [...new Set(fn(dayIds(l, day)))];
      if (ids.length) days[day] = ids; else delete days[day];
      // la liste contient exactement les articles placés dans les cases
      const all = new Set(Object.keys(days).flatMap((d) => [].concat(days[d])));
      return { ...l, itemIds: [...l.itemIds.filter((x) => all.has(x)), ...[...all].filter((x) => !l.itemIds.includes(x))], advent: { ...(l.advent || { year: adventYear() }), days } };
    }),
  };
}

export async function exportWord(items, title, extra = {}) {
  if (!items.length) return toast.error('Aucun article à exporter');
  toast('Création du document Word…');
  try {
    const { exportWord: ew } = await import('@legacy/export-docx.js');
    const { pieceOf: legacyPiece } = await import('@/lib/item');
    await ew(items, title, { api, CATS: LEGACY_CATS, PIECES, bestPrice, dropOf, pieceOf: legacyPiece, ...extra });
  } catch (e) { console.error(e); toast.error(`Export impossible : ${e.message}`); }
}
export function exportList(db, L) {
  if (L.advent) {
    const dayOf = (it) => adventDayOf(L, it.id);
    return exportWord(listItems(db, L).sort((x, y) => (dayOf(x) || 99) - (dayOf(y) || 99)), L.name, { dayOf });
  }
  if (sectionsOf(L).length) {
    const order = sectionsOf(L).map((x) => x.id);
    const rank = (it) => { const i = order.indexOf(sectionIdOf(L, it.id)); return i < 0 ? 99 : i; };
    return exportWord(listItems(db, L).sort((x, y) => rank(x) - rank(y)), L.name, { groupOf: (it) => sectionsOf(L).find((x) => x.id === sectionIdOf(L, it.id))?.name || '' });
  }
  return exportWord(listItems(db, L), L.name);
}

// ---------- En-tête d'une liste ----------
export function ListHeader({ db, reload, L, items, section, setSection, onManual, ask, onDeleted }) {
  const ops = listOps(db, reload);
  const total = items.filter((i) => i.status === 'wish').reduce((s, i) => s + (bestPrice(i)?.price || 0), 0);
  const secs = sectionsOf(L);
  const share = async () => {
    try {
      const { shareList } = await import('@legacy/share.js');
      await shareList(L, { api, saveLists: ops.saveLists, db: () => db, toast: (t, type) => (type === 'err' ? toast.error(t) : toast(t)) });
    } catch (e) { toast.error(e.message); }
  };
  const unshare = async () => { const { stopSharing } = await import('@legacy/share.js'); await stopSharing(L, { api, saveLists: ops.saveLists, db: () => db, toast: (t) => toast(t) }); };
  const item = 'flex h-11 cursor-pointer items-center gap-3 px-3 text-[15px] outline-none data-[highlighted]:bg-soft';
  return (
    <div className="mt-6 flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 className="m-0 truncate text-[28px] font-semibold tracking-[-.025em] md:text-[34px]">{L.name}</h2>
          <p className="m-0 mt-1 text-[15px] text-ink-2 tabular">{L.advent ? `Calendrier de l'Avent ${L.advent.year}, ` : ''}{items.length} article{items.length > 1 ? 's' : ''}, {eur(total)}{L.shareToken && <span className="ml-2 inline-flex items-center gap-1 bg-soft px-2 py-0.5 text-[13px] text-ink"><Link2 className="size-3.5" />partagée</span>}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={() => onManual()}><Plus />Créer un article</Button>
          <Button size="sm" variant="outline" onClick={share}><Share2 />{L.shareToken ? 'Copier le lien' : 'Partager'}</Button>
          <Button size="sm" variant="outline" onClick={() => exportList(db, L)}><FileText />Word</Button>
          <DM.Root>
            <DM.Trigger asChild><Button size="icon" variant="outline" aria-label="Autres actions sur la liste"><MoreHorizontal /></Button></DM.Trigger>
            <DM.Portal>
              <DM.Content align="end" sideOffset={6} className="z-50 min-w-56 border border-line bg-page p-1 text-ink shadow-[0_12px_32px_-8px_rgba(0,0,0,.25)]">
                <DM.Item className={item} onSelect={() => ask({ title: 'Renommer la liste', label: 'Nouveau nom', value: L.name, ok: 'Renommer', maxLength: 60, onOk: (name) => ops.saveLists(db.lists.map((l) => (l.id === L.id ? { ...l, name } : l))) })}><Pencil className="size-4" />Renommer</DM.Item>
                {L.shareToken && <DM.Item className={item} onSelect={unshare}><Unlink className="size-4" />Ne plus partager</DM.Item>}
                <DM.Item className={cn(item, 'text-danger')} onSelect={() => ask({ title: `Supprimer « ${L.name} » ?`, description: 'Les articles restent dans ta wishlist.', label: 'Tape SUPPRIMER pour confirmer', confirmWord: 'SUPPRIMER', ok: 'Supprimer', danger: true, onOk: async () => { await ops.saveLists(db.lists.filter((l) => l.id !== L.id)); onDeleted(); toast('Liste supprimée'); } })}><Trash2 className="size-4" />Supprimer la liste</DM.Item>
              </DM.Content>
            </DM.Portal>
          </DM.Root>
        </div>
      </div>
      {!L.advent && (
        <div role="group" aria-label="Sous-catégories" className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:flex-wrap md:px-0">
          {[{ id: null, name: 'Toutes', n: listItems(db, L).length }, ...secs.map((x) => ({ ...x, n: listItems(db, L).filter((i) => sectionIdOf(L, i.id) === x.id).length }))].map((x) => (
            <Button key={x.id || 'all'} data-drop-sec={x.id ?? undefined} variant="chip" size="sm" aria-pressed={section === x.id} onClick={() => setSection(x.id)} className="shrink-0">{x.name}<span className="font-normal opacity-60 tabular">{x.n}</span></Button>
          ))}
          {section && (
            <DM.Root>
              <DM.Trigger asChild><Button variant="chip" size="icon" aria-label="Renommer ou supprimer la sous-catégorie" className="shrink-0"><MoreHorizontal /></Button></DM.Trigger>
              <DM.Portal>
                <DM.Content align="start" sideOffset={6} className="z-50 min-w-56 border border-line bg-page p-1 text-ink shadow-[0_12px_32px_-8px_rgba(0,0,0,.25)]">
                  <DM.Item className={item} onSelect={() => ask({ title: 'Renommer la sous-catégorie', label: 'Nouveau nom', value: secs.find((x) => x.id === section)?.name, ok: 'Renommer', onOk: (n) => ops.renameSection(L.id, section, n) })}><Pencil className="size-4" />Renommer</DM.Item>
                  <DM.Item className={cn(item, 'text-danger')} onSelect={async () => { await ops.deleteSection(L.id, section); setSection(null); toast('Sous-catégorie supprimée, ses articles restent dans la liste'); }}><Trash2 className="size-4" />Supprimer</DM.Item>
                </DM.Content>
              </DM.Portal>
            </DM.Root>
          )}
          <Button variant="ghost" size="sm" className="shrink-0" onClick={() => ask({ title: 'Nouvelle sous-catégorie', label: `Dans « ${L.name} » (ex. Maman, Déco, Pour moi)`, ok: 'Ajouter', onOk: async (n) => { const sec = await ops.addSection(L.id, n); setSection(sec.id); } })}><Plus />Sous-catégorie</Button>
        </div>
      )}
    </div>
  );
}

// ---------- Création à la main (carte cadeau, objet sans lien…) ----------
export function ManualDialog({ ctx, db, reload, onClose, onCreated }) {
  const [f, setF] = useState({ title: '', price: '', category: 'cadeaux', store: '', url: '', notes: '' });
  const [photo, setPhoto] = useState(null);
  const [shots, setShots] = useState([]);
  const [busy, setBusy] = useState(false);
  if (!ctx) return null;
  const L = ctx.listId ? (db.lists || []).find((l) => l.id === ctx.listId) : null;
  const ops = listOps(db, reload);
  const submit = async (e) => {
    e.preventDefault();
    if (!f.title.trim()) return;
    setBusy(true);
    const r = await api.addItem('', { manual: true, title: f.title.trim(), category: f.category, price: f.price === '' ? null : +f.price, store: f.store.trim(), url: f.url.trim(), notes: f.notes, image: photo });
    setBusy(false);
    if (!r.ok) return toast.error(r.error || 'Création impossible');
    const id = r.item.id;
    if (shots.length) await updateItem(id, { shots });
    if (L && ctx.day) await ops.editAdventDay(L.id, ctx.day, (ids) => [...ids, id]);
    else if (L) { await api.setLists((db.lists || []).map((l) => (l.id === L.id ? { ...l, itemIds: [...new Set([...l.itemIds, id])], sectionOf: ctx.section ? { ...(l.sectionOf || {}), [id]: ctx.section } : l.sectionOf } : l))); }
    await reload();
    toast(L ? `Créé et ajouté à « ${L.name} »` : 'Article créé');
    onCreated?.(id);
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title="Créer un article" description={L && ctx.day ? `Case du ${ctx.day} décembre de « ${L.name} ».` : L ? `Il sera ajouté à la liste « ${L.name} ».` : 'Carte cadeau, expérience, objet sans boutique en ligne…'}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Nom"><Input autoFocus required maxLength={140} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Carte cadeau Fnac" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Prix ou montant (€)"><Input type="number" inputMode="decimal" step="0.01" min="0" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} placeholder="50" /></Field>
          <Field label="Catégorie"><Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{Object.entries(CATS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></Field>
        </div>
        <Field label="Boutique / enseigne (facultatif)"><Input maxLength={60} value={f.store} onChange={(e) => setF({ ...f, store: e.target.value })} placeholder="Fnac" /></Field>
        <Field label="Lien (facultatif)"><Input type="url" inputMode="url" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://…" /></Field>
        <Field label="Note (facultatif)"><Textarea className="min-h-16" maxLength={200} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} placeholder="Montant libre, à offrir pour Noël…" /></Field>
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold">Photo de l'article</span>
          <div className="flex items-center gap-3">
            <label className="relative grid size-24 shrink-0 cursor-pointer place-items-center border border-dashed border-line-strong bg-soft text-ink-2 hover:border-ink hover:text-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
              {photo ? <img src={photo} alt="Aperçu de la photo" className="absolute inset-0 size-full object-cover" /> : <Camera className="size-6" strokeWidth={1.4} />}
              <span className="sr-only">{photo ? 'Changer la photo' : 'Ajouter une photo'}</span>
              <input type="file" accept="image/*" className="sr-only" onChange={async (e) => { setPhoto(await photoToDataUrl(e.target.files[0])); e.target.value = ''; }} />
            </label>
            <p className="m-0 text-[13px] text-ink-2">{photo ? <>Touche la photo pour la changer. <button type="button" className="cursor-pointer font-semibold text-ink underline underline-offset-4" onClick={() => setPhoto(null)}>Retirer</button></> : 'Touche le cadre pour choisir une photo dans ta galerie.'}</p>
          </div>
        </div>
        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-semibold">Captures pour les acheteurs (facultatif)</span>
          <span className="-mt-1 text-[13px] text-ink-2">Visibles sur tes listes partagées : la bonne taille, la couleur ou le modèle exact.</span>
          <ShotsEditor shots={shots} size="sm" onAdd={(add) => setShots((s) => [...s, ...add])} onRemove={(id) => setShots((s) => s.filter((x) => x.id !== id))} />
        </div>
        <div className="mt-2 flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Annuler</Button><Button type="submit" disabled={busy || !f.title.trim()}>{busy ? 'Création…' : 'Créer'}</Button></div>
      </form>
    </Dialog>
  );
}

// ---------- Barre de sélection multiple ----------
export function SelectionBar({ db, reload, L, sel, setSel, visible, onDone, ask }) {
  const ops = listOps(db, reload);
  const ids = [...sel], n = ids.length;
  const all = visible.length && visible.every((id) => sel.has(id));
  const item = 'flex h-11 cursor-pointer items-center gap-3 px-3 text-[15px] outline-none data-[highlighted]:bg-soft';
  const menu = (label, entries) => (
    <DM.Root>
      <DM.Trigger asChild><Button size="sm" variant="outline" disabled={!n} className="border-cta-ink/30 bg-transparent text-cta-ink hover:bg-cta-ink/10">{label}</Button></DM.Trigger>
      <DM.Portal><DM.Content side="top" align="center" sideOffset={8} className="z-50 min-w-56 border border-line bg-page p-1 text-ink shadow-[0_12px_32px_-8px_rgba(0,0,0,.25)]">{entries}</DM.Content></DM.Portal>
    </DM.Root>
  );
  return (
    <motion.div initial={{ y: 24, opacity: 0 }} animate={{ y: 0, opacity: 1 }} role="toolbar" aria-label="Actions sur la sélection"
      className="fixed inset-x-3 bottom-[calc(76px+env(safe-area-inset-bottom))] z-30 mx-auto flex max-w-[860px] flex-wrap items-center gap-2 bg-cta p-3 text-cta-ink shadow-[0_16px_40px_-12px_rgba(0,0,0,.45)] md:bottom-6">
      <b className="px-2 text-[15px] font-semibold tabular">{n} sélectionné{n > 1 ? 's' : ''}</b>
      <Button size="sm" variant="ghost" className="text-cta-ink hover:bg-cta-ink/10" onClick={() => setSel(new Set(all ? [] : visible))}>{all ? 'Aucun' : 'Tout'}</Button>
      <span className="flex-1" />
      {menu('Ajouter à une liste', [
        ...userLists(db).filter((l) => !l.advent).map((l) => <DM.Item key={l.id} className={item} onSelect={() => ops.addToList(l.id, ids)}>{l.name}</DM.Item>),
        <DM.Item key="new" className={item} onSelect={() => ask({ title: 'Nouvelle liste', label: 'Nom de la liste', ok: 'Créer', maxLength: 60, onOk: async (name) => { await ops.saveLists([...(db.lists || []), { id: newId(), name, itemIds: ids, createdAt: new Date().toISOString(), shareToken: null, sections: [], sectionOf: {} }]); toast(`Liste « ${name} » créée`); } })}><Plus className="size-4" />Nouvelle liste…</DM.Item>,
      ])}
      {L && !L.advent && sectionsOf(L).length > 0 && menu('Sous-catégorie', [
        ...sectionsOf(L).map((x) => <DM.Item key={x.id} className={item} onSelect={async () => { await ops.setSection(L.id, ids, x.id); toast('Articles rangés'); onDone(); }}>{x.name}</DM.Item>),
        <DM.Item key="none" className={item} onSelect={async () => { await ops.setSection(L.id, ids, null); onDone(); }}>Sans sous-catégorie</DM.Item>,
      ])}
      {L && <Button size="sm" variant="outline" disabled={!n} className="border-cta-ink/30 bg-transparent text-cta-ink hover:bg-cta-ink/10" onClick={async () => { await ops.removeFromList(L.id, ids); toast('Retiré de la liste'); onDone(); }}>Retirer de la liste</Button>}
      <Button size="sm" disabled={!n} className="bg-promo text-promo-ink hover:bg-promo/85" onClick={() => exportWord(db.items.filter((i) => sel.has(i.id)), L ? L.name : 'Ma wishlist')}><FileText />Word</Button>
      <Button size="icon" variant="ghost" aria-label="Terminer la sélection" className="text-cta-ink hover:bg-cta-ink/10" onClick={onDone}><X /></Button>
    </motion.div>
  );
}

// ---------- Calendrier de l'Avent ----------
function Thumb({ it, className }) {
  const { Icon } = catOf(it);
  return <span className={cn('relative grid shrink-0 place-items-center bg-photo text-ink-2', className)}>{it.image ? <img src={it.image} alt="" referrerPolicy="no-referrer" loading="lazy" className="photo-blend absolute inset-0 size-full object-contain p-1.5" /> : <Icon className="size-5" strokeWidth={1.4} />}</span>;
}

function DayPicker({ db, reload, L, day, onClose, onManual }) {
  const [q, setQ] = useState('');
  const ops = listOps(db, reload);
  const used = new Map(Object.keys(L.advent.days || {}).flatMap((d) => dayIds(L, d).map((id) => [id, +d])));
  const here = new Set(dayIds(L, day));
  const list = db.items.filter((i) => i.status === 'wish' || used.has(i.id)).filter((i) => !q || `${i.title} ${i.store || ''}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => (here.has(b.id) - here.has(a.id)) || (used.has(a.id) - used.has(b.id)) || (b.addedAt || '').localeCompare(a.addedAt || ''));
  const sum = [...here].map((id) => db.items.find((i) => i.id === id)).filter(Boolean).reduce((s, i) => s + itemValue(i), 0);
  const toggle = async (id) => {
    if (here.has(id)) await ops.editAdventDay(L.id, day, (ids) => ids.filter((x) => x !== id));
    else {
      // un même cadeau n'est que dans une case : on le retire de l'ancienne
      const prev = adventDayOf(L, id);
      if (prev && prev !== day) await ops.editAdventDay(L.id, prev, (ids) => ids.filter((x) => x !== id));
      await ops.editAdventDay(L.id, day, (ids) => [...ids, id]);
    }
    navigator.vibrate?.(8);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={`${day} décembre`} description={here.size ? `${here.size} article${here.size > 1 ? 's' : ''}, ${eur(sum)}. Touche plusieurs articles pour faire un panier garni.` : 'Touche un ou plusieurs articles : à plusieurs, la case devient un panier garni.'}>
      <div className="flex flex-col gap-3">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher" aria-label="Rechercher un article" />
        <ul className="m-0 max-h-[46dvh] list-none overflow-y-auto border border-line p-0">
          {list.map((i) => (
            <li key={i.id}><button type="button" aria-pressed={here.has(i.id)} onClick={() => toggle(i.id)} className={cn('flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left hover:bg-soft', here.has(i.id) && 'bg-soft')}>
              <Thumb it={i} className="size-11" />
              <span className="min-w-0 flex-1"><span className="block truncate text-[15px]">{i.title}</span><span className="block text-[13px] text-ink-2 tabular">{eur(bestPrice(i)?.price)}{used.has(i.id) && !here.has(i.id) ? `, déjà le ${used.get(i.id)} déc.` : ''}</span></span>
              <span className={cn('grid size-7 place-items-center border-2', here.has(i.id) ? 'border-promo bg-promo text-promo-ink' : 'border-line-strong')}>{here.has(i.id) ? <Check className="size-4" strokeWidth={3} /> : <Plus className="size-4" />}</span>
            </button></li>
          ))}
          {!list.length && <li className="p-3 text-[15px] text-ink-2">Aucun article. Crée-en un avec le bouton ci-dessous.</li>}
        </ul>
        <div className="flex justify-between gap-2"><Button variant="outline" onClick={() => { onClose(); onManual(day); }}><Plus />Créer un article</Button><Button onClick={onClose}>Terminé</Button></div>
      </div>
    </Dialog>
  );
}

export function AdventCalendar({ db, reload, L, onOpen, onManual, onBuy }) {
  const [pick, setPick] = useState(null);
  const ops = listOps(db, reload);
  const days = L.advent.days || {};
  const now = new Date(), today = now.getFullYear() === L.advent.year && now.getMonth() === 11 ? now.getDate() : 0;
  const its = Object.fromEntries(Object.keys(days).map((d) => [d, dayIds(L, d).map((id) => db.items.find((i) => i.id === id)).filter(Boolean)]).filter(([, a]) => a.length));
  const all = Object.values(its).flat();
  const filled = Object.keys(its).length, bought = Object.values(its).filter((a) => a.every((i) => i.status === 'bought')).length;
  const total = all.reduce((s, i) => s + itemValue(i), 0);
  const spent = all.filter((i) => i.status === 'bought').reduce((s, i) => s + (i.boughtPrice || 0), 0);
  const item = 'flex min-h-11 cursor-pointer items-center gap-3 px-3 text-[15px] outline-none data-[highlighted]:bg-soft';
  return (
    <div className="mt-6 flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <dl className="m-0 flex flex-wrap gap-x-10 gap-y-3 tabular">
          {[['Cases remplies', `${filled}/24`], ['Achetées', `${bought}/24`], ['Au total', eur0(Math.round(total)) + (spent ? `, dont ${eur0(Math.round(spent))} payés` : '')]].map(([k, v]) => <div key={k}><dt className="text-[13px] text-ink-2">{k}</dt><dd className="m-0 text-xl font-semibold">{v}</dd></div>)}
        </dl>
        <div className="flex h-1.5 bg-line"><span className="bg-promo transition-[width] duration-500" style={{ width: (bought / 24) * 100 + '%' }} /><span className="bg-ink transition-[width] duration-500" style={{ width: ((filled - bought) / 24) * 100 + '%' }} /></div>
      </div>
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
        {ADVENT_ORDER.map((d, i) => {
          const arr = its[d] || [], it = arr[0];
          const done = arr.length && arr.every((x) => x.status === 'bought');
          const sum = arr.reduce((s, x) => s + itemValue(x), 0);
          const label = `${d} décembre${it ? ` : ${arr.map((x) => x.title).join(', ')}` : ' : case vide'}`;
          const face = (
            <motion.button initial={{ opacity: 0, rotateX: -30 }} animate={{ opacity: 1, rotateX: 0 }} transition={{ delay: i * 0.015, duration: 0.3 }} aria-label={label}
              onClick={it ? undefined : () => setPick(d)}
              className={cn('relative flex aspect-[4/5] w-full cursor-pointer flex-col overflow-hidden border p-2 text-left transition-colors', it ? 'border-line bg-page hover:border-ink' : 'border-dashed border-line-strong bg-soft hover:border-ink', d === today && 'shadow-[inset_0_0_0_2px_var(--color-promo)]', d < today && !it && 'opacity-60')}>
              <span className={cn('relative z-10 self-start px-1.5 text-lg font-semibold leading-tight tabular', done ? 'bg-promo text-promo-ink' : 'bg-page')}>{d}</span>
              {!it ? <Plus className="m-auto size-6 text-ink-2" strokeWidth={1.4} />
                : arr.length === 1 ? <>{it.image && <img src={it.image} alt="" className="photo-blend absolute inset-0 size-full object-contain p-[18%]" />}<span className="relative z-10 mt-auto line-clamp-2 bg-page/90 text-[12px] leading-tight">{it.title}</span><span className="relative z-10 bg-page/90 text-[12px] font-semibold tabular">{done ? 'Acheté' : eur(bestPrice(it)?.price)}</span></>
                : <><span className="m-auto grid grid-cols-2 gap-1">{arr.slice(0, 4).map((x) => <Thumb key={x.id} it={x} className="size-9" />)}</span><span className="relative z-10 flex items-center gap-1 text-[12px]"><ShoppingBasket className="size-3.5" />Panier de {arr.length}</span><span className="relative z-10 text-[12px] font-semibold tabular">{done ? 'Acheté, ' : ''}{eur(sum)}</span></>}
            </motion.button>
          );
          if (!it) return <div key={d}>{face}</div>;
          return (
            <DM.Root key={d}>
              <DM.Trigger asChild>{face}</DM.Trigger>
              <DM.Portal>
                <DM.Content sideOffset={6} className="z-50 w-[300px] border border-line bg-page p-1 text-ink shadow-[0_12px_32px_-8px_rgba(0,0,0,.25)]">
                  <DM.Label className="px-3 py-2 text-[13px] text-ink-2 tabular">{d} décembre{arr.length > 1 ? `, panier de ${arr.length}` : ''}, {eur(sum)}</DM.Label>
                  {arr.map((x) => (
                    <div key={x.id} className="flex items-center">
                      <DM.Item className={cn(item, 'min-w-0 flex-1')} onSelect={() => onOpen(x.id)}><Thumb it={x} className="size-9" /><span className="min-w-0 flex-1"><span className="block truncate">{x.title}</span><span className="block text-[13px] text-ink-2">{x.status === 'bought' ? 'Acheté' : eur(bestPrice(x)?.price)}</span></span></DM.Item>
                      {x.status === 'wish' && <DM.Item className="grid size-11 cursor-pointer place-items-center outline-none data-[highlighted]:bg-soft" aria-label="Marquer comme acheté" onSelect={() => onBuy(x.id)}><Check className="size-4" /></DM.Item>}
                      <DM.Item className="grid size-11 cursor-pointer place-items-center outline-none data-[highlighted]:bg-soft" aria-label="Retirer de la case" onSelect={() => ops.editAdventDay(L.id, d, (ids) => ids.filter((y) => y !== x.id))}><X className="size-4" /></DM.Item>
                    </div>
                  ))}
                  <DM.Separator className="my-1 h-px bg-line" />
                  <DM.Item className={item} onSelect={() => setPick(d)}><Plus className="size-4" />Ajouter un article à cette case</DM.Item>
                  <DM.Item className={cn(item, 'text-danger')} onSelect={() => ops.editAdventDay(L.id, d, () => [])}><Trash2 className="size-4" />Vider la case</DM.Item>
                </DM.Content>
              </DM.Portal>
            </DM.Root>
          );
        })}
      </div>
      <p className="m-0 max-w-[70ch] text-[13px] text-ink-2">Touche une case pour y mettre un cadeau, ou plusieurs pour faire un panier garni (le prix du jour s'additionne). Si tu partages ce calendrier, chaque case ne se dévoile qu'à sa date, et les prix restent cachés.</p>
      {pick && <DayPicker db={db} reload={reload} L={L} day={pick} onClose={() => setPick(null)} onManual={(day) => onManual(day)} />}
    </div>
  );
}
