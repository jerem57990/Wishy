// Sections spéciales de la fiche : maillot (flocage + 3D), parfum (pyramide 3D), couleurs Pantone.
// La logique et les modules 3D sont ceux de l'appli actuelle (src/jersey.js, src/perfume.js, src/colors.js).
import { useEffect, useRef, useState } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, Select } from '@/components/ui/field';
import { defaultJersey, isBasket, optionsExtra, presetPatches, shopGroups } from '@legacy/jersey.js';
import { harmony, nearestPantone, suggestions } from '@legacy/colors.js';
import { bestPrice, eur } from '@/lib/wishy';
import { PAIRS, ensurePalette, isClothing, mainColor, pieceOf, updateItem } from '@/lib/item';
import { cn } from '@/lib/utils';

const Seg = ({ value, options, onChange, label }) => (
  <div role="radiogroup" aria-label={label} className="flex">
    {options.map((o) => (
      <button key={o.v} type="button" role="radio" aria-checked={value === o.v} onClick={() => onChange(o.v)}
        className={cn('-ml-px h-11 flex-1 cursor-pointer border px-3 text-[15px] transition-colors first:ml-0', value === o.v ? 'z-10 border-ink bg-cta text-cta-ink' : 'border-line-strong bg-page text-ink hover:border-ink')}>{o.label}</button>
    ))}
  </div>
);

// ---------- Maillot ----------
export function JerseySection({ it, reload }) {
  const [j, setJ] = useState(() => defaultJersey(it));
  const [newPatch, setNewPatch] = useState(null);
  const host = useRef(null), built = useRef(null);
  useEffect(() => setJ(defaultJersey(it)), [it.id]);
  useEffect(() => {
    let handle, alive = true;
    (async () => {
      const [{ buildJersey3D }, { mountViewer }] = await Promise.all([import('@legacy/jersey.js'), import('@legacy/viewer3d.js')]);
      await ensurePalette(it).catch(() => {});
      if (!alive || !host.current) return;
      built.current = buildJersey3D(defaultJersey(it), mainColor(it) || '#c8102e', it.palette?.[1]?.hex || null);
      handle = await mountViewer(host.current, built.current.object);
      if (!alive) handle?.dispose();
    })();
    return () => { alive = false; handle?.dispose(); };
  }, [it.id]);
  const save = async (patch) => {
    const next = { ...j, ...patch };
    setJ(next);
    built.current?.update(next, mainColor(it) || '#c8102e');
    await updateItem(it.id, { jersey: next });
    reload();
  };
  const live = (patch) => { const next = { ...j, ...patch }; setJ(next); built.current?.update(next, mainColor(it) || '#c8102e'); };
  const g = shopGroups(it);
  const presets = presetPatches(it).filter((p) => !(g.badge?.values || []).some((v) => v.label === p));
  const patches = [...new Set([...presets, ...(j.patches || [])])];
  const extra = optionsExtra(it, j);
  const shopSel = (grp, label) => (
    <Field key={grp.name} label={label || grp.name}>
      <Select value={j.shop?.[grp.name] || ''} onChange={(e) => save({ shop: { ...(j.shop || {}), [grp.name]: e.target.value } })}>
        <option value="">—</option>
        {grp.values.map((v) => <option key={v.label} value={v.label}>{v.label}{v.add ? ` (+${eur(v.add)})` : ''}</option>)}
      </Select>
    </Field>
  );
  return (
    <div className="flex flex-col gap-5">
      <div ref={host} className="aspect-[4/3] w-full bg-soft [&_canvas]:size-full" title="Fais tourner le maillot du doigt" aria-label="Aperçu 3D du maillot floqué" role="img" />
      <div className="grid grid-cols-2 items-end gap-3">
        <Field label="Nom floqué"><Input maxLength={16} value={j.name} onChange={(e) => live({ name: e.target.value.toUpperCase() })} onBlur={() => save({ name: j.name.trim() })} placeholder="MUSIALA" autoCapitalize="characters" spellCheck={false} /></Field>
        <Field label="Numéro"><Input inputMode="numeric" maxLength={3} value={j.number} onChange={(e) => live({ number: e.target.value.replace(/\D/g, '').slice(0, 3) })} onBlur={() => save({})} placeholder="10" /></Field>
        <Field label="Version"><Seg label="Version" value={j.version} onChange={(v) => save({ version: v })} options={(isBasket(it) ? ['Swingman', 'Authentic'] : ['Fan', 'Player']).map((v) => ({ v, label: v }))} /></Field>
        <Field label="Manches"><Seg label="Manches" value={j.sleeves} onChange={(v) => save({ sleeves: v })} options={[{ v: 'courtes', label: 'Courtes' }, { v: 'longues', label: 'Longues' }]} /></Field>
        {g.badge && shopSel(g.badge, 'Badge (proposé par la boutique)')}
        {g.flocage && shopSel(g.flocage, 'Flocage (boutique)')}
        {g.size && shopSel(g.size, 'Taille (boutique)')}
        {g.others.map((o) => shopSel(o))}
      </div>
      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-ink-2">Patchs souhaités</span>
        <div className="flex flex-wrap gap-2">
          {patches.map((p) => { const on = j.patches.includes(p); return <Button key={p} type="button" variant="chip" size="sm" aria-pressed={on} onClick={() => save({ patches: on ? j.patches.filter((x) => x !== p) : [...j.patches, p] })}>{p}</Button>; })}
          {newPatch === null ? <Button type="button" variant="ghost" size="sm" onClick={() => setNewPatch('')}><Plus />Autre patch</Button> : (
            <form className="flex w-full gap-2" onSubmit={(e) => { e.preventDefault(); if (newPatch.trim()) save({ patches: [...(j.patches || []), newPatch.trim()] }); setNewPatch(null); }}>
              <Input autoFocus aria-label="Nom du patch" value={newPatch} onChange={(e) => setNewPatch(e.target.value)} placeholder="Coupe du monde des clubs" className="h-11" />
              <Button type="submit" size="sm">Ajouter</Button>
            </form>
          )}
        </div>
      </div>
      {extra > 0 && <p className="m-0 text-[15px] tabular">Avec tes options : <b>{eur((bestPrice(it)?.price || 0) + extra)}</b> <span className="text-ink-2">(+{eur(extra)})</span></p>}
      {it.fx && <p className="m-0 text-[13px] text-ink-2">Prix converti depuis {it.fx.from}{it.priceOrig ? ` (${new Intl.NumberFormat('fr-FR', { style: 'currency', currency: it.priceOrig.currency }).format(it.priceOrig.amount)})` : ''} au taux du jour.</p>}
    </div>
  );
}

// ---------- Parfum ----------
const notesTxt = (a) => (a || []).join(', ');
const compare = (a, b) => {
  const all = (s) => [...(s?.top || []), ...(s?.heart || []), ...(s?.base || [])];
  const na = new Map(all(a).map((n) => [n.toLowerCase(), n])), nb = new Map(all(b).map((n) => [n.toLowerCase(), n]));
  const common = [...na.keys()].filter((k) => nb.has(k)).map((k) => na.get(k));
  return { common, onlyA: [...na.keys()].filter((k) => !nb.has(k)).map((k) => na.get(k)), onlyB: [...nb.keys()].filter((k) => !na.has(k)).map((k) => nb.get(k)), score: common.length / Math.max(1, Math.min(na.size, nb.size)) };
};
const Note = ({ n, hl }) => <span className={cn('px-2.5 py-1 text-[13px]', hl ? 'bg-promo text-promo-ink' : 'bg-soft')}>{n}</span>;

export function ScentSection({ it, db, reload }) {
  const sc = it.scent;
  const has = !!(sc && (sc.top?.length || sc.heart?.length || sc.base?.length));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [cmpId, setCmpId] = useState('');
  const others = db.items.filter((o) => o.id !== it.id && o.category === 'parfums' && o.scent && (o.scent.top?.length || o.scent.heart?.length || o.scent.base?.length));
  const cmp = others.find((o) => o.id === cmpId);
  const c = cmp ? compare(sc, cmp.scent) : null;
  const a = useRef(null), b = useRef(null);

  const lookup = async (auto = false) => {
    setBusy(true); setMsg('Recherche des notes de ce parfum…');
    try {
      const { searchPerfume, scentFrom } = await import('@legacy/perfume.js');
      const found = await searchPerfume(it.title, it.brand);
      if (!found.length) {
        await updateItem(it.id, { scentTried: true });
        setMsg('Parfum introuvable dans la base ouverte. Saisis ses notes ci-dessous.');
        if (!auto) toast.error('Parfum introuvable : saisis ses notes à la main');
      } else {
        await updateItem(it.id, { scent: scentFrom(found[0]), scentTried: true, scentCandidates: found.map((p) => ({ id: p.id, name: p.name, house: p.house })) });
        setMsg('');
        if (!auto) toast(`Notes trouvées : ${found[0].name}`);
      }
      reload();
    } catch (e) { setMsg('Base de parfums inaccessible pour le moment. Saisis les notes ci-dessous.'); if (!auto) toast.error(e.message); }
    setBusy(false);
  };
  useEffect(() => { if (!has && !it.scentTried) lookup(true); }, [it.id]);
  useEffect(() => {
    const ds = [];
    let alive = true;
    (async () => {
      if (!has) return;
      const { mountPyramid } = await import('@legacy/perfume.js');
      if (!alive) return;
      const color = mainColor(it) || '#ffd21f';
      if (cmp && a.current && b.current) {
        ds.push(mountPyramid(a.current, sc, { highlight: c.common, bottleColor: color }), mountPyramid(b.current, cmp.scent, { highlight: c.common, bottleColor: mainColor(cmp) || '#ff8fb0' }));
      } else if (a.current) ds.push(mountPyramid(a.current, sc, { bottleColor: color }));
    })();
    return () => { alive = false; ds.forEach((d) => d.dispose()); };
  }, [it.id, JSON.stringify(sc), cmpId]);

  const setNotes = (k, v) => {
    const list = v.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean).map((x) => x[0].toUpperCase() + x.slice(1));
    updateItem(it.id, { scent: { ...(sc || {}), [k]: list, source: sc?.source ? { ...sc.source, edited: true } : null } }).then(reload);
  };
  const pick = async (id) => {
    const { searchPerfume, scentFrom } = await import('@legacy/perfume.js');
    const p = (await searchPerfume(it.title, it.brand)).find((x) => x.id === id);
    if (p) { await updateItem(it.id, { scent: scentFrom(p) }); reload(); }
  };

  return (
    <div className="flex flex-col gap-5">
      {has ? (
        cmp ? (
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-2 gap-3">
              <figure className="m-0"><div ref={a} className="aspect-square bg-soft [&_canvas]:size-full" role="img" aria-label={`Pyramide de ${it.title}`} /><figcaption className="mt-2 line-clamp-2 text-[13px]">{it.title}</figcaption></figure>
              <figure className="m-0"><div ref={b} className="aspect-square bg-soft [&_canvas]:size-full" role="img" aria-label={`Pyramide de ${cmp.title}`} /><figcaption className="mt-2 line-clamp-2 text-[13px]">{cmp.title}</figcaption></figure>
            </div>
            <p className="m-0 text-[15px]"><b>{c.common.length ? `${c.common.length} note${c.common.length > 1 ? 's' : ''} en commun` : 'Aucune note en commun'}</b> : {c.score >= 0.5 ? 'parfums très proches' : c.score >= 0.25 ? 'un air de famille' : 'deux univers différents'}</p>
            {c.common.length > 0 && <div className="flex flex-wrap gap-1.5">{c.common.map((n) => <Note key={n} n={n} hl />)}</div>}
            <div className="grid grid-cols-2 gap-3 text-[13px] text-ink-2">
              <div className="flex flex-col gap-2">Seulement dans celui-ci<div className="flex flex-wrap gap-1.5 text-ink">{c.onlyA.map((n) => <Note key={n} n={n} />)}</div></div>
              <div className="flex flex-col gap-2">Seulement dans l'autre<div className="flex flex-wrap gap-1.5 text-ink">{c.onlyB.map((n) => <Note key={n} n={n} />)}</div></div>
            </div>
          </div>
        ) : <div ref={a} className="aspect-[4/3] w-full bg-soft [&_canvas]:size-full" role="img" aria-label="Pyramide olfactive en 3D" />
      ) : <p className="m-0 text-[15px] text-ink-2">{msg || "Notes inconnues pour l'instant : retrouve-les automatiquement ou saisis-les."}</p>}
      {has && sc.family && <p className="m-0 text-[15px]">Famille <b>{sc.family}</b>{sc.character?.length ? `, ${sc.character.slice(0, 3).join(', ')}` : ''}</p>}
      <div className="grid gap-3 md:grid-cols-3">
        {[['top', 'Notes de tête', 'Bergamote, Baie rose'], ['heart', 'Notes de cœur', 'Jasmin, Iris'], ['base', 'Notes de fond', 'Vanille, Santal, Musc']].map(([k, l, ph]) => (
          <Field key={k + notesTxt(sc?.[k])} label={l}><Input defaultValue={notesTxt(sc?.[k])} placeholder={ph} onBlur={(e) => e.target.value !== notesTxt(sc?.[k]) && setNotes(k, e.target.value)} /></Field>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => lookup(false)}>{busy ? 'Recherche…' : has ? 'Rechercher à nouveau' : 'Retrouver les notes'}</Button>
        {others.length > 0 && <Field label="Comparer avec" className="min-w-52 flex-1"><Select value={cmpId} onChange={(e) => setCmpId(e.target.value)}><option value="">—</option>{others.map((o) => <option key={o.id} value={o.id}>{o.title}</option>)}</Select></Field>}
      </div>
      {it.scentCandidates?.length > 1 && <Field label="Ce n'est pas le bon parfum ?"><Select value={sc?.source?.id || ''} onChange={(e) => pick(e.target.value)}>{it.scentCandidates.map((c2) => <option key={c2.id} value={c2.id}>{c2.name}, {c2.house}</option>)}</Select></Field>}
      {sc?.source?.name && <p className="m-0 text-[13px] text-ink-2">Notes : {sc.source.name} ({sc.source.house}) d'après la base ouverte Scento (CC BY 4.0){sc.source.guessed ? ', pyramide estimée à partir de la liste des notes' : ''}.</p>}
    </div>
  );
}

// ---------- Couleurs Pantone ----------
const Chip = ({ p, sel, note, onClick, small }) => (
  <button type="button" onClick={onClick} title={`PANTONE ${p.code} TCX ${p.name}`} aria-pressed={sel}
    className={cn('flex cursor-pointer flex-col border bg-page text-left transition-colors hover:border-ink', sel ? 'border-ink shadow-[inset_0_0_0_1px_var(--w-ink)]' : 'border-line', small ? 'w-[92px]' : 'w-[112px]')}>
    <span className={cn('block w-full', small ? 'h-14' : 'h-20')} style={{ background: p.hex }} />
    <span className="flex flex-col px-2 py-1.5 text-[11px] leading-tight"><b className="text-[11px]">PANTONE</b><span className="tabular">{p.code} TCX</span><em className="truncate not-italic text-ink-2">{p.name}</em>{note}</span>
  </button>
);

export function ColorsSection({ it, db, reload, onOpen }) {
  const [pal, setPal] = useState(it.palette || null);
  const [matches, setMatches] = useState(null);
  useEffect(() => {
    let alive = true;
    ensurePalette(it).then((p) => alive && setPal(p)).catch(() => alive && setPal([]));
    return () => { alive = false; };
  }, [it.id, it.image, it.tryonImage]);
  const main = mainColor({ ...it, palette: pal });
  useEffect(() => {
    if (!main) return;
    let alive = true;
    const piece = pieceOf(it);
    const others = db.items.filter((o) => o.id !== it.id && o.status === 'wish' && isClothing(o) && (!piece || !pieceOf(o) || PAIRS[piece].includes(pieceOf(o)))).slice(0, 16);
    Promise.all(others.map((o) => ensurePalette(o).catch(() => []))).then(() => {
      if (!alive) return;
      setMatches(others.filter((o) => mainColor(o)).map((o) => ({ o, h: harmony(main, mainColor(o)) })).filter((m) => m.h.score >= 0.8).sort((a, b) => b.h.score - a.h.score).slice(0, 6));
    });
    return () => { alive = false; };
  }, [it.id, main]);
  if (pal === null) return <p className="m-0 text-[15px] text-ink-2">Analyse de la photo…</p>;
  if (!pal.length) return <p className="m-0 text-[15px] text-ink-2">Impossible de lire les couleurs de la photo de cet article.</p>;
  const own = pal.map((c) => ({ ...nearestPantone(c.hex), pct: c.pct, src: c.hex }));
  const sug = suggestions(main);
  const copy = (p) => navigator.clipboard?.writeText(`PANTONE ${p.code} TCX ${p.name}`).then(() => toast(`Copié : PANTONE ${p.code} TCX`), () => {});
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-ink-2">Couleur détectée sur la photo{own.length > 1 ? ' : touche la bonne teinte si besoin' : ''}</span>
        <div className="flex flex-wrap gap-2">{own.map((p) => <Chip key={p.src} p={p} sel={p.src === main} note={own.length > 1 ? <small className="text-ink-2">{p.pct} %</small> : null} onClick={() => p.src !== main && updateItem(it.id, { colorOverride: p.src }).then(reload)} />)}</div>
      </div>
      {sug.families.map((f) => (
        <div key={f.label} className="flex flex-col gap-2">
          <span className="text-[15px]"><b>{f.label}</b> <span className="text-ink-2">{f.hint}</span></span>
          <div className="flex flex-wrap gap-2">{f.colors.map((p) => <Chip key={p.code} p={p} small onClick={() => copy(p)} />)}</div>
        </div>
      ))}
      <div className="flex flex-col gap-2">
        <span className="text-[15px] font-semibold">Dans ta wishlist, ça va avec</span>
        {matches === null ? <p className="m-0 text-[15px] text-ink-2">Analyse des couleurs…</p> : matches.length ? (
          <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 md:grid-cols-3">
            {matches.map(({ o, h }) => (
              <li key={o.id}><button type="button" onClick={() => onOpen(o.id)} className="flex w-full cursor-pointer flex-col gap-2 text-left">
                <span className="relative block aspect-square bg-photo">{o.image && <img src={o.image} alt="" className="photo-blend absolute inset-0 size-full object-contain p-3" />}</span>
                <span className="line-clamp-2 text-[13px] leading-snug">{o.title}</span>
                <span className="flex items-center gap-1.5 text-[13px] text-ink-2"><i className="inline-block size-3" style={{ background: mainColor(o) }} />{h.label}</span>
              </button></li>
            ))}
          </ul>
        ) : <p className="m-0 text-[15px] text-ink-2">Aucun autre vêtement de ta wishlist ne s'accorde vraiment. Les combos ci-dessus peuvent guider tes prochains ajouts.</p>}
      </div>
      <p className="m-0 text-[13px] text-ink-2">Références du nuancier Pantone TCX (textile). Les teintes affichées sont des approximations écran.</p>
    </div>
  );
}
