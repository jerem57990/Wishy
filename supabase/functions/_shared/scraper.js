// Copie de scraper.js (app PC) au format module ES, pour les fonctions Edge Supabase (Deno).
// Garder les deux fichiers synchronisés.
// Extraction des infos produit (titre, image, prix) depuis une URL de boutique.
// Stratégie : JSON-LD schema.org/Product → balises meta (OpenGraph, product:price) →
// microdonnées itemprop="price" → règles spécifiques (Amazon…) → heuristique €.

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36';

const CATEGORY_RULES = [
  { cat: 'parfums', domains: ['sephora', 'nocibe', 'marionnaud', 'notino', 'douglas', 'scento', 'origines-parfums', 'parfumdo', 'beautysuccess', 'lookfantastic', 'fragrantica', 'jomashop', 'guerlain', 'diptyque', 'byredo', 'creedfragrances'], words: ['parfum', 'eau de toilette', 'eau de cologne', 'cologne', 'edp', 'edt', 'extrait', 'fragrance', 'elixir', 'élixir', 'vaporisateur', 'parfum ml'] },
  { cat: 'jeux', domains: ['instant-gaming', 'micromania', 'steampowered', 'store.steampowered', 'playstation', 'nintendo', 'xbox', 'epicgames', 'gog.com', 'eneba'], words: ['ps5', 'ps4', 'xbox', 'nintendo switch', 'switch 2', 'nintendo', 'jeu vidéo', 'steam', 'playstation', 'manette', 'edition', 'game'] },
  { cat: 'vetements', domains: ['zalando', 'asos', 'nike', 'adidas', 'zara', 'hm.com', 'uniqlo', 'courir', 'jdsports', 'footlocker', 'snipes', 'vinted', 'shein', 'celio', 'jules', 'kiabi', 'sezane', 'lacoste', 'decathlon'], words: ['t-shirt', 'tee', 'pull', 'sweat', 'hoodie', 'veste', 'jean', 'pantalon', 'chemise', 'sneakers', 'baskets', 'chaussures', 'manteau', 'short', 'polo', 'jogging', 'doudoune', 'maillot', 'casquette', 'jersey', 'soccer', 'trikot', 'camiseta'] },
  { cat: 'tech', domains: ['ldlc', 'materiel.net', 'topachat', 'boulanger', 'darty', 'apple.com', 'samsung', 'backmarket', 'rueducommerce'], words: ['iphone', 'samsung', 'écran', 'ecran', 'casque', 'clavier', 'souris', 'pc ', 'laptop', 'ordinateur', 'ssd', 'rtx', 'airpods', 'tv ', 'montre connectée', 'enceinte', 'usb', 'kvm', 'hub', 'câble', 'cable', 'chargeur', 'disque dur'] },
  { cat: 'maison', domains: ['ikea', 'maisonsdumonde', 'leroymerlin', 'castorama', 'conforama', 'but.fr'], words: ['lampe', 'canapé', 'table', 'chaise', 'déco', 'coussin', 'tapis', 'cuisine'] },
  { cat: 'livres', domains: ['decitre', 'cultura', 'leslibraires'], words: ['livre', 'roman', 'manga', 'tome', 'broché', 'bd '] },
  { cat: 'sport', domains: ['decathlon', 'intersport', 'go-sport'], words: ['ballon', 'vélo', 'velo', 'fitness', 'haltère', 'running', 'crampons'] },
];

function guessCategory(url, title) {
  const u = url.toLowerCase();
  const t = (title || '').toLowerCase();
  for (const r of CATEGORY_RULES) if (r.domains.some((d) => u.includes(d))) {
    // Decathlon : vêtements ou sport selon le titre
    if (r.cat === 'vetements' && u.includes('decathlon') && !CATEGORY_RULES[1].words.some((w) => t.includes(w))) continue;
    return r.cat;
  }
  for (const r of CATEGORY_RULES) if (r.words.some((w) => t.includes(w))) return r.cat;
  return 'autre';
}

function decode(s) {
  if (!s) return s;
  return s
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/\s+/g, ' ').trim();
}

function parsePrice(v) {
  if (v == null) return null;
  if (typeof v === 'number') return isFinite(v) && v > 0 ? v : null;
  let s = String(v).replace(/[^\d.,]/g, '');
  if (!s) return null;
  // "1.299,99" → 1299.99 ; "1,299.99" → 1299.99 ; "49,90" → 49.9
  const lastComma = s.lastIndexOf(','), lastDot = s.lastIndexOf('.');
  if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
  else s = s.replace(/,/g, '');
  const n = parseFloat(s);
  return isFinite(n) && n > 0 && n < 1e6 ? n : null;
}

function meta(html, keys) {
  for (const k of keys) {
    const re1 = new RegExp(`<meta[^>]+(?:property|name|itemprop)=["']${k}["'][^>]*content=["']([^"']+)["']`, 'i');
    const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name|itemprop)=["']${k}["']`, 'i');
    const m = html.match(re1) || html.match(re2);
    if (m) return decode(m[1]);
  }
  return null;
}

function findProductsInJsonLd(html) {
  const out = [];
  const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let m;
  while ((m = re.exec(html))) {
    try {
      const data = JSON.parse(m[1].trim());
      const walk = (node) => {
        if (!node || typeof node !== 'object') return;
        if (Array.isArray(node)) return node.forEach(walk);
        const type = [].concat(node['@type'] || []).map(String);
        if (type.some((t) => /Product|ProductGroup|VideoGame|IndividualProduct/i.test(t))) out.push(node);
        if (node['@graph']) walk(node['@graph']);
        if (node.mainEntity) walk(node.mainEntity);
      };
      walk(data);
    } catch (_) { /* JSON-LD invalide, on ignore */ }
  }
  return out;
}

const USED = /Used|Refurbished|Damaged/i;
function priceFromOffers(offers) {
  if (!offers) return null;
  const list = [].concat(offers);
  let best = null, currency = null, old = null;
  for (const o of list) {
    const inner = o.offers ? [].concat(o.offers) : [o];
    for (const x of inner) {
      if (USED.test(String(x.itemCondition || ''))) continue; // pas d'occasion ni de reconditionné
      const specs = [].concat(x.priceSpecification || []);
      const strike = specs.find((sp) => /Strikethrough|ListPrice|MSRP/i.test(String(sp.priceType || '')));
      const sale = specs.find((sp) => sp !== strike && sp.price != null);
      const p = parsePrice(x.price ?? x.lowPrice ?? sale?.price ?? (strike ? null : specs[0]?.price));
      if (p && (best == null || p < best)) {
        best = p;
        currency = x.priceCurrency || specs[0]?.priceCurrency || currency;
        old = strike ? parsePrice(strike.price) : old;
      }
    }
  }
  return best ? { price: best, currency, old } : null;
}

// Prix barré affiché par la boutique : on ne le garde que s'il est cohérent avec le prix actuel
const plausibleList = (list, price) => (list && price && list > price * 1.01 && list < price * 4 ? Math.round(list * 100) / 100 : null);

// Cherche un prix barré dans le HTML, uniquement près de l'endroit où le prix actuel est affiché
function strikeNearPrice(html, price) {
  if (!price) return null;
  const variants = [price.toFixed(2).replace('.', ','), price.toFixed(2), String(price).replace('.', ',')];
  const strikeRe = /<(?:del|s|strike)\b[^>]*>([\s\S]{0,160}?)<\/(?:del|s|strike)>|class=["'][^"']*(?:strike|old[-_]?price|was[-_]?price|compare[-_]?at|crossed|barre|price[-_]?before|before[-_]?price|regular[-_]?price|line-through)[^"']*["'][^>]*>([\s\S]{0,160}?)</gi;
  let best = null;
  for (const v of variants) {
    let from = 0, idx;
    while ((idx = html.indexOf(v, from)) !== -1 && from < html.length) {
      from = idx + v.length;
      const win = html.slice(Math.max(0, idx - 700), idx + 700);
      let m;
      strikeRe.lastIndex = 0;
      while ((m = strikeRe.exec(win))) {
        const txt = (m[1] || m[2] || '').replace(/<[^>]+>/g, ' ');
        const am = txt.match(/(\d{1,5}(?:[ .\u202f]\d{3})*(?:[.,]\d{1,2})?)\s*(?:€|&euro;|EUR)|(?:€|&euro;)\s*(\d{1,5}(?:[.,]\d{1,2})?)/i);
        const val = am ? parsePrice(am[1] || am[2]) : null;
        if (plausibleList(val, price) && (!best || val > best)) best = val;
      }
      if (best) return best;
    }
  }
  return null;
}

// ---------- Stock ----------
// Règle : true / false seulement sur une information claire ; dans le doute, null (inconnu).
const SIZE_NAME = /taille|size|pointure|gr(?:ö|oe)(?:ß|ss)e|talla|taglia/i;
const SIZE_LIKE = /^(?:(?:\d?x{0,4}[sl]|m|[2-6]xl)(?:\s?[/-]\s?(?:\d?x{0,4}[sl]|m|[2-6]xl))?|small|medium|large|x-?(?:small|large)|tu|t\.?u\.?|taille unique|one size|os|(?:eu|fr|uk|us|it|t|w)?\s?\d{1,2}(?:[.,]5|\s[12]\/3)?(?:\s?[/x-]?\s?l?\s?\d{2})?)$/i;
const PREORDER = /pr[ée][\s-]?(?:order|commande)/i;

// schema.org/InStock, « in stock », « oos »… → true / false ; précommande et le reste → null
function availability(v) {
  const s = String((v && typeof v === 'object' ? v['@id'] || v.name : v) || '').toLowerCase().replace(/[^a-z]/g, '');
  if (/(?:outofstock|soldout|discontinued|^oos)$/.test(s)) return false;
  if (/(?:instock|limitedavailability|onlineonly)$/.test(s)) return true;
  return null;
}

// Taille d'une variante : champ « size », sinon la partie de son nom qui ressemble à une taille
function variantSize(node, productName) {
  const raw = [].concat(node?.size || [])[0];
  const size = raw && typeof raw === 'object' ? raw.name : raw;
  if (size) return decode(String(size));
  let name = decode(String(node?.name || ''));
  if (productName && name.startsWith(productName)) name = name.slice(productName.length);
  return name.split(/\s+[-–|/]\s+|,\s+/).map((t) => t.replace(/^[\s\-–|/]+|[\s\-–|/]+$/g, '')).find((t) => SIZE_LIKE.test(t)) || null;
}

// Regroupe des variantes [{ size, ok }] : au moins une en stock → true, toutes épuisées → false
function stockOfVariants(list) {
  const res = { inStock: null, sizes: null, sizesAvailable: null };
  if (!list.length) return res;
  if (list.some((v) => v.ok === true)) res.inStock = true;
  else if (list.every((v) => v.ok === false)) res.inStock = false;
  // les tailles ne servent que si on les connaît toutes, avec leur stock
  if (res.inStock != null && list.every((v) => v.size && v.ok != null)) {
    res.sizes = [...new Set(list.map((v) => v.size))];
    res.sizesAvailable = [...new Set(list.filter((v) => v.ok).map((v) => v.size))];
  }
  return res;
}

function jsonLdStock(products, url) {
  // le premier produit de la page qui a des offres ; les suivants sont souvent des suggestions
  const main = products.find((p) => p.offers || p.hasVariant);
  if (!main) return stockOfVariants([]);
  const name = decode(String(main.name || ''));
  const list = [];
  const add = (offers, parent) => {
    for (const o of [].concat(offers || [])) {
      const inner = o && o.offers ? [].concat(o.offers) : [o];
      for (const x of inner) {
        if (!x || typeof x !== 'object' || USED.test(String(x.itemCondition || ''))) continue;
        const of = x.itemOffered && typeof x.itemOffered === 'object' ? x.itemOffered : null;
        list.push({
          ok: availability(x.availability ?? o.availability),
          size: variantSize(of || {}, name) || variantSize(x, name) || (parent ? variantSize(parent, name) : null),
          color: String((of || parent || {}).color || ''),
          url: String(x.url || parent?.url || ''),
        });
      }
    }
  };
  for (const p of products) {
    if (p !== main && decode(String(p.name || '')) !== name) continue;
    if (p.hasVariant) for (const v of [].concat(p.hasVariant)) add(v?.offers, v);
    else add(p.offers, p === main && !p.size ? null : p);
  }
  // lien vers une couleur précise : on ne regarde que cette couleur
  const vid = (String(url).match(/[?&]variant=(\d+)/) || [])[1];
  const chosen = vid && list.find((v) => v.url.includes(`variant=${vid}`));
  return stockOfVariants(chosen?.color ? list.filter((v) => v.color === chosen.color) : list);
}

function microdataStock(html) {
  const found = [...html.matchAll(/<[^>]+itemprop=["']availability["'][^>]*>([^<]{0,60})/gi)]
    .map((m) => availability((m[0].match(/\b(?:href|content)=["']([^"']+)["']/i) || [])[1] || m[1])).filter((v) => v != null);
  // réponses contradictoires (produits suggérés, variantes) : on ne sait pas
  if (found.length) return found.every((v) => v === found[0]) ? found[0] : null;
  return availability(meta(html, ['product:availability', 'og:availability']));
}

// Dernier recours : « rupture de stock » écrit près du titre, sans bouton d'achat à côté. Ne renvoie jamais true.
function textStock(html) {
  const h1 = html.search(/<h1[\s>]/i);
  if (h1 < 0) return null;
  const txt = html.slice(h1).replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|template|noscript|svg|select)\b[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ').replace(/&eacute;/gi, 'é').replace(/&ocirc;/gi, 'ô').replace(/&nbsp;|\s+/g, ' ').slice(0, 2500);
  if (/ajouter (?:au|à mon|à votre) (?:panier|sac)|add to (?:cart|bag|basket)|acheter maintenant|buy (?:it )?now/i.test(txt)) return null;
  return /(?<!jamais en |sans |bientôt en )rupture de stock|(?<!presque |bientôt |quasi )épuisée?s?(?![a-zà-ÿ])|(?<!almost |nearly )(?:out of stock|sold out)|bientôt disponible/i.test(txt) ? false : null;
}

function extract(html, url) {
  const res = { title: null, image: null, price: null, listPrice: null, currency: 'EUR', brand: null };

  const products = findProductsInJsonLd(html);
  Object.assign(res, jsonLdStock(products, url));
  if (res.inStock == null) res.inStock = microdataStock(html);
  if (res.inStock == null && (products.length || /^product/i.test(meta(html, ['og:type']) || ''))) res.inStock = textStock(html);
  for (const p of products) {
    res.title = res.title || decode(p.name);
    const img = Array.isArray(p.image) ? p.image[0] : p.image;
    res.image = res.image || (typeof img === 'string' ? img : img?.url) || null;
    res.brand = res.brand || (typeof p.brand === 'string' ? p.brand : p.brand?.name) || null;
    const po = priceFromOffers(p.offers) || (p.hasVariant ? priceFromOffers([].concat(p.hasVariant).map((v) => ({ offers: v.offers }))) : null);
    if (po && !res.price) { res._src = 'jsonld'; res.price = po.price; if (po.currency) res.currency = po.currency; if (po.old) res.listPrice = po.old; }
  }

  res.title = res.title || meta(html, ['og:title', 'twitter:title']) || decode((html.match(/<title[^>]*>([^<]+)<\/title>/i) || [])[1]);
  res.image = res.image || meta(html, ['og:image', 'og:image:secure_url', 'twitter:image']);

  if (!res.price) {
    const p = parsePrice(meta(html, ['product:price:amount', 'og:price:amount', 'price', 'twitter:data1']));
    if (p) { res._src = 'meta'; res.price = p; res.currency = meta(html, ['product:price:currency', 'og:price:currency', 'priceCurrency']) || res.currency; }
  }
  if (!res.price) {
    const m = html.match(/itemprop=["']price["'][^>]*content=["']([^"']+)["']/i) || html.match(/content=["']([^"']+)["'][^>]*itemprop=["']price["']/i);
    if (m) { res._src = 'itemprop'; res.price = parsePrice(m[1]); }
  }
  res.listPrice = res.listPrice || parsePrice(meta(html, ['product:original_price:amount', 'og:original_price:amount', 'product:regular_price:amount']));
  // Amazon : prix barré dans <span class="a-price a-text-price" data-a-strike="true">
  if (/amazon\./i.test(url)) {
    const st = html.match(/data-a-strike=["']true["'][^>]*>\s*<span class=["']a-offscreen["']>\s*([\d\s.,]+)\s*(?:€|&euro;)/i);
    if (st) res.listPrice = res.listPrice || parsePrice(st[1]);
  }
  if (!res.price && /amazon\./i.test(url)) {
    // Amazon affiche parfois les prix dans la devise du visiteur (serveur à l'étranger) : on lit la devise
    const pa = html.match(/"priceAmount"\s*:\s*([\d.]+)\s*,\s*"currencySymbol"\s*:\s*"([^"]*)"/);
    const m = pa || html.match(/"priceAmount"\s*:\s*([\d.]+)/) || html.match(/class=["']a-offscreen["'][^>]*>\s*(\d{1,5}(?:[.,]\d{2})?)\s*(?:€|&euro;)/i);
    if (m) { res.price = parsePrice(m[1]); res._src = `amazon:${pa ? 'pa' : m[0].startsWith('"') ? 'amount' : 'offscreen'}`; res._raw = html.slice(Math.max(0, m.index - 160), m.index + 120); }
    if (pa && !/€|EUR/i.test(pa[2])) {
      const SYM = { '₹': 'INR', 'INR': 'INR', '$': 'USD', 'US$': 'USD', 'USD': 'USD', '£': 'GBP', 'GBP': 'GBP', 'CHF': 'CHF', 'zł': 'PLN', 'PLN': 'PLN', 'kr': 'SEK', 'SEK': 'SEK', '¥': 'JPY', 'JPY': 'JPY', 'CA$': 'CAD', 'CAD': 'CAD', 'A$': 'AUD', 'AUD': 'AUD' };
      const code = SYM[pa[2].trim()];
      if (code) { res.currency = code; res.listPrice = null; } else { res.price = null; res.listPrice = null; }
    }
    const t = html.match(/id=["']productTitle["'][^>]*>([\s\S]*?)<\/span>/i);
    if (t) res.title = decode(t[1]);
    const im = html.match(/"hiRes"\s*:\s*"([^"]+)"/) || html.match(/id=["']landingImage["'][^>]+src=["']([^"']+)["']/i);
    if (im) res.image = im[1];
  }
  // Steam
  if (/steampowered/i.test(url)) {
    const m = html.match(/data-price-final=["'](\d+)["']/);
    if (m && !res.price) res.price = +m[1] / 100;
    const o = html.match(/class=["']discount_original_price["']>\s*([^<]+)</i);
    if (o) res.listPrice = res.listPrice || parsePrice(o[1]);
  }
  // Heuristique de dernier recours : premier montant en € "visible" proche du mot prix
  if (!res.price && !/amazon\./i.test(url)) {
    // dernier recours, en ignorant les montants de livraison, de seuil ou de frais (« livraison gratuite dès 39,90 € »)
    const re = /(?:prix|price)([^<]{0,80}?)(\d{1,5}(?:[.,]\d{2})?)\s?(?:€|&euro;|EUR)/gi;
    let m;
    while ((m = re.exec(html))) {
      if (/livraison|shipping|gratuit|free|dès|des |à partir|frais|offert|minimum|seuil|retour/i.test(m[1] + html.slice(Math.max(0, m.index - 20), m.index).replace(/.*>/s, ""))) continue;
      res.price = parsePrice(m[2]);
      res._src = 'heuristic';
      break;
    }
  }

  if (!res.listPrice) res.listPrice = strikeNearPrice(html, res.price);
  res.listPrice = plausibleList(res.listPrice, res.price);

  if (res.image && res.image.startsWith('//')) res.image = 'https:' + res.image;
  if (res.image && res.image.startsWith('/')) { try { res.image = new URL(res.image, url).href; } catch (_) {} }
  if (res.title) res.title = res.title.replace(/\s*[|:–-]\s*(Amazon\.fr|Zalando|Fnac|Cdiscount)[^|]*$/i, '').slice(0, 140);

  return res;
}

// ---------- Options du produit (taille, badge/patch, flocage…) ----------
const CJK = /[\u3000-\u9fff\uff00-\uffef]/;
// retire les précisions en chinois entre parenthèses : "Allianz (左袖广告)" → "Allianz"
const cleanLabel = (t) => decode(String(t || '')).replace(/\s*[（(][^()（）]*[)）]/g, (m) => (CJK.test(m) ? '' : m)).replace(/\s+/g, ' ').trim();

function extractOptions(html) {
  const groups = [];
  // Boutiques "ymcart" (kkgool, et beaucoup de boutiques de maillots) : var goods_sale_prop_str='{…}'
  const m = html.match(/goods_sale_prop_str\s*=\s*'((?:[^'\\]|\\.)*)'/);
  if (m) {
    try {
      const props = JSON.parse(m[1].replace(/\\(.)/g, '$1'));
      const all = Object.values(props);
      for (const g of all.filter((x) => String(x.parent_id) === '0').sort((a, b) => +a.listorder - +b.listorder)) {
        const values = all.filter((x) => String(x.parent_id) === String(g.id)).sort((a, b) => +a.listorder - +b.listorder)
          .map((x) => ({ label: cleanLabel(x.base_name), add: +x.price || 0, image: x.image || undefined }))
          .filter((v) => v.label);
        if (values.length) groups.push({ name: cleanLabel(g.base_name), values });
      }
    } catch (_) { /* format inattendu */ }
  }
  // Listes déroulantes génériques nommées comme des options
  if (!groups.length) {
    const re = /<select[^>]*(?:name|id)=["']([^"']*(?:option|attribute|variant|size|taille|badge|patch|flocage|custom|personal)[^"']*)["'][^>]*>([\s\S]*?)<\/select>/gi;
    let s;
    while ((s = re.exec(html)) && groups.length < 6) {
      const values = [...s[2].matchAll(/<option[^>]*value=["']([^"']*)["'][^>]*>([^<]*)</gi)]
        .filter((o) => o[1] && !/^(choose|choisir|select|sélectionner|--)/i.test(o[2].trim()))
        .map((o) => ({ label: cleanLabel(o[2]), add: 0 })).filter((v) => v.label);
      if (values.length > 1) groups.push({ name: cleanLabel(s[1].replace(/^.*\[|\]$/g, '').replace(/[_-]+/g, ' ')), values });
    }
  }
  return groups.slice(0, 8);
}

// ---------- Conversion de devise (tout est affiché en euros) ----------
const FALLBACK_RATES = { INR: 0.0093, USD: 0.86, GBP: 1.15, CHF: 1.07, CAD: 0.62, AUD: 0.57, JPY: 0.0058, CNY: 0.12, HKD: 0.11, SEK: 0.09, DKK: 0.134, PLN: 0.235 };
let rateCache = { at: 0, rates: null };
async function toEurRate(cur) {
  cur = String(cur || 'EUR').toUpperCase();
  if (cur === 'EUR') return 1;
  if (!rateCache.rates || Date.now() - rateCache.at > 12 * 3600e3) {
    try {
      const r = await fetch('https://open.er-api.com/v6/latest/EUR', { headers: { Accept: 'application/json' } });
      const j = await r.json();
      if (j && j.rates) rateCache = { at: Date.now(), rates: j.rates };
    } catch (_) { /* hors ligne : taux de secours */ }
  }
  const r = rateCache.rates?.[cur];
  return r ? 1 / r : FALLBACK_RATES[cur] || null;
}
async function normalizeCurrency(data) {
  const cur = String(data.currency || 'EUR').toUpperCase();
  if (cur === 'EUR') return data;
  const rate = await toEurRate(cur);
  if (!rate) return data;
  const conv = (n) => (n == null ? n : Math.round(n * rate * 100) / 100);
  data.priceOrig = data.price != null ? { amount: data.price, currency: cur } : null;
  data.price = conv(data.price);
  data.listPrice = conv(data.listPrice);
  for (const g of data.options || []) for (const v of g.values) if (v.add) { v.addOrig = v.add; v.add = conv(v.add); }
  data.currency = 'EUR';
  data.fx = { from: cur, rate: Math.round(rate * 10000) / 10000 };
  return data;
}

// Prix en devise étrangère : si le prix d'origine n'a pas bougé, on garde le prix en euros
// déjà connu (sinon chaque variation du taux de change ressemblerait à une promo).
function keepFx(item, info) {
  if (!info || !info.ok) return info;
  const a = item.priceOrig, b = info.priceOrig;
  // article ajouté avant la conversion : son prix était en devise étrangère, on convertit l'historique
  if (!a && b && info.fx?.rate && item.price != null && Math.abs(item.price - b.amount) < 0.005) {
    const k = info.fx.rate, c = (n) => (n == null ? n : Math.round(n * k * 100) / 100);
    item.price = c(item.price); item.listPrice = c(item.listPrice); item.targetPrice = c(item.targetPrice);
    for (const h of item.history || []) h.p = c(h.p);
    item.currency = 'EUR';
    info.price = item.price;
    if (info.listPrice && item.listPrice) info.listPrice = item.listPrice;
  } else if (a && b && a.currency === b.currency && Math.abs(a.amount - b.amount) < 0.005 && item.price != null) {
    info.price = item.price;
    if (info.listPrice && item.listPrice) info.listPrice = item.listPrice;
  }
  if (b) { item.priceOrig = b; item.fx = info.fx; } else { delete item.priceOrig; delete item.fx; }
  if (info.options?.length && !item.options?.length) item.options = info.options;
  return info;
}

// Garde-fou : un prix qui est soudain multiplié ou divisé par plus de 3 est souvent une
// erreur de lecture (page partielle, mauvais vendeur, « 25,99 » lu « 2599 »). On ne l'accepte
// que s'il est confirmé à la vérification suivante.
function guardPrice(item, info) {
  if (!info || !info.ok || !info.price || !item.price) return info;
  // référence : la médiane des derniers relevés (une seule valeur aberrante ne la déplace pas)
  const recent = [...(item.history || []).slice(-6).map((h) => h.p), item.price].filter((x) => x > 0).sort((a, b) => a - b);
  const ref = recent[Math.floor(recent.length / 2)] || item.price;
  const r = info.price / ref;
  if (r > 3 || r < 1 / 3) {
    // accepté seulement après 3 relevés identiques d'affilée (≈ 9 h) : un vrai changement de prix
    const s = item.suspectPrice && typeof item.suspectPrice === 'object' ? item.suspectPrice : null;
    const n = s && Math.abs(s.p - info.price) < 0.01 ? s.n + 1 : 1;
    if (n >= 3) { delete item.suspectPrice; return info; }
    item.suspectPrice = { p: info.price, n };
    info.suspect = true;
    info.price = item.price;
    info.listPrice = item.listPrice || null;
    return info;
  }
  delete item.suspectPrice;
  return info;
}

// Stock Shopify : chaque variante dit si elle est disponible. Un lien vers une variante précise
// (?variant=…) fixe la couleur : on ne compare que ses tailles.
function shopifyStock(p, vid) {
  const all = p.variants || [];
  const names = (p.options || []).map((o) => String(o?.name || o || ''));
  const val = (v, i) => String((v.options || [v.option1, v.option2, v.option3])[i] ?? '');
  let si = names.findIndex((n) => SIZE_NAME.test(n));
  if (si < 0) si = names.findIndex((_, i) => all.length > 1 && all.every((v) => SIZE_LIKE.test(val(v, i).trim())));
  const chosen = all.find((v) => String(v.id) === vid);
  const list = all
    .filter((v) => !chosen || names.every((_, i) => i === si || val(v, i) === val(chosen, i)))
    .filter((v) => typeof v.available === 'boolean' && !PREORDER.test(`${v.title || ''} ${names.map((_, i) => val(v, i)).join(' ')}`));
  return stockOfVariants(list.map((v) => ({ ok: v.available, size: si < 0 ? null : val(v, si).trim() })));
}

const isShopify = (html) => /cdn\.shopify\.com|Shopify\.theme|shopify-section/i.test(html);
async function shopifyEnrich(pageUrl, res, signal) {
  try {
    const u = new URL(pageUrl);
    const m = u.pathname.match(/^(.*\/products\/[^/?#]+)/);
    if (!m) return;
    // le balisage Shopify ne décrit parfois que la variante affichée : sans le détail par taille, on ne conclut pas
    if (!res.sizesAvailable) res.inStock = null;
    const r = await fetch(`${u.origin}${m[1]}.js`, { signal, headers: { 'User-Agent': UA, Accept: 'application/json', 'Accept-Language': 'fr-FR,fr;q=0.9' } });
    if (!r.ok) return;
    const p = await r.json();
    const vid = u.searchParams.get('variant');
    Object.assign(res, shopifyStock(p, vid));
    const v = (p.variants || []).find((x) => String(x.id) === vid) || (p.variants || []).find((x) => x.available) || (p.variants || [])[0];
    if (!v) return;
    const price = v.price / 100, cmp = v.compare_at_price ? v.compare_at_price / 100 : null;
    if (price > 0) res.price = price;
    res.listPrice = plausibleList(cmp, res.price) || null;
    if (!res.image && p.featured_image) res.image = p.featured_image.startsWith('//') ? 'https:' + p.featured_image : p.featured_image;
    if (!res.title && p.title) res.title = p.title;
    if (!res.options?.length && Array.isArray(p.options)) {
      res.options = p.options.filter((o) => o && o.name && o.values?.length > 1 && !/^title$/i.test(o.name)).map((o) => ({ name: o.name, values: o.values.map((v) => ({ label: String(v), add: 0 })) }));
    }
  } catch (_) { /* boutique Shopify sans JSON public : on garde la lecture de la page */ }
}

async function fetchProduct(url) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  try {
    const r = await fetch(url, {
      redirect: 'follow',
      signal: ctrl.signal,
      headers: {
        'User-Agent': UA,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'fr-FR,fr;q=0.9,en;q=0.6',
        'Cache-Control': 'no-cache',
        // Amazon : forcer l'affichage en euros, quelle que soit la région du serveur
        ...(/amazon\./i.test(url) ? { Cookie: 'i18n-prefs=EUR; lc-acbfr=fr_FR' } : {}),
      },
    });
    const html = await r.text();
    const data = extract(html, r.url || url);
    data.options = extractOptions(html);
    if (isShopify(html)) await shopifyEnrich(r.url || url, data, ctrl.signal);
    if (!r.ok) Object.assign(data, { inStock: null, sizes: null, sizesAvailable: null }); // page bloquée ou en panne
    await normalizeCurrency(data);
    let host = '';
    try { host = new URL(r.url || url).hostname.replace(/^www\./, ''); } catch (_) {}
    return { ok: true, status: r.status, url: r.url || url, store: host, category: guessCategory(url, data.title), ...data };
  } catch (e) {
    let host = '';
    try { host = new URL(url).hostname.replace(/^www\./, ''); } catch (_) {}
    return { ok: false, error: e.name === 'AbortError' ? 'Délai dépassé' : e.message, url, store: host, category: guessCategory(url, '') };
  } finally {
    clearTimeout(timer);
  }
}

export { keepFx, guardPrice, fetchProduct, extract, extractOptions, guessCategory, parsePrice, normalizeCurrency };
