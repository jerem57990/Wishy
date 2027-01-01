// Règles métier de Wishy, reprises à l'identique de l'interface actuelle (src/app.js)
// pour que la nouvelle interface calcule les prix, baisses et totaux exactement de la même façon.

export const eur = (n, d = 2) => (n == null ? '—' : new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: d, minimumFractionDigits: d === 0 ? 0 : undefined }).format(n));
export const eur0 = (n) => eur(n, n != null && n % 1 ? 2 : 0);
export const monthKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };
export const ago = (iso) => {
  if (!iso) return '';
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 1) return "à l'instant";
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  return `il y a ${Math.round(h / 24)} j`;
};

// Relevés de prix plausibles : on écarte ceux plus de 3 fois au-dessus ou en dessous de la médiane
export const cleanHistory = (it) => {
  const h = (it.history || []).filter((x) => x.p > 0);
  if (h.length < 3) return h;
  const s = h.map((x) => x.p).sort((a, b) => a - b), med = s[Math.floor(s.length / 2)];
  return h.filter((x) => x.p <= med * 3 && x.p >= med / 3);
};
export const maxPrice = (it) => Math.max(it.price || 0, ...cleanHistory(it).map((h) => h.p));
export const bestPrice = (it) => {
  const all = [{ store: it.store, price: it.price, url: it.url }, ...(it.alternatives || [])].filter((x) => x.price);
  return all.sort((a, b) => a.price - b.price)[0] || null;
};
export const dropOf = (it) => {
  const seen = maxPrice(it), ref = Math.max(seen, it.listPrice || 0), cur = bestPrice(it)?.price;
  if (!ref || !cur || cur >= ref - 0.009) return null;
  return { from: ref, to: cur, pct: Math.round((1 - cur / ref) * 100), onSite: (it.listPrice || 0) > seen - 0.009 };
};
export const atTarget = (it) => it.targetPrice && bestPrice(it)?.price && bestPrice(it).price <= it.targetPrice;

// Stock des vêtements (relevé par stock-core.mjs) : 'back' pendant 7 jours après un retour, 'out' en rupture, sinon null.
// Une rupture non confirmée depuis 14 jours (site devenu illisible) n'est plus affichée.
const since = (iso) => Date.now() - (Date.parse(iso) || 0);
export const stockOf = (it) => {
  if (it.category !== 'vetements' || it.status !== 'wish') return null;
  const sameSize = (x) => (x.stockSize || '') === (it.size || '');
  const at = it.restockAlt ? (it.alternatives || []).find((a) => a.url === it.restockAlt.url) : it;
  if (it.lastRestockAt && since(it.lastRestockAt) < 7 * 86400e3 && at?.inStock && sameSize(at)) return 'back';
  return it.inStock === false && sameSize(it) && since(it.stockCheckedAt) < 14 * 86400e3 ? 'out' : null;
};
export const STOCK_LABEL = { back: 'De retour', out: 'Rupture' };

export const wishItems = (db) => db.items.filter((i) => i.status === 'wish');
export const userLists = (db) => (db.lists || []).filter((l) => l.kind !== 'xmas');
export const listItems = (db, L) => db.items.filter((i) => L.itemIds.includes(i.id));
export const sectionsOf = (L) => (L && !L.advent ? L.sections || [] : []);
export const sectionIdOf = (L, id) => { const s = L?.sectionOf?.[id]; return s && sectionsOf(L).some((x) => x.id === s) ? s : null; };

export function totalSaved(db) {
  let s = 0;
  for (const it of db.items) {
    if (it.status === 'wish') { const d = dropOf(it); if (d) s += d.from - d.to; }
    else if (it.boughtPrice != null) s += Math.max(0, maxPrice(it) - it.boughtPrice);
  }
  return s;
}

export const SORTS = {
  recent: { label: 'Plus récents', fn: (a, b) => (b.addedAt || '').localeCompare(a.addedAt || '') },
  drop: { label: 'Plus grosse baisse', fn: (a, b) => (dropOf(b)?.pct || 0) - (dropOf(a)?.pct || 0) },
  priceAsc: { label: 'Prix croissant', fn: (a, b) => (bestPrice(a)?.price ?? 1e9) - (bestPrice(b)?.price ?? 1e9) },
  priceDesc: { label: 'Prix décroissant', fn: (a, b) => (bestPrice(b)?.price ?? -1) - (bestPrice(a)?.price ?? -1) },
  priority: { label: 'Priorité', fn: (a, b) => (b.priority || 0) - (a.priority || 0) },
};

export const xmasYear = () => { const d = new Date(); return d.getMonth() === 0 && d.getDate() < 15 ? d.getFullYear() - 1 : d.getFullYear(); };
