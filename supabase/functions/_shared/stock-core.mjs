// Suivi du stock des vêtements : rupture, retour en stock, et quand prévenir.
// Partagé par l'app PC (main.js), la web app (web/web-api.js) et les fonctions Edge.
// supabase/functions/_shared/stock-core.mjs est une copie identique : garder les deux synchronisées.
//
// Champs posés sur l'article (et sur chaque alternative, sauf lastRestockAt / restock*) :
//   inStock         true / false, pour la taille souhaitée si la boutique détaille ses tailles
//   stockCheckedAt  dernière lecture concluante
//   stockSize       taille souhaitée au moment de cette lecture
//   sizesAvailable  tailles en stock, si elles sont lisibles
//   lastRestockAt   dernier retour en stock ; restockAlt = { store, price, url } s'il a eu lieu ailleurs
//   restockPushedAt retour en stock déjà annoncé sur le téléphone

const HOUR = 3600e3, DAY = 24 * HOUR;
const age = (iso, now) => Date.parse(now) - (Date.parse(iso) || 0);

/** Seuls les vêtements encore souhaités sont suivis. */
export const watchesStock = (it) => !!it && it.category === 'vetements' && it.status === 'wish' && !!it.url;

const WORDS = { SMALL: 'S', MEDIUM: 'M', LARGE: 'L', XSMALL: 'XS', XLARGE: 'XL', XXS: '2XS', XXXS: '3XS', XXL: '2XL', XXXL: '3XL', XXXXL: '4XL' };
const LETTER = /^(?:\d?XS|S|M|L|\dXL|XL)$/;
function norm(s) {
  const t = String(s || '').toUpperCase().replace(/,(?=5\b)/g, '.').replace(/\b(?:TAILLE|SIZE|POINTURE|EU|FR)\b/g, ' ').replace(/^X-(?=SMALL|LARGE)/, 'X').replace(/\s+/g, ' ').trim();
  return WORDS[t] || t;
}
// « S/M » → S et M ; « 32/34 » (tour de taille / longueur) reste entier
function parts(s) {
  const n = norm(s);
  const split = n.split(/[/|-]/).map(norm);
  if (split.length > 1 && split.every((x) => LETTER.test(x))) return [n, ...split];
  const jean = n.match(/^W?(\d{2})\s?[/X ]?\s?L?(\d{2})$/);
  return [jean ? `${jean[1]}/${jean[2]}` : n.replace(/^W\s?(?=\d{2}$)/, '')];
}
/** « S ou M », « W32 ou S/M », « XL ( gris ) » → liste de tailles acceptées. */
export function wantedSizes(size) {
  return String(size || '').replace(/\([^)]*\)/g, ' ').split(/\s+(?:ou|or|et)\s+|[,;+]\s+|[;+]/i).map(norm).filter(Boolean);
}
// un tour de taille seul (« W32 ») convient à toutes les longueurs (« W32 L34 »)
const matches = (want, label) => { const b = parts(label); return parts(want).some((x) => b.includes(x) || (/^\d{2}$/.test(x) && b.some((y) => y.startsWith(`${x}/`)))); };

/** Stock lu pour la taille souhaitée : true, false, ou null si on ne sait pas. */
export function stockFor(info, size) {
  if (!info || !info.ok || info.inStock == null) return null;
  const want = wantedSizes(size);
  if (!want.length || !info.sizesAvailable) return info.inStock;
  if (info.sizesAvailable.some((s) => want.some((w) => matches(w, s)))) return true;
  if ((info.sizes || []).some((s) => want.some((w) => matches(w, s)))) return false;
  return info.inStock ? null : false; // ta taille n'apparaît pas chez cette boutique
}

/**
 * Enregistre une lecture sur un article ou une alternative.
 * Une lecture sans réponse claire ne change rien.
 * @returns {boolean} vrai si c'est un retour en stock (rupture → disponible)
 */
export function readStock(target, size, info, now) {
  const seen = stockFor(info, size);
  if (seen == null) return false;
  // la boutique détaillait ses tailles et ne les donne plus : lecture partielle, on l'ignore
  if (target.sizesAvailable && !info.sizesAvailable && age(target.stockCheckedAt, now) < 14 * DAY) return false;
  const sameSize = (target.stockSize || '') === (size || '');
  const back = seen && target.inStock === false && sameSize;
  target.inStock = seen;
  target.stockCheckedAt = now;
  target.stockSize = size || '';
  target.sizesAvailable = info.sizesAvailable || null;
  return back;
}

/** Article + alternatives déjà lus : pose lastRestockAt si l'un d'eux vient de revenir en stock. */
export function trackStock(it, info, altInfos, now) {
  if (!watchesStock(it)) return false;
  const main = readStock(it, it.size, info, now);
  const alts = (it.alternatives || []).filter((a, i) => altInfos?.[i] && readStock(a, it.size, altInfos[i], now));
  if (main) { it.lastRestockAt = now; delete it.restockAlt; return true; }
  // l'article est toujours en rupture, mais une autre boutique vient de le remettre en vente
  if (it.inStock === false && alts.length) {
    const a = alts.sort((x, y) => (x.price || 1e9) - (y.price || 1e9))[0];
    it.lastRestockAt = now;
    it.restockAlt = { store: a.store, price: a.price || null, url: a.url };
    return true;
  }
  return false;
}

/** Le retour en stock est-il toujours d'actualité ? Renvoie { store, price } ou null. */
export function liveRestock(it, now, maxAge = 2 * DAY) {
  if (!watchesStock(it) || !it.lastRestockAt || age(it.lastRestockAt, now) > maxAge) return null;
  if (it.restockAlt) {
    const a = (it.alternatives || []).find((x) => x.url === it.restockAlt.url);
    return a && a.inStock ? { store: a.store, price: a.price } : null;
  }
  return it.inStock ? { store: it.store, price: it.price } : null;
}

/** Retour en stock pas encore annoncé sur le téléphone (il a pu être détecté par l'app PC). */
export const restockPending = (it) => !!it && !!it.lastRestockAt && it.restockPushedAt !== it.lastRestockAt;

/** À annoncer maintenant ? Une seule fois par retour en stock. Renvoie { store, price } ou null. */
export function takeRestock(it, now) {
  if (!restockPending(it)) return null;
  const last = it.restockPushedAt;
  it.restockPushedAt = it.lastRestockAt;
  // le PC et le serveur ont vu le même retour à quelques minutes d'écart
  if (last && Math.abs(Date.parse(it.lastRestockAt) - Date.parse(last)) < HOUR) return null;
  return liveRestock(it, now);
}

/** Texte de la notification, identique sur le téléphone et sur le PC. */
export function restockMessage(it, where, fmt) {
  const size = String(it.size || '').trim();
  return {
    title: `✅ De retour en stock : ${String(it.title).slice(0, 50)}`,
    body: `${where.price ? `${fmt(where.price)} chez` : 'Chez'} ${where.store}${size ? ` · taille ${size}` : ''}`,
  };
}
