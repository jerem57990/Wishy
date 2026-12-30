// Actions sur un article, reprises de l'interface actuelle (src/app.js)
import api, { isDemo } from './api.js';
import { extractPalette } from '@legacy/colors.js';

export const PIECES = {
  top: { label: 'Haut', words: ['t-shirt', 'tee', 'pull', 'sweat', 'hoodie', 'veste', 'chemise', 'polo', 'manteau', 'doudoune', 'maillot', 'top', 'gilet', 'blouson', 'parka', 'jacket', 'shirt'] },
  bottom: { label: 'Bas', words: ['jean', 'pantalon', 'short', 'jogging', 'jupe', 'cargo', 'chino', 'legging', 'pants', 'bermuda'] },
  shoes: { label: 'Chaussures', words: ['sneakers', 'baskets', 'chaussures', 'bottes', 'boots', 'air max', 'air force', 'jordan', 'dunk', 'samba', 'gazelle', 'running', 'mocassins', 'derbies', 'shoe'] },
};
export const PAIRS = { top: ['bottom', 'shoes'], bottom: ['top', 'shoes'], shoes: ['top', 'bottom'] };
export const pieceOf = (it) => {
  if (it.piece) return it.piece;
  const t = (it.title || '').toLowerCase();
  for (const [k, p] of Object.entries(PIECES)) if (p.words.some((w) => t.includes(w))) return k;
  return null;
};
export const isClothing = (it) => it && (it.category === 'vetements' || !!pieceOf(it));
export const mainColor = (it) => it?.colorOverride || it?.palette?.[0]?.hex || null;
export const cleanQuery = (t) => encodeURIComponent((t || '').replace(/[|–\-:].*$/, '').replace(/\s+/g, ' ').trim().split(' ').slice(0, 7).join(' '));

// Sites fiables où chercher le même article, selon la catégorie
export const SHOPS = {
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

export async function updateItem(id, patch) { return api.updateItem(id, patch); }

// Couleurs de la photo (mises en cache sur l'article, comme avant)
const pending = new Map();
export function ensurePalette(it) {
  const src = it?.tryonImage || it?.image;
  if (!src) return Promise.resolve([]);
  if (it.palette && it.paletteSrc === src) return Promise.resolve(it.palette);
  if (pending.has(it.id)) return pending.get(it.id);
  const pr = (async () => {
    const data = src.startsWith('data:') || isDemo ? src : await api.imageData(src);
    const pal = data ? await extractPalette(data) : [];
    it.palette = pal; it.paletteSrc = src;
    await api.updateItem(it.id, { palette: pal, paletteSrc: src });
    return pal;
  })();
  pending.set(it.id, pr);
  pr.finally(() => pending.delete(it.id));
  return pr;
}

// Captures d'écran pour les acheteurs : plus grandes que la photo pour rester lisibles (1400 px max)
export const MAX_SHOTS = 6;
export const shotToDataUrl = (file) => photoToDataUrl(file, 1400, 0.72);
export const newShotId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// Photo réduite (600 px max) pour rester légère dans la synchro
export function photoToDataUrl(file, max = 600, quality = 0.85) {
  return new Promise((resolve) => {
    if (!file || !file.type.startsWith('image/')) return resolve(null);
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const cv = document.createElement('canvas');
        cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
        const x = cv.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
        x.drawImage(img, 0, 0, cv.width, cv.height);
        resolve(cv.toDataURL('image/jpeg', quality));
      };
      img.onerror = () => resolve(null);
      img.src = r.result;
    };
    r.readAsDataURL(file);
  });
}
