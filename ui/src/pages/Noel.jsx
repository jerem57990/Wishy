// Achats de Noël : une carte par personne, ses cadeaux (de la wishlist ou à la main), cases « acheté », budgets.
// Même modèle de données que l'appli actuelle : une liste spéciale { kind: 'xmas', year, people: [...], buyers: [{ id, name }] }.
// Chaque cadeau peut indiquer qui l'a payé (buyerId) pour voir combien chacun a dépensé.
import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import * as DM from '@radix-ui/react-dropdown-menu';
import * as D from '@radix-ui/react-dialog';
import { ArrowUp, Check, ExternalLink, Gift, MoreHorizontal, Pencil, Plus, Trash2, UserPlus, Wallet, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, Select } from '@/components/ui/field';
import api from '@/lib/api';
import { bestPrice, eur, eur0, xmasYear } from '@/lib/wishy';
import { cn } from '@/lib/utils';

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function Dialog({ open, onOpenChange, title, description, children }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-black/45 data-[state=open]:animate-[fade-in_.2s_ease]" />
        <D.Content className="fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto bg-page p-6 pb-[max(24px,env(safe-area-inset-bottom))] text-ink data-[state=open]:animate-[sheet-up_.3s_var(--ease-out-soft)] md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:w-[min(520px,calc(100vw-32px))] md:-translate-x-1/2 md:-translate-y-1/2 md:data-[state=open]:animate-[fade-in_.2s_ease]">
          <D.Title className="m-0 pr-10 text-2xl font-semibold tracking-[-.02em]">{title}</D.Title>
          <D.Description className={cn('mt-1 text-[15px] text-ink-2', !description && 'sr-only')}>{description || title}</D.Description>
          <div className="mt-5">{children}</div>
          <D.Close aria-label="Fermer" className="absolute right-3 top-3 grid size-11 cursor-pointer place-items-center hover:bg-soft"><X className="size-5" /></D.Close>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

function TextDialog({ state, onClose }) {
  const [v, setV] = useState('');
  if (!state) return null;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={state.title} description={state.description}>
      <form onSubmit={(e) => { e.preventDefault(); state.onOk(v || state.value || ''); onClose(); }} className="flex flex-col gap-5">
        <Field label={state.label}><Input autoFocus defaultValue={state.value} type={state.type || 'text'} inputMode={state.type === 'number' ? 'decimal' : undefined} onChange={(e) => setV(e.target.value)} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Annuler</Button><Button type="submit">{state.ok}</Button></div>
      </form>
    </Dialog>
  );
}

function GiftDialog({ ctx, db, buyers, onAddBuyer, onClose, onSave, onDelete }) {
  const g = ctx.gift;
  const [f, setF] = useState({ title: g?.title || '', price: g?.price ?? '', store: g?.store || '', url: g?.url || '', note: g?.note || '', bought: !!g?.bought, itemId: g?.itemId || null, buyerId: g?.buyerId || null });
  const [newBuyer, setNewBuyer] = useState(null);
  const commitBuyer = async () => { const n = (newBuyer || '').trim(); if (!n) return; const id = await onAddBuyer(n); setF((x) => ({ ...x, buyerId: id })); setNewBuyer(null); };
  const [picking, setPicking] = useState(false);
  const [q, setQ] = useState('');
  const linked = f.itemId ? db.items.find((i) => i.id === f.itemId) : null;
  const pool = db.items.filter((i) => !q || `${i.title} ${i.store} ${i.brand || ''}`.toLowerCase().includes(q.toLowerCase())).slice(0, 60);
  const submit = (e) => {
    e.preventDefault();
    if (!f.itemId && !f.title.trim()) return toast.error('Donne un nom au cadeau');
    const price = f.price === '' ? null : Math.max(0, parseFloat(f.price));
    onSave({ ...(g || {}), id: g?.id || newId(), buyerId: f.buyerId || null, itemId: f.itemId, title: f.title.trim(), price: Number.isFinite(price) ? price : null, store: f.store.trim(), url: f.url.trim(), note: f.note.trim(), bought: f.bought });
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={g ? 'Modifier le cadeau' : 'Nouveau cadeau'} description={`Pour ${ctx.person.name}`}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        {linked && (
          <div className="flex items-center gap-3 bg-soft p-3">
            <span className="relative size-14 shrink-0 bg-photo">{linked.image && <img src={linked.image} alt="" className="photo-blend absolute inset-0 size-full object-contain p-1.5" />}</span>
            <span className="min-w-0 flex-1"><b className="block truncate text-[15px] font-semibold">{linked.title}</b><span className="text-[13px] text-ink-2 tabular">{linked.store}{bestPrice(linked) ? `, ${eur(bestPrice(linked).price)}` : ''}, prix suivi automatiquement</span></span>
            <Button type="button" variant="ghost" size="icon" aria-label="Délier de la wishlist" onClick={() => setF({ ...f, itemId: null })}><X /></Button>
          </div>
        )}
        <Button type="button" variant="outline" size="sm" className="self-start" onClick={() => setPicking((p) => !p)} aria-expanded={picking}>{linked ? 'Choisir un autre article' : 'Choisir dans ma wishlist'}</Button>
        {picking && (
          <div className="flex flex-col gap-2">
            <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher dans ma wishlist" aria-label="Rechercher dans ma wishlist" />
            <ul className="m-0 max-h-64 list-none overflow-y-auto border border-line p-0">
              {pool.map((i) => (
                <li key={i.id}><button type="button" onClick={() => { setF({ ...f, itemId: i.id }); setPicking(false); }} className={cn('flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left hover:bg-soft', i.id === f.itemId && 'bg-soft')}>
                  <span className="relative size-10 shrink-0 bg-photo">{i.image && <img src={i.image} alt="" className="photo-blend absolute inset-0 size-full object-contain p-1" />}</span>
                  <span className="min-w-0 flex-1 truncate text-[15px]">{i.title}</span><b className="text-[15px] font-semibold tabular">{bestPrice(i) ? eur(bestPrice(i).price) : ''}</b>
                </button></li>
              ))}
              {!pool.length && <li className="p-3 text-[15px] text-ink-2">Aucun article trouvé</li>}
            </ul>
          </div>
        )}
        <Field label="Cadeau"><Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder={linked ? linked.title : 'Bougie parfumée, carte cadeau…'} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Prix (€)"><Input type="number" inputMode="decimal" step="0.01" min="0" value={f.price} onChange={(e) => setF({ ...f, price: e.target.value })} placeholder={linked && bestPrice(linked) ? String(bestPrice(linked).price) : '25'} /></Field>
          <Field label="Où l'acheter"><Input value={f.store} onChange={(e) => setF({ ...f, store: e.target.value })} placeholder="Fnac, marché de Noël…" /></Field>
        </div>
        <Field label="Lien (facultatif)"><Input type="url" inputMode="url" value={f.url} onChange={(e) => setF({ ...f, url: e.target.value })} placeholder="https://…" /></Field>
        <Field label="Note (facultatif)"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} placeholder="Taille M, couleur bleue…" /></Field>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[15px] font-medium">
          <input type="checkbox" checked={f.bought} onChange={(e) => setF({ ...f, bought: e.target.checked })} className="size-5 accent-[var(--w-ink)]" />Déjà acheté
        </label>
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-2 p-0 text-[13px] font-semibold">Payé par</legend>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="chip" size="sm" aria-pressed={!f.buyerId} onClick={() => setF({ ...f, buyerId: null })}>Personne</Button>
            {buyers.map((b) => <Button key={b.id} type="button" variant="chip" size="sm" aria-pressed={f.buyerId === b.id} onClick={() => setF({ ...f, buyerId: b.id })}>{b.name}</Button>)}
            {newBuyer == null && <Button type="button" variant="ghost" size="sm" onClick={() => setNewBuyer('')}><UserPlus />Nouvel acheteur</Button>}
          </div>
          {newBuyer != null && (
            <div className="flex gap-2">
              <Input autoFocus value={newBuyer} onChange={(e) => setNewBuyer(e.target.value)} placeholder="Jérémy, Maman, Léa…" aria-label="Nom de l'acheteur"
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitBuyer(); } }} />
              <Button type="button" onClick={commitBuyer}>Ajouter</Button>
            </div>
          )}
        </fieldset>
        <div className="mt-2 flex items-center gap-2">
          {g && <Button type="button" variant="ghost" className="px-2 text-danger hover:bg-transparent hover:underline" onClick={onDelete}><Trash2 />Supprimer</Button>}
          <span className="flex-1" />
          <Button type="button" variant="ghost" onClick={onClose}>Annuler</Button>
          <Button type="submit">Enregistrer</Button>
        </div>
      </form>
    </Dialog>
  );
}

export function Noel({ db, reload }) {
  const [year, setYear] = useState(xmasYear());
  const [filter, setFilter] = useState('all');
  const [gift, setGift] = useState(null);
  const [ask, setAsk] = useState(null);
  const [buyer, setBuyer] = useState(null); // filtre : id d'un acheteur ou 'none'
  const [pick, setPick] = useState(null); // cadeau coché : on demande qui l'a payé
  const plan = (db.lists || []).find((l) => l.kind === 'xmas' && l.year === year);
  const people = plan?.people || [];
  const buyers = plan?.buyers || [];
  const buyerOf = (g) => buyers.find((b) => b.id === g.buyerId);
  const years = [...new Set([xmasYear(), ...(db.lists || []).filter((l) => l.kind === 'xmas').map((l) => l.year)])].sort((a, b) => b - a);

  // un cadeau lié à un article de la wishlist reprend son nom, sa photo et son prix à jour
  const view = (g) => { const it = g.itemId ? db.items.find((i) => i.id === g.itemId) : null; return { ...g, it, title: g.title || it?.title || 'Cadeau', price: g.price ?? (it ? bestPrice(it)?.price ?? it.price : null), url: g.url || it?.url || '', store: g.store || it?.store || '' }; };
  const all = people.flatMap((p) => (p.gifts || []).map(view));
  const sum = (a) => a.reduce((s, g) => s + (+g.price || 0), 0);
  const done = all.filter((g) => g.bought);
  const byBuyer = (id) => all.filter((g) => (id === 'none' ? !buyerOf(g) : g.buyerId === id));
  const matchBuyer = (g) => !buyer || (buyer === 'none' ? !buyerOf(g) : g.buyerId === buyer);

  const save = async (fn) => {
    const cur = plan || { id: `xmas-${year}`, kind: 'xmas', year, name: `Achats de Noël ${year}`, itemIds: [], people: [], createdAt: new Date().toISOString(), shareToken: null };
    const next = fn({ ...cur, people: (cur.people || []).map((p) => ({ ...p, gifts: [...(p.gifts || [])] })) });
    await api.setLists([...(db.lists || []).filter((l) => l.id !== cur.id), next]);
    await reload();
  };
  const updPerson = (pid, fn) => save((P) => ({ ...P, people: P.people.map((q) => (q.id === pid ? fn(q) : q)) }));
  const addPerson = () => setAsk({ title: 'Nouvelle personne', label: 'Pour qui sont les cadeaux ?', ok: 'Ajouter', onOk: (name) => name.trim() && save((P) => ({ ...P, people: [...P.people, { id: newId(), name: name.trim(), budget: null, gifts: [] }] })) });
  const addBuyer = async (name) => { const id = newId(); await save((P) => ({ ...P, buyers: [...(P.buyers || []), { id, name }] })); return id; };
  const askBuyer = () => setAsk({ title: 'Nouvel acheteur', description: 'Une personne qui achète des cadeaux : toi, ta copine, tes parents…', label: 'Nom', ok: 'Ajouter', onOk: (n) => n.trim() && addBuyer(n.trim()) });
  const removeBuyer = (b) => {
    const n = byBuyer(b.id).length;
    if (!window.confirm(`Retirer ${b.name} des acheteurs ?${n ? ` Ses ${n} cadeau(x) resteront dans la liste, sans acheteur.` : ''}`)) return;
    if (buyer === b.id) setBuyer(null);
    save((P) => ({ ...P, buyers: (P.buyers || []).filter((x) => x.id !== b.id), people: P.people.map((q) => ({ ...q, gifts: q.gifts.map((x) => (x.buyerId === b.id ? { ...x, buyerId: null } : x)) })) }));
  };
  const toggle = async (p, g, buyerId) => {
    const now = !g.bought;
    // on coche un cadeau sans acheteur : on demande qui l'a payé
    if (now && buyerId === undefined && buyers.length && !buyerOf(g)) return setPick({ p, g });
    await updPerson(p.id, (q) => ({ ...q, gifts: q.gifts.map((x) => (x.id === g.id ? { ...x, bought: now, ...(buyerId !== undefined ? { buyerId } : {}) } : x)) }));
    navigator.vibrate?.(10);
    if (now && p.gifts.every((x) => x.id === g.id || x.bought)) toast(`Tous les cadeaux de ${p.name} sont achetés`);
  };

  const pct = all.length ? Math.round((done.length / all.length) * 100) : 0;
  return (
    <section className="mx-auto max-w-[1400px] px-4 pb-32 pt-8 md:px-12 md:pb-20 md:pt-12">
      <header className="mb-8 flex flex-col gap-5 border-b border-line pb-8 md:mb-10">
        <div className="flex items-start justify-between gap-4">
          <h1 className="m-0 text-[38px] font-semibold leading-none tracking-[-.035em] md:text-[56px]">Noël {year}</h1>
          {years.length > 1 && <label><span className="sr-only">Année</span><Select value={year} onChange={(e) => setYear(+e.target.value)} className="h-11 w-28">{years.map((y) => <option key={y} value={y}>{y}</option>)}</Select></label>}
        </div>
        <p className="m-0 text-base text-ink-2 md:text-[17px] tabular">
          {all.length ? <><b className="font-semibold text-ink">{done.length} cadeau{done.length > 1 ? 'x' : ''} sur {all.length}</b> acheté{done.length > 1 ? 's' : ''}. {sum(done) > 0 && <>{eur(sum(done))} dépensés, </>}il reste <b className="font-semibold text-ink">{eur(sum(all) - sum(done))}</b> à acheter.</> : 'Note pour qui tu cherches des cadeaux, puis coche-les au fur et à mesure de tes achats.'}
        </p>
        {all.length > 0 && (
          <div className="flex gap-1" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Cadeaux achetés">
            {all.length <= 30 ? all.map((g, i) => <motion.span key={g.id} className="h-2 flex-1" animate={{ backgroundColor: g.bought ? 'var(--color-promo)' : 'var(--w-line)' }} transition={{ duration: 0.25, delay: i * 0.02 }} />)
              : <span className="h-2 flex-1 bg-line"><motion.span className="block h-2 bg-promo" animate={{ width: pct + '%' }} /></span>}
          </div>
        )}
        {all.length > 0 && (
          <div className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-3">
              <h2 className="m-0 text-lg font-semibold">Qui a payé quoi</h2>
              {buyers.length > 0 && <Button variant="link" size="sm" className="px-0" onClick={askBuyer}><UserPlus />Ajouter un acheteur</Button>}
            </div>
            {!buyers.length ? (
              <div className="flex flex-col items-start gap-3 bg-soft p-4 md:flex-row md:items-center">
                <p className="m-0 flex-1 text-[15px] text-ink-2">Vous êtes plusieurs à acheter les cadeaux ? Ajoute les acheteurs, puis indique qui a payé chaque cadeau pour voir combien chacun a dépensé.</p>
                <Button size="sm" variant="outline" onClick={askBuyer}><UserPlus />Ajouter un acheteur</Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-5">
                {[...buyers, ...(byBuyer('none').length ? [{ id: 'none', name: 'Sans acheteur' }] : [])].map((b) => {
                  const gs = byBuyer(b.id), spent = sum(gs.filter((g) => g.bought)), planned = sum(gs), on = buyer === b.id;
                  return (
                    <div key={b.id} className={cn('relative border transition-colors', on ? 'border-ink bg-soft' : 'border-line hover:border-line-strong')}>
                      <button onClick={() => setBuyer(on ? null : b.id)} aria-pressed={on} aria-label={`${b.name} : ${eur(spent)} dépensés. ${on ? 'Afficher tous les cadeaux' : 'Afficher seulement ses cadeaux'}`}
                        className="flex min-h-[92px] w-full cursor-pointer flex-col items-start gap-1 p-3 pr-12 text-left">
                        <span className={cn('max-w-full truncate text-[13px]', b.id === 'none' ? 'text-ink-2' : 'font-semibold')}>{b.name}</span>
                        <b className="text-2xl font-semibold tracking-[-.02em] tabular">{eur(spent)}</b>
                        <span className="text-[12px] text-ink-2 tabular">{gs.filter((g) => g.bought).length}/{gs.length} acheté{gs.length > 1 ? 's' : ''}{planned > spent ? `, ${eur(planned - spent)} à venir` : ''}</span>
                      </button>
                      {b.id !== 'none' && (
                        <DM.Root>
                          <DM.Trigger asChild><Button variant="ghost" size="icon" className="absolute right-0 top-0" aria-label={`Options pour ${b.name}`}><MoreHorizontal /></Button></DM.Trigger>
                          <DM.Portal>
                            <DM.Content align="end" sideOffset={4} className="z-50 min-w-48 border border-line bg-page p-1 text-ink shadow-[0_12px_32px_-8px_rgba(0,0,0,.25)]">
                              <DM.Item onSelect={() => setAsk({ title: 'Renommer', label: 'Nom', value: b.name, ok: 'Renommer', onOk: (n) => n.trim() && save((P) => ({ ...P, buyers: P.buyers.map((x) => (x.id === b.id ? { ...x, name: n.trim() } : x)) })) })} className="flex h-11 cursor-pointer items-center gap-3 px-3 text-[15px] outline-none data-[highlighted]:bg-soft"><Pencil className="size-4" />Renommer</DM.Item>
                              <DM.Item onSelect={() => removeBuyer(b)} className="flex h-11 cursor-pointer items-center gap-3 px-3 text-[15px] text-danger outline-none data-[highlighted]:bg-soft"><Trash2 className="size-4" />Retirer</DM.Item>
                            </DM.Content>
                          </DM.Portal>
                        </DM.Root>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          {[['all', 'Tout'], ['todo', 'À acheter'], ['done', 'Déjà acheté']].map(([k, l]) => <Button key={k} variant="chip" size="sm" aria-pressed={filter === k} onClick={() => setFilter(k)}>{l}</Button>)}
          {buyer && <Button variant="chip" size="sm" aria-pressed onClick={() => setBuyer(null)}>{buyer === 'none' ? 'Sans acheteur' : buyers.find((b) => b.id === buyer)?.name}<X /></Button>}
          <span className="flex-1" />
          <Button size="sm" onClick={addPerson}><Plus />Ajouter une personne</Button>
        </div>
      </header>

      {!people.length ? (
        <div className="flex flex-col items-start gap-5 bg-soft px-6 py-10 md:px-10">
          <Gift className="size-8" strokeWidth={1.4} />
          <h2 className="m-0 text-2xl font-semibold tracking-[-.02em]">Pour qui sont tes cadeaux ?</h2>
          <p className="m-0 max-w-[52ch] text-base text-ink-2">Ajoute une personne, puis ses cadeaux : depuis ta wishlist ou à la main. Coche-les au fur et à mesure de tes achats.</p>
          <Button onClick={addPerson}><Plus />Ajouter une personne</Button>
        </div>
      ) : (
        <div className="grid items-start gap-4 md:grid-cols-2 xl:grid-cols-3">
          {people.map((p, pi) => {
            const gs = (p.gifts || []).map(view), d = gs.filter((g) => g.bought), total = sum(gs), over = p.budget && total > p.budget;
            const shown = gs.filter((g) => (filter === 'all' || (filter === 'done' ? g.bought : !g.bought)) && matchBuyer(g));
            if (buyer && !shown.length) return null;
            const complete = gs.length && d.length === gs.length;
            return (
              <article key={p.id} className={cn('border bg-page p-5 transition-colors', complete ? 'border-ink' : 'border-line')}>
                <header className="flex items-center gap-3">
                  <span className={cn('grid size-11 shrink-0 place-items-center text-lg font-semibold', complete ? 'bg-promo text-promo-ink' : 'bg-soft')}>{complete ? <Check className="size-5" /> : (p.name || '?').trim()[0]?.toUpperCase()}</span>
                  <div className="min-w-0 flex-1">
                    <h2 className="m-0 truncate text-lg font-semibold">{p.name}</h2>
                    <p className="m-0 text-[13px] text-ink-2 tabular">{gs.length} cadeau{gs.length > 1 ? 'x' : ''}, {eur(total)}{p.budget ? <span className={cn(over && 'font-semibold text-danger')}> sur {eur0(p.budget)} de budget</span> : ''}</p>
                  </div>
                  <DM.Root>
                    <DM.Trigger asChild><Button variant="ghost" size="icon" aria-label={`Options pour ${p.name}`}><MoreHorizontal /></Button></DM.Trigger>
                    <DM.Portal>
                      <DM.Content align="end" sideOffset={4} className="z-50 min-w-56 border border-line bg-page p-1 text-ink shadow-[0_12px_32px_-8px_rgba(0,0,0,.25)]">
                        {[
                          [Pencil, 'Renommer', () => setAsk({ title: 'Renommer', label: 'Nom', value: p.name, ok: 'Renommer', onOk: (n) => n.trim() && updPerson(p.id, (q) => ({ ...q, name: n.trim() })) })],
                          [Wallet, p.budget ? 'Modifier le budget' : 'Fixer un budget', () => setAsk({ title: 'Budget', label: `Budget pour ${p.name} en € (vide pour aucun)`, value: p.budget ?? '', type: 'number', ok: 'Enregistrer', onOk: (v) => { const n = parseFloat(String(v).replace(',', '.')); updPerson(p.id, (q) => ({ ...q, budget: n > 0 ? n : null })); } })],
                          ...(pi > 0 ? [[ArrowUp, 'Monter', () => save((P) => { const ps = [...P.people]; [ps[pi - 1], ps[pi]] = [ps[pi], ps[pi - 1]]; return { ...P, people: ps }; })]] : []),
                          [Trash2, 'Retirer cette personne', () => { if (window.confirm(`Retirer ${p.name} et ses ${gs.length} cadeau(x) ?`)) save((P) => ({ ...P, people: P.people.filter((q) => q.id !== p.id) })); }],
                        ].map(([I, l, f]) => <DM.Item key={l} onSelect={f} className={cn('flex h-11 cursor-pointer items-center gap-3 px-3 text-[15px] outline-none data-[highlighted]:bg-soft', l.startsWith('Retirer') && 'text-danger')}><I className="size-4" />{l}</DM.Item>)}
                      </DM.Content>
                    </DM.Portal>
                  </DM.Root>
                </header>
                {p.budget ? <div className="mt-4 h-1 bg-line"><motion.div className={cn('h-1', over ? 'bg-danger' : 'bg-ink')} animate={{ width: Math.min(100, (total / p.budget) * 100) + '%' }} /></div> : null}
                <ul className="m-0 mt-3 list-none p-0">
                  <AnimatePresence initial={false}>
                    {shown.map((g) => (
                      <motion.li key={g.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="flex items-center gap-3 border-t border-line first:border-t-0">
                        <button onClick={() => toggle(p, g)} aria-label={g.bought ? `Marquer « ${g.title} » comme non acheté` : `Marquer « ${g.title} » comme acheté`} className="-ml-2 grid size-11 shrink-0 cursor-pointer place-items-center">
                          <span className={cn('grid size-6 place-items-center border-2 transition-colors', g.bought ? 'border-promo bg-promo text-promo-ink' : 'border-line-strong')}>
                            {g.bought && <motion.span initial={{ scale: 0.3 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 18 }}><Check className="size-4" strokeWidth={3} /></motion.span>}
                          </span>
                        </button>
                        <button onClick={() => setGift({ person: p, gift: (p.gifts || []).find((x) => x.id === g.id) })} className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 text-left">
                          {g.it?.image && <span className="relative size-10 shrink-0 bg-photo"><img src={g.it.image} alt="" className="photo-blend absolute inset-0 size-full object-contain p-1" /></span>}
                          <span className="min-w-0 flex-1">
                            <span className={cn('block truncate text-[15px]', g.bought && 'text-ink-2 line-through')}>{g.title}</span>
                            <span className="block truncate text-[13px] text-ink-2">{[buyerOf(g) && `${g.bought ? 'Payé' : 'Pour'} par ${buyerOf(g).name}`, g.store, g.note].filter(Boolean).join(', ') || (g.it ? 'Depuis ta wishlist' : 'Ajouté à la main')}</span>
                          </span>
                          <b className={cn('text-[15px] font-semibold tabular', g.bought && 'text-ink-2')}>{g.price != null && g.price !== '' ? eur(+g.price) : '—'}</b>
                        </button>
                        {g.url && <Button variant="ghost" size="icon" aria-label={`Ouvrir le lien de ${g.title}`} onClick={() => api.open(g.url)}><ExternalLink /></Button>}
                      </motion.li>
                    ))}
                  </AnimatePresence>
                  {!shown.length && <li className="py-3 text-[15px] text-ink-2">{gs.length ? (filter === 'done' ? "Rien d'acheté pour l'instant" : 'Tout est acheté') : "Aucun cadeau pour l'instant"}</li>}
                </ul>
                <Button variant="outline" size="sm" className="mt-3 w-full border-dashed border-line-strong" onClick={() => setGift({ person: p, gift: null })}><Plus />Ajouter un cadeau</Button>
              </article>
            );
          })}
        </div>
      )}

      {gift && (
        <GiftDialog key={gift.gift?.id || 'new'} ctx={gift} db={db} buyers={buyers} onAddBuyer={addBuyer} onClose={() => setGift(null)}
          onSave={async (g) => { await updPerson(gift.person.id, (q) => ({ ...q, gifts: gift.gift ? q.gifts.map((x) => (x.id === g.id ? g : x)) : [...q.gifts, g] })); setGift(null); toast(gift.gift ? 'Cadeau modifié' : 'Cadeau ajouté'); }}
          onDelete={async () => { await updPerson(gift.person.id, (q) => ({ ...q, gifts: q.gifts.filter((x) => x.id !== gift.gift.id) })); setGift(null); toast('Cadeau supprimé'); }} />
      )}
      {pick && (
        <Dialog open onOpenChange={(o) => !o && setPick(null)} title="Qui l'a payé ?" description={pick.g.title}>
          <div className="flex flex-col gap-2">
            {buyers.map((b) => <Button key={b.id} variant="outline" size="lg" className="justify-start" onClick={() => { toggle(pick.p, pick.g, b.id); setPick(null); }}>{b.name}</Button>)}
            <Button variant="ghost" className="mt-1 self-start" onClick={() => { toggle(pick.p, pick.g, null); setPick(null); }}>Ne pas préciser</Button>
          </div>
        </Dialog>
      )}
      <TextDialog key={ask?.title} state={ask} onClose={() => setAsk(null)} />
    </section>
  );
}
