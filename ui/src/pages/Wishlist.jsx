// Écran principal : vitrine 3D, ajout par lien, listes, filtres et grille d'articles
import { forwardRef, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup } from 'motion/react';
import * as DM from '@radix-ui/react-dropdown-menu';
import * as D from '@radix-ui/react-dialog';
import { ArrowDownUp, Check, Link2, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ProductCard, CardSkeleton } from '@/components/ProductCard';
import { Showcase3D } from '@/components/Showcase3D';
import api from '@/lib/api';
import { CATS } from '@/lib/categories';
import { SORTS, bestPrice, dropOf, eur, eur0, listItems, sectionIdOf, sectionsOf, totalSaved, userLists, wishItems } from '@/lib/wishy';
import { cn } from '@/lib/utils';

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const parseSections = (txt) => [...new Set(String(txt || '').split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean))].slice(0, 20).map((name) => ({ id: newId(), name }));

export const AddForm = forwardRef(function AddForm({ onAdded, onPending }, ref) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    const u = url.trim();
    if (!/^https?:\/\/\S+\.\S+/.test(u)) { setError('Colle un lien complet, qui commence par https://'); ref?.current?.focus(); return; }
    setBusy(true); setError(''); onPending(1);
    const r = await api.addItem(u);
    setBusy(false); onPending(-1);
    if (!r.ok) { setError(r.error || "Impossible de lire cette page. Vérifie le lien ou crée l'article à la main."); return; }
    setUrl('');
    toast('Ajouté. Wishy suit son prix pour toi.');
    onAdded(r.item?.id);
  };
  return (
    <form onSubmit={submit} noValidate className="flex w-full max-w-[540px] flex-col gap-2">
      <div className="flex">
        <label className="relative flex-1">
          <span className="sr-only">Lien de l'article</span>
          <Link2 aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-ink-2" />
          <Input ref={ref} type="url" inputMode="url" value={url} aria-invalid={!!error} aria-describedby={error ? 'add-err' : undefined}
            onChange={(e) => { setUrl(e.target.value); setError(''); }} placeholder="Colle un lien"
            className="h-14 border-ink border-r-0 pl-11" />
        </label>
        <Button type="submit" size="lg" disabled={busy} className="min-w-[132px]">{busy ? 'Lecture…' : 'Suivre le prix'}</Button>
      </div>
      {error && <p id="add-err" role="alert" className="m-0 text-sm text-danger">{error}</p>}
    </form>
  );
});

function SortMenu({ sort, onSort }) {
  return (
    <DM.Root>
      <DM.Trigger asChild>
        <Button variant="ghost" size="sm" aria-label={`Trier : ${SORTS[sort].label}`} className="shrink-0 px-3 font-medium md:px-2"><ArrowDownUp /><span className="hidden md:inline">{SORTS[sort].label}</span></Button>
      </DM.Trigger>
      <DM.Portal>
        <DM.Content align="end" sideOffset={6} className="z-50 min-w-52 border border-line bg-page p-1 text-ink shadow-[0_12px_32px_-8px_rgba(0,0,0,.25)] data-[state=open]:animate-[fade-in_.15s_ease]">
          {Object.entries(SORTS).map(([k, s]) => (
            <DM.Item key={k} onSelect={() => onSort(k)} className="flex h-11 cursor-pointer items-center justify-between gap-6 px-3 text-[15px] outline-none data-[highlighted]:bg-soft">
              {s.label}{sort === k && <Check className="size-4" />}
            </DM.Item>
          ))}
        </DM.Content>
      </DM.Portal>
    </DM.Root>
  );
}

function NewListDialog({ open, onOpenChange, onCreate }) {
  const [name, setName] = useState('');
  const [secs, setSecs] = useState('');
  return (
    <D.Root open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) { setName(''); setSecs(''); } }}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-black/45 data-[state=open]:animate-[fade-in_.2s_ease]" />
        <D.Content className="fixed left-1/2 top-1/2 z-50 w-[min(440px,calc(100vw-32px))] -translate-x-1/2 -translate-y-1/2 bg-page p-6 text-ink data-[state=open]:animate-[fade-in_.2s_ease]">
          <D.Title className="m-0 text-2xl font-semibold tracking-[-.02em]">Nouvelle liste</D.Title>
          <D.Description className="mb-5 mt-1 text-sm text-ink-2">Une liste pour une occasion ou une personne : Noël, anniversaire de Léa…</D.Description>
          <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) { onCreate(name.trim(), parseSections(secs)); onOpenChange(false); setName(''); setSecs(''); } }} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1.5 text-[13px] text-ink-2">Nom de la liste<Input autoFocus required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder="Noël" /></label>
            <label className="flex flex-col gap-1.5 text-[13px] text-ink-2">Sous-catégories (facultatif)<Input maxLength={300} value={secs} onChange={(e) => setSecs(e.target.value)} placeholder="Maman, Papa, Frère" /><span>Sépare-les par des virgules.</span></label>
            <div className="mt-2 flex justify-end gap-2"><D.Close asChild><Button type="button" variant="ghost">Annuler</Button></D.Close><Button type="submit" disabled={!name.trim()}>Créer la liste</Button></div>
          </form>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

export function Wishlist({ db, reload, query, addRef, onOpen }) {
  const [listId, setListId] = useState(null);
  const [section, setSection] = useState(null);
  const [cat, setCat] = useState('all');
  const [sort, setSort] = useState('recent');
  const [pending, setPending] = useState(0);
  const [newList, setNewList] = useState(false);

  const lists = userLists(db);
  const L = lists.find((l) => l.id === listId) || null;
  const secs = sectionsOf(L);
  const wish = wishItems(db);

  const showcase = useMemo(() => [...wish].filter((i) => i.image).sort((a, b) => (dropOf(b)?.pct || 0) - (dropOf(a)?.pct || 0) || (b.priority || 0) - (a.priority || 0)).slice(0, 5), [db]);

  const base = L ? listItems(db, L) : wish;
  const counts = base.reduce((m, i) => ((m[i.category] = (m[i.category] || 0) + 1), m), {});
  const activeCat = cat !== 'all' && !counts[cat] ? 'all' : cat;
  let items = base;
  if (L && section) items = items.filter((i) => sectionIdOf(L, i.id) === section);
  if (activeCat !== 'all') items = items.filter((i) => i.category === activeCat);
  if (query) { const q = query.toLowerCase(); items = items.filter((i) => `${i.title} ${i.store} ${i.brand || ''}`.toLowerCase().includes(q)); }
  items = [...items].sort(SORTS[sort].fn);

  const groups = L && secs.length && !section
    ? [...secs.map((x) => [x, items.filter((i) => sectionIdOf(L, i.id) === x.id)]), [{ id: '', name: 'Sans sous-catégorie' }, items.filter((i) => !sectionIdOf(L, i.id))]].filter(([, a]) => a.length)
    : [[null, items]];

  const total = wish.reduce((s, i) => s + (bestPrice(i)?.price || 0), 0);
  const saved = Math.round(totalSaved(db));

  const createList = async (name, sections) => {
    const nl = { id: newId(), name, itemIds: [], createdAt: new Date().toISOString(), shareToken: null, sections, sectionOf: {} };
    await api.setLists([...(db.lists || []), nl]);
    await reload();
    setListId(nl.id); setSection(null);
    toast(`Liste « ${name} » créée`);
  };

  return (
    <div className="pb-28 md:pb-16">
      {/* Vitrine */}
      <section className="mx-auto max-w-[1400px] md:px-12 md:pt-6">
        <div className="flex flex-col items-stretch gap-8 bg-soft px-4 py-8 md:min-h-[460px] md:flex-row md:items-center md:gap-12 md:px-16 md:py-14">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <p className="m-0 text-[15px] text-ink-2 tabular">Ta wishlist, {wish.length} envie{wish.length > 1 ? 's' : ''} pour {eur0(Math.round(total * 100) / 100)}</p>
            <h1 className="m-0 max-w-[12ch] text-[38px] font-semibold leading-[1.02] tracking-[-.035em] md:text-[60px]">Tout ce que tu veux, au meilleur prix.</h1>
            <p className="m-0 max-w-[44ch] text-base leading-relaxed text-ink-2 md:text-[17px]">
              {saved > 0 ? <>Wishy a déjà repéré <b className="font-semibold text-ink tabular">{eur0(saved)}</b> de baisses. Colle un lien pour suivre un nouvel article.</> : 'Colle un lien : Wishy suit le prix et te prévient dès qu\u2019il baisse.'}
            </p>
            <div className="mt-2"><AddForm ref={addRef} onPending={(k) => setPending((p) => p + k)} onAdded={async (id) => { await reload(); setListId(null); setCat('all'); }} /></div>
          </div>
          <Showcase3D items={showcase} onOpen={onOpen} />
        </div>
      </section>

      {/* Listes */}
      <section className="mx-auto max-w-[1400px] px-4 pt-10 md:px-12 md:pt-16">
        <div role="tablist" aria-label="Listes" className="no-scrollbar -mx-4 flex gap-6 overflow-x-auto border-b border-line px-4 md:mx-0 md:px-0">
          {[{ id: null, name: 'Toute la wishlist', n: wish.length }, ...lists.map((l) => ({ id: l.id, name: l.name, n: listItems(db, l).length }))].map((t) => (
            <button key={t.id || 'all'} role="tab" aria-selected={listId === t.id} onClick={() => { setListId(t.id); setSection(null); }}
              className={cn('relative h-12 shrink-0 cursor-pointer whitespace-nowrap text-[15px] transition-colors md:text-base', listId === t.id ? 'font-semibold text-ink' : 'text-ink-2 hover:text-ink')}>
              {t.name} <span className="text-ink-2 tabular">{t.n}</span>
              {listId === t.id && <span className="absolute inset-x-0 -bottom-px h-0.5 bg-ink" />}
            </button>
          ))}
          <button onClick={() => setNewList(true)} className="flex h-12 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap text-[15px] font-semibold"><Plus className="size-4" />Nouvelle liste</button>
        </div>

        {secs.length > 0 && (
          <div role="group" aria-label="Sous-catégories" className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 md:mx-0 md:px-0">
            {[{ id: null, name: 'Toutes' }, ...secs].map((x) => (
              <Button key={x.id || 'all'} variant="chip" size="sm" aria-pressed={section === x.id} onClick={() => setSection(x.id)} className="shrink-0">{x.name}</Button>
            ))}
          </div>
        )}

        {/* Filtres */}
        <div className="mt-4 flex items-center gap-3 border-b border-line pb-4 md:mt-6 md:pb-6">
          <div role="group" aria-label="Catégories" className="no-scrollbar -ml-4 flex flex-1 gap-2 overflow-x-auto pl-4 md:ml-0 md:pl-0">
            {[['all', 'Tout', base.length], ...Object.entries(CATS).filter(([k]) => counts[k]).map(([k, c]) => [k, c.label, counts[k]])].map(([k, label, n]) => {
              const Icon = CATS[k]?.Icon;
              return (
                <Button key={k} variant="chip" size="sm" aria-pressed={activeCat === k} onClick={() => setCat(k)} className="shrink-0">
                  {Icon && <Icon strokeWidth={1.6} />}{label}<span className="text-current/60 tabular font-normal opacity-70">{n}</span>
                </Button>
              );
            })}
          </div>
          <SortMenu sort={sort} onSort={setSort} />
        </div>

        {/* Grille */}
        {base.length === 0 && !pending ? (
          <div className="mt-8 flex flex-col items-start gap-5 bg-soft px-6 py-10 md:flex-row md:items-center md:justify-between md:px-10">
            <div>
              <h2 className="m-0 text-2xl font-semibold tracking-[-.02em]">{L ? 'Cette liste est encore vide' : 'Ta vitrine est encore vide'}</h2>
              <p className="m-0 mt-2 max-w-[52ch] text-base text-ink-2">{L ? "Ouvre un article de ta wishlist et ajoute-le à cette liste." : "Colle le lien d'un article vu sur Zalando, Amazon ou la Fnac. Wishy suit son prix et te prévient quand il baisse."}</p>
            </div>
            {!L && <Button onClick={() => addRef.current?.focus()}>Coller un lien</Button>}
          </div>
        ) : items.length === 0 && !pending ? (
          <p className="mt-10 text-base text-ink-2">Aucun article ne correspond. <button className="cursor-pointer font-semibold text-ink underline underline-offset-4" onClick={() => { setCat('all'); setSection(null); }}>Tout afficher</button></p>
        ) : (
          <LayoutGroup>
            {groups.map(([g, arr], gi) => (
              <div key={g?.id ?? 'all'} className="mt-8">
                {g && <h3 className="m-0 mb-5 flex items-baseline gap-3 text-xl font-semibold tracking-[-.01em]">{g.name}<span className="text-sm font-normal text-ink-2 tabular">{arr.length} · {eur(arr.filter((i) => i.status === 'wish').reduce((s, i) => s + (bestPrice(i)?.price || 0), 0))}</span></h3>}
                <div className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-6 md:gap-y-10 lg:grid-cols-4">
                  {gi === 0 && Array.from({ length: pending }, (_, i) => <CardSkeleton key={'p' + i} />)}
                  <AnimatePresence mode="popLayout">
                    {arr.map((it, i) => <ProductCard key={it.id} it={it} index={i} onOpen={onOpen} />)}
                  </AnimatePresence>
                </div>
              </div>
            ))}
          </LayoutGroup>
        )}
      </section>
      <NewListDialog open={newList} onOpenChange={setNewList} onCreate={createList} />
    </div>
  );
}
