import { useEffect, useMemo, useRef, useState } from 'react';
import { Toaster, toast } from 'sonner';
import { ChevronRight, Search, Settings2, Shirt } from 'lucide-react';
import { Header, BottomNav, Marquee } from '@/components/Chrome';
import { QuickView } from '@/components/QuickView';
import { Wishlist } from '@/pages/Wishlist';
import { Product } from '@/pages/Product';
import { Promos } from '@/pages/Promos';
import { Noel } from '@/pages/Noel';
import { Depenses } from '@/pages/Depenses';
import { Style } from '@/pages/Style';
import { Reglages, platform } from '@/pages/Reglages';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';
import { useDb } from '@/lib/useDb';
import { atTarget, bestPrice, dropOf, eur, wishItems, xmasYear } from '@/lib/wishy';

// Messages du bandeau : ce qui a bougé, ce qui est proche de l'objectif, la progression de Noël
function marqueeMessages(db) {
  const w = wishItems(db);
  const drops = w.map((i) => [i, dropOf(i)]).filter(([, d]) => d).sort((a, b) => b[1].pct - a[1].pct);
  const out = [];
  if (drops.length) out.push(`${drops.length} article${drops.length > 1 ? 's ont' : ' a'} baissé depuis l'ajout`);
  if (drops[0]) out.push(`${drops[0][0].title} à −${drops[0][1].pct} %`);
  const near = w.filter((i) => i.targetPrice && bestPrice(i)?.price > i.targetPrice).sort((a, b) => (bestPrice(a).price - a.targetPrice) - (bestPrice(b).price - b.targetPrice))[0];
  if (near) out.push(`Plus que ${eur(bestPrice(near).price - near.targetPrice)} pour ton prix cible sur ${near.title}`);
  const hits = w.filter(atTarget).length;
  if (hits) out.push(`${hits} prix cible${hits > 1 ? 's' : ''} atteint${hits > 1 ? 's' : ''}`);
  const plan = (db.lists || []).find((l) => l.kind === 'xmas' && l.year === xmasYear());
  const gifts = (plan?.people || []).flatMap((p) => p.gifts || []);
  if (gifts.length) out.push(`${gifts.filter((g) => g.bought).length} cadeau${gifts.length > 1 ? 'x' : ''} de Noël sur ${gifts.length} déjà acheté${gifts.length > 1 ? 's' : ''}`);
  return out;
}

function More({ go }) {
  return (
    <section className="mx-auto max-w-[720px] px-4 pb-32 pt-8">
      <h1 className="m-0 mb-6 text-[38px] font-semibold leading-none tracking-[-.035em]">Plus</h1>
      <ul className="m-0 list-none divide-y divide-line border-y border-line p-0">
        {[['style', Shirt, 'Style', "Ma coupe, cabine d'essayage IA et dressing 3D"], ['reglages', Settings2, 'Réglages', 'Compte, notifications, budget, sauvegarde']].map(([v, I, t, d]) => (
          <li key={v}><button onClick={() => go(v)} className="flex min-h-[72px] w-full cursor-pointer items-center gap-4 text-left">
            <I className="size-6" strokeWidth={1.5} /><span className="flex-1"><b className="block text-[17px] font-semibold">{t}</b><span className="text-[15px] text-ink-2">{d}</span></span><ChevronRight className="size-5 text-ink-2" />
          </button></li>
        ))}
      </ul>
    </section>
  );
}

function UpdateBanner() {
  const [u, setU] = useState(null);
  useEffect(() => { api.getUpdate?.().then(setU); api.on('update:status', setU); }, []);
  if (u?.status !== 'ready') return null;
  return (
    <div role="status" className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-promo px-4 py-2 text-[15px] text-promo-ink">
      Wishy {u.next} est prêt à être installé.
      <button className="cursor-pointer font-semibold underline underline-offset-4" onClick={() => api.installUpdate()}>Redémarrer maintenant</button>
    </div>
  );
}

export default function App() {
  const [db, reload] = useDb();
  const [view, setView] = useState('wishlist');
  const [openId, setOpenId] = useState(null);
  const [itemId, setItemId] = useState(null);
  const [listId, setListId] = useState(null);
  const [fitId, setFitId] = useState(null); // vêtement à montrer dans « Ma coupe »
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const addRef = useRef(null);
  const back = useRef({ view: 'wishlist', y: 0 });
  const messages = useMemo(() => (db ? marqueeMessages(db) : []), [db]);

  const go = (v) => { setOpenId(null); setView(v); if (v !== 'item') setItemId(null); window.scrollTo({ top: 0 }); };
  // Sur téléphone, un article s'ouvre en page entière ; sur PC, en aperçu rapide (comme une boutique)
  const showPage = (id) => { setOpenId(null); if (view !== 'item') back.current = { view, y: window.scrollY }; setItemId(id); setView('item'); };
  const open = (id) => (window.matchMedia('(max-width: 767px)').matches ? showPage(id) : setOpenId(id));
  const goBack = () => { const b = back.current; setView(b.view); setItemId(null); requestAnimationFrame(() => window.scrollTo({ top: b.y })); };

  // Messages de l'appli PC et ouverture d'un article depuis une notification
  const showRef = useRef(showPage); showRef.current = showPage;
  useEffect(() => {
    api.on('toast', (t) => (t.type === 'err' ? toast.error(t.text) : toast(t.text)));
    api.on('focus-item', (id) => showRef.current(id));
    const fromHash = () => { const m = location.hash.match(/item=([\w-]+)/); if (m) { showRef.current(m[1]); history.replaceState(null, '', location.pathname + location.search); } };
    addEventListener('hashchange', fromHash);
    setTimeout(fromHash, 300);
    return () => removeEventListener('hashchange', fromHash);
  }, []);

  if (!db) return <div className="grid min-h-dvh place-items-center text-ink-2">Chargement de ta wishlist…</div>;
  const promoCount = wishItems(db).filter((i) => dropOf(i) || atTarget(i)).length;
  const item = openId ? db.items.find((i) => i.id === openId) : null;
  const focusAdd = () => { go('wishlist'); setTimeout(() => { addRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); addRef.current?.focus({ preventScroll: true }); }, 60); };
  const desktop = platform === 'desktop';

  return (
    <>
      <UpdateBanner />
      <Marquee messages={messages} />
      <Header view={view} onView={go} promoCount={promoCount} searchOpen={searchOpen} onAdd={focusAdd} desktop={desktop}
        pinned={db.settings?.alwaysOnTop} onPin={async () => { await api.setSettings({ alwaysOnTop: !db.settings?.alwaysOnTop }); reload(); }}
        onSearch={() => { setSearchOpen((o) => !o); if (searchOpen) setQuery(''); else if (view !== 'wishlist') go('wishlist'); }} />
      {searchOpen && (
        <div className="border-b border-line bg-page">
          <label className="relative mx-auto block max-w-[1400px] px-4 py-3 md:px-12">
            <span className="sr-only">Rechercher dans ta wishlist</span>
            <Search aria-hidden="true" className="pointer-events-none absolute left-8 top-1/2 size-[18px] -translate-y-1/2 text-ink-2 md:left-16" />
            <Input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Rechercher un article, une marque, une boutique" className="pl-11" />
          </label>
        </div>
      )}
      <main>
        {view === 'wishlist' && <Wishlist db={db} reload={reload} query={query} addRef={addRef} onOpen={open} onOpenPage={showPage} listId={listId} setListId={setListId} />}
        {view === 'item' && <Product db={db} id={itemId} reload={reload} onBack={goBack} onOpen={showPage} onGoList={(id) => { setListId(id); go('wishlist'); }} onFit={(id) => { setFitId(id); go('style'); }} />}
        {view === 'promos' && <Promos db={db} onOpen={open} onBack={() => go('wishlist')} />}
        {view === 'noel' && <Noel db={db} reload={reload} />}
        {view === 'depenses' && <Depenses db={db} reload={reload} onSettings={() => go('reglages')} />}
        {view === 'style' && <Style db={db} reload={reload} fitId={fitId} onFitStarted={() => setFitId(null)} />}
        {view === 'reglages' && <Reglages db={db} reload={reload} />}
        {view === 'plus' && <More go={go} />}
      </main>
      <BottomNav view={view} onView={go} promoCount={promoCount} />
      {item && <QuickView item={item} onClose={() => setOpenId(null)} onChanged={reload} onDetails={showPage} />}
      <Toaster position="bottom-center" offset={88} toastOptions={{ unstyled: true, classNames: { toast: 'flex items-center gap-3 bg-cta px-5 py-3.5 text-[15px] text-cta-ink shadow-[0_12px_32px_-8px_rgba(0,0,0,.35)] before:size-2 before:shrink-0 before:rounded-full before:bg-promo', error: 'before:!bg-danger', actionButton: 'ml-2 min-h-11 shrink-0 cursor-pointer whitespace-nowrap font-semibold underline underline-offset-4' } }} />
    </>
  );
}
