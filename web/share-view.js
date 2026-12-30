// Page publique d'une liste partagée (lecture seule).
import CONFIG from './config.js';
import { playGift } from './gift3d.js';

const CATS = {
  vetements: ['Vêtements', '👕'], jeux: ['Jeux vidéo', '🎮'], tech: ['Tech', '💻'], maison: ['Maison', '🛋️'],
  livres: ['Livres', '📚'], sport: ['Sport', '⚽'], parfums: ['Parfums', '🌸'], cadeaux: ['Cartes cadeaux', '🎁'], autre: ['Autre', '✨'],
};
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const eur = (n) => (n == null ? '' : new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n));
const safeUrl = (u) => (/^https?:\/\//i.test(u || '') ? u : '#');
let items = [], cat = 'all';

function card(it) {
  const c = CATS[it.category] || CATS.autre;
  const price = it.best?.price && it.best.price < (it.price || Infinity) ? it.best.price : it.price;
  const where = it.best && it.best.price === price ? it.best : { store: it.store, url: it.url };
  const ref = Math.max(it.listPrice || 0, it.seenHigh || 0);
  const pct = ref && price && ref > price ? Math.round((1 - price / ref) * 100) : 0;
  const j = it.jersey || {};
  const flock = [j.name, j.number].filter(Boolean).join(' ');
  const facts = [it.size && `Taille <b>${esc(it.size)}</b>`, flock && `Flocage <b>${esc(flock)}</b>`, j.patches?.length && `Patchs <b>${esc(j.patches.join(', '))}</b>`,
    ...Object.entries(j.shop || {}).filter(([, v]) => v).map(([k, v]) => `${esc(k)} <b>${esc(v)}</b>`),
    j.version && flock && `Version <b>${esc(j.version)}</b>`, j.sleeves === 'longues' && 'Manches longues',
    it.scent?.top?.length && `Notes <b>${esc([...(it.scent.top || []), ...(it.scent.heart || []), ...(it.scent.base || [])].slice(0, 6).join(', '))}</b>`,
    it.priority >= 3 && 'Très envie'].filter(Boolean);
  return `<li class="sh-card${it.status === 'bought' ? ' bought' : ''}">
    <a class="sh-img" href="${esc(safeUrl(where.url))}" target="_blank" rel="noopener noreferrer"><span class="sh-ph" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg></span>${it.image ? `<img src="${esc(it.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<span class="sh-cat">${c[0]}</span>${it.status === 'bought' ? '<span class="sh-bought">Déjà acheté</span>' : ''}</a>
    <div class="sh-body">
      <p class="sh-store">${esc(it.brand || where.store || '')}</p>
      <h2>${esc(it.title)}</h2>
      <p class="sh-price">${eur(price)}${pct ? ` <s>${eur(ref)}</s> <span class="pill drop">−${pct} %</span>` : ''}</p>
      ${facts.length ? `<p class="sh-facts">${facts.join(', ')}</p>` : ''}
      ${it.notes ? `<p class="sh-note">${esc(it.notes)}</p>` : ''}
      ${it.shots?.length ? `<div class="sh-shots" aria-label="Captures jointes">${it.shots.map((src, k) => `<button type="button" data-shots="${items.indexOf(it)}" data-k="${k}" aria-label="Voir la capture ${k + 1} sur ${it.shots.length}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join('')}</div>` : ''}
      ${safeUrl(where.url) !== '#' ? `<a class="btn-sun sh-go" href="${esc(safeUrl(where.url))}" target="_blank" rel="noopener noreferrer">Voir chez ${esc(where.store || 'la boutique')}</a>` : ''}
    </div>
  </li>`;
}

function render() {
  const list = cat === 'all' ? items : items.filter((i) => (i.category || 'autre') === cat);
  // un article mal formé ne doit jamais empêcher d'afficher le reste de la liste
  const safe = (it) => { try { return card(it); } catch (e) { console.warn(e); return ''; } };
  if (sections.length && list.some((i) => i.section)) {
    // liste rangée en sous-catégories : un titre par groupe
    const groups = [...sections.map((n) => [n, list.filter((i) => i.section === n)]), ['Autres', list.filter((i) => !i.section || !sections.includes(i.section))]].filter(([, a]) => a.length);
    $('#shGrid').innerHTML = groups.map(([n, a]) => `<li class="sh-sec"><h3>${esc(n)}</h3><small>${a.length} article${a.length > 1 ? 's' : ''}</small></li>${a.map(safe).join('')}`).join('');
  } else $('#shGrid').innerHTML = list.map(safe).join('');
  const counts = items.reduce((m, i) => ((m[i.category || 'autre'] = (m[i.category || 'autre'] || 0) + 1), m), {});
  const keys = Object.keys(counts);
  $('#shFilters').innerHTML = keys.length > 1 ? [['all', 'Tout', '', items.length], ...keys.map((k) => [k, (CATS[k] || CATS.autre)[0], (CATS[k] || CATS.autre)[1], counts[k]])]
    .map(([k, l, e, n]) => `<button class="chip ${cat === k ? 'active' : ''}" data-cat="${k}" aria-pressed="${cat === k}">${l}<small>${n}</small></button>`).join('') : '';
}

$('#shFilters').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) { cat = b.dataset.cat; render(); } });

// ---------- Calendrier de l'Avent partagé ----------
const ADVENT_ORDER = [7, 18, 3, 22, 11, 1, 15, 24, 9, 5, 20, 13, 2, 17, 10, 23, 6, 14, 19, 4, 12, 21, 8, 16];
function renderAdvent(data) {
  const { year, today, doors } = data.advent;
  document.title = `${data.name} · Wishy`;
  document.body.classList.add('is-advent');
  $('.sh-kicker').textContent = `Calendrier de l'Avent ${year}`;
  $('#shTitle').textContent = data.name;
  const key = `wishy-advent-${token}`;
  let seen = {};
  try { seen = JSON.parse(localStorage.getItem(key) || '{}'); } catch { /* navigation privée */ }
  const nOpen = doors.filter((d) => d.open).length;
  const before = today.month !== 12 && today.year <= year;
  $('#shMeta').textContent = before ? `Première case le 1er décembre, plus que ${Math.max(1, Math.ceil((new Date(year, 11, 1) - new Date()) / 864e5))} jour(s)` : nOpen >= 24 ? 'Toutes les cases sont ouvertes. Joyeux Noël !' : `Case du jour : le ${Math.min(24, today.day)}. Une nouvelle surprise chaque matin.`;
  const draw = () => {
    $('#shGrid').className = 'adv-share';
    $('#shGrid').innerHTML = ADVENT_ORDER.map((n) => {
      const d = doors[n - 1];
      const shown = d.open && seen[n];
      const cls = ['sdoor', d.open ? 'can' : 'locked', shown ? 'shown' : '', d.open && !shown && n === today.day && today.month === 12 ? 'today' : ''].join(' ');
      let inner = `<span class="n">${n}</span>`;
      if (!d.open) inner += '<span class="lock"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="11" x="3" y="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></span>';
      else if (!shown) inner += '<span class="hint">Ouvrir</span>';
      else if (d.empty) inner += '<span class="t">Surprise à venir</span>';
      else {
        const its = d.items || [d.item];
        const pic = (i) => `<span class="pic">${i.image ? `<img src="${esc(i.image)}" alt="" referrerpolicy="no-referrer">` : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>'}</span>`;
        inner += its.length > 1 ? `<span class="pics">${its.slice(0, 4).map(pic).join('')}</span><span class="t">Panier garni de ${its.length}</span>` : `${pic(its[0])}<span class="t">${esc(its[0].title)}</span>`;
      }
      return `<li><button class="${cls}" data-door="${n}" ${d.open ? '' : 'disabled'} aria-label="Case ${n}${d.open ? '' : ' (pas encore)'}">${inner}</button></li>`;
    }).join('');
  };
  draw();
  $('#shGrid').addEventListener('click', (e) => {
    const b = e.target.closest('[data-door]');
    if (!b || b.disabled) return;
    const n = +b.dataset.door, d = doors[n - 1];
    if (!seen[n]) {
      seen[n] = 1;
      try { localStorage.setItem(key, JSON.stringify(seen)); } catch { /* ignoré */ }
      b.classList.add('opening');
      setTimeout(draw, 420);
      if (d.item) setTimeout(() => showDoor(n, d.items || [d.item]), 450);
    } else if (d.item) showDoor(n, d.items || [d.item]);
  });
}
// captures jointes à un article : affichage en grand, précédente / suivante
function showShots(shots, k) {
  let dlg = $('#shotDlg');
  if (!dlg) {
    dlg = document.createElement('dialog'); dlg.id = 'shotDlg'; dlg.className = 'shot-dlg'; document.body.append(dlg);
    dlg.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) return dlg.go(+b.dataset.go); if (e.target === dlg || e.target.closest('[data-x]')) dlg.close(); });
    dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') dlg.go(1); if (e.key === 'ArrowLeft') dlg.go(-1); });
  }
  let i = k;
  const draw = () => {
    dlg.innerHTML = `<img src="${esc(shots[i])}" alt="Capture ${i + 1} sur ${shots.length}"><button class="sd-x" data-x aria-label="Fermer">✕</button>${shots.length > 1 ? `<button class="sd-nav prev" data-go="-1" aria-label="Capture précédente">‹</button><button class="sd-nav next" data-go="1" aria-label="Capture suivante">›</button><span class="sd-n">${i + 1} / ${shots.length}</span>` : ''}`;
  };
  dlg.go = (d) => { i = (i + d + shots.length) % shots.length; draw(); };
  draw();
  dlg.showModal();
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-shots]'); if (b) showShots(items[+b.dataset.shots].shots, +b.dataset.k); });

function showDoor(n, its) {
  let dlg = $('#doorDlg');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'doorDlg'; dlg.className = 'door-dlg'; document.body.append(dlg); dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-x]')) dlg.close(); }); }
  const one = (it) => {
    const c = CATS[it.category] || CATS.autre;
    return `<div class="dd-img">${it.image ? `<img src="${esc(it.image)}" alt="" referrerpolicy="no-referrer">` : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>'}</div>
      <h2>${esc(it.title)}</h2>${it.brand || it.store ? `<p class="sh-store">${esc(it.brand || it.store)}</p>` : ''}${it.notes ? `<p class="sh-note">${esc(it.notes)}</p>` : ''}`;
  };
  dlg.innerHTML = `<div class="dd-card"><button class="wc" data-x aria-label="Fermer">✕</button><p class="dd-day">${n} décembre${its.length > 1 ? ', panier garni' : ''}</p>
    ${its.length > 1 ? `<div class="dd-basket">${its.map((it) => `<div class="dd-b">${one(it)}</div>`).join('')}</div>` : one(its[0])}</div>`;
  dlg.showModal();
}

let sections = [];
const token = new URLSearchParams(location.search).get('l');
try {
  if (!token) throw new Error('Lien de partage incomplet.');
  const r = await fetch(`${CONFIG.SUPABASE_URL}/functions/v1/shared-list?l=${encodeURIComponent(token)}`);
  const data = await r.json();
  if (!data.ok) throw new Error(data.error || 'Liste introuvable.');
  if (data.advent) { renderAdvent(data); throw null; }
  items = data.items;
  sections = data.sections || [];
  document.title = `${data.name} · Wishy`;
  $('#shTitle').textContent = data.name;
  const total = items.filter((i) => i.status !== 'bought').reduce((s, i) => { const v = Math.min(i.price || Infinity, i.best?.price || Infinity); return s + (isFinite(v) ? v : 0); }, 0);
  $('#shMeta').textContent = `${items.length} article${items.length > 1 ? 's' : ''}, ${eur(isFinite(total) ? total : 0)}, mis à jour le ${new Date(data.updatedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`;
  render();
  // ouverture du cadeau, une fois par liste et par appareil
  const seenKey = `wishy-gift-${token}`;
  let seen = false;
  try { seen = localStorage.getItem(seenKey) === '1'; localStorage.setItem(seenKey, '1'); } catch { /* navigation privée */ }
  if (!seen && items.length) { document.body.classList.add('gifting'); playGift({ title: data.name, onDone: () => document.body.classList.remove('gifting') }); }
  if (!items.length) { $('#shEmpty').hidden = false; $('#shEmpty').textContent = 'Cette liste est vide pour le moment.'; }
} catch (e) {
  if (e === null) { /* calendrier de l'Avent affiché */ } else {
  $('#shTitle').textContent = 'Liste indisponible';
  $('#shEmpty').hidden = false;
  $('#shEmpty').textContent = e instanceof TypeError ? 'Impossible de charger la liste. Vérifie ta connexion internet, puis recharge la page.' : e.message;
  }
}
