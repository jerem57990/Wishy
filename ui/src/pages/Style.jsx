// Style : ma coupe (mannequin à tes mensurations), cabine d'essayage IA (ta photo + un haut/bas de la wishlist)
// et dressing 3D (penderie + miroir).
// Même logique que l'appli actuelle : api.tryOn, api.getPhoto/setPhoto, looks, src/wardrobe.js, src/colors.js.
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Camera, Download, Heart, Sparkles, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FitRoom } from '@/components/fit/FitRoom';
import api, { isDemo } from '@/lib/api';
import { harmony, hexToLch, nearestPantone, outfitVerdict, pantoneByName } from '@legacy/colors.js';
import { PAIRS, PIECES, ensurePalette, isClothing, mainColor, pieceOf } from '@/lib/item';
import { bestPrice, eur, eur0 } from '@/lib/wishy';
import { cn } from '@/lib/utils';

const lookCache = new Map();
const STAPLES = {
  bottom: ['Dark Denim', 'Navy Blazer', 'Jet Black', 'Charcoal Gray', 'Khaki', 'Ecru', 'Oatmeal', 'Olive Branch', 'Camel', 'Chocolate Brown'],
  top: ['Bright White', 'Ecru', 'Neutral Gray', 'Navy Blazer', 'Jet Black', 'Oatmeal', 'Camel', 'Classic Blue', 'Burgundy', 'Olive Branch'],
};
const verdictLabel = (v) => (v.level === 'top' ? 'Bel accord' : v.level === 'ok' ? 'Ça passe' : 'Risqué');

function Swatch({ hex, label, small }) {
  const p = nearestPantone(hex);
  return (
    <button type="button" title={`PANTONE ${p.code} TCX ${p.name}`} onClick={() => navigator.clipboard?.writeText(`PANTONE ${p.code} TCX ${p.name}`).then(() => toast(`Copié : PANTONE ${p.code} TCX`), () => {})}
      className={cn('flex cursor-pointer flex-col border border-line bg-page text-left hover:border-ink', small ? 'w-[84px]' : 'w-24')}>
      <span className="block h-12 w-full" style={{ background: p.hex }} />
      <span className="px-2 py-1.5 text-[11px] leading-tight"><b>{p.code}</b><br /><span className="text-ink-2">{label || p.name}</span></span>
    </button>
  );
}

function Picker({ db, outfit, setSlot, tick }) {
  const clothes = db.items.filter((i) => i.category === 'vetements' || pieceOf(i));
  const notes = { shoes: "affichées avec la tenue, pas encore enfilées par l'IA" };
  return (
    <div className="flex flex-col gap-6">
      {Object.entries(PIECES).map(([slot, p]) => {
        const list = clothes.filter((i) => pieceOf(i) === slot);
        const refs = PAIRS[slot].map((k) => mainColor(db.items.find((x) => x.id === outfit[k]))).filter(Boolean);
        const good = (i) => mainColor(i) && refs.length && refs.every((r) => harmony(r, mainColor(i)).score >= 0.85);
        return (
          <div key={slot} className="flex flex-col gap-2">
            <h3 className="m-0 text-[15px] font-semibold">{p.label}{notes[slot] && <span className="ml-2 text-[13px] font-normal text-ink-2">{notes[slot]}</span>}</h3>
            {list.length ? (
              <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                {list.map((i) => {
                  const on = outfit[slot] === i.id, src = i.tryonImage || i.image;
                  return (
                    <button key={i.id + tick} type="button" aria-pressed={on} onClick={() => setSlot(slot, i.id)} title={`${i.title}, ${eur(bestPrice(i)?.price)}${good(i) ? ', couleurs assorties' : ''}`}
                      className={cn('relative size-[84px] shrink-0 cursor-pointer bg-photo transition-[box-shadow] duration-150', on ? 'shadow-[inset_0_0_0_2px_var(--w-ink)]' : 'hover:shadow-[inset_0_0_0_1px_var(--w-line-strong)]')}>
                      {src && <img src={src} alt={i.title} referrerPolicy="no-referrer" className="photo-blend absolute inset-0 size-full object-contain p-2" />}
                      {good(i) && !on && <Heart aria-hidden="true" className="absolute right-1 top-1 size-4 fill-promo text-promo-ink" strokeWidth={1.5} />}
                      {mainColor(i) && <span className="absolute bottom-1 left-1 size-3 border border-page" style={{ background: mainColor(i) }} />}
                    </button>
                  );
                })}
              </div>
            ) : <p className="m-0 text-[15px] text-ink-2">{{ top: 'Aucun haut', bottom: 'Aucun bas', shoes: 'Aucune paire de chaussures' }[slot]} dans ta wishlist. Ajoute un vêtement, ou choisis son type dans sa fiche.</p>}
          </div>
        );
      })}
    </div>
  );
}

function Harmony({ items }) {
  const chosen = Object.entries(items).filter(([, i]) => i && mainColor(i));
  if (!chosen.length) return null;
  const v = outfitVerdict(chosen.map(([, i]) => mainColor(i)));
  const empty = ['bottom', 'top'].find((k) => !items[k]);
  const base = chosen[0][1];
  let ideas = [];
  if (empty) {
    const ref = mainColor(base), refL = hexToLch(ref)[0];
    ideas = pantoneByName(...STAPLES[empty]).filter((p) => harmony(ref, p.hex).score >= 0.85 && Math.abs(p.lab[0] - refL) > 12).slice(0, 4);
  }
  return (
    <div className="flex flex-col gap-3 border-t border-line pt-5">
      <h3 className="m-0 text-[15px] font-semibold">Harmonie des couleurs</h3>
      <div className="flex flex-wrap gap-2">{chosen.map(([k, i]) => <Swatch key={k} hex={mainColor(i)} label={PIECES[k].label} small />)}</div>
      {v && <p className="m-0 text-[15px]"><b className={cn('mr-2 px-2 py-0.5 text-[13px]', v.level === 'top' ? 'bg-promo text-promo-ink' : v.level === 'ok' ? 'bg-soft' : 'bg-danger text-white')}>{verdictLabel(v)}</b>{v.label}</p>}
      {ideas.length > 0 && <>
        <p className="m-0 text-[15px]"><b>Idées pour le {PIECES[empty].label.toLowerCase()}</b> <span className="text-ink-2">d'après « {base.title} »</span></p>
        <div className="flex flex-wrap gap-2">{ideas.map((p) => <Swatch key={p.code} hex={p.hex} small />)}</div>
      </>}
    </div>
  );
}

function Stage({ photo, lookUrl, busy, caption, onFile }) {
  const [before, setBefore] = useState(false);
  if (!photo) {
    return (
      <label className="flex aspect-[3/4] w-full cursor-pointer flex-col items-center justify-center gap-4 border border-dashed border-line-strong bg-soft p-8 text-center transition-colors hover:border-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">
        <Camera className="size-10" strokeWidth={1.3} />
        <b className="text-xl font-semibold">Ajoute une photo de toi</b>
        <span className="max-w-[32ch] text-[15px] text-ink-2">En pied, de face, bras le long du corps, sur un fond simple et bien éclairé.</span>
        <span className="mt-2 inline-flex h-12 items-center bg-cta px-6 text-[15px] font-semibold text-cta-ink">Choisir une photo</span>
        <input type="file" accept="image/*" className="sr-only" onChange={onFile} />
      </label>
    );
  }
  return (
    <figure className="relative m-0 aspect-[3/4] w-full overflow-hidden bg-soft">
      <img src={before || !lookUrl ? photo : lookUrl} alt={lookUrl && !before ? 'Résultat de l’essayage' : 'Ta photo'} className="absolute inset-0 size-full object-contain" />
      {busy && <motion.div aria-hidden="true" className="absolute inset-x-0 h-24 bg-gradient-to-b from-transparent via-promo/40 to-transparent" animate={{ top: ['-20%', '100%'] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'linear' }} />}
      {caption.length > 0 && <figcaption className="absolute inset-x-3 bottom-3 flex flex-wrap gap-1.5">{caption.map((i) => <span key={i.id} className="bg-page/90 px-2 py-1 text-[13px] backdrop-blur-sm">{i.title}</span>)}</figcaption>}
      <div className="absolute right-3 top-3 flex flex-col items-end gap-2">
        {lookUrl && <Button size="sm" variant="outline" className="bg-page" onPointerDown={() => setBefore(true)} onPointerUp={() => setBefore(false)} onPointerLeave={() => setBefore(false)} onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && setBefore(true)} onKeyUp={() => setBefore(false)}>Maintiens : avant</Button>}
        {lookUrl && <Button size="sm" variant="outline" className="bg-page" onClick={() => { const a = document.createElement('a'); a.href = lookUrl; a.download = `wishy-tenue-${Date.now()}.jpg`; a.click(); }}><Download />Télécharger</Button>}
        <label className="inline-flex h-11 cursor-pointer items-center gap-2 border border-ink bg-page px-4 text-[15px] font-semibold">Changer de photo<input type="file" accept="image/*" className="sr-only" onChange={onFile} /></label>
      </div>
    </figure>
  );
}

function Dressing({ db, outfit, setSlot, onTry }) {
  const host = useRef(null), mirror = useRef(null), wd = useRef(null);
  const [empty, setEmpty] = useState(false);
  const [pop, setPop] = useState(0);
  const list = db.items.filter((i) => i.status === 'wish' && isClothing(i));
  useEffect(() => () => { wd.current?.dispose?.(); wd.current = null; }, []);
  useEffect(() => {
    let alive = true;
    (async () => {
      if (!list.length) return setEmpty(true);
      await Promise.all(list.map((i) => ensurePalette(i).catch(() => [])));
      const items = list.map((i) => ({ id: i.id, title: i.title, hex: mainColor(i) || '#c9cbd4', image: i.tryonImage || i.image, _it: i }));
      if (!alive || !host.current) return;
      if (!wd.current) {
        const { createWardrobe } = await import('@legacy/wardrobe.js');
        const proxied = async (it) => { const src = it.tryonImage || it.image; if (!src) return null; if (src.startsWith('data:') || isDemo) return src; return api.imageData(src).catch(() => null); };
        wd.current = createWardrobe(host.current, { imageData: (x) => proxied(x._it), onPick: (x) => { setSlot(pieceOf(x._it) || 'top', x._it.id, true); setPop((p) => p + 1); }, dropZone: () => mirror.current });
      }
      const sig = items.map((x) => x.id + x.hex).join();
      if (wd.current.sig !== sig) { wd.current.sig = sig; wd.current.setItems(items); }
    })().catch((e) => console.warn(e));
    return () => { alive = false; };
  }, [db]);
  const o = Object.fromEntries(Object.keys(PIECES).map((k) => [k, db.items.find((i) => i.id === outfit[k]) || null]));
  const hexes = Object.values(o).filter(Boolean).map(mainColor).filter(Boolean);
  const v = hexes.length > 1 ? outfitVerdict(hexes) : null;
  return (
    <div className="grid gap-8 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="flex flex-col gap-3">
        {empty ? <p className="grid aspect-[4/3] place-items-center bg-soft p-8 text-center text-ink-2">Ajoute des vêtements à ta wishlist pour remplir ta penderie.</p>
          : <div ref={host} className="aspect-[4/3] w-full bg-soft [&_canvas]:size-full" role="img" aria-label="Penderie 3D de ta wishlist" />}
        <p className="m-0 text-[13px] text-ink-2">Fais glisser la penderie. Touche le vêtement au centre, ou tire-le vers le bas, pour l'envoyer au miroir.</p>
      </div>
      <motion.div ref={mirror} key={pop} initial={pop ? { scale: 0.97 } : false} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 400, damping: 15 }} className="flex flex-col gap-4 border border-line p-5">
        <h3 className="m-0 text-[17px] font-semibold">Le miroir</h3>
        {Object.entries(PIECES).map(([k, p]) => (
          <div key={k} className="flex min-h-[72px] items-center gap-3 border-b border-line pb-3 last:border-b-0">
            <span className="relative grid size-14 shrink-0 place-items-center bg-photo text-[13px] text-ink-2">{o[k] ? (o[k].tryonImage || o[k].image) && <img src={o[k].tryonImage || o[k].image} alt="" className="photo-blend absolute inset-0 size-full object-contain p-1.5" /> : p.label[0]}</span>
            <span className="min-w-0 flex-1"><span className="block text-[13px] text-ink-2">{p.label}</span><span className="block truncate text-[15px]">{o[k]?.title || 'Vide'}</span></span>
            {o[k] && <Button variant="ghost" size="icon" aria-label={`Retirer ${p.label.toLowerCase()}`} onClick={() => setSlot(k, null)}><X /></Button>}
          </div>
        ))}
        <p className="m-0 text-[15px] text-ink-2">{v ? <><b className="text-ink">{verdictLabel(v)}</b> : {v.label}</> : 'Envoie au moins un haut ou un bas dans le miroir.'}</p>
        <Button size="lg" disabled={!(o.top || o.bottom)} onClick={onTry}><Sparkles />Essayer cette tenue avec l'IA</Button>
      </motion.div>
    </div>
  );
}

const TABS = {
  coupe: { tab: 'Ma coupe', title: 'Ma coupe', text: 'Tes mensurations, les vraies mesures du vêtement : compare les tailles et vois comment il tombe sur toi.' },
  cabine: { tab: 'Cabine IA', title: "Cabine d'essayage", text: "Choisis un haut et un bas de ta wishlist : l'IA les enfile sur ta photo. Elle montre le style et la matière, pas la taille." },
  dressing: { tab: 'Dressing 3D', title: 'Dressing 3D', text: "Ta wishlist sur une penderie. Compose ta tenue dans le miroir, puis essaie-la avec l'IA." },
};

export function Style({ db, reload, fitId, onFitStarted }) {
  const [tab, setTab] = useState('coupe');
  const [outfit, setOutfit] = useState(() => {
    const o = {};
    for (const slot of ['top', 'bottom']) { const f = db.items.find((i) => i.status === 'wish' && pieceOf(i) === slot); if (f) o[slot] = f.id; }
    return o;
  });
  const [photo, setPhoto] = useState(null);
  const [look, setLook] = useState({ id: null, url: null });
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const [tick, setTick] = useState(0);
  const [lookImgs, setLookImgs] = useState({});

  useEffect(() => { api.getPhoto().then(setPhoto); api.on('tryon:progress', (p) => setProgress(p)); }, []);
  // couleurs manquantes calculées en arrière-plan, puis on redessine une fois
  useEffect(() => {
    const missing = db.items.filter((i) => i.status === 'wish' && isClothing(i) && !(i.palette && i.paletteSrc === (i.tryonImage || i.image)) && (i.tryonImage || i.image));
    if (missing.length) Promise.all(missing.map((i) => ensurePalette(i).catch(() => []))).then(() => setTick((t) => t + 1));
  }, []);
  useEffect(() => {
    (async () => {
      const out = {};
      for (const l of db.looks || []) { if (!lookCache.has(l.id)) lookCache.set(l.id, await api.getLook(l.id)); out[l.id] = lookCache.get(l.id); }
      setLookImgs(out);
    })();
  }, [db.looks]);

  const items = Object.fromEntries(Object.keys(PIECES).map((k) => [k, db.items.find((i) => i.id === outfit[k]) || null]));
  const setSlot = (slot, id, force) => { setOutfit((o) => ({ ...o, [slot]: force ? id : o[slot] === id ? null : id })); setLook({ id: null, url: null }); navigator.vibrate?.(8); };
  const total = Object.values(items).reduce((s, i) => s + (i ? bestPrice(i)?.price || 0 : 0), 0);

  const onFile = (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file || !file.type.startsWith('image/')) return toast.error('Choisis une image (JPG ou PNG)');
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        // photo redimensionnée (1024 px de haut max) avant enregistrement, comme avant
        const k = Math.min(1, 1024 / img.height);
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
        const url = cv.toDataURL('image/jpeg', 0.92);
        await api.setPhoto(url);
        setPhoto(url); setLook({ id: null, url: null });
        if (img.width / img.height > 0.95) toast('Astuce : une photo en hauteur (en pied) donne de meilleurs résultats');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };
  const tryOn = async () => {
    setTab('cabine');
    if (!photo) return toast.error("Ajoute une photo de toi pour lancer l'essayage");
    setBusy(true); setLook({ id: null, url: null }); setProgress({ text: 'Démarrage…', pct: 2 });
    const r = await api.tryOn({ topId: items.top?.id, bottomId: items.bottom?.id, shoesId: items.shoes?.id });
    setBusy(false); setProgress(null);
    if (r.ok) { lookCache.set(r.look.id, r.dataUrl); setLook({ id: r.look.id, url: r.dataUrl }); await reload(); toast('Tenue prête, enregistrée dans « Mes tenues »'); }
    else toast.error(r.error);
  };
  const showLook = async (l) => { const url = lookCache.get(l.id) || (await api.getLook(l.id)); setLook({ id: l.id, url }); setOutfit({ top: l.topId, bottom: l.bottomId, shoes: l.shoesId }); setTab('cabine'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  const delLook = async (l) => { await api.deleteLook(l.id); if (look.id === l.id) setLook({ id: null, url: null }); await reload(); toast('Tenue supprimée'); };
  const caption = Object.values(items).filter(Boolean);
  const label = busy ? 'Essayage en cours…' : !photo ? 'Ajoute ta photo pour commencer' : !items.top && !items.bottom ? 'Choisis un haut ou un bas' : 'Essayer la tenue';

  return (
    <section className="mx-auto max-w-[1400px] px-4 pb-32 pt-8 md:px-12 md:pb-20 md:pt-12">
      <header className="mb-8 flex flex-col gap-5 border-b border-line pb-8 md:mb-10 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-3">
          <h1 className="m-0 text-[38px] font-semibold leading-none tracking-[-.035em] md:text-[56px]">{TABS[tab].title}</h1>
          <p className="m-0 max-w-[56ch] text-base text-ink-2 md:text-[17px]">{TABS[tab].text}</p>
        </div>
        <div role="tablist" aria-label="Mode" className="flex">
          {Object.entries(TABS).map(([k, { tab: l }]) => (
            <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={cn('-ml-px h-11 flex-1 cursor-pointer whitespace-nowrap border px-3 text-[15px] md:flex-none md:px-5 font-medium first:ml-0', tab === k ? 'z-10 border-ink bg-cta text-cta-ink' : 'border-line-strong bg-page hover:border-ink')}>{l}</button>
          ))}
        </div>
      </header>

      {tab === 'coupe' ? <FitRoom db={db} reload={reload} startId={fitId} onStarted={onFitStarted} /> : tab === 'dressing' ? <Dressing db={db} outfit={outfit} setSlot={setSlot} onTry={tryOn} /> : (
        <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] md:gap-12">
          <Stage photo={photo} lookUrl={look.url} busy={busy} caption={caption} onFile={onFile} />
          <div className="flex flex-col gap-6">
            <Picker db={db} outfit={outfit} setSlot={setSlot} tick={tick} />
            <p className="m-0 flex items-baseline justify-between border-t border-line pt-4 text-[15px]"><span className="text-ink-2">Total de la tenue</span><b className="text-xl font-semibold tabular">{eur(total)}</b></p>
            <Harmony items={items} />
            <div className="flex flex-col gap-3">
              {progress && (
                <div className="flex flex-col gap-2" role="status">
                  <div className="h-1.5 bg-line"><motion.div className="h-1.5 bg-promo" animate={{ width: Math.max(2, progress.pct || 0) + '%' }} /></div>
                  <span className="text-[13px] text-ink-2 tabular">{progress.text}{progress.pct ? `  ${progress.pct} %` : ''}</span>
                </div>
              )}
              <Button size="lg" disabled={busy || !photo || (!items.top && !items.bottom)} onClick={tryOn}><Sparkles />{label}</Button>
              <p className="m-0 text-[13px] text-ink-2">Ta photo et celles des vêtements sont envoyées au modèle d'IA gratuit Leffa, sur Hugging Face, le temps de l'essayage. Compte 30 s à 1 min par vêtement.</p>
            </div>
          </div>
        </div>
      )}

      {tab !== 'coupe' && (db.looks || []).length > 0 && (
        <div className="mt-14 flex flex-col gap-5">
          <h2 className="m-0 text-2xl font-semibold tracking-[-.02em]">Mes tenues</h2>
          <ul className="m-0 grid list-none grid-cols-2 gap-x-3 gap-y-6 p-0 md:grid-cols-4 lg:grid-cols-5">
            {db.looks.map((l) => {
              const its = [l.topId, l.bottomId, l.shoesId].map((id) => db.items.find((i) => i.id === id)).filter(Boolean);
              return (
                <li key={l.id} className="group relative flex flex-col gap-2">
                  <button onClick={() => showLook(l)} className={cn('relative aspect-[3/4] w-full cursor-pointer overflow-hidden bg-soft', look.id === l.id && 'shadow-[inset_0_0_0_2px_var(--w-ink)]')} aria-label={`Tenue : ${l.titles.join(' + ')}`}>
                    {lookImgs[l.id] && <img src={lookImgs[l.id]} alt="" className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105" />}
                  </button>
                  <span className="flex justify-between text-[13px] text-ink-2 tabular"><b className="text-[15px] font-semibold text-ink">{eur0(its.reduce((s, i) => s + (bestPrice(i)?.price || 0), 0))}</b>{new Date(l.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span>
                  <Button variant="outline" size="icon" className="absolute right-2 top-2 bg-page" aria-label="Supprimer cette tenue" onClick={() => delLook(l)}><X /></Button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
