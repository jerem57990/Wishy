// Aspect du tissu : on dessine chaque pièce du patron (grain, coutures, bords-côtes, poches) sur une image,
// que la 3D plaque ensuite sur le vêtement cousu.
import * as THREE from '@legacy/vendor/three.module.js';
import { fabricOf } from './garment.js';

const PX = 14, PAD = 1.5; // pixels par cm, marge en cm
const shade = (hex, k) => { const c = new THREE.Color(hex), t = new THREE.Color(k > 0 ? '#ffffff' : '#000000'); return `#${c.lerp(t, Math.abs(k)).getHexString()}`; };
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * .3 + ((n >> 8) & 255) * .59 + (n & 255) * .11) / 255; };

function grain(kind, hex) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), S = kind === 'knit' ? 14 : 48; c.width = c.height = S;
  x.fillStyle = hex; x.fillRect(0, 0, S, S);
  const d = shade(hex, -.22), l = shade(hex, .16);
  if (kind === 'knit') { x.lineWidth = 2; for (let i = 0; i < 2; i++) for (let j = -1; j < 2; j++) { const u = i * 7, v = j * 7; x.strokeStyle = d; x.beginPath(); x.moveTo(u, v); x.lineTo(u + 3.5, v + 5); x.lineTo(u + 7, v); x.stroke(); x.strokeStyle = l; x.globalAlpha = .5; x.beginPath(); x.moveTo(u, v + 3); x.lineTo(u + 3.5, v + 8); x.lineTo(u + 7, v + 3); x.stroke(); x.globalAlpha = 1; } }
  else {
    let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647, k = { denim: .3, fleece: .16, thick: .12, woven: .1, jersey: .08 }[kind];
    for (let i = 0; i < 900; i++) { x.globalAlpha = rnd() * k; x.fillStyle = rnd() > .5 ? l : d; const u = rnd() * S, v = rnd() * S; if (kind === 'denim') { x.fillRect(u, v, 1, 4); x.fillRect(u - S, v, 1, 4); } else x.fillRect(u, v, 1.5, 1.5); }
    if (kind === 'denim') { x.globalAlpha = .16; x.strokeStyle = l; x.lineWidth = 1; for (let i = -S; i < S * 2; i += 4) { x.beginPath(); x.moveTo(i, S); x.lineTo(i + S, 0); x.stroke(); } }
  }
  return c;
}

/** Texture d'une pièce. P : contour en cm ; renvoie aussi la fonction cm → coordonnées de l'image. */
export function panelTexture(g, k, it, hex, measures) {
  const p = g.panels[k], kind = fabricOf(it), t = ` ${(it.title || '').toLowerCase()} `, xs = p.poly.map((q) => q[0]), ys = p.poly.map((q) => q[1]);
  const x0 = Math.min(...xs) - PAD, y1 = Math.max(...ys) + PAD, w = Math.max(...xs) - x0 + PAD, h = y1 - Math.min(...ys) + PAD;
  const c = document.createElement('canvas'); c.width = Math.round(w * PX); c.height = Math.round(h * PX);
  const x = c.getContext('2d'), X = (u) => (u - x0) * PX, Y = (v) => (y1 - v) * PX;
  x.fillStyle = x.createPattern(grain(kind, hex), 'repeat'); x.fillRect(0, 0, c.width, c.height);
  const light = lum(hex), dark = shade(hex, light < .12 ? .16 : -.3), soft = shade(hex, light < .12 ? .09 : -.13), thread = kind === 'denim' ? '#c98a4b' : dark;
  const path = (pts) => { x.beginPath(); pts.forEach(([u, v], i) => (i ? x.lineTo(X(u), Y(v)) : x.moveTo(X(u), Y(v)))); };
  const line = (pts, o = {}) => { x.save(); x.strokeStyle = o.c || dark; x.lineWidth = o.w || 1.6; x.globalAlpha = o.a ?? .85; x.setLineDash(o.dash || []); path(pts); x.stroke(); x.restore(); };
  const stitch = (pts) => line(pts, { c: thread, w: 1.8, dash: [5, 3], a: .9 });
  const o = g.outline[p.s < 0 && g.outline[1] ? 1 : 0].half, both = g.shape !== 'bottom', flip = (pts) => pts.map(([u, v]) => [-u, v]);
  const twice = (f) => { f((q) => q); if (both) f(flip); };
  // bord : assombri le long des coutures, bande plus dense aux ouvertures
  for (const e of o) twice((m) => {
    const pts = m(e.pts);
    if (!e.open) { line(pts, { w: 7, a: .16 }); line(pts, { w: 2.2, a: .5 }); return; }
    const rib = e.tag === 'neck' ? 2 : e.tag === 'waist' ? 3.6 : ['knit', 'fleece'].includes(kind) && (e.tag === 'cuff' || e.tag === 'hem') ? 5.5 : 0;
    if (rib) {
      x.save(); path(p.poly); x.closePath(); x.clip();
      x.strokeStyle = e.tag === 'waist' && kind !== 'fleece' ? hex : soft; x.lineWidth = rib * 2 * PX; x.globalAlpha = .8; path(pts); x.stroke();
      if (e.tag !== 'waist' || kind === 'fleece') { x.setLineDash([2, 3]); x.strokeStyle = dark; x.globalAlpha = .28; path(pts); x.stroke(); }
      x.restore();
      if (e.tag !== 'neck') { const a = pts[0], b = pts[pts.length - 1], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; let nx = (b[1] - a[1]) / n * rib, ny = -(b[0] - a[0]) / n * rib; const mid = [(a[0] + b[0]) / 2 + nx, (a[1] + b[1]) / 2 + ny]; if (Math.hypot(...mid) > Math.hypot((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) !== (e.tag === 'waist')) { nx = -nx; ny = -ny; } const L = [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny]]; kind === 'denim' ? stitch(L) : line(L, { a: .55 }); }
    } else { const a = pts[0], b = pts[pts.length - 1], n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k2 = e.tag === 'hem' ? [0, 2] : [(a[1] - b[1]) / n * 2 * (m === flip ? 1 : -1), (b[0] - a[0]) / n * 2 * (m === flip ? 1 : -1)]; for (const f of [1, .8]) stitch([[a[0] + k2[0] * f, a[1] + k2[1] * f], [b[0] + k2[0] * f, b[1] + k2[1] * f]]); }
  });
  const front = p.s > 0;
  if (g.shape === 'top') {
    const top = o[0].pts[0][1], L = -measures.length;
    if (/chemise|shirt|polo|veste|blouson|jacket|manteau|parka|doudoune|gilet|cardigan/.test(t) && !/t-shirt|tee|sweatshirt/.test(t) && front) {
      const end = /polo/.test(t) ? top - 16 : L, zip = /veste|blouson|jacket|manteau|parka|doudoune/.test(t);
      line([[-1.6, top], [-1.6, end]], { a: .6 }); line([[1.6, top], [1.6, end]], { a: .6 });
      if (zip) line([[0, top], [0, end]], { w: 5, a: .7 }); else for (let v = top - 3; v > end + 3; v -= 8.5) { x.fillStyle = light < .5 ? '#d9d4ca' : '#f7f5f0'; x.strokeStyle = dark; x.lineWidth = 1; x.beginPath(); x.arc(X(0), Y(v), 7, 0, 7); x.fill(); x.stroke(); }
    }
    if (/hoodie|capuche|sweat à/.test(t) && front) { const b = L + 6, q = [[-9, b + 17], [9, b + 17], [15, b + 7], [15, b], [-15, b], [-15, b + 7], [-9, b + 17]]; line(q, { w: 5, a: .18 }); line(q, { a: .8 }); }
  } else if (g.shape === 'bottom') {
    const W = measures.waist / 2, R = measures.rise;
    if (front) { stitch([[W * .38, -3.6], [W * .55, -8], [W * .98, -12]]); if (kind === 'denim' || kind === 'woven') { if (p.fx > 0) stitch([[3.6, -3.6], [3.6, -R * .55], [2, -R * .68], [0, -R * .74]]); if (kind === 'denim') { x.fillStyle = '#b98a55'; x.beginPath(); x.arc(X(1), Y(-1.8), 9, 0, 7); if (p.fx > 0) x.fill(); } } }
    else { const a = W * .28, b = a + 13.5; line([[a, -3.6], [W, -5.5]], { a: .5 }); stitch([[a, -9], [b, -8], [b - .4, -20], [(a + b) / 2, -23.5], [a + .5, -21], [a, -9]]); line([[a, -9], [b, -8], [b - .4, -20], [(a + b) / 2, -23.5], [a + .5, -21], [a, -9]], { w: 6, a: .13 }); }
    if (kind === 'denim' || kind === 'woven') for (const u of [W * .5, W * .96]) { x.fillStyle = dark; x.globalAlpha = .45; x.fillRect(X(u) - 9, Y(.5), 18, 4.4 * PX); x.globalAlpha = 1; }
    if (/cargo/.test(t)) { const e = o.find((q) => q.tag === 'side').pts, u = e[3][0] - 1, v = -R - 14; stitch([[u, v], [u - 13, v], [u - 13, v - 18], [u, v - 18]]); line([[u, v - 5], [u - 13, v - 5]], { w: 3, a: .6 }); }
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return { tex, uv: ([u, v]) => [(u - x0) / w, 1 - (y1 - v) / h] };
}
