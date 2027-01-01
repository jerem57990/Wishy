// Stock des vêtements : lecture des pages, puis suivi et notifications de la fonction check-prices.
// Lancer : npm test
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { readStock, stockFor, takeRestock, trackStock, wantedSizes } from '../stock-core.mjs';

const root = path.resolve(import.meta.dirname, '..');
const { extract, fetchProduct } = createRequire(import.meta.url)('../scraper.js');
const URL_ = 'https://boutique.test/produit';
const ld = (o) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'Product', name: 'Pull', ...o })}</script><h1>Pull</h1>`;
const offer = (a, more) => ({ '@type': 'Offer', price: '50', priceCurrency: 'EUR', availability: a && `https://schema.org/${a}`, ...more });
const stockIn = (html, url = URL_) => { const r = extract(html, url); return [r.inStock, r.sizesAvailable]; };

test('JSON-LD', () => {
  assert.deepEqual(stockIn(ld({ offers: offer('InStock') })), [true, null]);
  assert.deepEqual(stockIn(ld({ offers: offer('OutOfStock') })), [false, null]);
  assert.deepEqual(stockIn(ld({ offers: [offer('SoldOut')] })), [false, null]);
  assert.deepEqual(stockIn(ld({ offers: { '@type': 'AggregateOffer', lowPrice: 50, offers: [offer('OutOfStock'), offer('InStock')] } })), [true, null]);
  assert.deepEqual(stockIn(ld({ offers: { '@type': 'AggregateOffer', lowPrice: 50, availability: 'OutOfStock' } })), [false, null]);
  assert.equal(stockIn(ld({ offers: offer('PreOrder') }))[0], null, 'précommande : ni rupture ni stock');
  assert.equal(stockIn(ld({ offers: offer(null) }))[0], null);
  // la disponibilité d'un article suggéré ne compte pas
  assert.equal(stockIn(ld({ offers: offer('OutOfStock') }) + ld({ name: 'Autre', offers: offer('InStock') }))[0], false);
});

test('JSON-LD : tailles et couleur du lien', () => {
  const v = (size, color, a, id) => ({ '@type': 'Product', name: `Pull - ${size} / ${color}`, size, color, offers: offer(a, { url: `${URL_}?variant=${id}` }) });
  const html = ld({ '@type': 'ProductGroup', hasVariant: [v('S', 'noir', 'OutOfStock', 1), v('M', 'noir', 'InStock', 2), v('S', 'rose', 'InStock', 3)] });
  assert.deepEqual(stockIn(html), [true, ['M', 'S']]);
  assert.deepEqual(stockIn(html, `${URL_}?variant=1`), [true, ['M']]);
  const named = ld({ offers: [offer('InStock', { name: 'Pull - brown / S' }), offer('OutOfStock', { name: 'Pull - brown / M' })] });
  assert.deepEqual(stockIn(named), [true, ['S']]);
});

test('microdonnées, balises meta et texte', () => {
  assert.equal(stockIn('<h1>Pull</h1><link itemprop="availability" href="http://schema.org/OutOfStock">')[0], false);
  assert.equal(stockIn('<h1>Pull</h1><meta itemprop="availability" content="in_stock">')[0], true);
  assert.equal(stockIn('<meta property="product:availability" content="oos">')[0], false);
  const page = (b) => `<meta property="og:type" content="product"><p>Sold out</p><h1>Pull</h1>${b}`;
  assert.equal(stockIn(page('<p>Rupture de stock</p>'))[0], false);
  assert.equal(stockIn(page('<p>&Eacute;puis&eacute;</p>'))[0], false);
  assert.equal(stockIn(page('<button>Ajouter au panier</button><p>Modèle voisin : épuisé</p>'))[0], null);
  assert.equal(stockIn(page('<script>var t={soldOut:"Sold out"}</script><select><option>M - Sold out</option></select>'))[0], null);
  assert.equal(stockIn(page('<p>Presque épuisé</p>'))[0], null);
  assert.equal(stockIn('<h1>Accueil</h1><p>Épuisé</p>')[0], null, "pas une page d'article");
});

test('page sans information de stock : inconnu', () => {
  assert.deepEqual(stockIn('<meta property="og:type" content="product"><h1>Pull</h1><b>50 €</b><button>Ajouter au panier</button>'), [null, null]);
});

// ---------- Pages servies par un faux réseau ----------
const pages = new Map();
const realFetch = globalThis.fetch;
test.before(() => {
  globalThis.fetch = async (u) => {
    const p = pages.get(String(u));
    if (p instanceof Error) throw p;
    const { status = 200, body = '' } = p == null ? { status: 404 } : typeof p === 'object' ? p : { body: p };
    return { ok: status < 400, status, url: String(u), text: async () => body, json: async () => JSON.parse(body) };
  };
});
test.after(() => { globalThis.fetch = realFetch; });
const shop = (variants, options = [{ name: 'Taille' }]) => JSON.stringify({ title: 'Pull', options, variants: variants.map(([id, available, ...o]) => ({ id, available, price: 5000, title: o.join(' / '), options: o })) });
const SHOP = 'https://marque.test/products/pull';
const serveShop = (js) => { pages.set(SHOP, `<script src="https://cdn.shopify.com/x.js"></script>${ld({ offers: offer('InStock') })}`); pages.set(`${SHOP}.js`, js); };

test('Shopify : taille épuisée, disponible, couleur du lien, précommande', async () => {
  serveShop(shop([[1, false, 'S'], [2, true, 'M']]));
  let r = await fetchProduct(SHOP);
  assert.deepEqual([r.inStock, r.sizesAvailable], [true, ['M']]);
  assert.equal(stockFor(r, 'S'), false);
  assert.equal(stockFor(r, 'M'), true);
  assert.equal(stockFor(r, 'S ou M'), true);
  assert.equal(stockFor(r, 'XL'), null, 'taille absente de la boutique');
  assert.equal(stockFor(r, ''), true);

  const opts = [{ name: 'Color' }, { name: 'Size' }];
  serveShop(shop([[1, false, 'noir', 'S'], [2, true, 'noir', 'M'], [3, true, 'rose', 'S']], opts));
  pages.set(`${SHOP}?variant=2`, pages.get(SHOP));
  r = await fetchProduct(`${SHOP}?variant=2`);
  assert.deepEqual(r.sizesAvailable, ['M'], 'seulement la couleur du lien');

  serveShop(shop([[1, false, 'XS', 'In-stock'], [2, true, 'XS', 'Pre-order and save 15%']], [{ name: 'Size' }, { name: 'Method' }]));
  assert.equal(stockFor(await fetchProduct(SHOP), 'XS'), false, 'la précommande ne compte pas comme un retour');

  serveShop({ status: 429 });
  assert.equal((await fetchProduct(SHOP)).inStock, null, 'sans détail par variante, on ne conclut pas');
});

test('site bloqué ou en panne : inconnu', async () => {
  pages.set(URL_, { status: 403, body: ld({ offers: offer('OutOfStock') }) });
  assert.equal((await fetchProduct(URL_)).inStock, null);
  pages.set(URL_, new Error('réseau'));
  assert.equal(stockFor(await fetchProduct(URL_), ''), null);
});

test('écritures de tailles', () => {
  const has = (available, size) => stockFor({ ok: true, inStock: true, sizes: available, sizesAvailable: available }, size);
  assert.deepEqual(wantedSizes('XL ( gris ou blanc cassé )'), ['XL']);
  assert.equal(has(['2XL'], 'XXL'), true);
  assert.equal(has(['Medium'], 'M'), true);
  assert.equal(has(['S/M'], 'W32 ou S/M'), true);
  assert.equal(has(['W32 L34'], 'W32'), true);
  assert.equal(has(['32/34'], '34'), null, '34 est ici une longueur');
  assert.equal(has(['EU 42'], '42'), true);
  assert.equal(has(['42,5'], '42.5'), true);
  assert.equal(has(['42,5'], '42'), null);
});

test("suivi : pas d'alerte à la première lecture, ni quand la taille change, ni sur lecture partielle", () => {
  const t = (n) => new Date(Date.UTC(2027, 0, n)).toISOString();
  const info = (av) => ({ ok: true, inStock: av.length > 0, sizes: ['S', 'M'], sizesAvailable: av });
  const a = {};
  assert.equal(readStock(a, 'S', info(['S']), t(1)), false);
  assert.equal(readStock(a, 'S', info(['M']), t(2)), false);
  assert.equal(readStock(a, 'S', { ok: true, inStock: true }, t(3)), false, 'tailles illisibles cette fois');
  assert.deepEqual([a.inStock, a.stockCheckedAt], [false, t(2)]);
  assert.equal(readStock(a, 'M', info(['M']), t(4)), false, "M n'a jamais été en rupture");
  readStock(a, 'S', info(['M']), t(5));
  assert.equal(readStock(a, 'S', info(['S']), t(6)), true);
});

test('un retour vu par le PC est annoncé une fois par le serveur', () => {
  const at = '2027-01-02T10:00:00.000Z', later = '2027-01-02T16:00:00.000Z';
  const it = { category: 'vetements', status: 'wish', url: URL_, store: 'x', price: 5, inStock: true, lastRestockAt: at };
  assert.ok(takeRestock(it, later));
  assert.equal(takeRestock(it, later), null);
  assert.equal(takeRestock({ ...it, restockPushedAt: undefined, inStock: false }, later), null, 'déjà reparti');
  assert.equal(takeRestock({ ...it, restockPushedAt: undefined }, '2027-01-09T10:00:00.000Z'), null, 'trop ancien');
  assert.equal(trackStock({ ...it, category: 'tech' }, { ok: true, inStock: false }, [], later), false);
});

// ---------- La vraie fonction check-prices, avec une fausse base et un faux envoi ----------
async function loadCheckPrices(db, sent) {
  const fake = (code) => ({ contents: code, loader: 'js' });
  const out = await build({
    entryPoints: [path.join(root, 'supabase/functions/check-prices/index.js')], bundle: true, write: false, format: 'iife',
    plugins: [{ name: 'faux', setup(b) {
      b.onResolve({ filter: /^npm:|webpush\.js$/ }, (a) => ({ path: a.path, namespace: 'faux' }));
      b.onLoad({ filter: /.*/, namespace: 'faux' }, (a) => fake(a.path.startsWith('npm:') ? 'export const createClient = () => globalThis.__sb;' : 'export const sendPush = async (s, m) => { globalThis.__sent.push(m); return {}; };'));
    } }],
  });
  globalThis.__sent = sent;
  globalThis.__sb = { from: (table) => {
    const where = {}; let op = null, one = false;
    const run = () => {
      const t = db[table] || (db[table] = []);
      if (op?.update) { for (const r of t) if (Object.entries(where).every(([k, v]) => r[k] === v)) Object.assign(r, structuredClone(op.update)); return { data: null }; }
      if (op?.insert) return { data: { id: 1 } }; // le journal reste vide : pas d'anti-rafale entre deux passes du test
      const rows = structuredClone(t.filter((r) => Object.entries(where).every(([k, v]) => r[k] === v)));
      return { data: one ? rows[0] || null : rows };
    };
    const q = { select: () => q, order: () => q, limit: () => q, delete: () => q, update: (v) => { op = { update: v }; return q; }, insert: (v) => { op = { insert: v }; return q; },
      eq: (k, v) => { where[k] = v; return q; }, single: () => { one = true; return q; }, maybeSingle: () => { one = true; return q; }, then: (ok, ko) => Promise.resolve().then(run).then(ok, ko) };
    return q;
  } };
  let handler;
  globalThis.Deno = { env: { get: () => 'x' }, serve: (h) => { handler = h; } };
  const real = globalThis.setTimeout;
  // les pauses de politesse entre deux requêtes ne servent à rien ici
  globalThis.setTimeout = (f, ms, ...a) => real(f, ms === 500 ? 0 : ms, ...a);
  (0, eval)(out.outputFiles[0].text);
  return async () => (await handler()).json();
}
const article = (id, more) => ({ id, user_id: 'u1', deleted: false, needs_fetch: false, data: { id, url: SHOP, title: 'Pull marin', size: 'S', category: 'vetements', status: 'wish', price: 50, store: 'marque.test', history: [], alternatives: [], ...more } });
const setup = async (items, settings = {}) => {
  const sent = [];
  const db = { items, settings: [{ user_id: 'u1', data: settings }], push_subscriptions: [{ user_id: 'u1', endpoint: 'e', keys: {} }], app_secrets: [{ key: 'vapid_private', value: 'k' }, { key: 'app_url', value: 'https://app/' }] };
  return { db, sent, run: await loadCheckPrices(db, sent) };
};
const OUT = shop([[1, false, 'S'], [2, true, 'M']]), IN = shop([[1, true, 'S'], [2, true, 'M']]);

test('check-prices : une seule notification par retour en stock', async () => {
  const { db, sent, run } = await setup([article('a')]);
  const it = () => db.items[0].data;
  serveShop(IN); await run();
  assert.equal(it().inStock, true); assert.equal(sent.length, 0, 'première lecture');
  serveShop(OUT); await run(); await run();
  assert.equal(it().inStock, false); assert.equal(sent.length, 0);
  pages.set(SHOP, { status: 403, body: 'bloqué' }); await run();
  assert.equal(it().inStock, false, 'site bloqué : état inchangé');
  serveShop(IN);
  assert.equal((await run()).restocks, 1);
  assert.equal((await run()).restocks, 0); await run();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].title, '✅ De retour en stock : Pull marin');
  assert.match(sent[0].body, /^50,00\s€ chez marque\.test · taille S$/);
  assert.deepEqual([sent[0].url, sent[0].tag], ['https://app/#item=a', 'a-restock']);
  assert.ok(it().lastRestockAt);
});

test('check-prices : réglage désactivé, prix manuel, autres catégories', async () => {
  const off = await setup([article('a')], { notifyRestock: false });
  serveShop(OUT); await off.run(); serveShop(IN); await off.run();
  assert.equal(off.sent.length, 0); assert.ok(off.db.items[0].data.lastRestockAt, 'le badge reste');

  const { db, sent, run } = await setup([article('m', { priceManual: true, price: 12 }), article('t', { category: 'tech' })]);
  serveShop(OUT); await run(); serveShop(IN); await run();
  assert.deepEqual(sent.map((m) => m.tag), ['m-restock']);
  assert.equal(db.items[0].data.price, 12, 'prix saisi à la main intact');
  assert.equal('inStock' in db.items[1].data, false);
});

test('check-prices : article en rupture, alternative de retour', async () => {
  const ALT = 'https://ailleurs.test/pull';
  const { db, sent, run } = await setup([article('a', { alternatives: [{ url: ALT, store: 'ailleurs.test', price: 50 }] })]);
  serveShop(OUT); pages.set(ALT, ld({ offers: offer('OutOfStock') })); await run();
  pages.set(ALT, ld({ offers: offer('InStock', { price: '45' }) })); await run(); await run();
  assert.equal(sent.length, 1);
  assert.match(sent[0].body, /^45,00\s€ chez ailleurs\.test/);
  assert.equal(db.items[0].data.inStock, false);
});

test('check-prices : les baisses de prix marchent comme avant', async () => {
  const { db, sent, run } = await setup([article('a')]);
  serveShop(IN.replaceAll('5000', '4000'));
  assert.deepEqual(await run(), { ok: true, checked: 1, drops: 1, restocks: 0 });
  assert.match(sent[0].title, /-20 % sur Pull marin/); assert.equal(sent[0].tag, 'a');
  assert.equal(db.items[0].data.price, 40);
});

test('copies Edge synchronisées', () => {
  const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
  assert.equal(read('supabase/functions/_shared/stock-core.mjs'), read('stock-core.mjs'));
  assert.equal(read('supabase/functions/_shared/scraper.js').split('\n').slice(2).join('\n').replace('export {', 'module.exports = {'), read('scraper.js'));
});
