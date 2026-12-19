// En-tête collant, bandeau défilant et barre d'onglets du téléphone
import { Heart, Tag, Gift, ChartColumn, Ellipsis, Search, Plus, ShoppingBag, X, Minus, Square, Pin } from 'lucide-react';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export const VIEWS = [
  { id: 'wishlist', label: 'Wishlist', Icon: Heart },
  { id: 'promos', label: 'Promos', Icon: Tag },
  { id: 'noel', label: 'Noël', Icon: Gift },
  { id: 'depenses', label: 'Dépenses', Icon: ChartColumn },
  { id: 'plus', label: 'Plus', Icon: Ellipsis, mobileOnly: true },
  { id: 'style', label: 'Style', desktopOnly: true },
  { id: 'reglages', label: 'Réglages', desktopOnly: true },
];

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <span className="grid size-[26px] place-items-center rounded-[7px] bg-promo text-promo-ink"><ShoppingBag className="size-[15px]" strokeWidth={2.4} /></span>
      <span className="text-[22px] font-bold tracking-[-.04em]">wishy</span>
    </span>
  );
}

export function Marquee({ messages }) {
  if (!messages.length) return null;
  const row = [...messages, ...messages];
  return (
    <div className="flex h-9 items-center overflow-hidden bg-cta text-[13px] text-cta-ink md:h-10 md:text-sm" aria-label={messages.join('. ')}>
      <div className="flex w-max animate-marquee" aria-hidden="true">
        {row.map((m, i) => <span key={i} className="whitespace-nowrap px-10">{m}</span>)}
      </div>
    </div>
  );
}

// Boutons de la fenêtre (appli PC sans cadre Windows)
function WindowControls({ pinned, onPin }) {
  const b = 'grid size-11 cursor-pointer place-items-center text-ink-2 transition-colors hover:bg-soft hover:text-ink [-webkit-app-region:no-drag]';
  return (
    <div className="ml-1 flex items-center border-l border-line pl-1">
      <button className={cn(b, pinned && 'text-ink')} aria-pressed={!!pinned} aria-label="Garder au premier plan" title="Garder au premier plan" onClick={onPin}><Pin className="size-4" fill={pinned ? 'currentColor' : 'none'} /></button>
      <button className={b} aria-label="Réduire" onClick={() => api.minimize()}><Minus className="size-4" /></button>
      <button className={b} aria-label="Agrandir" onClick={() => api.maximize()}><Square className="size-3.5" /></button>
      <button className={cn(b, 'hover:bg-danger hover:text-white')} aria-label="Masquer dans la barre des tâches" onClick={() => api.hide()}><X className="size-4" /></button>
    </div>
  );
}

export function Header({ view, onView, promoCount, searchOpen, onSearch, onAdd, desktop, pinned, onPin }) {
  return (
    <header className={cn('sticky top-0 z-30 border-b border-line bg-page/95 backdrop-blur-sm', desktop && '[-webkit-app-region:drag] [&_button]:[-webkit-app-region:no-drag]')}>
      <div className={cn('mx-auto flex h-16 max-w-[1400px] items-center gap-2 pl-4 pr-2 md:h-[76px] md:gap-8 md:px-12', desktop && 'md:pr-2')}>
        <button onClick={() => onView('wishlist')} className="cursor-pointer" aria-label="Wishy, accueil"><Logo /></button>
        <nav aria-label="Navigation principale" className="hidden flex-1 justify-center gap-7 md:flex">
          {VIEWS.filter((v) => !v.mobileOnly).map((v) => (
            <button key={v.id} onClick={() => onView(v.id)} aria-current={view === v.id || (v.id === 'wishlist' && view === 'item') ? 'page' : undefined}
              className={cn('relative cursor-pointer py-2.5 text-[15px] transition-colors hover:text-ink', view === v.id ? 'font-semibold text-ink' : 'text-ink-2')}>
              {v.label}
              {v.id === 'promos' && promoCount > 0 && <span className="ml-1.5 inline-grid min-w-5 place-items-center bg-promo px-1 text-xs font-bold text-promo-ink tabular">{promoCount}</span>}
              <span className={cn('absolute inset-x-0 -bottom-px h-[1.5px] origin-left bg-ink transition-transform duration-200', view === v.id ? 'scale-x-100' : 'scale-x-0')} />
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <Button variant="ghost" size="icon" aria-label={searchOpen ? 'Fermer la recherche' : 'Rechercher'} aria-expanded={searchOpen} onClick={onSearch}>
            {searchOpen ? <X /> : <Search />}
          </Button>
          <Button size="icon" className="md:hidden" aria-label="Ajouter un article" onClick={onAdd}><Plus /></Button>
          <Button className="hidden md:inline-flex" size="sm" onClick={onAdd}><Plus />Ajouter un article</Button>
          {desktop && <WindowControls pinned={pinned} onPin={onPin} />}
        </div>
      </div>
    </header>
  );
}

export function BottomNav({ view, onView, promoCount }) {
  return (
    <nav aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-page/95 px-2 pb-[max(10px,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-sm md:hidden">
      {VIEWS.filter((v) => !v.desktopOnly).map(({ id, label, Icon }) => {
        const on = view === id || (id === 'plus' && ['style', 'reglages'].includes(view)) || (id === 'wishlist' && view === 'item');
        return (
          <button key={id} onClick={() => onView(id)} aria-current={on ? 'page' : undefined}
            className={cn('relative flex min-h-[52px] flex-1 cursor-pointer flex-col items-center justify-center gap-1 text-[11px] transition-colors', on ? 'font-bold text-ink' : 'font-medium text-ink-2')}>
            <Icon className="size-6" strokeWidth={1.6} fill={on && id === 'wishlist' ? 'currentColor' : 'none'} />
            {label}
            {id === 'promos' && promoCount > 0 && <span className="absolute left-1/2 top-0.5 ml-1.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-promo px-1 text-[11px] font-bold text-promo-ink tabular">{promoCount}</span>}
          </button>
        );
      })}
    </nav>
  );
}
