// Écran principal : vitrine 3D, ajout par lien, listes (sous-catégories, calendrier de l'Avent),
// filtres, grille d'articles, sélection multiple et glisser-déposer vers une sous-catégorie.
import { forwardRef, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'motion/react';
import * as DM from '@radix-ui/react-dropdown-menu';
import { ArrowDownUp, Check, CheckSquare, Gift, Link2, ListPlus, PenLine, Plus, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, AskDialog } from '@/components/ui/dialog';
import { ProductCard, CardSkeleton } from '@/components/ProductCard';
import { Showcase3D } from '@/components/Showcase3D';
import { AdventCalendar, ListHeader, ManualDialog, SelectionBar, adventYear, listOps, newId } from '@/components/ListTools';
import api from '@/lib/api';
import { photoToDataUrl, updateItem } from '@/lib/item';
import { CATS } from '@/lib/categories';
import { SORTS, ago, bestPrice, dropOf, eur, eur0, listItems, sectionIdOf, sectionsOf, totalSaved, userLists, wishItems } from '@/lib/wishy';
import { cn } from '@/lib/utils';

const parseSections = (txt) => [...new Set(String(txt || '').split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean))].slice(0, 20).map((name) => ({ id: newId(), name }));

export const AddForm = forwardRef(function AddForm({ onAdded, onPending }, ref) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const photoRef = useRef(null), addedId = useRef(null);
  const submit = async (e, forced) => {
    e?.preventDefault();
    const u = (forced ?? url).trim();
    if (!/^https?:\/\/\S+\.\S+/.test(u)) { setError('Colle un lien complet, qui commence par https://'); ref?.current?.focus(); return; }
    setBusy(true); setError(''); onPending(1);
    const r = await api.addItem(u);
    setBusy(false); onPending(-1);
    if (!r.ok) { setUrl(u); setError(r.error || "Impossible de lire cette page. Vérifie le lien ou crée l'article à la main."); return; }
    setUrl('');
    addedId.current = r.item?.id;
    toast('Ajouté. Wishy suit son prix pour toi.', r.item?.id ? { duration: 7000, action: { label: 'Mettre ma photo', onClick: () => photoRef.current?.click() } } : undefined);
    onAdded(r.item?.id);
  };
  // lien reçu depuis le bouton Partager de l'iPhone (?add=…) ou le raccourci clavier du PC
  useEffect(() => {
    const take = () => { const u = window.wishyPendingAdd; if (u) { window.wishyPendingAdd = null; setUrl(u); submit(null, u); } };
    take();
    addEventListener('wishy:add', take);
    return () => removeEventListener('wishy:add', take);
  }, []);
  return (
    <form onSubmit={submit} noValidate className="flex w-full max-w-[540px] flex-col gap-2">
      <div className="flex">
        <label className="relative flex-1">
          <span className="sr-only">Lien de l'article</span>
          <Link2 aria-hidden="true" className="pointer-events-none absolute left-4 top-1/2 size-[18px] -translate-y-1/2 text-ink-2" />
          <Input ref={ref} type="url" inputMode="url" value={url} aria-invalid={!!error} aria-describedby={error ? 'add-err' : undefined}
            onChange={(e) => { setUrl(e.target.value); setError(''); }}
            onPaste={(e) => { const t = e.clipboardData.getData('text').trim(); if (/^https?:\/\//.test(t) && !url) { e.preventDefault(); setUrl(t); submit(null, t); } }}
            placeholder="Colle un lien" className="h-14 border-r-0 border-ink pl-11" />
        </label>
        <Button type="submit" size="lg" disabled={busy} className="min-w-[132px]">{busy ? 'Lecture…' : 'Suivre le prix'}</Button>
      </div>
      {error && <p id="add-err" role="alert" className="m-0 text-sm text-danger">{error}</p>}
      <input ref={photoRef} type="file" accept="image/*" tabIndex={-1} aria-hidden="true" className="sr-only" onChange={async (e) => {
        const it = addedId.current, img = await photoToDataUrl(e.target.files[0]); e.target.value = '';
        if (!it || !img) return;
        const cur = (await api.getDb?.())?.items?.find((x) => x.id === it);
        await updateItem(it, { image: img, imageEdited: true, ...(cur?.image && !String(cur.image).startsWith('data:') ? { imageOrig: cur.image } : {}) });
        onAdded(it); toast('Photo mise à jour');
      }} />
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
  const [type, setType] = useState('list');
  const [name, setName] = useState('');
  const [secs, setSecs] = useState('');
  const close = () => { onOpenChange(false); setName(''); setSecs(''); setType('list'); };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && close()} title="Nouvelle liste" description="Une liste pour une occasion ou une personne : Noël, anniversaire de Léa…">
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) { onCreate(type, name.trim(), parseSections(secs)); close(); } }} className="flex flex-col gap-4">
        <div role="radiogroup" aria-label="Type de liste" className="grid grid-cols-2">
          {[['list', 'Liste', ListPlus], ['advent', "Calendrier de l'Avent", Gift]].map(([k, l, I]) => (
            <button key={k} type="button" role="radio" aria-checked={type === k} onClick={() => setType(k)}
              className={cn('-ml-px flex h-12 cursor-pointer items-center justify-center gap-2 border text-[15px] first:ml-0', type === k ? 'z-10 border-ink bg-cta text-cta-ink' : 'border-line-strong hover:border-ink')}><I className="size-4" />{l}</button>
          ))}
        </div>
        <label className="flex flex-col gap-1.5 text-[13px] text-ink-2">{type === 'advent' ? 'Pour qui ? (nom du calendrier)' : 'Nom de la liste'}<Input autoFocus required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} placeholder={type === 'advent' ? 'Calendrier de Léa' : 'Noël'} /></label>
        {type === 'list' && <label className="flex flex-col gap-1.5 text-[13px] text-ink-2">Sous-catégories (facultatif)<Input maxLength={300} value={secs} onChange={(e) => setSecs(e.target.value)} placeholder="Maman, Papa, Frère" /><span>Sépare-les par des virgules. Tu pourras en ajouter plus tard.</span></label>}
        {type === 'advent' && <p className="m-0 text-[15px] text-ink-2">24 cases à remplir avec des cadeaux de ta wishlist ou créés à la main. Partagé, chaque case ne se dévoile qu'à sa date.</p>}
        <div className="mt-2 flex justify-end gap-2"><Button type="button" variant="ghost" onClick={close}>Annuler</Button><Button type="submit" disabled={!name.trim()}>{type === 'advent' ? 'Créer le calendrier' : 'Créer la liste'}</Button></div>
      </form>
    </Dialog>
  );
}

// Glisser-déposer : souris (on attrape et on déplace) ou doigt (appui long ~0,35 s puis on glisse).
// Pendant le glisser, une barre en bas liste toutes les sous-catégories.
function useDragToSection({ enabled, sel, selecting, onDrop }) {
  const [drag, setDrag] = useState(null);
  const st = useRef(null);
  const suppress = useRef(false);
  const dropRef = useRef(onDrop);
  dropRef.current = onDrop;
  useEffect(() => {
    if (!enabled) return;
    const target = (x, y) => document.elementsFromPoint(x, y).map((el) => el.closest('[data-drop-sec]')).find(Boolean);
    const begin = (s) => { s.on = true; navigator.vibrate?.(12); setDrag({ ids: s.ids, title: s.title, x: s.x0, y: s.y0, over: undefined }); };
    const move = (e) => {
      const s = st.current;
      if (!s || e.pointerId !== s.pid) return;
      const far = Math.hypot(e.clientX - s.x0, e.clientY - s.y0);
      if (!s.on) {
        if (s.touch) { if (far > 10) { clearTimeout(s.timer); st.current = null; } return; }
        if (far < 6) return;
        begin(s);
      }
      e.preventDefault();
      const t = target(e.clientX, e.clientY);
      s.over = t ? t.dataset.dropSec : undefined;
      setDrag((d) => d && { ...d, x: e.clientX, y: e.clientY, over: s.over });
    };
    const up = (e) => {
      const s = st.current;
      if (!s || e.pointerId !== s.pid) return;
      clearTimeout(s.timer); st.current = null;
      if (!s.on) return;
      suppress.current = true; setTimeout(() => (suppress.current = false), 80);
      setDrag(null);
      if (s.over !== undefined) dropRef.current(s.ids, s.over || null);
    };
    const blockScroll = (e) => { if (st.current?.on) e.preventDefault(); };
    const down = (e) => {
      const card = e.target.closest?.('[data-id]');
      if (!card || !card.closest('[data-dnd-grid]') || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const id = card.dataset.id;
      const ids = selecting && sel.has(id) ? [...sel] : [id];
      const s = { pid: e.pointerId, x0: e.clientX, y0: e.clientY, touch: e.pointerType !== 'mouse', on: false, ids, title: card.getAttribute('aria-label')?.split(',')[0] };
      st.current = s;
      if (s.touch) s.timer = setTimeout(() => st.current === s && !s.on && begin(s), 350);
    };
    const click = (e) => { if (suppress.current) { e.stopPropagation(); e.preventDefault(); } };
    const ctx = (e) => { if (e.target.closest?.('[data-dnd-grid]')) e.preventDefault(); };
    addEventListener('pointerdown', down);
    addEventListener('pointermove', move, { passive: false });
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    addEventListener('touchmove', blockScroll, { passive: false });
    addEventListener('click', click, true);
    addEventListener('contextmenu', ctx);
    return () => {
      removeEventListener('pointerdown', down); removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      removeEventListener('touchmove', blockScroll); removeEventListener('click', click, true); removeEventListener('contextmenu', ctx);
    };
  }, [enabled, selecting, sel]);
  return drag;
}

export function Wishlist({ db, reload, query, addRef, onOpen, onOpenPage, listId, setListId }) {
  const [section, setSection] = useState(null);
  const [cat, setCat] = useState('all');
  const [sort, setSort] = useState('recent');
  const [pending, setPending] = useState(0);
  const [newList, setNewList] = useState(false);
  const [manual, setManual] = useState(null);
  const [ask, setAsk] = useState(null);
  const [selecting, setSelecting] = useState(false);
  const [sel, setSel] = useState(new Set());
  const [checking, setChecking] = useState(false);

  useEffect(() => { api.on('checking', setChecking); }, []);
  useEffect(() => { setSelecting(false); setSel(new Set()); setSection(null); }, [listId]);

  const lists = userLists(db);
  const L = lists.find((l) => l.id === listId) || null;
  const secs = sectionsOf(L);
  const wish = wishItems(db);
  const ops = listOps(db, reload);

  const showcase = useMemo(() => [...wish].filter((i) => i.image).sort((a, b) => (dropOf(b)?.pct || 0) - (dropOf(a)?.pct || 0) || (b.priority || 0) - (a.priority || 0)).slice(0, 5), [db]);

  const base = L ? listItems(db, L) : wish;
  const counts = base.reduce((m, i) => ((m[i.category] = (m[i.category] || 0) + 1), m), {});
  const activeCat = cat !== 'all' && !counts[cat] ? 'all' : cat;
  const activeSection = secs.some((x) => x.id === section) ? section : null;
  let items = base;
  if (L && activeSection) items = items.filter((i) => sectionIdOf(L, i.id) === activeSection);
  if (activeCat !== 'all') items = items.filter((i) => i.category === activeCat);
  if (query) { const q = query.toLowerCase(); items = items.filter((i) => `${i.title} ${i.store} ${i.brand || ''}`.toLowerCase().includes(q)); }
  items = [...items].sort(SORTS[sort].fn);

  const groups = L && secs.length && !activeSection
    ? [...secs.map((x) => [x, items.filter((i) => sectionIdOf(L, i.id) === x.id)]), [{ id: '', name: 'Sans sous-catégorie' }, items.filter((i) => !sectionIdOf(L, i.id))]].filter(([, a]) => a.length)
    : [[null, items]];
  const visible = groups.flatMap(([, a]) => a.map((i) => i.id));

  const dndOn = !!(L && !L.advent && secs.length);
  const drag = useDragToSection({ enabled: dndOn, sel, selecting, onDrop: async (ids, sid) => {
    await ops.setSection(L.id, ids, sid);
    const name = secs.find((x) => x.id === sid)?.name;
    toast(ids.length > 1 ? `${ids.length} articles rangés${name ? ` dans « ${name} »` : ''}` : name ? `Rangé dans « ${name} »` : 'Retiré de la sous-catégorie');
    if (selecting) { setSelecting(false); setSel(new Set()); }
  } });

  const total = wish.reduce((s, i) => s + (bestPrice(i)?.price || 0), 0);
  const saved = Math.round(totalSaved(db));
  const openCard = (id) => (selecting ? setSel((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; }) : onOpen(id));

  const createList = async (type, name, sections) => {
    const nl = type === 'advent'
      ? { id: newId(), name, itemIds: [], createdAt: new Date().toISOString(), shareToken: null, advent: { year: adventYear(), days: {} } }
      : { id: newId(), name, itemIds: [], createdAt: new Date().toISOString(), shareToken: null, sections, sectionOf: {} };
    await api.setLists([...(db.lists || []), nl]);
    await reload();
    setListId(nl.id);
    toast(type === 'advent' ? 'Calendrier créé : touche une case pour y mettre un cadeau' : `Liste « ${name} » créée`);
  };
  const checkPrices = async () => { setChecking(true); await api.checkPrices(); await reload(); setChecking(false); };

  return (
    <div className="pb-28 md:pb-16">
      {/* Vitrine */}
      <section className="mx-auto max-w-[1400px] md:px-12 md:pt-6">
        <div className="flex flex-col items-stretch gap-8 overflow-x-clip bg-soft px-4 py-8 md:min-h-[460px] md:flex-row md:items-center md:gap-12 md:px-16 md:py-14">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <p className="m-0 text-[15px] text-ink-2 tabular">Ta wishlist, {wish.length} envie{wish.length > 1 ? 's' : ''} pour {eur0(Math.round(total * 100) / 100)}</p>
            <h1 className="m-0 max-w-[12ch] text-[38px] font-semibold leading-[1.02] tracking-[-.035em] md:text-[60px]">Tout ce que tu veux, au meilleur prix.</h1>
            <p className="m-0 max-w-[44ch] text-base leading-relaxed text-ink-2 md:text-[17px]">
              {saved > 0 ? <>Wishy a déjà repéré <b className="font-semibold text-ink tabular">{eur0(saved)}</b> de baisses. Colle un lien pour suivre un nouvel article.</> : 'Colle un lien : Wishy suit le prix et te prévient dès qu\u2019il baisse.'}
            </p>
            <div className="mt-2 flex flex-col gap-3">
              <AddForm ref={addRef} onPending={(k) => setPending((p) => p + k)} onAdded={async () => { await reload(); setListId(null); setCat('all'); }} />
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
                <button className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-[15px] font-medium underline-offset-4 hover:underline" onClick={() => setManual({})}><PenLine className="size-4" />Pas de lien ? Créer à la main</button>
                <button className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-[15px] text-ink-2 underline-offset-4 hover:text-ink hover:underline disabled:cursor-default disabled:no-underline" disabled={checking} onClick={checkPrices}>
                  <RefreshCw className={cn('size-4', checking && 'animate-spin')} />{checking ? 'Vérification des prix…' : db.lastGlobalCheck ? `Prix vérifiés ${ago(db.lastGlobalCheck)}` : 'Vérifier les prix'}
                </button>
              </div>
            </div>
          </div>
          <Showcase3D items={showcase} onOpen={onOpen} />
        </div>
      </section>

      {/* Listes */}
      <section className="mx-auto max-w-[1400px] px-4 pt-10 md:px-12 md:pt-16">
        <div role="tablist" aria-label="Listes" className="no-scrollbar -mx-4 flex gap-6 overflow-x-auto border-b border-line px-4 md:mx-0 md:px-0">
          {[{ id: null, name: 'Toute la wishlist', n: wish.length }, ...lists.map((l) => ({ id: l.id, name: l.name, n: listItems(db, l).length, advent: !!l.advent }))].map((t) => (
            <button key={t.id || 'all'} role="tab" aria-selected={listId === t.id} onClick={() => setListId(t.id)}
              className={cn('relative flex h-12 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap text-[15px] transition-colors md:text-base', listId === t.id ? 'font-semibold text-ink' : 'text-ink-2 hover:text-ink')}>
              {t.advent && <Gift className="size-4" strokeWidth={1.6} />}{t.name} <span className="text-ink-2 tabular">{t.n}</span>
              {listId === t.id && <motion.span layoutId="list-underline" className="absolute inset-x-0 -bottom-px h-0.5 bg-ink" />}
            </button>
          ))}
          <button onClick={() => setNewList(true)} className="flex h-12 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap text-[15px] font-semibold"><Plus className="size-4" />Nouvelle liste</button>
        </div>

        {L && <ListHeader db={db} reload={reload} L={L} items={listItems(db, L)} section={activeSection} setSection={setSection} ask={setAsk} onDeleted={() => setListId(null)}
          onManual={() => setManual({ listId: L.id, section: activeSection, day: L.advent ? Array.from({ length: 24 }, (_, i) => i + 1).find((d) => !L.advent.days?.[d]) || null : null })} />}

        {L?.advent ? (
          <AdventCalendar db={db} reload={reload} L={L} onOpen={onOpen} onBuy={onOpenPage} onManual={(day) => setManual({ listId: L.id, day })} />
        ) : (
          <>
            {/* Filtres */}
            <div className="mt-4 flex items-center gap-2 border-b border-line pb-4 md:mt-6 md:pb-6">
              <div role="group" aria-label="Catégories" className="no-scrollbar -ml-4 flex flex-1 gap-2 overflow-x-auto pl-4 md:ml-0 md:pl-0">
                {[['all', 'Tout', base.length], ...Object.entries(CATS).filter(([k]) => counts[k]).map(([k, c]) => [k, c.label, counts[k]])].map(([k, label, n]) => {
                  const Icon = CATS[k]?.Icon;
                  return (
                    <Button key={k} variant="chip" size="sm" aria-pressed={activeCat === k} onClick={() => setCat(k)} className="shrink-0">
                      {Icon && <Icon strokeWidth={1.6} />}{label}<span className="font-normal opacity-60 tabular">{n}</span>
                    </Button>
                  );
                })}
              </div>
              <Button variant="ghost" size="sm" aria-pressed={selecting} aria-label={selecting ? 'Terminer la sélection' : 'Sélectionner des articles'} className={cn('shrink-0 px-3 md:px-2', selecting && 'bg-soft')} onClick={() => { setSelecting((v) => !v); setSel(new Set()); }}>
                <CheckSquare /><span className="hidden md:inline">{selecting ? 'Terminer' : 'Sélectionner'}</span>
              </Button>
              <SortMenu sort={sort} onSort={setSort} />
            </div>
            {dndOn && <p className="m-0 mt-3 text-[13px] text-ink-2">Astuce : glisse un article sur une sous-catégorie pour le ranger{matchMedia('(pointer: coarse)').matches ? ' (appui long, puis glisse)' : ''}.</p>}

            {/* Grille */}
            {base.length === 0 && !pending ? (
              <div className="mt-8 flex flex-col items-start gap-5 bg-soft px-6 py-10 md:flex-row md:items-center md:justify-between md:px-10">
                <div>
                  <h2 className="m-0 text-2xl font-semibold tracking-[-.02em]">{L ? 'Cette liste est encore vide' : 'Ta vitrine est encore vide'}</h2>
                  <p className="m-0 mt-2 max-w-[52ch] text-base text-ink-2">{L ? 'Ouvre un article de ta wishlist et ajoute-le à cette liste, ou crée un article directement ici.' : "Colle le lien d'un article vu sur Zalando, Amazon ou la Fnac. Wishy suit son prix et te prévient quand il baisse."}</p>
                </div>
                {L ? <Button onClick={() => setManual({ listId: L.id })}><Plus />Créer un article</Button> : <Button onClick={() => addRef.current?.focus()}>Coller un lien</Button>}
              </div>
            ) : items.length === 0 && !pending ? (
              <p className="mt-10 text-base text-ink-2">Aucun article ne correspond. <button className="cursor-pointer font-semibold text-ink underline underline-offset-4" onClick={() => { setCat('all'); setSection(null); }}>Tout afficher</button></p>
            ) : (
              <LayoutGroup>
                {groups.map(([g, arr], gi) => (
                  <div key={g?.id ?? 'all'} className="mt-8">
                    {g && <h3 data-drop-sec={g.id} className={cn('m-0 mb-5 flex items-baseline gap-3 py-1 text-xl font-semibold tracking-[-.01em] transition-colors', drag?.over === g.id && 'bg-promo px-2 text-promo-ink')}>{g.name}<span className="text-sm font-normal opacity-70 tabular">{arr.length}, {eur(arr.filter((i) => i.status === 'wish').reduce((s, i) => s + (bestPrice(i)?.price || 0), 0))}</span></h3>}
                    <div data-dnd-grid={dndOn ? '' : undefined} className="grid grid-cols-2 gap-x-3 gap-y-8 md:grid-cols-3 md:gap-x-6 md:gap-y-10 lg:grid-cols-4">
                      {gi === 0 && Array.from({ length: pending }, (_, i) => <CardSkeleton key={'p' + i} />)}
                      <AnimatePresence mode="popLayout">
                        {arr.map((it, i) => <div key={it.id} className={cn('transition-opacity', drag?.ids.includes(it.id) && 'opacity-35')}><ProductCard it={it} index={i} onOpen={openCard} selecting={selecting} selected={sel.has(it.id)} draggable={dndOn} /></div>)}
                      </AnimatePresence>
                    </div>
                  </div>
                ))}
              </LayoutGroup>
            )}
          </>
        )}
      </section>

      {/* Glisser-déposer : aperçu qui suit le doigt et barre des sous-catégories */}
      {drag && (
        <>
          <div className="pointer-events-none fixed left-0 top-0 z-50 max-w-[240px] truncate bg-cta px-4 py-2.5 text-[15px] font-semibold text-cta-ink shadow-[0_14px_40px_-10px_rgba(0,0,0,.5)]" style={{ transform: `translate(${Math.min(drag.x + 12, innerWidth - 250)}px, ${Math.max(8, drag.y - 64)}px) rotate(-2deg)` }}>
            {drag.ids.length > 1 ? `${drag.ids.length} articles` : drag.title}
          </div>
          <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="fixed inset-x-3 bottom-[calc(16px+env(safe-area-inset-bottom))] z-40 mx-auto max-w-[640px] bg-cta p-3 text-cta-ink shadow-[0_16px_50px_-10px_rgba(0,0,0,.5)]">
            <p className="m-0 mb-2 px-1 text-[13px] opacity-70">Dépose dans…</p>
            <div className="flex flex-wrap gap-2">
              {[...secs, { id: '', name: 'Sans sous-catégorie' }].map((x) => <span key={x.id} data-drop-sec={x.id} className={cn('px-4 py-2.5 text-[15px] font-semibold transition-colors', drag.over === x.id ? 'bg-promo text-promo-ink' : 'bg-cta-ink/12')}>{x.name}</span>)}
            </div>
          </motion.div>
        </>
      )}

      {selecting && <SelectionBar db={db} reload={reload} L={L} sel={sel} setSel={setSel} visible={visible} ask={setAsk} onDone={() => { setSelecting(false); setSel(new Set()); }} />}
      <NewListDialog open={newList} onOpenChange={setNewList} onCreate={createList} />
      {manual && <ManualDialog ctx={manual} db={db} reload={reload} onClose={() => setManual(null)} />}
      <AskDialog key={ask?.title} ask={ask} onClose={() => setAsk(null)} />
    </div>
  );
}
