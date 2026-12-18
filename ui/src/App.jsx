import { useMemo, useRef, useState } from 'react';
import { Toaster } from 'sonner';
import { Search } from 'lucide-react';
import { Header, BottomNav, Marquee, VIEWS } from '@/components/Chrome';
import { QuickView } from '@/components/QuickView';
import { Wishlist } from '@/pages/Wishlist';
import { Product } from '@/pages/Product';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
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

export default function App() {
  const [db, reload] = useDb();
  const [view, setView] = useState('wishlist');
  const [openId, setOpenId] = useState(null);
  const [itemId, setItemId] = useState(null);
  const [listId, setListId] = useState(null);
  const back = useRef({ view: 'wishlist', y: 0 });
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const addRef = useRef(null);
  const messages = useMemo(() => (db ? marqueeMessages(db) : []), [db]);

  if (!db) return <div className="grid min-h-dvh place-items-center text-ink-2">Chargement de ta wishlist…</div>;
  const promoCount = wishItems(db).filter((i) => dropOf(i) || atTarget(i)).length;
  const item = openId ? db.items.find((i) => i.id === openId) : null;
  const go = (v) => { setView(v); window.scrollTo({ top: 0 }); };
  // Sur téléphone, un article s'ouvre en page entière ; sur PC, en aperçu rapide (comme une boutique)
  const showPage = (id) => { setOpenId(null); if (view !== 'item') back.current = { view, y: window.scrollY }; setItemId(id); setView('item'); };
  const open = (id) => (window.matchMedia('(max-width: 767px)').matches ? showPage(id) : setOpenId(id));
  const goBack = () => { const b = back.current; setView(b.view); setItemId(null); requestAnimationFrame(() => window.scrollTo({ top: b.y })); };
  const focusAdd = () => { go('wishlist'); setTimeout(() => { addRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' }); addRef.current?.focus({ preventScroll: true }); }, 50); };

  return (
    <>
      <Marquee messages={messages} />
      <Header view={view} onView={go} promoCount={promoCount} searchOpen={searchOpen} onAdd={focusAdd}
        onSearch={() => { setSearchOpen((o) => !o); if (searchOpen) setQuery(''); }} />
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
        {view === 'wishlist' ? (
          <Wishlist db={db} reload={reload} query={query} addRef={addRef} onOpen={open} listId={listId} setListId={setListId} />
        ) : view === 'item' ? (
          <Product db={db} id={itemId} reload={reload} onBack={goBack} onOpen={showPage} onGoList={(id) => { setListId(id); go('wishlist'); }} />
        ) : (
          <section className="mx-auto flex max-w-[1400px] flex-col items-start gap-4 px-4 pb-32 pt-16 md:px-12">
            <h1 className="m-0 text-4xl font-semibold tracking-[-.03em]">{VIEWS.find((v) => v.id === view)?.label}</h1>
            <p className="m-0 max-w-[52ch] text-base text-ink-2">Cet écran passe au nouveau style à la prochaine étape. Il fonctionne toujours normalement dans la version actuelle de Wishy.</p>
            <Button variant="outline" onClick={() => go('wishlist')}>Retour à la wishlist</Button>
          </section>
        )}
      </main>
      <BottomNav view={view} onView={go} promoCount={promoCount} />
      <QuickView item={item} onClose={() => setOpenId(null)} onChanged={reload} onDetails={showPage} />
      <Toaster position="bottom-center" offset={88} toastOptions={{ unstyled: true, classNames: { toast: 'flex items-center gap-3 bg-cta px-5 py-3.5 text-[15px] text-cta-ink shadow-[0_12px_32px_-8px_rgba(0,0,0,.35)] before:size-2 before:rounded-full before:bg-promo' } }} />
    </>
  );
}
