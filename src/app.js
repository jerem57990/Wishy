import { createHeroScene, createBarsScene } from './scenes.js';
import { haptic } from './touch.js';
import { isJersey, isBasket, presetPatches, shopGroups, defaultJersey, optionsExtra, jerseySummary } from './jersey.js';
import { extractPalette, suggestions, nearestPantone, harmony, outfitVerdict, pantoneByName, hexToLch } from './colors.js';

// ---------------------------------------------------------------------------
// Pont vers Electron (ou démo en mémoire si on ouvre la page dans un navigateur)
// ---------------------------------------------------------------------------
const api = window.api || (await import('./demo-api.js')).default;
const isDemo = !window.api;

// ---------------------------------------------------------------------------
// Constantes
// ---------------------------------------------------------------------------
const CATS = {
  vetements: { label: 'Vêtements', emoji: '👕', color: '#ff4f81' },
  jeux: { label: 'Jeux vidéo', emoji: '🎮', color: '#4f7cff' },
  tech: { label: 'Tech', emoji: '💻', color: '#17171c' },
  maison: { label: 'Maison', emoji: '🛋️', color: '#0fae7b' },
  livres: { label: 'Livres', emoji: '📚', color: '#a35cff' },
  sport: { label: 'Sport', emoji: '⚽', color: '#ff8a3d' },
  parfums: { label: 'Parfums', emoji: '🌸', color: '#e05aa8' },
  cadeaux: { label: 'Cartes cadeaux', emoji: '🎁', color: '#ff6b4a' },
  autre: { label: 'Autre', emoji: '✨', color: '#f5b800' },
};

// Sites fiables où chercher le même article, selon la catégorie
const SHOPS = {
  common: [
    { name: 'Idealo', url: (q) => `https://www.idealo.fr/prechcat.html?q=${q}` },
    { name: 'Google Shopping', url: (q) => `https://www.google.com/search?tbm=shop&q=${q}` },
    { name: 'Amazon', url: (q) => `https://www.amazon.fr/s?k=${q}` },
  ],
  vetements: [
    { name: 'Zalando', url: (q) => `https://www.zalando.fr/catalogue/?q=${q}` },
    { name: 'ASOS', url: (q) => `https://www.asos.com/fr/search/?q=${q}` },
    { name: 'Courir', url: (q) => `https://www.courir.com/fr/search?q=${q}` },
    { name: 'Vinted', url: (q) => `https://www.vinted.fr/catalog?search_text=${q}` },
  ],
  jeux: [
    { name: 'Instant Gaming', url: (q) => `https://www.instant-gaming.com/fr/rechercher/?q=${q}` },
    { name: 'Micromania', url: (q) => `https://www.micromania.fr/search?q=${q}` },
    { name: 'Fnac', url: (q) => `https://www.fnac.com/SearchResult/ResultList.aspx?Search=${q}` },
    { name: 'Steam', url: (q) => `https://store.steampowered.com/search/?term=${q}` },
  ],
  tech: [
    { name: 'LDLC', url: (q) => `https://www.ldlc.com/recherche/${q}/` },
    { name: 'Boulanger', url: (q) => `https://www.boulanger.com/resultats?tr=${q}` },
    { name: 'Fnac', url: (q) => `https://www.fnac.com/SearchResult/ResultList.aspx?Search=${q}` },
    { name: 'Back Market', url: (q) => `https://www.backmarket.fr/fr-fr/search?q=${q}` },
  ],
  maison: [
    { name: 'IKEA', url: (q) => `https://www.ikea.com/fr/fr/search/?q=${q}` },
    { name: 'Maisons du Monde', url: (q) => `https://www.maisonsdumonde.com/FR/fr/search?q=${q}` },
    { name: 'Cdiscount', url: (q) => `https://www.cdiscount.com/search/10/${q}.html` },
  ],
  parfums: [
    { name: 'Notino', url: (q) => `https://www.notino.fr/search.asp?exps=${q}` },
    { name: 'Sephora', url: (q) => `https://www.sephora.fr/recherche?q=${q}` },
    { name: 'Nocibé', url: (q) => `https://www.nocibe.fr/fr/search?q=${q}` },
    { name: 'Marionnaud', url: (q) => `https://www.marionnaud.fr/search?text=${q}` },
    { name: 'Douglas (DE)', url: (q) => `https://www.douglas.de/de/search?q=${q}` },
    { name: 'Scento (échantillons)', url: (q) => `https://www.scento.com/search?q=${q}` },
  ],
  livres: [
    { name: 'Fnac', url: (q) => `https://www.fnac.com/SearchResult/ResultList.aspx?Search=${q}` },
    { name: 'Cultura', url: (q) => `https://www.cultura.com/search/results?search_query=${q}` },
    { name: 'Decitre', url: (q) => `https://www.decitre.fr/rechercher/result?q=${q}` },
  ],
  sport: [
    { name: 'Decathlon', url: (q) => `https://www.decathlon.fr/search?Ntt=${q}` },
    { name: 'Intersport', url: (q) => `https://www.intersport.fr/search/?q=${q}` },
    { name: 'Foot Locker', url: (q) => `https://www.footlocker.fr/fr/search?query=${q}` },
  ],
  autre: [{ name: 'Cdiscount', url: (q) => `https://www.cdiscount.com/search/10/${q}.html` }, { name: 'Fnac', url: (q) => `https://www.fnac.com/SearchResult/ResultList.aspx?Search=${q}` }],
};

const PIECES = {
  top: { label: 'Haut', words: ['t-shirt', 'tee', 'pull', 'sweat', 'hoodie', 'veste', 'chemise', 'polo', 'manteau', 'doudoune', 'maillot', 'top', 'gilet', 'blouson', 'parka', 'jacket', 'shirt'] },
  bottom: { label: 'Bas', words: ['jean', 'pantalon', 'short', 'jogging', 'jupe', 'cargo', 'chino', 'legging', 'pants', 'bermuda'] },
  shoes: { label: 'Chaussures', words: ['sneakers', 'baskets', 'chaussures', 'bottes', 'boots', 'air max', 'air force', 'jordan', 'dunk', 'samba', 'gazelle', 'running', 'mocassins', 'derbies', 'shoe'] },
};

// ---------------------------------------------------------------------------
// Utilitaires
// ---------------------------------------------------------------------------
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const eur = (n, d = 2) => (n == null ? '—' : new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: d, minimumFractionDigits: d === 0 ? 0 : undefined }).format(n));
const eur0 = (n) => eur(n, n != null && n % 1 ? 2 : 0);
const monthKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}`; };
const monthName = (d, opt = { month: 'long', year: 'numeric' }) => new Date(d).toLocaleDateString('fr-FR', opt);
const ago = (iso) => {
  if (!iso) return '';
  const m = Math.round((Date.now() - new Date(iso)) / 60000);
  if (m < 1) return "à l'instant";
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  return `il y a ${Math.round(h / 24)} j`;
};
const firstPrice = (it) => (it.history?.length ? it.history[0].p : it.price);
// Relevés de prix plausibles : on écarte ceux plus de 3 fois au-dessus ou en dessous de la médiane
// (erreur de lecture d'une boutique), pour l'affichage et le calcul des promos
const cleanHistory = (it) => {
  const h = (it.history || []).filter((x) => x.p > 0);
  if (h.length < 3) return h;
  const s = h.map((x) => x.p).sort((a, b) => a - b), med = s[Math.floor(s.length / 2)];
  return h.filter((x) => x.p <= med * 3 && x.p >= med / 3);
};
const maxPrice = (it) => Math.max(it.price || 0, ...cleanHistory(it).map((h) => h.p));
const bestPrice = (it) => {
  const all = [{ store: it.store, price: it.price, url: it.url }, ...(it.alternatives || [])].filter((x) => x.price);
  return all.sort((a, b) => a.price - b.price)[0] || null;
};
const dropOf = (it) => {
  // référence : le prix le plus haut observé, ou le prix barré affiché par la boutique
  const seen = maxPrice(it), ref = Math.max(seen, it.listPrice || 0), cur = bestPrice(it)?.price;
  if (!ref || !cur || cur >= ref - 0.009) return null;
  return { from: ref, to: cur, pct: Math.round((1 - cur / ref) * 100), onSite: (it.listPrice || 0) > seen - 0.009 };
};
const atTarget = (it) => it.targetPrice && bestPrice(it)?.price && bestPrice(it).price <= it.targetPrice;
const pieceOf = (it) => {
  if (it.piece) return it.piece;
  const t = (it.title || '').toLowerCase();
  for (const [k, p] of Object.entries(PIECES)) if (p.words.some((w) => t.includes(w))) return k;
  return null;
};
const cleanQuery = (t) => encodeURIComponent((t || '').replace(/[|–\-:].*$/, '').replace(/\s+/g, ' ').trim().split(' ').slice(0, 7).join(' '));

// ---------- Couleurs Pantone ----------
const isClothing = (it) => it && (it.category === 'vetements' || !!pieceOf(it));
const mainColor = (it) => it?.colorOverride || it?.palette?.[0]?.hex || null;
const palettePending = new Map();
function ensurePalette(it) {
  const src = it?.tryonImage || it?.image;
  if (!src) return Promise.resolve([]);
  if (it.palette && it.paletteSrc === src) return Promise.resolve(it.palette);
  if (palettePending.has(it.id)) return palettePending.get(it.id);
  const pr = (async () => {
    const data = src.startsWith('data:') || isDemo ? src : await api.imageData(src);
    const pal = data ? await extractPalette(data) : [];
    it.palette = pal;
    it.paletteSrc = src;
    await api.updateItem(it.id, { palette: pal, paletteSrc: src });
    return pal;
  })();
  palettePending.set(it.id, pr);
  pr.finally(() => palettePending.delete(it.id));
  return pr;
}
function chipHTML(p, { size = '', note = '', sel = false, data = '' } = {}) {
  return `<button class="pchip ${size} ${sel ? 'sel' : ''}" ${data} title="PANTONE ${p.code} TCX ${esc(p.name)} — cliquer pour copier"><i style="background:${p.hex}"></i><span class="pc-cap"><b>PANTONE</b><span>${p.code} TCX</span><em>${esc(p.name)}</em>${note}</span></button>`;
}
const PAIRS = { top: ['bottom', 'shoes'], bottom: ['top', 'shoes'], shoes: ['top', 'bottom'] };

async function fillColors(it) {
  const box = $('#dColors');
  if (!box) return;
  const pal = await ensurePalette(it);
  if (ui.openId !== it.id || !$('#dColors')) return;
  if (!pal.length) { $('#dColors').innerHTML = '<h4>Couleurs et combos Pantone</h4><p class="muted" style="font-size:13px">Impossible de lire les couleurs de la photo de cet article.</p>'; return; }
  const main = mainColor(it);
  const sug = suggestions(main);
  const own = pal.map((c) => ({ ...nearestPantone(c.hex), pct: c.pct, src: c.hex }));
  let html = `<h4>Couleurs et combos Pantone</h4>
    <p class="d-sub">Couleur détectée sur la photo${own.length > 1 ? ' : touche la bonne teinte si besoin' : ''}</p>
    <div class="pchips">${own.map((p) => chipHTML(p, { sel: p.src === main, note: own.length > 1 ? `<small>${p.pct} %</small>` : '', data: `data-main="${p.src}"` })).join('')}</div>`;
  for (const f of sug.families) html += `<p class="d-sub"><strong>${f.label}</strong> · ${f.hint}</p><div class="pchips">${f.colors.map((p) => chipHTML(p, { size: 's', data: 'data-copy' })).join('')}</div>`;

  // Articles de la wishlist qui vont bien avec
  const piece = pieceOf(it);
  const others = db.items.filter((o) => o.id !== it.id && o.status === 'wish' && isClothing(o) && (!piece || !pieceOf(o) || PAIRS[piece].includes(pieceOf(o)))).slice(0, 16);
  html += `<div id="dMatches"><p class="d-sub"><strong>Dans ta wishlist, ça va avec</strong></p><p class="muted" style="font-size:13px">Analyse des couleurs…</p></div>`;
  html += '<p class="fineprint">Références du nuancier Pantone TCX (textile). Les teintes affichées sont des approximations écran.</p>';
  $('#dColors').innerHTML = html;

  await Promise.all(others.map(ensurePalette));
  if (ui.openId !== it.id || !$('#dMatches')) return;
  const matches = others.filter((o) => mainColor(o)).map((o) => ({ o, h: harmony(main, mainColor(o)) })).filter((m) => m.h.score >= 0.8).sort((a, b) => b.h.score - a.h.score).slice(0, 6);
  $('#dMatches').innerHTML = `<p class="d-sub"><strong>Dans ta wishlist, ça va avec</strong></p>` + (matches.length
    ? `<ul class="matches">${matches.map(({ o, h }) => `<li><button data-goto="${o.id}">${thumbHTML(o)}<span><b>${esc(o.title)}</b><small><i style="background:${mainColor(o)}"></i>${h.label}</small></span></button></li>`).join('')}</ul>`
    : '<p class="muted" style="font-size:13px">Aucun autre vêtement de ta wishlist ne s\'accorde vraiment. Les combos ci-dessus peuvent guider tes prochains ajouts.</p>');
}

function thumbHTML(it, cls = 'thumb') {
  const c = CATS[it.category] || CATS.autre;
  const img = it.image ? `<img src="${esc(it.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : '';
  return `<div class="${cls}">${img || c.emoji}${img ? `<span class="cat-dot">${c.emoji}</span>` : ''}</div>`;
}

function sparkSVG(it, w = 96, h = 34) {
  const pts = (it.history || []).map((x) => x.p);
  if (pts.length < 2) return `<svg class="spark" viewBox="0 0 ${w} ${h}"></svg>`;
  const min = Math.min(...pts), max = Math.max(...pts), span = max - min || 1;
  const d = pts.map((p, i) => `${i ? 'L' : 'M'}${((i / (pts.length - 1)) * (w - 4) + 2).toFixed(1)} ${(h - 4 - ((p - min) / span) * (h - 8)).toFixed(1)}`).join(' ');
  const down = pts.at(-1) < pts[0];
  return `<svg class="spark" viewBox="0 0 ${w} ${h}"><path d="${d}" stroke="${down ? '#0fae7b' : pts.at(-1) > pts[0] ? '#ff4f81' : '#9a9daf'}" /></svg>`;
}

function toast(text, type = 'ok') {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = text;
  $('#toasts').append(el);
  setTimeout(() => el.remove(), 3200);
}

function confetti(fromEl) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const r = fromEl.getBoundingClientRect();
  const colors = ['#ffd21f', '#f5b800', '#ff4f81', '#4f7cff', '#0fae7b'];
  for (let i = 0; i < 26; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.background = colors[i % colors.length];
    c.style.left = r.left + r.width / 2 + 'px';
    c.style.top = r.top + r.height / 2 + 'px';
    document.body.append(c);
    const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 160;
    c.animate(
      [{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * v}px, ${Math.sin(a) * v + 140}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }],
      { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' }
    ).onfinish = () => c.remove();
  }
}

// ---------------------------------------------------------------------------
// État
// ---------------------------------------------------------------------------
let db = await api.getDb();
const ui = { cat: 'all', q: '', sort: 'recent', monthOffset: 0, openId: null, list: null, selecting: false, sel: new Set() };
let hero, bars;
const outfit = { top: null, bottom: null, shoes: null };
const cab = { photo: null, lookId: null, lookUrl: null, busy: false, init: false };
const lookCache = new Map();

// ---------------------------------------------------------------------------
// Rendu
// ---------------------------------------------------------------------------
function render() {
  renderHero();
  renderListsBar();
  renderChips();
  renderList();
  renderPromos();
  renderDash();
  renderXmas();
  renderCabinePick();
  renderLooks();
  renderSettings();
  if (ui.style === 'dressing' && $('#view-cabine').classList.contains('active')) initWardrobe();
  if (ui.openId) openDrawer(ui.openId, true);
}

function wishItems() { return db.items.filter((i) => i.status === 'wish'); }

function totalSaved() {
  let s = 0;
  for (const it of db.items) {
    if (it.status === 'wish') { const d = dropOf(it); if (d) s += d.from - d.to; }
    else if (it.boughtPrice != null) s += Math.max(0, maxPrice(it) - it.boughtPrice);
  }
  return s;
}

function renderHero() {
  const w = wishItems();
  const total = w.reduce((s, i) => s + (bestPrice(i)?.price || 0), 0);
  $('#heroTotal').textContent = eur0(Math.round(total * 100) / 100);
  $('#heroCount').textContent = w.length;
  $('#heroSaved').textContent = eur0(Math.round(totalSaved()));
  const mk = monthKey(new Date());
  $('#heroMonth').textContent = eur0(db.purchases.filter((p) => monthKey(p.date) === mk).reduce((s, p) => s + p.price, 0));
  $('#lastCheck').textContent = db.lastGlobalCheck ? `Dernière vérification ${ago(db.lastGlobalCheck)}` : 'Les prix sont vérifiés automatiquement en arrière-plan.';
  hero?.setGiftCount(w.length);
  const promoN = w.filter((i) => dropOf(i) || atTarget(i)).length;
  $('#promoBadge').hidden = !promoN;
  $('#promoBadge').textContent = promoN;
}

function renderChips() {
  const w = wishItems();
  const counts = w.reduce((m, i) => ((m[i.category] = (m[i.category] || 0) + 1), m), {});
  const chips = [['all', 'Tout', '', w.length], ...Object.entries(CATS).filter(([k]) => counts[k]).map(([k, c]) => [k, c.label, c.emoji, counts[k]])];
  if (ui.cat !== 'all' && !counts[ui.cat]) ui.cat = 'all';
  $('#catChips').innerHTML = chips.map(([k, l, e, n]) => `<button class="chip ${ui.cat === k ? 'active' : ''}" data-cat="${k}" role="tab" aria-selected="${ui.cat === k}">${e ? `<span>${e}</span>` : ''}${l}<small>${n}</small></button>`).join('');
}

// Stock des vêtements : mêmes règles que stockOf dans ui/src/lib/wishy.js
const since = (iso) => Date.now() - (Date.parse(iso) || 0);
function stockOf(it) {
  if (it.category !== 'vetements' || it.status !== 'wish') return null;
  const sameSize = (x) => (x.stockSize || '') === (it.size || '');
  const at = it.restockAlt ? (it.alternatives || []).find((a) => a.url === it.restockAlt.url) : it;
  if (it.lastRestockAt && since(it.lastRestockAt) < 7 * 86400e3 && at?.inStock && sameSize(at)) return 'back';
  return it.inStock === false && sameSize(it) && since(it.stockCheckedAt) < 14 * 86400e3 ? 'out' : null;
}

function rowHTML(it) {
  const c = CATS[it.category] || CATS.autre;
  const best = bestPrice(it);
  const d = dropOf(it);
  const badges = [];
  if (d) badges.push(`<span class="pill drop" title="${d.onSite ? 'Prix barré affiché par la boutique' : 'Baisse depuis l\'ajout'}">−${d.pct} %</span>`);
  if (atTarget(it)) badges.push('<span class="pill target">Prix cible</span>');
  const stock = stockOf(it);
  if (stock) badges.push(stock === 'back' ? '<span class="pill target">De retour</span>' : '<span class="pill bought">Rupture</span>');
  if (it.status === 'bought') badges.push('<span class="pill bought">Acheté</span>');
  const otherShop = best && best.store !== it.store ? ` · moins cher chez ${esc(best.store)}` : '';
  const on = ui.sel.has(it.id);
  return `<li class="row ${on ? 'sel' : ''}" data-id="${it.id}" tabindex="0" ${ui.selecting ? `role="checkbox" aria-checked="${on}"` : ''}>
    <div class="thumb-wrap"><span class="check ${on ? 'on' : ''}" aria-hidden="true">${on ? '✓' : ''}</span>${thumbHTML(it)}</div>
    <div class="r-main">
      <div class="r-title">${esc(it.title)}</div>
      <div class="r-sub"><span>${esc(it.store || '')}</span><span class="prio" title="Priorité">${'★'.repeat(it.priority || 0)}</span>${it.fetchError && !it.price ? `<span class="warn">Prix à saisir</span>` : `<span>${c.label}${otherShop}</span>`}</div>
    </div>
    ${sparkSVG(it)}
    <div class="r-price"><strong>${eur(best?.price)}</strong>${d ? `<s>${eur(d.from)}</s> ` : ''}${badges.join(' ')}</div>
    <svg class="r-more" viewBox="0 0 24 24"><path d="M9 6l6 6-6 6" /></svg>
  </li>`;
}

const userLists = () => (db.lists || []).filter((l) => l.kind !== 'xmas');
function currentList() { return userLists().find((l) => l.id === ui.list) || null; }
function renderList() {
  const L = currentList();
  if (ui.list && !L) ui.list = null;
  let items = L ? db.items.filter((i) => L.itemIds.includes(i.id)) : wishItems();
  if (!L || !sectionsOf(L).some((x) => x.id === ui.section)) ui.section = null;
  if (L && ui.section) items = items.filter((i) => sectionIdOf(L, i.id) === ui.section);
  if (ui.cat !== 'all') items = items.filter((i) => i.category === ui.cat);
  if (ui.q) { const q = ui.q.toLowerCase(); items = items.filter((i) => (i.title + ' ' + i.store + ' ' + (i.brand || '')).toLowerCase().includes(q)); }
  const by = {
    recent: (a, b) => b.addedAt.localeCompare(a.addedAt),
    drop: (a, b) => (dropOf(b)?.pct || 0) - (dropOf(a)?.pct || 0),
    priceAsc: (a, b) => (bestPrice(a)?.price ?? 1e9) - (bestPrice(b)?.price ?? 1e9),
    priceDesc: (a, b) => (bestPrice(b)?.price ?? -1) - (bestPrice(a)?.price ?? -1),
    priority: (a, b) => (b.priority || 0) - (a.priority || 0),
  };
  items.sort(by[ui.sort]);
  ui.visible = items.map((i) => i.id);
  $('#itemList').classList.toggle('selecting', ui.selecting);
  $('#itemList').classList.toggle('dnd', !!(L && sectionsOf(L).length));
  const secs = sectionsOf(L);
  if (L && secs.length && !ui.section) {
    // regroupe par sous-catégorie, dans l'ordre choisi, puis « Sans sous-catégorie »
    const groups = [...secs.map((x) => [x, items.filter((i) => sectionIdOf(L, i.id) === x.id)]), [{ id: '', name: 'Sans sous-catégorie' }, items.filter((i) => !sectionIdOf(L, i.id))]].filter(([, a]) => a.length);
    ui.visible = groups.flatMap(([, a]) => a.map((i) => i.id));
    $('#itemList').innerHTML = groups.map(([x, a]) => `<li class="sec-head" data-drop-sec="${x.id}"><span>${esc(x.name)}</span><small>${a.length} · ${eur(a.filter((i) => i.status === 'wish').reduce((s, i) => s + (bestPrice(i)?.price || 0), 0))}</small></li>${a.map(rowHTML).join('')}`).join('');
  } else $('#itemList').innerHTML = items.map(rowHTML).join('');
  $('#emptyState').hidden = wishItems().length > 0 || !!L;
  renderListHead(L, items);
  renderAdvent(L);
  renderSelBar();
}

function renderPromos() {
  const items = wishItems().filter((i) => dropOf(i) || atTarget(i)).sort((a, b) => (dropOf(b)?.pct || 0) - (dropOf(a)?.pct || 0));
  $('#promoList').innerHTML = items.map(rowHTML).join('');
  $('#promoEmpty').hidden = items.length > 0;
}

// --- Sous-listes ---
const listItems = (L) => db.items.filter((i) => L.itemIds.includes(i.id));
async function saveLists(lists) { db.lists = lists; await api.setLists(lists); }
function renderListsBar() {
  const lists = userLists();
  $('#listsBar').innerHTML = `<button class="lchip ${!ui.list ? 'active' : ''}" data-list="">Toute la wishlist</button>`
    + lists.map((l) => `<button class="lchip ${ui.list === l.id ? 'active' : ''}" data-list="${l.id}">${esc(l.name)}<small>${listItems(l).length}</small></button>`).join('')
    + '<button class="lchip add" data-newlist>＋ Nouvelle liste</button>'
    + '<button class="lchip add create" data-manual>✎ Créer un article</button>'
    + '<button class="lchip add advent-chip" data-newadvent>🎄 Calendrier de l\'Avent</button>';
}
// ---------- Sous-catégories d'une liste ----------
const sectionsOf = (L) => (L && !L.advent ? L.sections || [] : []);
const sectionIdOf = (L, id) => { const s = L?.sectionOf?.[id]; return s && sectionsOf(L).some((x) => x.id === s) ? s : null; };
async function setSection(listId, ids, sectionId) {
  await saveLists(db.lists.map((l) => {
    if (l.id !== listId) return l;
    const sectionOf = { ...(l.sectionOf || {}) };
    for (const id of ids) { if (sectionId) sectionOf[id] = sectionId; else delete sectionOf[id]; }
    return { ...l, sectionOf };
  }));
}
async function addSection(L) {
  const name = await askText('Nouvelle sous-catégorie', `Dans « ${L.name} » (ex. Maman, Déco, Pour moi)`, '', 'Ajouter');
  if (!name) return null;
  const sec = { id: newId(), name };
  await saveLists(db.lists.map((l) => (l.id === L.id ? { ...l, sections: [...(l.sections || []), sec] } : l)));
  return sec;
}
function openSectionMenu(anchor, L, ids, onDone) {
  const m = $('#listMenu');
  const secs = sectionsOf(L);
  m.innerHTML = '<p class="lm-title">Ranger dans…</p>' + secs.map((x) => `<button data-sec="${x.id}">${esc(x.name)}</button>`).join('') + '<button data-sec="">Sans sous-catégorie</button><hr><button data-sec="__new">＋ Nouvelle sous-catégorie…</button>';
  m.hidden = false;
  const r = anchor.getBoundingClientRect();
  m.style.left = Math.max(10, Math.min(r.left, innerWidth - m.offsetWidth - 10)) + 'px';
  m.style.top = (r.top - m.offsetHeight - 8 > 10 ? r.top - m.offsetHeight - 8 : r.bottom + 8) + 'px';
  m.onclick = async (e) => {
    const b = e.target.closest('[data-sec]');
    if (!b) return;
    m.hidden = true;
    let sid = b.dataset.sec;
    if (sid === '__new') { const sec = await addSection(L); if (!sec) return; sid = sec.id; }
    await setSection(L.id, ids, sid || null);
    onDone?.();
    render();
  };
}
function renderListHead(L, items) {
  const h = $('#listHead');
  h.hidden = !L;
  if (!L) return;
  const total = items.filter((i) => i.status === 'wish').reduce((s, i) => s + (bestPrice(i)?.price || 0), 0);
  h.classList.toggle('is-advent', !!L.advent);
  h.innerHTML = `<div><h3>${L.advent ? '🎄 ' : ''}${esc(L.name)}</h3><p>${L.advent ? `Calendrier de l'Avent ${L.advent.year} · ` : ''}${items.length} article${items.length > 1 ? 's' : ''} · ${eur(total)}${L.shareToken ? ' · <span class="shared">partagée</span>' : ''}</p></div>
    ${!L.advent ? `<div class="sec-chips">${[{ id: '', name: 'Toutes' }, ...sectionsOf(L)].map((x) => `<button class="sec-chip ${(ui.section || '') === x.id ? 'on' : ''}" data-section="${x.id}" ${x.id ? `data-drop-sec="${x.id}"` : ''}>${esc(x.name)}<small>${x.id ? listItems(L).filter((i) => sectionIdOf(L, i.id) === x.id).length : listItems(L).length}</small></button>`).join('')}${ui.section ? '<button class="sec-chip ghost" data-lact="secmenu" title="Renommer ou supprimer">⋯</button>' : ''}<button class="sec-chip add" data-lact="newsec">＋ Sous-catégorie</button></div>` : ''}
    <div class="acts"><button class="btn-ink small" data-lact="manual">＋ Créer un article</button><button class="btn-sun small" data-lact="word">Exporter en Word</button><button class="btn-ghost small" data-lact="share">${L.shareToken ? 'Copier le lien' : 'Partager'}</button>${L.shareToken ? '<button class="btn-ghost small" data-lact="unshare">Ne plus partager</button>' : ''}<button class="btn-ghost small" data-lact="rename">Renommer</button><button class="btn-ghost small" data-lact="delete">Supprimer</button></div>`;
}
function renderSelBar() {
  const bar = $('#selBar');
  bar.hidden = !ui.selecting;
  $('#selectBtn').classList.toggle('on', ui.selecting);
  $('#selectBtn').textContent = ui.selecting ? 'Terminer' : 'Sélectionner';
  if (!ui.selecting) return;
  const n = ui.sel.size, L = currentList();
  bar.innerHTML = `<strong>${n} sélectionné${n > 1 ? 's' : ''}</strong>
    <button data-sact="all">${ui.visible?.length && ui.visible.every((id) => ui.sel.has(id)) ? 'Aucun' : 'Tout'}</button>
    <button data-sact="addto" ${n ? '' : 'disabled'}>Ajouter à une liste</button>
    ${L && !L.advent ? `<button data-sact="section" ${n ? '' : 'disabled'}>Sous-catégorie</button>` : ''}
    ${L ? `<button data-sact="remove" ${n ? '' : 'disabled'}>Retirer de la liste</button>` : ''}
    <button class="prim" data-sact="word" ${n ? '' : 'disabled'}>Exporter en Word</button>`;
}
function askText(title, label, value = '', ok = 'OK') {
  return new Promise((resolve) => {
    const d = $('#askDlg');
    $('#askTitle').textContent = title; $('#askLabel').textContent = label; $('#askInput').value = value; $('#askOk').textContent = ok;
    d.returnValue = '';
    d.onclose = () => resolve(d.returnValue === 'ok' ? $('#askInput').value.trim() || null : null);
    d.showModal();
    setTimeout(() => $('#askInput').select(), 30);
  });
}
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const parseSections = (txt) => [...new Set(String(txt || '').split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean))].slice(0, 20).map((name) => ({ id: newId(), name }));
function askNewList() {
  return new Promise((resolve) => {
    const d = $('#newListDlg');
    $('#nlName').value = ''; $('#nlSections').value = '';
    d.returnValue = '';
    d.onclose = () => resolve(d.returnValue === 'ok' && $('#nlName').value.trim() ? { name: $('#nlName').value.trim(), sections: parseSections($('#nlSections').value) } : null);
    d.showModal();
    setTimeout(() => $('#nlName').focus(), 30);
  });
}
async function newList(itemIds = []) {
  const r = await askNewList();
  if (!r) return null;
  const name = r.name;
  const L = { id: newId(), name, itemIds: [...new Set(itemIds)], createdAt: new Date().toISOString(), shareToken: null, sections: r.sections, sectionOf: {} };
  await saveLists([...(db.lists || []), L]);
  toast(`Liste « ${name} » créée`);
  return L;
}
async function addToList(listId, ids) {
  const lists = (db.lists || []).map((l) => (l.id === listId ? { ...l, itemIds: [...new Set([...l.itemIds, ...ids])] } : l));
  await saveLists(lists);
  toast(`Ajouté à « ${lists.find((l) => l.id === listId).name} »`);
}
function openListMenu(anchor, ids) {
  const m = $('#listMenu');
  m.innerHTML = userLists().map((l) => `<button data-to="${l.id}">${esc(l.name)}</button>`).join('') + (userLists().length ? '<hr>' : '') + '<button data-to="__new">＋ Nouvelle liste…</button>';
  m.hidden = false;
  const r = anchor.getBoundingClientRect();
  m.style.left = Math.min(r.left, innerWidth - m.offsetWidth - 10) + 'px';
  m.style.top = Math.max(10, r.top - m.offsetHeight - 8) + 'px';
  m.onclick = async (e) => {
    const b = e.target.closest('[data-to]');
    if (!b) return;
    m.hidden = true;
    if (b.dataset.to === '__new') await newList(ids); else await addToList(b.dataset.to, ids);
    ui.selecting = false; ui.sel.clear();
    render();
  };
}
document.addEventListener('pointerdown', (e) => { if (!e.target.closest('#listMenu') && !e.target.closest('[data-sact="addto"]') && !e.target.closest('[data-sact="section"]') && !e.target.closest('[data-dsec]') && !e.target.closest('[data-lact="secmenu"]') && !e.target.closest('[data-dact="addto"]')) $('#listMenu').hidden = true; });

// --- Dashboard dépenses ---
function monthsWindow() {
  const now = new Date();
  const arr = [];
  for (let i = 11; i >= 0; i--) arr.push(new Date(now.getFullYear(), now.getMonth() - i, 1));
  return arr;
}

function renderDash() {
  if (piggy && $('#view-depenses').classList.contains('active')) initPiggy();
  const months = monthsWindow();
  const sums = months.map((m) => {
    const k = monthKey(m);
    const v = db.purchases.filter((p) => monthKey(p.date) === k).reduce((s, p) => s + p.price, 0);
    return { label: monthName(m), short: monthName(m, { month: 'short' }).replace('.', ''), value: v, fmt: eur0(v) };
  });
  const idx = 11 + ui.monthOffset;
  bars?.setData(sums, idx);
  renderMonth(months[idx]);
}

// ---------- Tirelire 3D ----------
let piggy = null;
async function initPiggy() {
  const saved = Math.round(totalSaved());
  $('#piggyTotal').textContent = eur0(saved);
  let seen = null;
  try { seen = localStorage.getItem('wishy-piggy-seen'); } catch (_) {}
  const prev = seen == null ? null : +seen;
  $('#piggyNew').textContent = prev != null && saved > prev ? `+${eur0(saved - prev)} depuis ta dernière visite` : saved ? '' : 'Les pièces tomberont ici à chaque promo sur ta wishlist.';
  try { localStorage.setItem('wishy-piggy-seen', String(saved)); } catch (_) {}
  const { needsMotionPermission, hasMotion } = await import('./touch.js');
  $('#piggyMotion').hidden = !(hasMotion() && needsMotionPermission());
  $('#piggyHint').textContent = hasMotion() ? 'Penche ou secoue ton téléphone' : 'Touche-la pour la secouer';
  try {
    if (!piggy) { const { createPiggy } = await import('./piggy.js'); piggy = createPiggy($('#piggy3d')); piggy.setAmount(saved, { animateFrom: prev ?? Math.max(0, saved - 12) }); piggy.last = saved; }
    else if (piggy.last !== saved) { piggy.setAmount(saved, { animateFrom: piggy.last }); piggy.last = saved; }
  } catch (e) { console.warn('Tirelire 3D indisponible', e); }
}

function renderMonth(m) {
  const k = monthKey(m);
  const list = db.purchases.filter((p) => monthKey(p.date) === k).sort((a, b) => b.date.localeCompare(a.date));
  const total = list.reduce((s, p) => s + p.price, 0);
  const budget = Number(db.settings.monthlyBudget) || 0;
  $('#mLabel').textContent = monthName(m);
  $('#mNext').disabled = ui.monthOffset >= 0;
  $('#mPrev').disabled = ui.monthOffset <= -11;
  $('#mTotal').textContent = eur(total);
  $('#mCount').textContent = list.length;
  $('#mAvg').textContent = eur0(list.length ? Math.round(total / list.length) : 0);
  let saved = 0;
  for (const p of list) { const it = db.items.find((i) => i.id === p.itemId); if (it) saved += Math.max(0, maxPrice(it) - p.price); }
  $('#mSaved').textContent = eur0(Math.round(saved));

  // Jauge du budget
  const ratio = budget ? Math.min(total / budget, 1) : 0;
  const over = budget && total > budget;
  const R = 44, L = 2 * Math.PI * R;
  $('#budgetRing').innerHTML = `<svg viewBox="0 0 104 104" style="width:104px;height:104px">
      <circle cx="52" cy="52" r="${R}" stroke="rgba(23,23,28,.12)" stroke-width="12" fill="none"/>
      <circle cx="52" cy="52" r="${R}" stroke="${over ? '#ff4f81' : '#17171c'}" stroke-width="12" fill="none" stroke-linecap="round"
        stroke-dasharray="${L * ratio} ${L}" transform="rotate(-90 52 52)" style="transition:stroke-dasharray .8s"/>
      <text x="52" y="58" text-anchor="middle" font-family="Bricolage, sans-serif" font-weight="800" font-size="20" fill="#17171c" stroke="none">${budget ? Math.round((total / budget) * 100) : 0}%</text></svg>`;
  $('#mBudgetTxt').textContent = budget ? (over ? `${eur0(total - budget)} au-dessus de ton budget de ${eur0(budget)}` : `Il te reste ${eur0(budget - total)} sur ${eur0(budget)}`) : 'Définis un budget dans les réglages';

  // Par catégorie
  const byCat = {};
  for (const p of list) byCat[p.category] = (byCat[p.category] || 0) + p.price;
  const rows = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  $('#catBreakdown').innerHTML = rows.length
    ? rows.map(([k, v]) => { const c = CATS[k] || CATS.autre; return `<div class="cat-row"><span>${c.emoji}</span><span>${c.label}</span><strong>${eur0(v)}</strong><div class="bar"><i style="width:${(v / total) * 100}%;background:${c.color}"></i></div></div>`; }).join('')
    : '<p class="muted">Aucun achat ce mois-ci.</p>';

  $('#purchaseList').innerHTML = list.length
    ? list.map((p) => `<li>${thumbHTML(p)}<div><div class="r-title">${esc(p.title)}</div><div class="r-sub">${new Date(p.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} · ${esc(p.store || '')}</div></div><strong>${eur(p.price)}</strong><button class="del" data-pid="${p.id}" title="Annuler cet achat (l'article revient dans la wishlist)" aria-label="Annuler cet achat"><svg viewBox="0 0 24 24" style="width:16px;height:16px"><path d="M6 6l12 12M18 6L6 18"/></svg></button></li>`).join('')
    : `<li class="empty-line">Rien d'acheté en ${monthName(m, { month: 'long' })}. Quand tu achètes un article, ouvre-le dans ta wishlist et touche « Marquer comme acheté ».</li>`;
}

// --- Cabine (essayage IA) ---
const outfitItems = () => Object.fromEntries(Object.keys(PIECES).map((k) => [k, db.items.find((i) => i.id === outfit[k]) || null]));

function renderCabinePick() {
  const clothes = db.items.filter((i) => i.category === 'vetements' || pieceOf(i));
  const notes = { top: '', bottom: '', shoes: "affichées avec la tenue, pas encore enfilées par l'IA" };
  let html = '';
  for (const [slot, p] of Object.entries(PIECES)) {
    const list = clothes.filter((i) => pieceOf(i) === slot);
    html += `<div class="slot"><h4>${p.label}${notes[slot] ? `<small>${notes[slot]}</small>` : ''}</h4>`;
    // couleur de référence = pièce déjà choisie dans un autre emplacement
    const refs = PAIRS[slot].map((k) => mainColor(db.items.find((x) => x.id === outfit[k]))).filter(Boolean);
    const good = (i) => mainColor(i) && refs.length && refs.every((r) => harmony(r, mainColor(i)).score >= 0.85);
    html += list.length
      ? `<div class="slot-items">${list.map((i) => `<button class="slot-item ${outfit[slot] === i.id ? 'on' : ''}" data-slot="${slot}" data-id="${i.id}" title="${esc(i.title)} — ${eur(bestPrice(i)?.price)}${good(i) ? ' · couleurs assorties' : ''}" aria-pressed="${outfit[slot] === i.id}">${i.image || i.tryonImage ? `<img src="${esc(i.tryonImage || i.image)}" alt="${esc(i.title)}" referrerpolicy="no-referrer">` : CATS.vetements.emoji}${good(i) && outfit[slot] !== i.id ? '<span class="match-dot" aria-hidden="true">♥</span>' : ''}${mainColor(i) ? `<span class="slot-color" style="background:${mainColor(i)}"></span>` : ''}</button>`).join('')}</div>`
      : `<p class="slot-empty">Aucun ${p.label.toLowerCase()} dans ta wishlist. Ajoute un vêtement, ou choisis son type dans sa fiche.</p>`;
    html += '</div>';
  }
  const sum = Object.values(outfitItems()).reduce((s, i) => s + (i ? bestPrice(i)?.price || 0 : 0), 0);
  html += `<div class="cabine-total"><span class="muted">Total de la tenue</span><strong>${eur(sum)}</strong></div>`;
  $('#cabinePick').innerHTML = html;
  renderHarmony();
  // calcule en arrière-plan les couleurs manquantes, puis redessine une fois
  const missing = clothes.filter((i) => i.status === 'wish' && !(i.palette && i.paletteSrc === (i.tryonImage || i.image)) && (i.tryonImage || i.image));
  if (missing.length && !renderCabinePick.busy) {
    renderCabinePick.busy = true;
    Promise.all(missing.map(ensurePalette)).finally(() => { renderCabinePick.busy = false; renderCabinePick(); });
  }
  const o = outfitItems();
  $('#tryBtn').disabled = cab.busy || !cab.photo || (!o.top && !o.bottom);
  $('#tryBtn').textContent = cab.busy ? 'Essayage en cours…' : !cab.photo ? 'Ajoute ta photo pour commencer' : !o.top && !o.bottom ? 'Choisis un haut ou un bas' : 'Essayer la tenue';
}

function renderHarmony() {
  const box = $('#harmony');
  if (!box) return;
  const o = outfitItems();
  const chosen = Object.entries(o).filter(([, i]) => i && mainColor(i));
  if (!chosen.length) { box.hidden = true; return; }
  box.hidden = false;
  const v = outfitVerdict(chosen.map(([, i]) => mainColor(i)));
  let html = `<h4>Harmonie des couleurs</h4><div class="pchips">${chosen.map(([k, i]) => chipHTML(nearestPantone(mainColor(i)), { size: 's', note: `<small>${PIECES[k].label}</small>`, data: 'data-copy' })).join('')}</div>`;
  if (v) html += `<p class="verdict ${v.level}"><span>${v.level === 'top' ? 'Bel accord' : v.level === 'ok' ? 'Ça passe' : 'Risqué'}</span>${v.label}</p>`;
  // idées de couleurs pour l'emplacement encore vide (haut ou bas)
  const empty = ['bottom', 'top'].find((k) => !o[k]);
  const base = chosen[0][1];
  if (empty) {
    // basiques qui fonctionnent pour l'emplacement vide, filtrés par harmonie et contraste
    const STAPLES = {
      bottom: ['Dark Denim', 'Navy Blazer', 'Jet Black', 'Charcoal Gray', 'Khaki', 'Ecru', 'Oatmeal', 'Olive Branch', 'Camel', 'Chocolate Brown'],
      top: ['Bright White', 'Ecru', 'Neutral Gray', 'Navy Blazer', 'Jet Black', 'Oatmeal', 'Camel', 'Classic Blue', 'Burgundy', 'Olive Branch'],
    };
    const ref = mainColor(base), refL = hexToLch(ref)[0];
    const ideas = pantoneByName(...STAPLES[empty])
      .filter((p) => harmony(ref, p.hex).score >= 0.85 && Math.abs(p.lab[0] - refL) > 12)
      .slice(0, 4);
    html += `<p class="d-sub"><strong>Idées pour le ${PIECES[empty].label.toLowerCase()}</strong> · d'après « ${esc(base.title)} »</p><div class="pchips">${ideas.map((p) => chipHTML(p, { size: 's', data: 'data-copy' })).join('')}</div>`;
  }
  box.innerHTML = html;
}

function setOutfit(slot, id) {
  outfit[slot] = outfit[slot] === id ? null : id;
  renderMirror();
  renderCabinePick();
  renderStage();
}

function captionHTML(items) {
  return items.filter(Boolean).map((i) => `<span>${i.image || i.tryonImage ? `<img src="${esc(i.tryonImage || i.image)}" alt="" referrerpolicy="no-referrer">` : ''}<b>${esc(i.title)}</b></span>`).join('');
}

function renderStage() {
  const has = !!cab.photo;
  $('#stageDrop').hidden = has;
  $('#stagePhoto').hidden = !has;
  if (!has) return;
  const showing = cab.lookUrl || cab.photo;
  if ($('#stageImg').getAttribute('src') !== showing) $('#stageImg').src = showing;
  $('#stageBefore').src = cab.photo;
  $('#compareBtn').hidden = !cab.lookUrl;
  $('#downloadBtn').hidden = !cab.lookUrl;
  $('#scan').hidden = !cab.busy;
  let items;
  if (cab.lookId) {
    const l = (db.looks || []).find((x) => x.id === cab.lookId);
    items = l ? [l.topId, l.bottomId, l.shoesId].map((id) => db.items.find((i) => i.id === id)) : [];
  } else items = Object.values(outfitItems());
  $('#stageCap').innerHTML = captionHTML(items);
}

async function renderLooks() {
  const looks = db.looks || [];
  $('#looksWrap').hidden = !looks.length;
  $('#looks').innerHTML = looks.map((l) => {
    const its = [l.topId, l.bottomId, l.shoesId].map((id) => db.items.find((i) => i.id === id)).filter(Boolean);
    const total = its.reduce((s, i) => s + (bestPrice(i)?.price || 0), 0);
    return `<li class="look ${cab.lookId === l.id ? 'on' : ''}" data-look="${l.id}" tabindex="0"><img data-lid="${l.id}" alt="Tenue : ${esc(l.titles.join(' + '))}" /><p><b>${eur0(total)}</b>${new Date(l.date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</p><button class="x" data-dellook="${l.id}" aria-label="Supprimer cette tenue">✕</button></li>`;
  }).join('');
  for (const img of $$('#looks img[data-lid]')) {
    const id = img.dataset.lid;
    if (!lookCache.has(id)) lookCache.set(id, await api.getLook(id));
    if (lookCache.get(id)) img.src = lookCache.get(id);
  }
}

async function initCabine() {
  if (cab.init) return;
  cab.init = true;
  cab.photo = await api.getPhoto();
  // présélectionne le premier haut et le premier bas
  for (const slot of ['top', 'bottom']) { const first = db.items.find((i) => i.status === 'wish' && pieceOf(i) === slot); if (first && !outfit[slot]) outfit[slot] = first.id; }
  renderCabinePick();
  renderStage();
}


// ---------- Style : onglets Cabine IA / Dressing 3D ----------
const STYLE_TABS = {
  cabine: ["Cabine d'essayage", "Choisis un haut et un bas de ta wishlist : l'IA les enfile sur ta photo, avec leur vraie coupe et leur vraie matière."],
  dressing: ['Dressing 3D', 'Ta wishlist sur une penderie. Compose ta tenue dans le miroir, puis essaie-la avec l\'IA.'],
};
let wardrobe = null;
const styleItems = () => db.items.filter((i) => i.status === 'wish' && isClothing(i));
const proxied = async (it) => { const src = it.tryonImage || it.image; if (!src) return null; if (src.startsWith('data:') || isDemo) return src; return api.imageData(src).catch(() => null); };
async function withHex(list) {
  await Promise.all(list.map((i) => ensurePalette(i).catch(() => [])));
  return list.map((i) => ({ id: i.id, title: i.title, hex: mainColor(i) || '#c9cbd4', image: i.tryonImage || i.image, _it: i }));
}
function switchStyle(tab) {
  ui.style = tab;
  $$('#styleTabs button').forEach((b) => b.classList.toggle('on', b.dataset.style === tab));
  $('#paneCabine').hidden = tab !== 'cabine';
  $('#paneDressing').hidden = tab !== 'dressing';
  $('#styleTitle').textContent = STYLE_TABS[tab][0];
  $('#styleSub').textContent = STYLE_TABS[tab][1];
  if (tab === 'dressing') initWardrobe();
}
async function initWardrobe() {
  renderMirror();
  const list = await withHex(styleItems());
  if (!list.length) { $('#wardrobe3d').innerHTML = '<p class="empty-3d">Ajoute des vêtements à ta wishlist pour remplir ta penderie.</p>'; return; }
  try {
    if (!wardrobe) {
      const { createWardrobe } = await import('./wardrobe.js');
      $('#wardrobe3d').innerHTML = '';
      wardrobe = createWardrobe($('#wardrobe3d'), { imageData: (x) => proxied(x._it), onPick: (x) => toMirror(x._it), dropZone: () => $('#mirror') });
    }
    const sig = list.map((x) => x.id + x.hex).join();
    if (wardrobe.sig !== sig) { wardrobe.sig = sig; wardrobe.setItems(list); }
  } catch (e) { console.warn(e); }
}
function toMirror(it) {
  const slot = pieceOf(it) || 'top';
  outfit[slot] = it.id;
  haptic();
  renderMirror();
  renderCabinePick();
  $('#mirror').classList.remove('pop'); void $('#mirror').offsetWidth; $('#mirror').classList.add('pop');
}
function renderMirror() {
  const o = outfitItems();
  $('#mirrorSlots').innerHTML = Object.entries(PIECES).map(([k, p]) => {
    const it = o[k];
    return `<div class="mslot ${it ? 'full' : ''}" data-mslot="${k}">${it ? `${it.image || it.tryonImage ? `<img src="${esc(it.tryonImage || it.image)}" alt="" referrerpolicy="no-referrer">` : ''}<span>${esc(it.title)}</span><button class="x" data-mclear="${k}" aria-label="Retirer">✕</button>` : `<span class="muted">${p.label}</span>`}</div>`;
  }).join('');
  const hexes = Object.values(o).filter(Boolean).map(mainColor).filter(Boolean);
  const v = hexes.length > 1 ? outfitVerdict(hexes) : null;
  $('#mirrorVerdict').innerHTML = v ? `<b>${v.level === 'top' ? 'Bel accord' : v.level === 'ok' ? 'Ça passe' : 'Risqué'}</b> · ${esc(v.label)}` : 'Envoie au moins un haut ou un bas dans le miroir.';
  $('#mirrorTry').disabled = !(o.top || o.bottom);
}

// Redimensionne la photo (max 1024 px de haut) avant de l'enregistrer
function loadPhoto(file) {
  if (!file || !file.type.startsWith('image/')) return toast('Choisis une image (JPG ou PNG)', 'err');
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = async () => {
      const k = Math.min(1, 1024 / img.height);
      const cv = document.createElement('canvas');
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);
      const url = cv.toDataURL('image/jpeg', 0.92);
      await api.setPhoto(url);
      cab.photo = url; cab.lookId = null; cab.lookUrl = null;
      if (img.width / img.height > 0.95) toast('Astuce : une photo en hauteur (en pied) donne de meilleurs résultats', 'err');
      renderStage(); renderCabinePick(); renderLooks();
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

async function runTryOn() {
  const o = outfitItems();
  cab.busy = true; cab.lookId = null; cab.lookUrl = null;
  $('#tryProgress').hidden = false;
  $('#tpBar').style.width = '2%';
  $('#tpText').textContent = 'Démarrage…';
  renderStage(); renderCabinePick();
  const r = await api.tryOn({ topId: o.top?.id, bottomId: o.bottom?.id, shoesId: o.shoes?.id });
  cab.busy = false;
  $('#tryProgress').hidden = true;
  if (r.ok) {
    lookCache.set(r.look.id, r.dataUrl);
    cab.lookId = r.look.id; cab.lookUrl = r.dataUrl;
    db = await api.getDb();
    toast('Tenue prête, elle est enregistrée dans « Mes tenues »');
    confetti($('#tryBtn'));
  } else toast(r.error, 'err');
  render();
}

function renderSettings() {
  const s = db.settings;
  $('#sAutostart').checked = !!s.autostart;
  $('#sTop').checked = !!s.alwaysOnTop;
  $('#sNotify').checked = s.notify !== false;
  $('#sRestock').checked = s.notifyRestock !== false;
  $('#sHours').value = String(s.checkHours || 6);
  $('#sBudget').value = s.monthlyBudget ?? 300;
  if (document.activeElement !== $('#sToken')) $('#sToken').value = s.hfToken || '';
  $('#pinBtn').classList.toggle('on', !!s.alwaysOnTop);
}

// ---------------------------------------------------------------------------
// Fiche article (panneau latéral)
// ---------------------------------------------------------------------------
function historyChart(it) {
  const h = cleanHistory(it);
  if (h.length < 2) return '<p class="muted">L\'historique se construit à chaque vérification. Reviens dans quelques jours.</p>';
  const W = 400, H = 120, P = 8;
  const ps = h.map((x) => x.p), ts = h.map((x) => +new Date(x.d));
  const min = Math.min(...ps) * 0.97, max = Math.max(...ps) * 1.03, t0 = ts[0], t1 = ts.at(-1) || t0 + 1;
  const X = (t) => P + ((t - t0) / (t1 - t0 || 1)) * (W - 2 * P), Y = (p) => H - P - ((p - min) / (max - min || 1)) * (H - 2 * P - 14);
  let d = '';
  h.forEach((x, i) => { const xx = X(ts[i]), yy = Y(x.p); d += i ? `H${xx.toFixed(1)}V${yy.toFixed(1)}` : `M${xx.toFixed(1)} ${yy.toFixed(1)}`; });
  d += `H${W - P}`;
  const area = `${d}V${H}H${P}Z`;
  const lo = Math.min(...ps);
  return `<svg class="d-chart" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <path d="${area}" fill="#fff4b8" stroke="none"/>
    <path d="${d}" stroke="#17171c" stroke-width="2.5" fill="none" vector-effect="non-scaling-stroke"/>
    ${it.targetPrice ? `<line x1="0" x2="${W}" y1="${Y(it.targetPrice)}" y2="${Y(it.targetPrice)}" stroke="#0fae7b" stroke-dasharray="5 5" vector-effect="non-scaling-stroke"/>` : ''}
  </svg><p class="muted" style="font-size:13px">Plus bas : ${eur(lo)} · Plus haut : ${eur(Math.max(...ps))} · ${h.length} relevés depuis le ${new Date(h[0].d).toLocaleDateString('fr-FR')}</p>`;
}

function openDrawer(id, refreshOnly = false) {
  const it = db.items.find((i) => i.id === id);
  if (!it) return closeDrawer();
  ui.openId = id;
  const c = CATS[it.category] || CATS.autre;
  const best = bestPrice(it);
  const d = dropOf(it);
  const q = cleanQuery(it.title);
  const shops = [...(SHOPS[it.category] || []), ...SHOPS.common].filter((s, i, a) => a.findIndex((x) => x.name === s.name) === i && !it.store?.includes(s.name.toLowerCase().replace(/\s/g, '')));
  const alts = [{ store: it.store, price: it.price, url: it.url, main: true }, ...(it.alternatives || []).map((a, i) => ({ ...a, idx: i }))];
  const piece = pieceOf(it);

  $('#drawerBody').innerHTML = `
    <div class="d-img">${it.image ? `<img src="${esc(it.image)}" alt="" referrerpolicy="no-referrer" onerror="this.replaceWith('${c.emoji}')">` : c.emoji}
      <div class="img-tools">
        <label class="img-btn" title="Choisir une photo depuis l'appareil"><svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg><span>${it.image ? 'Changer la photo' : 'Ajouter une photo'}</span><input type="file" id="dImgFile" accept="image/*" hidden /></label>
        ${it.imageOrig ? '<button class="img-btn" data-act="imgreset" title="Remettre la photo de la boutique"><span>Photo d\'origine</span></button>' : ''}
      </div>
    </div>
    <div class="d-body">
      <div class="d-store"><span>${c.emoji} ${c.label}</span><span>·</span>${it.store ? `<span>${esc(it.store)}</span><span>·</span>` : ''}<span>${it.manual ? 'créé à la main' : `vérifié ${ago(it.lastCheck)}`}</span></div>
      <label class="d-title-wrap"><span class="sr">Nom de l'article</span><textarea class="d-title" id="dTitle" rows="1" spellcheck="false" title="Clique pour renommer">${esc(it.title)}</textarea><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/></svg></label>
      <div class="d-price">${it.manual ? `<input type="number" step="0.01" min="0" id="dEditPrice" class="price-edit" value="${it.price ?? ''}" placeholder="Prix €" aria-label="Prix" /><span class="muted">€</span>` : it.price == null ? `<input type="number" step="0.01" id="dManualPrice" placeholder="Prix €" aria-label="Saisir le prix" />` : ui.editPrice === it.id ? `<input type="number" step="0.01" min="0" id="dFixPrice" class="price-edit" value="${it.price ?? ''}" aria-label="Prix réel" /><span class="muted">€</span>` : `<strong>${eur(best?.price)}</strong><button class="price-pen" data-act="editprice" title="Corriger le prix" aria-label="Corriger le prix"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4"/></svg></button>`}
        ${d ? `<s class="muted">${eur(d.from)}</s><span class="pill drop">−${d.pct} %${d.onSite ? ' sur le site' : ''}</span>` : ''}${atTarget(it) ? '<span class="pill target">Prix cible atteint</span>' : ''}</div>
      ${it.priceManual && !it.manual ? `<p class="price-lock">✎ Prix saisi à la main : le suivi automatique de cet article est en pause. <button class="linkish" data-act="unlockprice">Reprendre le suivi</button></p>` : ''}
      ${ui.editPrice === it.id ? '<p class="muted" style="font-size:13px;margin-top:6px">Tape le bon prix puis valide. Wishy arrêtera de le relire sur le site pour ne plus l\'écraser.</p>' : ''}
      ${it.fetchError && it.price == null ? `<p class="muted" style="font-size:13px;margin-top:6px">Le site n'a pas laissé lire le prix automatiquement. Saisis-le une fois ; Wishy réessaiera à chaque vérification.</p>` : ''}
      <div class="d-actions">
        ${it.status === 'wish' ? '<button class="btn-sun" data-act="buy">Marquer comme acheté</button>' : `<span class="pill bought">Acheté le ${new Date(it.boughtAt).toLocaleDateString('fr-FR')} · ${eur(it.boughtPrice)}</span>`}
        ${it.url ? `<button class="btn-ghost" data-act="open">Ouvrir ${best && best.store !== it.store ? 'le moins cher' : 'la boutique'}</button>` : ''}
        ${it.manual || it.priceManual ? '' : '<button class="btn-ghost" data-act="refresh"><span class="spin"></span>Actualiser</button>'}
      </div>

      ${isJersey(it) ? jerseySectionHTML(it) : ''}
      ${it.category === 'parfums' ? scentSectionHTML(it) : ''}
      ${it.manual ? manualSectionHTML(it) : `<div class="d-section"><h4>Historique du prix</h4>${historyChart(it)}</div>`}
      ${isClothing(it) ? '<div class="d-section" id="dColors"><h4>Couleurs et combos Pantone</h4><p class="muted" style="font-size:13px">Analyse de la photo…</p></div>' : ''}

      <div class="d-section" ${it.manual ? 'hidden' : ''}>
        <h4>Le même ailleurs</h4>
        <ul class="alts">${alts.map((a) => `<li class="${best && a.price === best.price && alts.filter((x) => x.price).length > 1 ? 'best' : ''}"><span class="a-store" data-url="${esc(a.url)}">${esc(a.store)}${a.main ? ' <span class="muted" style="font-weight:400">(lien d\'origine)</span>' : ''}</span><strong>${eur(a.price)}</strong>${a.main ? '' : `<button class="a-x" data-alt="${a.idx}" aria-label="Retirer ce site">✕</button>`}</li>`).join('')}</ul>
        <form class="alt-form" id="altForm"><input id="altUrl" placeholder="Colle le lien du même article sur un autre site" aria-label="Lien sur un autre site" /><button class="btn-ink" type="submit">Suivre</button></form>
        <p class="muted" style="font-size:13px;margin:12px 0 6px">Chercher sur des sites fiables :</p>
        <div class="shops">${shops.map((s) => `<button class="shop" data-url="${esc(s.url(q))}">${s.name}</button>`).join('')}</div>
      </div>

      <div class="d-section">
        <h4>Mes réglages pour cet article</h4>
        <div class="d-grid">
          <label class="field">Prix cible (€)<input type="number" step="0.01" min="0" id="dTarget" value="${it.targetPrice ?? ''}" placeholder="ex. ${best?.price ? Math.round(best.price * 0.8) : 50}" /></label>
          <label class="field">Catégorie<select id="dCat">${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${k === it.category ? 'selected' : ''}>${v.emoji} ${v.label}</option>`).join('')}</select></label>
          ${it.category === 'vetements' ? `<label class="field">Type<select id="dPiece"><option value="">Autre / accessoire</option>${Object.entries(PIECES).map(([k, v]) => `<option value="${k}" ${k === piece ? 'selected' : ''}>${v.label}</option>`).join('')}</select></label>
          <label class="field">Taille<input id="dSize" value="${esc(it.size || '')}" placeholder="M, 42, W32…" /></label>
          <label class="field" style="grid-column:1/-1">Photo pour la cabine (lien d'image, facultatif)<input id="dTryImg" value="${esc(it.tryonImage || '')}" placeholder="Idéalement le vêtement seul, sur fond blanc" /></label>` : ''}
          <label class="field" style="grid-column:1/-1">Note (visible dans l'export et le partage)<textarea id="dNotes" class="d-notes" placeholder="Couleur, coupe, idée cadeau…">${esc(it.notes || '')}</textarea></label>
          <div class="field">Priorité<div class="stars">${[1, 2, 3].map((n) => `<button data-prio="${n}" class="${n <= (it.priority || 0) ? 'on' : ''}" aria-label="Priorité ${n}">★</button>`).join('')}</div></div>
        </div>
      </div>
      <div class="d-section">
        <h4>Listes</h4>
        <div class="d-lists">${userLists().filter((l) => l.itemIds.includes(it.id)).map((l) => { const sid = sectionIdOf(l, it.id), sec = sectionsOf(l).find((x) => x.id === sid); return `<span class="lchip-pair"><button class="lchip" data-golist="${l.id}">${esc(l.name)}${sec ? ` › ${esc(sec.name)}` : ''}</button>${!l.advent ? `<button class="lchip sub" data-dsec="${l.id}" title="Choisir la sous-catégorie">${sectionsOf(l).length ? (sec ? '✎' : '＋ Sous-catégorie') : '＋ Sous-catégorie'}</button>` : ''}</span>`; }).join('')}<button class="lchip add" data-dact="addto">＋ Ajouter à une liste</button></div>
      </div>
      <button class="danger" data-act="delete">Retirer de la wishlist</button>
    </div>`;
  if (isClothing(it)) fillColors(it);
  if (isJersey(it)) mountJersey(it);
  if (it.category === 'parfums') mountScent(it);
  if (!refreshOnly) {
    $('#drawer').classList.add('open');
    $('#drawer').setAttribute('aria-hidden', 'false');
    setTimeout(() => $('.drawer-x').focus(), 50);
  }
}


// ---------- Maillots : flocage et patchs ----------
const jersey3d = { handle: null, build: null, id: null };
function jerseySectionHTML(it) {
  const j = defaultJersey(it);
  const g = shopGroups(it);
  const presets = presetPatches(it).filter((p) => !(g.badge?.values || []).some((v) => v.label === p));
  const all = [...new Set([...presets, ...(j.patches || [])])];
  const sel = (grp, label) => `<label class="field">${esc(label || grp.name)}<select data-jshop="${esc(grp.name)}"><option value="">—</option>${grp.values.map((v) => `<option value="${esc(v.label)}" ${j.shop?.[grp.name] === v.label ? 'selected' : ''}>${esc(v.label)}${v.add ? ` (+${eur(v.add)})` : ''}</option>`).join('')}</select></label>`;
  const extra = optionsExtra(it, j);
  const versions = isBasket(it) ? ['Swingman', 'Authentic'] : ['Fan', 'Player'];
  return `<div class="d-section jersey" id="dJersey">
    <h4>Flocage et patchs</h4>
    <div class="jersey-wrap">
      <div class="j3d" id="j3d" title="Fais tourner le maillot du doigt"></div>
      <div class="jersey-form">
        <div class="d-grid">
          <label class="field">Nom floqué<input id="jName" maxlength="16" value="${esc(j.name)}" placeholder="MUSIALA" autocapitalize="characters" spellcheck="false" /></label>
          <label class="field">Numéro<input id="jNumber" inputmode="numeric" maxlength="3" value="${esc(j.number)}" placeholder="10" /></label>
          <div class="field">Version<div class="seg small">${versions.map((v) => `<button data-jver="${v}" class="${j.version === v ? 'on' : ''}">${v}</button>`).join('')}</div></div>
          <div class="field">Manches<div class="seg small">${['courtes', 'longues'].map((v) => `<button data-jsleeve="${v}" class="${j.sleeves === v ? 'on' : ''}">${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}</div></div>
          ${g.badge ? sel(g.badge, 'Badge (proposé par la boutique)') : ''}
          ${g.flocage ? sel(g.flocage, 'Flocage (boutique)') : ''}
          ${g.size ? sel(g.size, 'Taille (boutique)') : ''}
          ${g.others.map((o) => sel(o)).join('')}
        </div>
        <p class="d-sub" style="margin-top:12px"><strong>Patchs souhaités</strong></p>
        <div class="jpatches">${all.map((p) => `<button class="lchip ${j.patches.includes(p) ? 'on' : ''}" data-jpatch="${esc(p)}">${esc(p)}</button>`).join('')}<button class="lchip add" data-jpatch-add>＋ Autre patch</button></div>
        ${extra ? `<p class="jextra">Avec tes options : <strong>${eur((bestPrice(it)?.price || 0) + extra)}</strong> <span class="muted">(+${eur(extra)})</span></p>` : ''}
        ${it.fx ? `<p class="fineprint">Prix converti depuis ${esc(it.fx.from)}${it.priceOrig ? ` (${new Intl.NumberFormat('fr-FR', { style: 'currency', currency: it.priceOrig.currency }).format(it.priceOrig.amount)})` : ''} au taux du jour.</p>` : ''}
      </div>
    </div>
  </div>`;
}
function currentJersey(it) {
  const j = defaultJersey(it);
  const name = $('#jName'), num = $('#jNumber');
  if (name) j.name = name.value.toUpperCase().trim();
  if (num) j.number = num.value.replace(/\D/g, '').slice(0, 3);
  return j;
}
async function mountJersey(it) {
  const host = $('#j3d');
  if (!host) return;
  jersey3d.handle?.dispose();
  jersey3d.handle = null;
  const [{ buildJersey3D }, { mountViewer }] = await Promise.all([import('./jersey.js'), import('./viewer3d.js')]);
  if (ui.openId !== it.id || !$('#j3d')) return;
  await ensurePalette(it).catch(() => {});
  const color = mainColor(it) || '#c8102e';
  const second = it.palette?.[1]?.hex || null;
  const built = buildJersey3D(defaultJersey(it), color, second);
  jersey3d.build = built;
  jersey3d.id = it.id;
  jersey3d.handle = await mountViewer($('#j3d'), built.object);
}
async function saveJersey(it, patch = {}) {
  const j = { ...currentJersey(it), ...patch };
  it.jersey = j;
  jersey3d.build?.update(j, mainColor(it) || '#c8102e');
  await api.updateItem(it.id, { jersey: j });
}

// ---------- Parfums : pyramide olfactive ----------
const scent3d = [];
const scentBusy = new Set();
function disposeScent() { while (scent3d.length) scent3d.pop().dispose(); }
const notesTxt = (a) => (a || []).join(', ');
function scentSectionHTML(it) {
  const sc = it.scent;
  const others = db.items.filter((o) => o.id !== it.id && o.category === 'parfums' && o.scent && (o.scent.top?.length || o.scent.heart?.length || o.scent.base?.length));
  const cmp = ui.cmpScent && others.find((o) => o.id === ui.cmpScent);
  let cmpHTML = '';
  if (cmp) {
    const c = compareScentsSync(sc, cmp.scent);
    cmpHTML = `<div class="scent-cmp">
      <div class="pyr-duo"><figure><div class="pyr3d" id="pyrA"></div><figcaption>${esc(it.title)}</figcaption></figure><figure><div class="pyr3d" id="pyrB"></div><figcaption>${esc(cmp.title)}</figcaption></figure></div>
      <p class="d-sub"><strong>${c.common.length ? `${c.common.length} note${c.common.length > 1 ? 's' : ''} en commun` : 'Aucune note en commun'}</strong> · ${c.score >= 0.5 ? 'parfums très proches' : c.score >= 0.25 ? 'un air de famille' : 'deux univers différents'}</p>
      ${c.common.length ? `<div class="notes-row">${c.common.map((n) => `<span class="note hl">${esc(n)}</span>`).join('')}</div>` : ''}
      <div class="cmp-cols"><div><small>Seulement dans celui-ci</small><div class="notes-row">${c.onlyA.map((n) => `<span class="note">${esc(n)}</span>`).join('') || '—'}</div></div><div><small>Seulement dans l'autre</small><div class="notes-row">${c.onlyB.map((n) => `<span class="note">${esc(n)}</span>`).join('') || '—'}</div></div></div>
    </div>`;
  }
  const has = sc && (sc.top?.length || sc.heart?.length || sc.base?.length);
  return `<div class="d-section scent" id="dScent">
    <h4>Pyramide olfactive</h4>
    ${cmp ? cmpHTML : has ? '<div class="pyr3d" id="pyr3d"></div>' : `<p class="muted small" id="scentState">${scentBusy.has(it.id) ? 'Recherche des notes de ce parfum…' : 'Notes inconnues pour l\'instant : touche « Retrouver les notes » ou saisis-les.'}</p>`}
    ${has && sc.family ? `<p class="d-sub">Famille <strong>${esc(sc.family)}</strong>${sc.character?.length ? ` · ${esc(sc.character.slice(0, 3).join(', '))}` : ''}</p>` : ''}
    <div class="d-grid scent-edit">
      <label class="field">Notes de tête<input data-scent="top" value="${esc(notesTxt(sc?.top))}" placeholder="Bergamote, Baie rose" /></label>
      <label class="field">Notes de cœur<input data-scent="heart" value="${esc(notesTxt(sc?.heart))}" placeholder="Jasmin, Iris" /></label>
      <label class="field">Notes de fond<input data-scent="base" value="${esc(notesTxt(sc?.base))}" placeholder="Vanille, Santal, Musc" /></label>
    </div>
    <div class="scent-actions">
      <button class="btn-ghost" data-sact="lookup">${has ? 'Rechercher à nouveau' : 'Retrouver les notes'}</button>
      ${others.length ? `<label class="field inline">Comparer avec<select id="scentCmp"><option value="">—</option>${others.map((o) => `<option value="${o.id}" ${o.id === ui.cmpScent ? 'selected' : ''}>${esc(o.title)}</option>`).join('')}</select></label>` : ''}
    </div>
    ${it.scentCandidates?.length > 1 ? `<label class="field">Ce n'est pas le bon parfum ?<select id="scentPick">${it.scentCandidates.map((c) => `<option value="${esc(c.id)}" ${c.id === sc?.source?.id ? 'selected' : ''}>${esc(c.name)} · ${esc(c.house)}</option>`).join('')}</select></label>` : ''}
    ${sc?.source?.name ? `<p class="fineprint">Notes : ${esc(sc.source.name)} (${esc(sc.source.house)}) d'après la base ouverte <a href="#" data-url="https://www.scento.com/perfume-database">Scento</a> (CC BY 4.0)${sc.source.guessed ? ' · pyramide estimée à partir de la liste des notes' : ''}.</p>` : ''}
  </div>`;
}
function compareScentsSync(a, b) {
  const all = (s) => [...(s?.top || []), ...(s?.heart || []), ...(s?.base || [])];
  const na = new Map(all(a).map((n) => [n.toLowerCase(), n])), nb = new Map(all(b).map((n) => [n.toLowerCase(), n]));
  const common = [...na.keys()].filter((k) => nb.has(k)).map((k) => na.get(k));
  return { common, onlyA: [...na.keys()].filter((k) => !nb.has(k)).map((k) => na.get(k)), onlyB: [...nb.keys()].filter((k) => !na.has(k)).map((k) => nb.get(k)), score: common.length / Math.max(1, Math.min(na.size, nb.size)) };
}
async function mountScent(it) {
  disposeScent();
  const { mountPyramid } = await import('./perfume.js');
  if (ui.openId !== it.id) return;
  const color = mainColor(it) || '#ffd21f';
  const cmp = ui.cmpScent && db.items.find((o) => o.id === ui.cmpScent);
  if (cmp && $('#pyrA')) {
    const common = compareScentsSync(it.scent, cmp.scent).common;
    scent3d.push(mountPyramid($('#pyrA'), it.scent, { highlight: common, bottleColor: color }));
    scent3d.push(mountPyramid($('#pyrB'), cmp.scent, { highlight: common, bottleColor: mainColor(cmp) || '#ff8fb0' }));
  } else if ($('#pyr3d')) scent3d.push(mountPyramid($('#pyr3d'), it.scent, { bottleColor: color }));
  else if (!it.scentTried && !scentBusy.has(it.id)) lookupScent(it, true);
}
async function lookupScent(it, auto = false) {
  scentBusy.add(it.id);
  if ($('#scentState')) $('#scentState').textContent = 'Recherche des notes de ce parfum…';
  try {
    const { searchPerfume, scentFrom } = await import('./perfume.js');
    const found = await searchPerfume(it.title, it.brand);
    scentBusy.delete(it.id);
    if (!found.length) {
      await api.updateItem(it.id, { scentTried: true });
      if (!auto) toast('Parfum introuvable dans la base : saisis ses notes à la main', 'err');
      it.scentTried = true;
      if (ui.openId === it.id && $('#scentState')) $('#scentState').textContent = 'Parfum introuvable dans la base ouverte. Saisis ses notes ci-dessous.';
      return;
    }
    const scent = scentFrom(found[0]);
    const patch = { scent, scentTried: true, scentCandidates: found.map((p) => ({ id: p.id, name: p.name, house: p.house })) };
    await update(it.id, patch);
    if (!auto) toast(`Notes trouvées : ${found[0].name}`);
  } catch (e) {
    scentBusy.delete(it.id);
    if (!auto) toast(e.message, 'err');
    if (ui.openId === it.id && $('#scentState')) $('#scentState').textContent = 'Base de parfums inaccessible pour le moment. Saisis les notes ci-dessous.';
  }
}
async function pickScent(it, id) {
  const { searchPerfume, scentFrom } = await import('./perfume.js');
  const found = await searchPerfume(it.title, it.brand);
  const p = found.find((x) => x.id === id);
  if (p) update(it.id, { scent: scentFrom(p) });
}

function closeDrawer() {
  ui.editPrice = null;
  jersey3d.handle?.dispose(); jersey3d.handle = null;
  disposeScent();
  ui.cmpScent = null;
  ui.openId = null;
  $('#drawer').classList.remove('open');
  $('#drawer').setAttribute('aria-hidden', 'true');
}

// ---------------------------------------------------------------------------
// Actions
// ---------------------------------------------------------------------------
async function addFromInput() {
  const input = $('#quickUrl');
  const url = input.value.trim();
  if (!url) { input.focus(); return; }
  const btn = $('#addBtn');
  btn.disabled = true;
  btn.textContent = 'Lecture…';
  const r = await api.addItem(url);
  btn.disabled = false;
  btn.textContent = 'Ajouter';
  if (!r.ok) return toast(r.error, 'err');
  input.value = '';
  confetti(btn);
  hero?.pop();
  haptic('success');
  toast(r.item.price ? `Ajouté · ${eur(r.item.price)}` : 'Ajouté — saisis le prix dans la fiche');
  db = await api.getDb();
  switchView('wishlist');
  render();
  requestAnimationFrame(() => $(`.row[data-id="${r.item.id}"]`)?.classList.add('flash'));
}

async function update(id, patch) { await api.updateItem(id, patch); db = await api.getDb(); render(); }

function switchView(v) {
  $$('.nav').forEach((n) => n.classList.toggle('active', n.dataset.view === v));
  $$('.view').forEach((s) => s.classList.toggle('active', s.id === `view-${v}`));
  $('#main').scrollTop = 0;
  if (v === 'depenses') initPiggy();
  if (v === 'depenses' && !bars) { bars = createBarsScene($('#bars3d'), { onSelect: (i) => { ui.monthOffset = i - 11; renderMonth(monthsWindow()[i]); } }); renderDash(); }
  if (v === 'noel') renderXmas();
  if (v === 'cabine') { initCabine(); switchStyle(ui.style || 'cabine'); }
}

// ---------------------------------------------------------------------------
// Événements
// ---------------------------------------------------------------------------
$('#quickAdd').addEventListener('submit', (e) => { e.preventDefault(); addFromInput(); });
$('#pasteBtn').addEventListener('click', async () => {
  try { $('#quickUrl').value = (await navigator.clipboard.readText()).trim(); addFromInput(); } catch { $('#quickUrl').focus(); }
});
$('#quickUrl').addEventListener('paste', () => setTimeout(() => { if (/^https?:\/\//.test($('#quickUrl').value.trim())) addFromInput(); }, 0));

$$('.nav').forEach((n) => n.addEventListener('click', () => switchView(n.dataset.view)));
$('#catChips').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (b) { ui.cat = b.dataset.cat; renderChips(); renderList(); } });
$('#search').addEventListener('input', (e) => { ui.q = e.target.value; renderList(); });
$('#sort').addEventListener('change', (e) => { ui.sort = e.target.value; renderList(); });

function toggleSel(id) { ui.sel.has(id) ? ui.sel.delete(id) : ui.sel.add(id); renderList(); }
for (const sel of ['#itemList', '#promoList']) {
  const act = (r) => (ui.selecting && sel === '#itemList' ? toggleSel(r.dataset.id) : openDrawer(r.dataset.id));
  $(sel).addEventListener('click', (e) => { const r = e.target.closest('.row'); if (r) act(r); });
  $(sel).addEventListener('keydown', (e) => { const r = e.target.closest('.row'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); act(r); } });
}

// ---------- Glisser-déposer un article dans une sous-catégorie ----------
// Souris : on attrape la ligne et on la déplace. Tactile : appui long (~0,35 s) puis on glisse.
// Pendant le glisser, une barre en bas de l'écran liste toutes les sous-catégories.
(() => {
  const list = $('#itemList');
  let st = null, justDragged = false;
  const scroller = () => { let el = list.parentElement; while (el && el !== document.body) { const o = getComputedStyle(el).overflowY; if ((o === 'auto' || o === 'scroll') && el.scrollHeight > el.clientHeight) return el; el = el.parentElement; } return document.scrollingElement; };
  const targetAt = (x, y) => { st.ghost.style.visibility = 'hidden'; const el = document.elementFromPoint(x, y); st.ghost.style.visibility = ''; return el?.closest('[data-drop-sec]'); };
  function begin() {
    const L = currentList();
    const id = st.row.dataset.id;
    st.ids = ui.selecting && ui.sel.has(id) ? [...ui.sel] : [id];
    st.L = L; st.on = true;
    const it = db.items.find((i) => i.id === id);
    st.ghost = document.createElement('div');
    st.ghost.className = 'drag-ghost';
    st.ghost.innerHTML = `${thumbHTML(it)}<span>${esc(it.title || 'Article')}</span>${st.ids.length > 1 ? `<b>${st.ids.length}</b>` : ''}`;
    document.body.append(st.ghost);
    const cur = sectionIdOf(L, id) || '';
    st.bar = document.createElement('div');
    st.bar.className = 'drop-bar';
    st.bar.innerHTML = '<p>Dépose dans…</p><div>' + [...sectionsOf(L), { id: '', name: 'Sans sous-catégorie' }].map((x) => `<span class="drop-chip ${x.id === cur && st.ids.length === 1 ? 'cur' : ''}" data-drop-sec="${x.id}">${esc(x.name)}</span>`).join('') + '</div>';
    document.body.append(st.bar);
    st.row.classList.add('dragging');
    document.body.classList.add('is-dragging');
    navigator.vibrate?.(12);
    move(st.x, st.y);
  }
  function move(x, y) {
    st.x = x; st.y = y;
    st.ghost.style.transform = `translate(${Math.max(8, Math.min(x + 12, innerWidth - st.ghost.offsetWidth - 8))}px, ${Math.max(8, y - 70)}px)`;
    const t = targetAt(x, y);
    if (t !== st.over) { st.over?.classList.remove('drop-over'); t?.classList.add('drop-over'); st.over = t; }
    // défilement automatique près des bords
    const m = 70, v = y < m ? -(m - y) / 4 : y > innerHeight - 140 && y < innerHeight - 90 ? (y - innerHeight + 140) / 4 : 0;
    cancelAnimationFrame(st.raf);
    if (v) { const sc = scroller(); const step = () => { sc.scrollTop += v; st.raf = requestAnimationFrame(step); }; st.raf = requestAnimationFrame(step); }
  }
  async function end(drop) {
    if (!st) return;
    clearTimeout(st.timer);
    const s0 = st; st = null;
    if (!s0.on) return;
    cancelAnimationFrame(s0.raf);
    s0.ghost.remove(); s0.bar.remove();
    s0.row.classList.remove('dragging');
    document.body.classList.remove('is-dragging');
    justDragged = true; setTimeout(() => (justDragged = false), 80);
    const t = drop && s0.over;
    s0.over?.classList.remove('drop-over');
    if (!t) return;
    const sid = t.dataset.dropSec || null;
    await setSection(s0.L.id, s0.ids, sid);
    if (ui.selecting) { ui.selecting = false; ui.sel.clear(); }
    const name = sectionsOf(s0.L).find((x) => x.id === sid)?.name;
    toast(s0.ids.length > 1 ? `${s0.ids.length} articles rangés${name ? ` dans « ${name} »` : ''}` : name ? `Rangé dans « ${name} »` : 'Retiré de la sous-catégorie');
    render();
  }
  list.addEventListener('pointerdown', (e) => {
    const row = e.target.closest('.row');
    const L = currentList();
    if (!row || !L || !sectionsOf(L).length || (e.pointerType === 'mouse' && e.button !== 0)) return;
    st = { row, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, touch: e.pointerType !== 'mouse', on: false, id: e.pointerId };
    if (st.touch) st.timer = setTimeout(() => st && !st.on && begin(), 350);
  });
  addEventListener('pointermove', (e) => {
    if (!st || e.pointerId !== st.id) return;
    const far = Math.hypot(e.clientX - st.x0, e.clientY - st.y0);
    if (!st.on) {
      if (st.touch) { if (far > 10) { clearTimeout(st.timer); st = null; } return; } // l'utilisateur fait défiler
      if (far < 6) return;
      st.x = e.clientX; st.y = e.clientY;
      begin();
    }
    e.preventDefault();
    move(e.clientX, e.clientY);
  });
  // sur mobile, bloque le défilement de la page pendant qu'on glisse un article
  addEventListener('touchmove', (e) => { if (st?.on) e.preventDefault(); }, { passive: false });
  addEventListener('pointerup', (e) => { if (st && e.pointerId === st.id) end(true); });
  addEventListener('pointercancel', (e) => { if (st && e.pointerId === st.id) { if (st.on) return; end(false); } });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && st?.on) { st.over = null; end(false); } });
  list.addEventListener('contextmenu', (e) => { if (st || list.classList.contains('dnd')) e.preventDefault(); });
  list.addEventListener('click', (e) => { if (justDragged) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  list.addEventListener('dragstart', (e) => e.preventDefault());
})();

// ---------- Achats de Noël ----------
// Un plan par année, enregistré comme une liste spéciale (kind: 'xmas') pour profiter de la synchro PC ↔ iPhone.
// people: [{ id, name, budget, gifts: [{ id, itemId?, title, price, store, url, note, bought }] }]
const xmasYear = () => { const d = new Date(); return d.getMonth() === 0 && d.getDate() < 15 ? d.getFullYear() - 1 : d.getFullYear(); };
const xmasPlan = () => (db.lists || []).find((l) => l.kind === 'xmas' && l.year === (ui.xmYear || xmasYear()));
async function saveXmas(fn) {
  const y = ui.xmYear || xmasYear();
  const cur = xmasPlan() || { id: `xmas-${y}`, kind: 'xmas', year: y, name: `Achats de Noël ${y}`, itemIds: [], people: [], createdAt: new Date().toISOString(), shareToken: null };
  const next = fn({ ...cur, people: (cur.people || []).map((p) => ({ ...p, gifts: [...(p.gifts || [])] })) });
  await saveLists([...(db.lists || []).filter((l) => l.id !== cur.id), next]);
  renderXmas();
}
// un cadeau lié à un article de la wishlist reprend son nom, sa photo et son prix à jour
const giftView = (g) => {
  const it = g.itemId ? db.items.find((i) => i.id === g.itemId) : null;
  return { ...g, it, title: g.title || it?.title || 'Cadeau', price: g.price ?? (it ? bestPrice(it)?.price ?? it.price : null), url: g.url || it?.url || '', store: g.store || it?.store || '' };
};
function renderXmas() {
  if (!$('#xmPeople')) return;
  const P = xmasPlan();
  const people = P?.people || [];
  const all = people.flatMap((p) => p.gifts.map(giftView));
  const done = all.filter((g) => g.bought), sum = (a) => a.reduce((s, g) => s + (+g.price || 0), 0);
  const years = [...new Set([xmasYear(), ...(db.lists || []).filter((l) => l.kind === 'xmas').map((l) => l.year)])].sort((a, b) => b - a);
  const pct = all.length ? Math.round((done.length / all.length) * 100) : 0;
  $('#xmHero').innerHTML = `
    <div class="xm-top"><div><p class="xm-kicker">🎁 Achats de Noël</p><h2>${all.length ? `${done.length} cadeau${done.length > 1 ? 'x' : ''} sur ${all.length} acheté${all.length > 1 ? 's' : ''}` : 'Prépare tes cadeaux'}</h2></div>
      ${years.length > 1 ? `<select id="xmYear">${years.map((y) => `<option value="${y}" ${y === (ui.xmYear || xmasYear()) ? 'selected' : ''}>${y}</option>`).join('')}</select>` : `<span class="xm-year">${ui.xmYear || xmasYear()}</span>`}</div>
    <div class="xm-bar"><i style="width:${pct}%"></i></div>
    <div class="xm-stats">
      <div><b>${eur(sum(done))}</b><span>déjà dépensé</span></div>
      <div><b>${eur(sum(all) - sum(done))}</b><span>reste à acheter</span></div>
      <div><b>${people.length}</b><span>personne${people.length > 1 ? 's' : ''}</span></div>
    </div>`;
  const f = ui.xmFilter || 'all';
  $$('#xmFilter .chip').forEach((c) => c.classList.toggle('active', c.dataset.xf === f));
  if (!people.length) {
    $('#xmPeople').innerHTML = `<div class="xm-empty"><div class="xm-empty-ic">🎄</div><h3>Pour qui sont tes cadeaux ?</h3><p>Ajoute une personne (Maman, Papa, ta copine…), puis note ses cadeaux : depuis ta wishlist ou à la main. Coche-les au fur et à mesure de tes achats.</p><button class="btn-sun" data-xa="person">＋ Ajouter une personne</button></div>`;
    return;
  }
  $('#xmPeople').innerHTML = people.map((p) => {
    const gs = p.gifts.map(giftView), d = gs.filter((g) => g.bought);
    const shown = gs.filter((g) => f === 'all' || (f === 'done' ? g.bought : !g.bought));
    const total = sum(gs), over = p.budget && total > p.budget;
    const state = !gs.length ? '' : d.length === gs.length ? '<span class="xm-ok">✓ Tout est acheté</span>' : `<span class="xm-todo">${gs.length - d.length} à acheter</span>`;
    return `<article class="xm-card ${gs.length && d.length === gs.length ? 'complete' : ''}" data-pid="${p.id}">
      <header>
        <div class="xm-avatar">${esc((p.name || '?').trim()[0]?.toUpperCase() || '?')}</div>
        <div class="xm-who"><h3>${esc(p.name)}</h3><p>${gs.length} cadeau${gs.length > 1 ? 'x' : ''} · ${eur(total)}${p.budget ? ` <span class="${over ? 'xm-over' : ''}">/ budget ${eur0(p.budget)}</span>` : ''}</p></div>
        ${state}
        <button class="icon-btn xm-more" data-xa="pmenu" title="Options">⋯</button>
      </header>
      ${p.budget ? `<div class="xm-bud"><i class="${over ? 'over' : ''}" style="width:${Math.min(100, (total / p.budget) * 100)}%"></i></div>` : ''}
      <ul class="xm-gifts">${shown.map((g) => `<li class="xm-gift ${g.bought ? 'bought' : ''}" data-gid="${g.id}">
        <button class="xm-check" data-xa="toggle" aria-label="${g.bought ? 'Marquer comme non acheté' : 'Marquer comme acheté'}">${g.bought ? '✓' : ''}</button>
        ${g.it ? thumbHTML(g.it) : '<div class="thumb xm-thumb">🎁</div>'}
        <div class="xm-g-main"><strong>${esc(g.title)}</strong><small>${[g.store, g.note].filter(Boolean).map(esc).join(' · ') || (g.it ? 'Depuis ta wishlist' : 'Ajouté à la main')}</small></div>
        <b class="xm-price">${g.price != null && g.price !== '' ? eur(+g.price) : '—'}</b>
        ${g.url ? `<a class="xm-link" href="${esc(g.url)}" target="_blank" rel="noopener" data-xa="link" title="Ouvrir le lien">↗</a>` : ''}
      </li>`).join('') || `<li class="xm-none">${gs.length ? (f === 'done' ? 'Rien d\'acheté pour l\'instant' : 'Tout est acheté 🎉') : 'Aucun cadeau pour l\'instant'}</li>`}</ul>
      <button class="xm-add" data-xa="gift">＋ Ajouter un cadeau</button>
    </article>`;
  }).join('');
}
async function addPerson() {
  const name = await askText('Nouvelle personne', 'Pour qui sont les cadeaux ?', '', 'Ajouter');
  if (name) await saveXmas((P) => ({ ...P, people: [...P.people, { id: newId(), name, budget: null, gifts: [] }] }));
}
$('#xmAddPerson').addEventListener('click', addPerson);
$('#xmFilter').addEventListener('click', (e) => { const c = e.target.closest('[data-xf]'); if (c) { ui.xmFilter = c.dataset.xf; renderXmas(); } });
$('#xmHero').addEventListener('change', (e) => { if (e.target.id === 'xmYear') { ui.xmYear = +e.target.value; renderXmas(); } });
$('#xmPeople').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-xa]');
  const card = e.target.closest('[data-pid]'), pid = card?.dataset.pid, gid = e.target.closest('[data-gid]')?.dataset.gid;
  const a = b?.dataset.xa;
  if (a === 'link') return; // le lien s'ouvre normalement
  if (a === 'person') return addPerson();
  if (a === 'toggle') {
    e.stopPropagation();
    let now;
    await saveXmas((P) => ({ ...P, people: P.people.map((p) => (p.id !== pid ? p : { ...p, gifts: p.gifts.map((g) => (g.id !== gid ? g : { ...g, bought: (now = !g.bought) })) })) }));
    navigator.vibrate?.(10);
    if (now) { const P = xmasPlan(); const p = P.people.find((x) => x.id === pid); if (p.gifts.every((g) => g.bought)) { toast(`Tous les cadeaux de ${p.name} sont achetés 🎉`); confetti(card); } }
    return;
  }
  if (a === 'gift') return openGift(pid, null);
  if (a === 'pmenu') return personMenu(b, pid);
  if (gid) openGift(pid, gid);
});
function personMenu(anchor, pid) {
  const p = xmasPlan()?.people.find((x) => x.id === pid);
  if (!p) return;
  const m = $('#listMenu');
  m.innerHTML = `<p class="lm-title">${esc(p.name)}</p><button data-pm="rename">Renommer</button><button data-pm="budget">${p.budget ? 'Modifier le budget' : 'Fixer un budget'}</button><button data-pm="up">Monter</button><hr><button data-pm="delete">Retirer cette personne</button>`;
  m.hidden = false;
  const r = anchor.getBoundingClientRect();
  m.style.left = Math.max(10, Math.min(r.right - m.offsetWidth, innerWidth - m.offsetWidth - 10)) + 'px';
  m.style.top = (r.bottom + 8 + m.offsetHeight < innerHeight ? r.bottom + 8 : r.top - m.offsetHeight - 8) + 'px';
  m.onclick = async (e) => {
    const x = e.target.closest('[data-pm]');
    if (!x) return;
    m.hidden = true;
    const upd = (fn) => saveXmas((P) => ({ ...P, people: P.people.map((q) => (q.id === pid ? fn(q) : q)) }));
    if (x.dataset.pm === 'rename') { const name = await askText('Renommer', 'Nom', p.name, 'Renommer'); if (name) await upd((q) => ({ ...q, name })); }
    if (x.dataset.pm === 'budget') {
      const v = await askText('Budget', `Budget pour ${p.name} en € (vide pour aucun)`, p.budget ?? '', 'Enregistrer');
      const n = v == null ? null : parseFloat(String(v).replace(',', '.'));
      await upd((q) => ({ ...q, budget: n > 0 ? n : null }));
    }
    if (x.dataset.pm === 'up') await saveXmas((P) => { const i = P.people.findIndex((q) => q.id === pid); if (i > 0) [P.people[i - 1], P.people[i]] = [P.people[i], P.people[i - 1]]; return P; });
    if (x.dataset.pm === 'delete' && confirm(`Retirer ${p.name} et ses ${p.gifts.length} cadeau(x) de ta liste de Noël ?`)) await saveXmas((P) => ({ ...P, people: P.people.filter((q) => q.id !== pid) }));
  };
}
let giftCtx = null;
function openGift(pid, gid) {
  const P = xmasPlan();
  const p = P?.people.find((x) => x.id === pid);
  if (!p) return;
  const g = gid ? p.gifts.find((x) => x.id === gid) : null;
  giftCtx = { pid, gid, itemId: g?.itemId || null };
  $('#giftTitle').textContent = g ? 'Modifier le cadeau' : 'Nouveau cadeau';
  $('#giftFor').textContent = `Pour ${p.name}`;
  $('#gName').value = g?.title || ''; $('#gPrice').value = g?.price ?? ''; $('#gStore').value = g?.store || ''; $('#gUrl').value = g?.url || ''; $('#gNote').value = g?.note || '';
  $('#gBought').checked = !!g?.bought;
  $('#giftDel').hidden = !g;
  $('#giftPick').hidden = true; $('#giftSearch').value = '';
  renderGiftLinked();
  const d = $('#giftDlg');
  d.returnValue = '';
  d.showModal();
  if (!g) setTimeout(() => $('#gName').focus(), 30);
}
function renderGiftLinked() {
  const it = giftCtx?.itemId ? db.items.find((i) => i.id === giftCtx.itemId) : null;
  $('#giftLinked').hidden = !it;
  $('#giftPickBtn').textContent = it ? '↺ Choisir un autre article' : '♡ Choisir dans ma wishlist';
  $('#gName').placeholder = it ? it.title : 'Bougie parfumée, carte cadeau…';
  $('#gPrice').placeholder = it ? String(bestPrice(it)?.price ?? it.price ?? '') : '25';
  if (it) $('#giftLinked').innerHTML = `${thumbHTML(it)}<div><strong>${esc(it.title)}</strong><small>${esc(it.store || '')}${it.price != null ? ' · ' + eur(bestPrice(it)?.price ?? it.price) : ''} · prix suivi automatiquement</small></div><button type="button" class="icon-btn" id="giftUnlink" title="Délier">✕</button>`;
}
function renderGiftPick() {
  const q = $('#giftSearch').value.trim().toLowerCase();
  const its = db.items.filter((i) => i.status !== 'removed' && (!q || `${i.title} ${i.store} ${i.brand || ''}`.toLowerCase().includes(q))).slice(0, 60);
  $('#giftPickList').innerHTML = its.map((i) => `<li data-pick="${i.id}" class="${i.id === giftCtx.itemId ? 'on' : ''}">${thumbHTML(i)}<span>${esc(i.title)}</span><b>${i.price != null ? eur(bestPrice(i)?.price ?? i.price) : ''}</b></li>`).join('') || '<li class="muted">Aucun article trouvé</li>';
}
$('#giftPickBtn').addEventListener('click', () => { const o = $('#giftPick').hidden; $('#giftPick').hidden = !o; if (o) { renderGiftPick(); $('#giftSearch').focus(); } });
$('#giftSearch').addEventListener('input', renderGiftPick);
$('#giftPickList').addEventListener('click', (e) => {
  const li = e.target.closest('[data-pick]');
  if (!li) return;
  giftCtx.itemId = li.dataset.pick;
  // le nom et le prix suivent l'article ; on ne garde que ce que l'utilisateur a tapé
  $('#giftPick').hidden = true;
  renderGiftLinked();
});
$('#giftLinked').addEventListener('click', (e) => { if (e.target.closest('#giftUnlink')) { giftCtx.itemId = null; renderGiftLinked(); } });
$('#giftForm').addEventListener('submit', (e) => { if (e.submitter?.value === 'ok' && !giftCtx.itemId && !$('#gName').value.trim()) { e.preventDefault(); $('#gName').focus(); toast('Donne un nom au cadeau', 'err'); } });
$('#giftDlg').addEventListener('close', async () => {
  const r = $('#giftDlg').returnValue, c = giftCtx;
  if (!c || (r !== 'ok' && r !== 'delete')) return;
  if (r === 'delete' && !confirm('Supprimer ce cadeau ?')) return;
  const price = $('#gPrice').value === '' ? null : Math.max(0, parseFloat($('#gPrice').value));
  const gift = { id: c.gid || newId(), itemId: c.itemId || null, title: $('#gName').value.trim(), price: Number.isFinite(price) ? price : null, store: $('#gStore').value.trim(), url: $('#gUrl').value.trim(), note: $('#gNote').value.trim(), bought: $('#gBought').checked };
  await saveXmas((P) => ({ ...P, people: P.people.map((p) => {
    if (p.id !== c.pid) return p;
    if (r === 'delete') return { ...p, gifts: p.gifts.filter((g) => g.id !== c.gid) };
    return { ...p, gifts: c.gid ? p.gifts.map((g) => (g.id === c.gid ? { ...g, ...gift } : g)) : [...p.gifts, gift] };
  }) }));
  toast(r === 'delete' ? 'Cadeau supprimé' : c.gid ? 'Cadeau modifié' : 'Cadeau ajouté');
});

// Sous-listes, sélection, export, partage
async function doExport(items, title, extra = {}) {
  if (!items.length) return toast('Aucun article à exporter', 'err');
  toast('Création du document Word…');
  try {
    const { exportWord } = await import('./export-docx.js');
    await exportWord(items, title, { api, CATS, PIECES, bestPrice, dropOf, pieceOf, ...extra });
  } catch (e) { console.error(e); toast(`Export impossible : ${e.message}`, 'err'); }
}
async function doShare(L) {
  try {
    const { shareList } = await import('./share.js');
    const r = await shareList(L, { api, saveLists, db: () => db, askText, toast });
    if (r) render();
  } catch (e) { console.error(e); toast(e.message, 'err'); }
}
$('#selectBtn').addEventListener('click', () => { ui.selecting = !ui.selecting; ui.sel.clear(); renderList(); });
$('#listsBar').addEventListener('click', async (e) => {
  const b = e.target.closest('.lchip');
  if (!b) return;
  if ('manual' in b.dataset) { openManual(ui.list); return; }
  if ('newadvent' in b.dataset) { const L = await newAdvent(); if (L) { ui.list = L.id; ui.cat = 'all'; render(); } return; }
  if ('newlist' in b.dataset) {
    const L = await newList(ui.selecting ? [...ui.sel] : []);
    if (L) { ui.list = L.id; ui.selecting = false; ui.sel.clear(); }
  } else { ui.list = b.dataset.list || null; ui.sel.clear(); }
  ui.cat = 'all';
  render();
});
$('#listHead').addEventListener('click', async (e) => {
  const a = e.target.closest('[data-lact]')?.dataset.lact, L = currentList();
  if (!a || !L) return;
  if (a === 'newsec') { const sec = await addSection(L); if (sec) { ui.section = sec.id; render(); } return; }
  if (a === 'secmenu') {
    const sec = sectionsOf(L).find((x) => x.id === ui.section);
    if (!sec) return;
    const m = $('#listMenu');
    m.innerHTML = `<p class="lm-title">${esc(sec.name)}</p><button data-sm="rename">Renommer</button><button data-sm="delete">Supprimer la sous-catégorie</button>`;
    m.hidden = false;
    const r = e.target.closest('[data-lact]').getBoundingClientRect();
    m.style.left = Math.max(10, Math.min(r.left, innerWidth - m.offsetWidth - 10)) + 'px';
    m.style.top = r.bottom + 8 + 'px';
    m.onclick = async (ev) => {
      const x = ev.target.closest('[data-sm]');
      if (!x) return;
      m.hidden = true;
      if (x.dataset.sm === 'rename') {
        const name = await askText('Renommer la sous-catégorie', 'Nouveau nom', sec.name, 'Renommer');
        if (name) await saveLists(db.lists.map((l) => (l.id === L.id ? { ...l, sections: l.sections.map((y) => (y.id === sec.id ? { ...y, name } : y)) } : l)));
      } else if (confirm(`Supprimer la sous-catégorie « ${sec.name} » ? Ses articles restent dans la liste.`)) {
        await saveLists(db.lists.map((l) => (l.id === L.id ? { ...l, sections: l.sections.filter((y) => y.id !== sec.id), sectionOf: Object.fromEntries(Object.entries(l.sectionOf || {}).filter(([, v]) => v !== sec.id)) } : l)));
        ui.section = null;
      }
      render();
    };
    return;
  }
  if (a === 'manual') { const free = L.advent ? Array.from({ length: 24 }, (_, i) => i + 1).find((d) => !L.advent.days?.[d]) : null; openManual(L.id, free || null); }
  if (a === 'word') {
    if (L.advent) {
      const dayOf = (it) => adventDayOf(L, it.id);
      const its = listItems(L).sort((x, y) => (dayOf(x) || 99) - (dayOf(y) || 99));
      doExport(its, L.name, { dayOf });
    } else if (sectionsOf(L).length) {
      // export rangé par sous-catégorie, dans l'ordre de la liste
      const order = sectionsOf(L).map((x) => x.id);
      const rank = (it) => { const i = order.indexOf(sectionIdOf(L, it.id)); return i < 0 ? 99 : i; };
      const its = listItems(L).sort((x, y) => rank(x) - rank(y));
      doExport(its, L.name, { groupOf: (it) => sectionsOf(L).find((x) => x.id === sectionIdOf(L, it.id))?.name || '' });
    } else doExport(listItems(L), L.name);
  }
  if (a === 'share') doShare(L);
  if (a === 'unshare') { const { stopSharing } = await import('./share.js'); await stopSharing(L, { api, saveLists, db: () => db, toast }); render(); }
  if (a === 'rename') {
    const name = await askText('Renommer la liste', 'Nouveau nom', L.name, 'Renommer');
    if (name) { await saveLists(db.lists.map((l) => (l.id === L.id ? { ...l, name } : l))); render(); }
  }
  if (a === 'delete') {
    const name = await askText(`Supprimer « ${L.name} » ?`, 'Les articles restent dans ta wishlist. Tape SUPPRIMER pour confirmer', '', 'Supprimer');
    if (name && name.toUpperCase() === 'SUPPRIMER') { await saveLists(db.lists.filter((l) => l.id !== L.id)); ui.list = null; render(); toast('Liste supprimée'); }
  }
});
$('#listHead').addEventListener('click', (e) => {
  const c = e.target.closest('[data-section]');
  if (!c) return;
  ui.section = c.dataset.section || null;
  render();
});
$('#selBar').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-sact]');
  if (!b) return;
  const a = b.dataset.sact, ids = [...ui.sel], L = currentList();
  if (a === 'all') { const all = ui.visible.every((id) => ui.sel.has(id)); ui.sel = new Set(all ? [] : ui.visible); renderList(); }
  if (a === 'addto') openListMenu(b, ids);
  if (a === 'section' && L) openSectionMenu(b, L, ids, () => { ui.selecting = false; ui.sel.clear(); toast('Articles rangés'); });
  if (a === 'remove' && L) { await saveLists(db.lists.map((l) => (l.id === L.id ? { ...l, itemIds: l.itemIds.filter((id) => !ui.sel.has(id)) } : l))); ui.sel.clear(); render(); toast('Retiré de la liste'); }
  if (a === 'word') doExport(db.items.filter((i) => ui.sel.has(i.id)), L ? L.name : 'Ma wishlist');
});

$('#advent').addEventListener('click', (e) => { const d = e.target.closest('[data-day]'); if (d) openDoor(d); });
$('#pickSearch').addEventListener('input', renderPicker);
$('#pickList').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-pick]');
  if (!b || !adventPick) return;
  const L = (db.lists || []).find((l) => l.id === adventPick.list);
  const id = b.dataset.pick;
  if (dayIds(L, adventPick.day).includes(id)) await removeFromAdventDay(L.id, adventPick.day, id);
  else {
    // un même cadeau n'est que dans une case : on le retire de l'ancienne
    const prev = adventDayOf(L, id);
    if (prev && prev !== adventPick.day) await removeFromAdventDay(L.id, prev, id);
    await addToAdventDay(L.id, adventPick.day, id);
  }
  haptic();
  renderPicker();
});
$('#pickCreate').addEventListener('click', () => { const p = adventPick; $('#pickDlg').close(); openManual(p.list, p.day); });
$('#styleTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-style]'); if (b) switchStyle(b.dataset.style); });
$('#mirror').addEventListener('click', (e) => {
  const c = e.target.closest('[data-mclear]');
  if (c) { outfit[c.dataset.mclear] = null; renderMirror(); renderCabinePick(); }
});
$('#mirrorTry').addEventListener('click', async () => {
  switchStyle('cabine');
  await initCabine();
  renderStage();
  if (!cab.photo) { toast('Ajoute une photo de toi pour lancer l\'essayage', 'err'); return; }
  runTryOn();
});
$('#piggyMotion').addEventListener('click', async () => {
  const { enableMotion } = await import('./touch.js');
  if (await enableMotion()) { $('#piggyMotion').hidden = true; $('#piggyHint').textContent = 'Penche ou secoue ton téléphone'; piggy?.shake(); }
  else toast('Mouvements refusés : réautorise-les dans Réglages › Safari', 'err');
});
$('#checkBtn').addEventListener('click', async () => { await api.checkPrices(); db = await api.getDb(); render(); });

// Panneau
$('#drawer').addEventListener('click', async (e) => {
  if (e.target.closest('[data-close]')) return closeDrawer();
  const it = db.items.find((i) => i.id === ui.openId);
  if (!it) return;
  const jv = e.target.closest('[data-jver],[data-jsleeve]');
  if (jv) {
    jv.parentElement.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === jv));
    await saveJersey(it, jv.dataset.jver ? { version: jv.dataset.jver } : { sleeves: jv.dataset.jsleeve });
    return;
  }
  const jp = e.target.closest('[data-jpatch],[data-jpatch-add]');
  if (jp) {
    const j = currentJersey(it);
    let label = jp.dataset.jpatch;
    if (!label) { label = await askText('Ajouter un patch', 'Nom du patch (ex. Coupe du monde des clubs)', '', 'Ajouter'); if (!label) return; }
    const on = !j.patches.includes(label);
    j.patches = on ? [...j.patches, label] : j.patches.filter((x) => x !== label);
    await saveJersey(it, { patches: j.patches });
    if (jp.dataset.jpatch) jp.classList.toggle('on', on); else openDrawer(it.id, true);
    haptic();
    return;
  }
  if (e.target.closest('[data-sact="lookup"]')) { lookupScent(it); return; }
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'imgreset') { await update(it.id, { image: it.imageOrig, imageOrig: null, imageEdited: false }); toast('Photo d\'origine remise'); return; }
  if (act === 'editprice') { ui.editPrice = it.id; openDrawer(it.id, true); requestAnimationFrame(() => { const f = $('#dFixPrice'); f?.focus(); f?.select(); }); return; }
  if (act === 'unlockprice') { await update(it.id, { priceManual: false }); toast('Suivi du prix réactivé'); return; }
  if (act === 'open') api.open(bestPrice(it)?.url || it.url);
  if (act === 'refresh') {
    const b = e.target.closest('button'); b.classList.add('is-checking'); b.disabled = true;
    await api.refreshItem(it.id); db = await api.getDb(); render(); toast('Prix actualisé');
  }
  if (act === 'delete') { await api.deleteItem(it.id); closeDrawer(); db = await api.getDb(); render(); toast('Retiré de la wishlist'); }
  if (act === 'buy') openBuy(it);
  const chipEl = e.target.closest('.pchip');
  if (chipEl) {
    if (chipEl.dataset.main && chipEl.dataset.main !== mainColor(it)) { update(it.id, { colorOverride: chipEl.dataset.main }); return; }
    const t = chipEl.title.replace(' — cliquer pour copier', '');
    navigator.clipboard?.writeText(t).then(() => toast(`Copié : ${t}`), () => {});
    return;
  }
  const da = e.target.closest('[data-dact="addto"]');
  if (da) { openListMenu(da, [it.id]); return; }
  const gl = e.target.closest('[data-golist]');
  if (gl) { ui.list = gl.dataset.golist; closeDrawer(); switchView('wishlist'); render(); return; }
  const ds = e.target.closest('[data-dsec]');
  if (ds) { const L = db.lists.find((l) => l.id === ds.dataset.dsec); if (L) openSectionMenu(ds, L, [it.id], () => openDrawer(it.id, true)); return; }
  const go = e.target.closest('[data-goto]');
  if (go) { openDrawer(go.dataset.goto); return; }
  const shop = e.target.closest('.shop, .a-store, .fineprint a[data-url]');
  if (shop) { e.preventDefault(); api.open(shop.dataset.url); }
  const altX = e.target.closest('[data-alt]');
  if (altX) { await api.removeAlt(it.id, +altX.dataset.alt); db = await api.getDb(); render(); }
  const prio = e.target.closest('[data-prio]');
  if (prio) update(it.id, { priority: +prio.dataset.prio === it.priority ? 0 : +prio.dataset.prio });
});
$('#drawer').addEventListener('input', (e) => {
  if (e.target.id !== 'jName' && e.target.id !== 'jNumber') return;
  if (e.target.id === 'jNumber') e.target.value = e.target.value.replace(/\D/g, '').slice(0, 3);
  const it = db.items.find((i) => i.id === ui.openId);
  if (it && jersey3d.id === it.id) jersey3d.build?.update(currentJersey(it), mainColor(it) || '#c8102e');
});
$('#drawer').addEventListener('change', (e) => {
  const id = ui.openId;
  if (e.target.id === 'dTitle') {
    const v = e.target.value.replace(/\s+/g, ' ').trim();
    if (v) { update(id, { title: v, titleEdited: true }); toast('Article renommé'); } else e.target.value = db.items.find((i) => i.id === id)?.title || '';
  }
  if (e.target.id === 'dTarget') update(id, { targetPrice: e.target.value ? +e.target.value : null });
  if (e.target.id === 'dCat') update(id, { category: e.target.value, categoryEdited: true });
  if (e.target.id === 'dPiece') update(id, { piece: e.target.value || null });
  if (e.target.id === 'dSize') update(id, { size: e.target.value });
  if (e.target.id === 'jName' || e.target.id === 'jNumber') { const it = db.items.find((i) => i.id === id); if (it) saveJersey(it); }
  if (e.target.dataset.jshop) {
    const it = db.items.find((i) => i.id === id);
    if (it) { const j = currentJersey(it); saveJersey(it, { shop: { ...(j.shop || {}), [e.target.dataset.jshop]: e.target.value } }).then(() => openDrawer(id, true)); }
  }
  if (e.target.id === 'dNotes') update(id, { notes: e.target.value.trim() });
  if (e.target.dataset.scent) {
    const it = db.items.find((i) => i.id === id);
    const list = e.target.value.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean).map((x) => x[0].toUpperCase() + x.slice(1));
    update(id, { scent: { ...(it?.scent || {}), [e.target.dataset.scent]: list, source: it?.scent?.source ? { ...it.scent.source, edited: true } : null } });
  }
  if (e.target.id === 'scentCmp') { ui.cmpScent = e.target.value || null; openDrawer(id, true); }
  if (e.target.id === 'scentPick') { const it = db.items.find((i) => i.id === id); if (it) pickScent(it, e.target.value); }
  if (e.target.id === 'dTryImg') update(id, { tryonImage: e.target.value.trim() || null });
  if (e.target.id === 'dManualPrice' && e.target.value) update(id, { price: +e.target.value });
  if (e.target.id === 'dFixPrice') {
    const it = db.items.find((i) => i.id === id);
    const v = Math.round(+e.target.value * 100) / 100;
    ui.editPrice = null;
    if (!it || !(v > 0) || v === it.price) { openDrawer(id, true); return; }
    // le prix corrigé remplace le dernier relevé erroné et met le suivi automatique en pause
    // les relevés précédents étaient faux : l'historique repart du bon prix (pas de fausse promo)
    const history = [{ d: new Date().toISOString(), p: v }];
    update(id, { price: v, priceManual: true, history, listPrice: null, lastDrop: null }).then(() => toast('Prix corrigé'));
  }
  if (e.target.id === 'dEditPrice') update(id, { price: e.target.value === '' ? null : Math.round(+e.target.value * 100) / 100 });
  if (e.target.id === 'dEditStore') update(id, { store: e.target.value.trim() || null });
  if (e.target.id === 'dEditUrl') { const v = e.target.value.trim(); update(id, { url: /^https?:\/\//i.test(v) ? v : null }); }
  if (e.target.id === 'dEditPhoto' && e.target.files[0]) photoToDataUrl(e.target.files[0]).then((img) => img && update(id, { image: img }));
  if (e.target.id === 'dImgFile' && e.target.files[0]) {
    const it = db.items.find((i) => i.id === id);
    photoToDataUrl(e.target.files[0]).then((img) => {
      if (!img) return toast('Image illisible', 'err');
      // on garde la photo de la boutique pour pouvoir y revenir
      const patch = { image: img, imageEdited: true };
      if (it && !it.manual && !it.imageOrig && it.image && !String(it.image).startsWith('data:')) patch.imageOrig = it.image;
      update(id, patch).then(() => toast('Photo mise à jour'));
    });
  }
});
$('#drawer').addEventListener('submit', async (e) => {
  if (e.target.id !== 'altForm') return;
  e.preventDefault();
  const url = $('#altUrl').value.trim();
  if (!/^https?:\/\//.test(url)) return toast('Colle un lien complet (https://…)', 'err');
  const btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = '…';
  const r = await api.addAlt(ui.openId, url);
  db = await api.getDb(); render();
  toast(r.error ? r.error : `Site suivi · ${eur(r.price)}`, r.error ? 'err' : 'ok');
});
document.addEventListener('keydown', (e) => {
  if (e.target.id === 'dTitle' && e.key === 'Enter') { e.preventDefault(); e.target.blur(); return; }
  if (e.target.id === 'dTitle' && e.key === 'Escape') { e.target.value = db.items.find((i) => i.id === ui.openId)?.title || ''; e.target.blur(); return; }
  if (e.key === 'Escape' && ui.openId) closeDrawer();
});

// ---------- Calendrier de l'Avent : une liste avec 24 cases ----------
const adventYear = () => { const n = new Date(); return n.getMonth() === 11 && n.getDate() > 24 ? n.getFullYear() + 1 : n.getFullYear(); };
// une case contient un article (ancien format) ou un panier garni : on lit toujours une liste d'identifiants
const dayIds = (L, d) => { const v = L.advent?.days?.[d]; return v ? [].concat(v) : []; };
const adventDayOf = (L, id) => { const e = Object.keys(L.advent?.days || {}).find((d) => dayIds(L, d).includes(id)); return e ? +e : null; };
async function newAdvent() {
  const name = await askText('Calendrier de l\'Avent', 'Pour qui ? (nom du calendrier)', 'Calendrier de l\'Avent', 'Créer le calendrier');
  if (!name) return null;
  const L = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, itemIds: [], createdAt: new Date().toISOString(), shareToken: null, advent: { year: adventYear(), days: {} } };
  await saveLists([...(db.lists || []), L]);
  toast('Calendrier créé : touche une case pour y mettre un cadeau');
  return L;
}
/** Modifie le contenu d'une case : fn reçoit la liste des articles de la case et renvoie la nouvelle */
async function editAdventDay(listId, day, fn) {
  const lists = (db.lists || []).map((l) => {
    if (l.id !== listId) return l;
    const days = { ...(l.advent?.days || {}) };
    const ids = [...new Set(fn(dayIds(l, day)))];
    if (ids.length) days[day] = ids; else delete days[day];
    // la liste contient exactement les articles placés dans les cases
    const all = new Set(Object.keys(days).flatMap((d) => [].concat(days[d])));
    const itemIds = [...l.itemIds.filter((x) => all.has(x)), ...[...all].filter((x) => !l.itemIds.includes(x))];
    return { ...l, itemIds, advent: { ...(l.advent || { year: adventYear() }), days } };
  });
  await saveLists(lists);
  render();
}
const setAdventDay = (listId, day, itemId) => editAdventDay(listId, day, () => (itemId ? [itemId] : []));
const addToAdventDay = (listId, day, itemId) => editAdventDay(listId, day, (ids) => [...ids, itemId]);
const removeFromAdventDay = (listId, day, itemId) => editAdventDay(listId, day, (ids) => ids.filter((x) => x !== itemId));
const itemValue = (i) => (i.status === 'bought' ? i.boughtPrice || 0 : bestPrice(i)?.price || 0);
// disposition des cases façon calendrier en carton : numéros mélangés, mais toujours les mêmes
const ADVENT_ORDER = [7, 18, 3, 22, 11, 1, 15, 24, 9, 5, 20, 13, 2, 17, 10, 23, 6, 14, 19, 4, 12, 21, 8, 16];
function renderAdvent(L) {
  const box = $('#advent');
  box.hidden = !L?.advent;
  if (!L?.advent) return;
  const days = L.advent.days || {};
  const now = new Date(), today = now.getFullYear() === L.advent.year && now.getMonth() === 11 ? now.getDate() : 0;
  const its = Object.fromEntries(Object.keys(days).map((d) => [d, dayIds(L, d).map((id) => db.items.find((i) => i.id === id)).filter(Boolean)]).filter(([, a]) => a.length));
  const all = Object.values(its).flat();
  const filled = Object.keys(its).length, bought = Object.values(its).filter((a) => a.every((i) => i.status === 'bought')).length;
  const total = all.reduce((s, i) => s + itemValue(i), 0);
  const spent = all.filter((i) => i.status === 'bought').reduce((s, i) => s + (i.boughtPrice || 0), 0);
  box.innerHTML = `
    <div class="adv-stats">
      <div><b>${filled}<small>/24</small></b><span>cases remplies</span></div>
      <div><b>${bought}<small>/24</small></b><span>achetés</span></div>
      <div><b>${eur0(Math.round(total))}</b><span>au total${spent ? ` · ${eur0(Math.round(spent))} déjà payés` : ''}</span></div>
      <div class="adv-bar"><i style="width:${(bought / 24) * 100}%"></i><i class="f" style="width:${((filled - bought) / 24) * 100}%"></i></div>
    </div>
    <div class="adv-grid">${ADVENT_ORDER.map((d) => {
      const arr = its[d] || [], it = arr[0];
      const done = arr.length && arr.every((i) => i.status === 'bought');
      const cls = ['door', it ? 'full' : 'empty', arr.length > 1 ? 'basket' : '', done ? 'bought' : '', d === today ? 'today' : '', d < today ? 'past' : ''].join(' ');
      const pic = (i) => `<span class="pic">${i.image ? `<img src="${esc(i.image)}" alt="" referrerpolicy="no-referrer" loading="lazy" onerror="this.remove()">` : (CATS[i.category] || CATS.autre).emoji}</span>`;
      const sum = arr.reduce((s, i) => s + itemValue(i), 0);
      return `<button class="${cls}" data-day="${d}" aria-label="${d} décembre${it ? ` : ${esc(arr.map((i) => i.title).join(', '))}` : ' : case vide'}">
        <span class="n">${d}</span>
        ${!it ? '<span class="plus">＋</span>'
          : arr.length === 1 ? `${pic(it)}<span class="t">${esc(it.title)}</span><span class="p">${done ? '✓ acheté' : eur(bestPrice(it)?.price)}</span>`
          : `<span class="pics">${arr.slice(0, 4).map(pic).join('')}</span><span class="t">Panier · ${arr.length} articles</span><span class="p">${done ? '✓ ' : ''}${eur(sum)}</span>`}
      </button>`;
    }).join('')}</div>
    <p class="fineprint">Touche une case pour y mettre un cadeau, ou plusieurs pour faire un panier garni (le prix du jour s'additionne). Si tu partages ce calendrier, chaque case ne se dévoile qu'à sa date, et les prix restent cachés.</p>`;
}
let adventPick = null;
function openDoor(btn) {
  const L = currentList(), day = +btn.dataset.day;
  const arr = dayIds(L, day).map((id) => db.items.find((i) => i.id === id)).filter(Boolean);
  if (!arr.length) return openPicker(L, day);
  // menu de la case : son contenu, le prix du jour et les actions
  document.querySelector('.door-menu')?.remove();
  const menu = document.createElement('div');
  menu.className = 'menu door-menu';
  const sum = arr.reduce((s, i) => s + itemValue(i), 0);
  menu.innerHTML = `<p class="lm-title">${day} décembre${arr.length > 1 ? ` · panier de ${arr.length}` : ''} · ${eur(sum)}</p>
    ${arr.map((i) => `<div class="dm-row"><button class="dm-item" data-dm="open" data-id="${i.id}">${thumbHTML(i)}<span><b>${esc(i.title)}</b><small>${i.status === 'bought' ? '✓ acheté' : eur(bestPrice(i)?.price)}</small></span></button>${i.status === 'wish' ? `<button class="dm-mini" data-dm="buy" data-id="${i.id}" title="Marquer comme acheté">✓</button>` : ''}<button class="dm-mini" data-dm="remove" data-id="${i.id}" title="Retirer de la case">✕</button></div>`).join('')}
    <button data-dm="add">＋ Ajouter un article à cette case</button>
    <button data-dm="clear" class="danger-t">Vider la case</button>`;
  document.body.append(menu);
  const r = btn.getBoundingClientRect();
  menu.style.left = Math.min(innerWidth - 300, Math.max(8, r.left)) + 'px';
  menu.style.top = Math.max(8, Math.min(innerHeight - menu.offsetHeight - 8, r.bottom + 6)) + 'px';
  const close = () => { menu.remove(); removeEventListener('pointerdown', outside, true); };
  const outside = (e) => { if (!menu.contains(e.target)) close(); };
  setTimeout(() => addEventListener('pointerdown', outside, true), 0);
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('[data-dm]');
    if (!b) return;
    const a = b.dataset.dm, it = arr.find((i) => i.id === b.dataset.id);
    close();
    if (a === 'open') openDrawer(it.id);
    if (a === 'buy') openBuy(it);
    if (a === 'remove') removeFromAdventDay(L.id, day, it.id);
    if (a === 'add') openPicker(L, day);
    if (a === 'clear') setAdventDay(L.id, day, null);
  });
}
function openPicker(L, day) {
  adventPick = { list: L.id, day };
  $('#pickTitle').textContent = `${day} décembre`;
  $('#pickSearch').value = '';
  renderPicker();
  $('#pickDlg').showModal();
}
function renderPicker() {
  const L = (db.lists || []).find((l) => l.id === adventPick?.list);
  if (!L) return;
  const used = new Map(Object.keys(L.advent.days || {}).flatMap((d) => dayIds(L, d).map((id) => [id, +d])));
  const here = new Set(dayIds(L, adventPick.day));
  const q = $('#pickSearch').value.toLowerCase().trim();
  const list = db.items.filter((i) => i.status === 'wish' || used.has(i.id))
    .filter((i) => !q || (i.title + ' ' + (i.store || '')).toLowerCase().includes(q))
    .sort((a, b) => (here.has(b.id) - here.has(a.id)) || (used.has(a.id) - used.has(b.id)) || b.addedAt.localeCompare(a.addedAt));
  const sum = [...here].map((id) => db.items.find((i) => i.id === id)).filter(Boolean).reduce((s, i) => s + itemValue(i), 0);
  $('#pickTitle').textContent = `${adventPick.day} décembre${here.size ? ` · ${here.size} article${here.size > 1 ? 's' : ''} · ${eur(sum)}` : ''}`;
  $('#pickList').innerHTML = list.length ? list.map((i) => `<li><button type="button" class="${here.has(i.id) ? 'on' : ''}" data-pick="${i.id}">${thumbHTML(i)}<span><b>${esc(i.title)}</b><small>${eur(bestPrice(i)?.price)}${used.has(i.id) && !here.has(i.id) ? ` · déjà le ${used.get(i.id)} déc.` : ''}</small></span><i class="tick">${here.has(i.id) ? '✓' : '＋'}</i></button></li>`).join('')
    : '<li class="muted small" style="padding:12px">Aucun article. Crée-en un avec le bouton ci-dessous.</li>';
}
// ---------- Article créé à la main (carte cadeau…) ----------
function manualSectionHTML(it) {
  return `<div class="d-section"><h4>Détails</h4><div class="d-grid">
    <label class="field">Boutique / enseigne<input id="dEditStore" value="${esc(it.store || '')}" placeholder="Fnac, Sephora…" /></label>
    <label class="field">Lien (facultatif)<input id="dEditUrl" value="${esc(it.url || '')}" placeholder="https://…" inputmode="url" /></label>
  </div><p class="fineprint">Article créé à la main : son prix n'est pas suivi automatiquement.</p></div>`;
}
// Photo réduite (600 px max) pour rester légère dans la synchro
function photoToDataUrl(file) {
  return new Promise((resolve) => {
    if (!file || !file.type.startsWith('image/')) return resolve(null);
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, 600 / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        const x = cv.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
        x.drawImage(img, 0, 0, cv.width, cv.height);
        resolve(cv.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => resolve(null);
      img.src = r.result;
    };
    r.readAsDataURL(file);
  });
}
let manualPhoto = null, manualList = null, manualDay = null;
function openManual(listId = null, day = null) {
  manualDay = day;
  manualList = listId && (db.lists || []).some((l) => l.id === listId) ? listId : null;
  $('#manualForm').reset();
  manualPhoto = null;
  $('#mPhotoPrev').hidden = true;
  $('#mCat').innerHTML = Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${k === 'cadeaux' ? 'selected' : ''}>${v.emoji} ${v.label}</option>`).join('');
  $('#manualFor').textContent = manualList && manualDay ? `Case du ${manualDay} décembre de « ${db.lists.find((l) => l.id === manualList).name} ».` : manualList ? `Il sera ajouté à la liste « ${db.lists.find((l) => l.id === manualList).name} ».` : 'Carte cadeau, expérience, objet sans boutique en ligne…';
  $('#manualDlg').showModal();
  setTimeout(() => $('#mTitle').focus(), 50);
}
$('#manualBtn').addEventListener('click', () => openManual(ui.list));
$('#mPhoto').addEventListener('change', async (e) => {
  manualPhoto = await photoToDataUrl(e.target.files[0]);
  if (manualPhoto) { $('#mPhotoPrev').src = manualPhoto; $('#mPhotoPrev').hidden = false; }
});
$('#manualDlg').addEventListener('close', async () => {
  if ($('#manualDlg').returnValue !== 'ok') return;
  const price = $('#mPrice').value;
  const r = await api.addItem('', {
    manual: true, title: $('#mTitle').value.trim(), category: $('#mCat').value, price: price === '' ? null : +price,
    store: $('#mStore').value.trim(), url: $('#mUrl').value.trim(), notes: $('#mNotes').value, image: manualPhoto,
  });
  if (!r.ok) return toast(r.error || 'Création impossible', 'err');
  haptic('success');
  hero?.pop();
  db = await api.getDb();
  if (manualList && manualDay) await addToAdventDay(manualList, manualDay, r.item.id);
  else if (manualList) { await addToList(manualList, [r.item.id]); if (ui.list === manualList && ui.section) await setSection(manualList, [r.item.id], ui.section); } else toast('Ajouté à ta wishlist');
  switchView('wishlist');
  render();
  requestAnimationFrame(() => $(`.row[data-id="${r.item.id}"]`)?.classList.add('flash'));
});

// Achat
let buyingId = null;
function openBuy(it) {
  buyingId = it.id;
  $('#buyName').textContent = it.title;
  $('#buyPrice').value = bestPrice(it)?.price ?? '';
  $('#buyDate').value = new Date().toISOString().slice(0, 10);
  $('#buyStore').value = bestPrice(it)?.store || it.store || '';
  $('#buyDlg').showModal();
}
$('#buyDlg').addEventListener('close', async () => {
  if ($('#buyDlg').returnValue !== 'ok' || !buyingId) return;
  const date = new Date($('#buyDate').value + 'T12:00:00').toISOString();
  await api.buyItem(buyingId, { price: +$('#buyPrice').value, date, store: $('#buyStore').value });
  buyingId = null;
  closeDrawer();
  db = await api.getDb();
  render();
  confetti($('.nav[data-view="depenses"]'));
  toast('Achat enregistré dans tes dépenses');
});

// Dépenses
$('#mPrev').addEventListener('click', () => { ui.monthOffset = Math.max(-11, ui.monthOffset - 1); bars?.select(11 + ui.monthOffset); renderMonth(monthsWindow()[11 + ui.monthOffset]); });
$('#mNext').addEventListener('click', () => { ui.monthOffset = Math.min(0, ui.monthOffset + 1); bars?.select(11 + ui.monthOffset); renderMonth(monthsWindow()[11 + ui.monthOffset]); });
$('#purchaseList').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-pid]');
  if (!b) return;
  await api.deletePurchase(b.dataset.pid);
  db = await api.getDb(); render(); toast("Achat annulé, l'article est revenu dans ta wishlist");
});

// Cabine
$('#cabinePick').addEventListener('click', (e) => { const b = e.target.closest('.slot-item'); if (b) setOutfit(b.dataset.slot, b.dataset.id); });
for (const id of ['#photoInput', '#photoInput2']) $(id).addEventListener('change', (e) => { loadPhoto(e.target.files[0]); e.target.value = ''; });
const drop = $('#stageDrop');
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); loadPhoto(e.dataTransfer.files[0]); });
$('#tryBtn').addEventListener('click', runTryOn);
$('#harmony').addEventListener('click', (e) => {
  const c = e.target.closest('.pchip');
  if (!c) return;
  const t = c.title.replace(' — cliquer pour copier', '');
  navigator.clipboard?.writeText(t).then(() => toast(`Copié : ${t}`), () => {});
});
const cmp = $('#compareBtn');
const showBefore = (on) => { $('#stageBefore').hidden = !on; cmp.classList.toggle('holding', on); };
cmp.addEventListener('pointerdown', () => showBefore(true));
for (const ev of ['pointerup', 'pointerleave']) cmp.addEventListener(ev, () => showBefore(false));
cmp.addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') showBefore(true); });
cmp.addEventListener('keyup', () => showBefore(false));
$('#downloadBtn').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = cab.lookUrl; a.download = `wishy-tenue-${new Date().toISOString().slice(0, 10)}.png`; a.click();
});
$('#looks').addEventListener('click', async (e) => {
  const del = e.target.closest('[data-dellook]');
  if (del) {
    e.stopPropagation();
    await api.deleteLook(del.dataset.dellook);
    if (cab.lookId === del.dataset.dellook) { cab.lookId = null; cab.lookUrl = null; }
    db = await api.getDb(); render(); renderStage(); return;
  }
  const li = e.target.closest('.look');
  if (!li) return;
  cab.lookId = li.dataset.look;
  cab.lookUrl = lookCache.get(cab.lookId) || (await api.getLook(cab.lookId));
  renderStage(); renderLooks();
  $('#stage').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});
$('#looks').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.closest('.look')?.click(); });
document.addEventListener('click', (e) => { const a = e.target.closest('[data-ext]'); if (a) { e.preventDefault(); api.open(a.dataset.ext); } });

// Réglages
const setS = async (patch) => { db.settings = await api.setSettings(patch); renderSettings(); renderDash(); };
$('#sAutostart').addEventListener('change', (e) => setS({ autostart: e.target.checked }));
$('#sTop').addEventListener('change', (e) => setS({ alwaysOnTop: e.target.checked }));
$('#sNotify').addEventListener('change', (e) => setS({ notify: e.target.checked }));
$('#sRestock').addEventListener('change', (e) => setS({ notifyRestock: e.target.checked }));
$('#sHours').addEventListener('change', (e) => setS({ checkHours: +e.target.value }));
$('#sBudget').addEventListener('change', (e) => setS({ monthlyBudget: +e.target.value }));
$('#sToken').addEventListener('change', (e) => setS({ hfToken: e.target.value.trim() }));
$('#pinBtn').addEventListener('click', () => setS({ alwaysOnTop: !db.settings.alwaysOnTop }));
// Retour à la nouvelle interface (Electron : relance de Wishy ; web app : page principale)
$('#newUiBtn')?.addEventListener('click', async () => {
  if (api.platform === 'web') { localStorage.setItem('wishy-ui', 'new'); location.href = '../'; return; }
  toast('Wishy redémarre avec la nouvelle interface…');
  await api.setSettings({ legacyUI: false });
});
$('#exportBtn').addEventListener('click', () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }));
  a.download = `wishy-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
});
$('#importFile').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  try { db = await api.importData(JSON.parse(await f.text())); render(); toast('Sauvegarde restaurée'); } catch { toast("Ce fichier n'est pas une sauvegarde Wishy", 'err'); }
});

// Fenêtre
$('#minBtn').addEventListener('click', () => api.minimize());
$('#maxBtn').addEventListener('click', () => { api.maximize(); document.body.classList.toggle('maxed'); });
$('#closeBtn').addEventListener('click', () => api.hide());

// Messages du processus principal
let promoSeen = null;
function promoKeys() { return new Set(wishItems().filter((i) => dropOf(i) || atTarget(i)).map((i) => i.id + ':' + (bestPrice(i)?.price ?? ''))); }
api.on('db:changed', (d) => {
  db = d;
  const now = promoKeys();
  if (promoSeen && [...now].some((k) => !promoSeen.has(k))) { haptic('success'); hero?.pop(); }
  promoSeen = now;
  render();
});
api.on('toast', (t) => toast(t.text, t.type));
api.on('checking', (on) => { $('#checkBtn').classList.toggle('is-checking', on); $('#checkBtn').disabled = on; $('#checkBtn .lbl').textContent = on ? 'Vérification…' : 'Vérifier les prix'; });
api.on('focus-item', (id) => { switchView('wishlist'); openDrawer(id); });
// Synchronisation avec l'iPhone (app PC)
function renderCloud(st) {
  const box = $('#cloudBox');
  if (!box || !st) return;
  if (!st.connected) {
    box.innerHTML = `<div><strong>Synchronisation avec l'iPhone</strong><span>Connecte-toi pour retrouver ta wishlist sur ton iPhone (${esc(st.appUrl.replace('https://', ''))}). Utilise le même compte sur les deux appareils.</span></div>
      <form class="cloud-form" id="cloudForm"><input type="email" name="email" placeholder="Email" autocomplete="email" required /><input type="password" name="password" placeholder="Mot de passe (6 caractères min.)" autocomplete="current-password" minlength="6" required /></form>
      <div class="cloud-actions"><button class="btn-ink" id="cloudLogin">Se connecter</button><button class="btn-ghost" id="cloudSignup">Créer mon compte</button><p class="cloud-msg" id="cloudMsg"></p></div>`;
    const go = async (mode) => {
      const f = $('#cloudForm'), email = f.email.value.trim(), pw = f.password.value;
      if (!email || pw.length < 6) { $('#cloudMsg').textContent = 'Saisis ton email et un mot de passe de 6 caractères minimum.'; return; }
      $('#cloudMsg').textContent = mode === 'signup' ? 'Création du compte…' : 'Connexion…';
      const r = await api.cloudLogin(email, pw, mode);
      $('#cloudMsg').textContent = r.ok ? (r.message || '') : r.error;
    };
    $('#cloudLogin').onclick = () => go('login');
    $('#cloudSignup').onclick = () => go('signup');
    $('#cloudForm').onsubmit = (e) => { e.preventDefault(); go('login'); };
    return;
  }
  const label = { ok: `synchronisé ${ago(st.at)}`, sync: 'synchronisation…', error: `erreur : ${st.error}`, idle: 'connecté' }[st.state] || '';
  const prev = $('#cloudState');
  if (prev && $('#cloudSyncNow')) { prev.innerHTML = `<i class="cloud-dot ${st.state}"></i>${esc(label)}`; return; }
  box.innerHTML = `<div><strong>Synchronisation avec l'iPhone</strong><span>Compte ${esc(st.email)} · <b id="cloudState"><i class="cloud-dot ${st.state}"></i>${esc(label)}</b></span></div>
    <div class="cloud-actions"><button class="btn-ghost" id="cloudSyncNow">Synchroniser maintenant</button><button class="btn-ghost" data-ext="${esc(st.appUrl)}">Ouvrir la version iPhone</button><button class="btn-ghost" id="cloudLogout">Se déconnecter</button></div>`;
  $('#cloudSyncNow').onclick = async () => renderCloud(await api.cloudSync());
  $('#cloudLogout').onclick = async () => renderCloud(await api.cloudLogout());
}
if (api.cloudStatus) {
  api.cloudStatus().then(renderCloud);
  api.on('cloud:status', (st) => { if (!st.connected || !$('#cloudSyncNow')) renderCloud(st); else renderCloud(st); });
}

// Mises à jour
function renderUpdate(u) {
  if (!u) return;
  $('#appVersion').textContent = u.version || '';
  const bar = $('#updateBar');
  bar.hidden = u.status !== 'ready';
  if (u.status === 'ready') $('#updateText').textContent = `Wishy ${u.next} est prêt à être installé.`;
  const info = {
    unsupported: "Mises à jour automatiques indisponibles dans cette version (portable ou mode développeur). Utilise l'installateur Wishy-Setup.",
    checking: 'Recherche de mise à jour…',
    uptodate: 'Tu as la dernière version.',
    downloading: `Téléchargement de la version ${u.next || ''}… ${u.percent || 0} %`,
    ready: `Version ${u.next} téléchargée : redémarre pour l'installer.`,
    error: `Vérification impossible pour le moment (${u.error || 'erreur réseau'}).`,
    idle: 'Wishy se met à jour tout seul depuis GitHub.',
  }[u.status];
  $('#updateInfo').textContent = info || '';
  $('#checkUpdateBtn').disabled = ['checking', 'downloading', 'unsupported'].includes(u.status);
}
if (api.getUpdate) {
  api.getUpdate().then(renderUpdate);
  api.on('update:status', renderUpdate);
  $('#updateBtn').addEventListener('click', () => api.installUpdate());
  $('#checkUpdateBtn').addEventListener('click', async () => renderUpdate(await api.checkUpdate()));
} else { $('#appVersion').textContent = 'démo'; $('#checkUpdateBtn').disabled = true; }
api.on('tryon:progress', ({ text, pct }) => { $('#tpBar').style.width = Math.max(2, pct) + '%'; $('#tpText').textContent = `${text}  ${pct ? pct + ' %' : ''}`; });

// ---------------------------------------------------------------------------
// Démarrage
// ---------------------------------------------------------------------------
try { hero = createHeroScene($('#hero3d')); } catch (e) { console.warn('WebGL indisponible', e); }
promoSeen = promoKeys();
render();
setInterval(renderHero, 60000);
window.__wishy = { switchView, openDrawer, setOutfit, cab, renderStage, renderCabinePick, ui, render };
