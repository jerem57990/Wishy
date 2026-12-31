// Mesures par taille rangées sur l'article : item.fit = { sizes: { M: { width, length, … , est? } } } (en cm, à plat).
// est : mesures estimées par Wishy, à remplacer par les vraies.
import { GARMENT_FIELDS, isShort, shapeOf, typicalSize } from './garment.js';
import { pieceOf } from '@/lib/item';

export const LETTERS = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL'];
const rank = (s) => { const i = LETTERS.indexOf(s); return i >= 0 ? i : 100 + (parseFloat(s.replace(/[^\d.]/g, '')) || 0); };
export const cleanSize = (s) => String(s || '').trim().toUpperCase().replace(/\s+/g, ' ').slice(0, 10);
export const sizesOf = (it) => Object.keys(it?.fit?.sizes || {}).sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
export const canFit = (it) => !!it && ['top', 'bottom'].includes(pieceOf(it));
export const fieldsOf = (it) => GARMENT_FIELDS[shapeOf(it, pieceOf(it))];
export const complete = (it, m) => !!m && fieldsOf(it).every((f) => !f.need || (m[f.key] >= f.min && m[f.key] <= f.max));
export const readySizes = (it) => sizesOf(it).filter((s) => complete(it, it.fit.sizes[s]));

// écart moyen d'une taille à la suivante
const STEP = { width: 2.5, length: 1.5, shoulders: 1.5, sleeve: .8, hem: .8, waist: 2.5, inseam: .3, thigh: 1.3, rise: .6, hips: 2.5 };
const round = (v) => Math.round(v * 2) / 2;
/** Estimation d'une taille : à partir de la plus proche déjà saisie, sinon des mesures courantes. */
export function estimate(it, size) {
  const piece = pieceOf(it), i = LETTERS.indexOf(size), known = sizesOf(it).filter((s) => s !== size && !it.fit.sizes[s].est && (LETTERS.indexOf(s) >= 0) === (i >= 0));
  let m = null;
  if (known.length) {
    const num = (s) => (i >= 0 ? LETTERS.indexOf(s) : (parseFloat(s.replace(/[^\d.]/g, '')) || 0) / (/^W/.test(s) ? 1 : 2));
    const near = known.sort((a, b) => Math.abs(num(a) - num(size)) - Math.abs(num(b) - num(size)))[0], d = num(size) - num(near), src = it.fit.sizes[near];
    m = Object.fromEntries(fieldsOf(it).filter((f) => src[f.key] != null).map((f) => [f.key, src[f.key] + (f.key === 'sleeve' && src.sleeve < 3 ? 0 : STEP[f.key] * d * (piece === 'bottom' && i < 0 && f.key === 'waist' ? .55 : 1))]));
  } else if (i >= 0) m = typicalSize(it, piece, { XXS: 'XS', '3XL': 'XXL' }[size] || size);
  else if (piece === 'bottom') {
    const n = parseFloat(size.replace(/[^\d.]/g, '')); if (!n) return null;
    const w = /^W/.test(size) || n < 36 ? n : n - 10; // 42 français ≈ W32
    if (w < 24 || w > 48) return null;
    const d = (w - 32) / 2; m = { waist: 42 + d * 2.6, inseam: isShort(it) ? 18 : 80, thigh: 31 + d * 1.3, rise: 27.5 + d * .5, hem: isShort(it) ? 29 + d : 19.5 + d * .5 };
    if (shapeOf(it, piece) === 'skirt') m = { waist: m.waist, hips: m.waist + 11, length: 55 };
  }
  return m && Object.fromEntries(Object.entries(m).map(([k, v]) => [k, round(v)]));
}
