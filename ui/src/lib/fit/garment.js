// Du vêtement mesuré à plat au vêtement cousu en 3D : un patron devant et un patron dos, découpés aux mesures
// saisies, maillés en triangles et cousus sur les bords. Unité : le centimètre.

// ---------- mesures d'un vêtement, posé à plat ----------
export const GARMENT_FIELDS = {
  top: [
    { key: 'width', label: 'Largeur poitrine', min: 30, max: 100, need: true, hint: 'D’une aisselle à l’autre.' },
    { key: 'length', label: 'Longueur', min: 30, max: 140, need: true, hint: 'Du haut de l’épaule, contre le col, au bas.' },
    { key: 'shoulders', label: 'Épaules', min: 28, max: 90, hint: 'D’une couture d’épaule à l’autre.' },
    { key: 'sleeve', label: 'Manche', min: 0, max: 90, hint: 'De la couture d’épaule au bout. 0 si sans manches.' },
    { key: 'hem', label: 'Largeur du bas', min: 25, max: 110, hint: 'Vêtement à plat, tout en bas.' },
  ],
  bottom: [
    { key: 'waist', label: 'Largeur taille', min: 24, max: 80, need: true, hint: 'Ceinture fermée, d’un bord à l’autre.' },
    { key: 'inseam', label: 'Entrejambe', min: 5, max: 100, need: true, hint: 'De la couture d’entrejambe au bas.' },
    { key: 'thigh', label: 'Largeur cuisse', min: 18, max: 60, hint: 'Juste sous l’entrejambe.' },
    { key: 'rise', label: 'Montant devant', min: 14, max: 45, hint: 'De la couture d’entrejambe au haut de la ceinture.' },
    { key: 'hem', label: 'Largeur bas de jambe', min: 8, max: 55, hint: 'L’ouverture en bas.' },
  ],
  skirt: [
    { key: 'waist', label: 'Largeur taille', min: 24, max: 80, need: true, hint: 'D’un bord à l’autre.' },
    { key: 'length', label: 'Longueur', min: 20, max: 120, need: true, hint: 'De la ceinture au bas.' },
    { key: 'hips', label: 'Largeur hanches', min: 30, max: 90, hint: 'À l’endroit le plus large des hanches.' },
    { key: 'hem', label: 'Largeur du bas', min: 25, max: 140, hint: 'Vêtement à plat, tout en bas.' },
  ],
};
const has = (it, ...w) => { const t = ` ${(it?.title || '').toLowerCase()} `; return w.some((x) => t.includes(x)); };
export const shapeOf = (it, piece) => (piece === 'bottom' ? (has(it, 'jupe', 'skirt') ? 'skirt' : 'bottom') : 'top');
export const isShort = (it) => has(it, 'short', 'bermuda');
const longSleeve = (it) => has(it, 'pull', 'sweat', 'hoodie', 'veste', 'chemise', 'manteau', 'doudoune', 'gilet', 'blouson', 'parka', 'jacket', 'long sleeve', 'manches longues', 'maille', 'cardigan') && !has(it, 'manches courtes', 'sans manches');
export const fabricOf = (it) => (has(it, 'jean', 'denim') ? 'denim' : has(it, 'manteau', 'doudoune', 'parka', 'blouson', 'veste', 'jacket') ? 'thick'
  : has(it, 'pull', 'maille', 'cardigan', 'gilet') ? 'knit' : has(it, 'sweat', 'hoodie', 'jogging') ? 'fleece' : has(it, 'chemise', 'shirt', 'chino', 'pantalon', 'cargo', 'short') && !has(it, 't-shirt', 'tee') ? 'woven' : 'jersey');

/** Mesures types d'une taille, pour démarrer quand la boutique ne donne rien. */
export const TYPICAL = { XS: -2, S: -1, M: 0, L: 1, XL: 2, XXL: 3 };
export function typicalSize(it, piece, name) {
  const d = TYPICAL[name]; if (d == null) return null;
  const shape = shapeOf(it, piece);
  if (shape === 'top') { const w = 54 + d * 3, long = longSleeve(it); return { width: w, length: 71 + d * 2, shoulders: 46 + d * 1.8, sleeve: long ? 62 + d * 1.5 : 21 + d }; }
  if (shape === 'skirt') return { waist: 37 + d * 2.5, length: 55 + d, hips: 49 + d * 2.5 };
  return { waist: 41 + d * 2.5, inseam: isShort(it) ? 18 + d * .5 : 80 + d * .5, thigh: 30.5 + d * 1.5, rise: 27.5 + d * .7, hem: isShort(it) ? 29 + d : 19.5 + d * .6 };
}

const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** Complète les mesures manquantes à partir de celles qui sont connues. */
export function fillMeasures(shape, m, it) {
  const o = { ...m }, d = (k, v) => { if (!(o[k] > 0) && !(k === 'sleeve' && o[k] === 0)) o[k] = v; };
  if (shape === 'top') { d('shoulders', o.width * .6 + 14); o.shoulders = Math.min(o.shoulders, o.width + 6); d('sleeve', longSleeve(it) ? 85 - o.shoulders / 2 : 21); d('hem', o.width * (['knit', 'fleece'].includes(fabricOf(it)) ? .93 : 1)); }
  else if (shape === 'skirt') { d('hips', Math.max(o.waist * 1.25, 42)); d('hem', o.hips * 1.08); }
  else { d('rise', 27); d('thigh', o.waist * .42 + 13.5); d('hem', o.inseam < 45 ? o.thigh * .95 : o.thigh * .62); }
  return o;
}

// ---------- patrons ----------
const rad = Math.PI / 180;
function outlineTop(m, back) {
  const { width: W, length: L, shoulders: S, sleeve: SL, hem: H } = m;
  const nw = clamp(S * .36, 14.5, 18), ns = [nw / 2, 0], sp = [S / 2, -(S - nw) / 2 * Math.tan(19 * rad)];
  const pit = [W / 2, -(6 + W * .345)], hemP = [H / 2, -L], drop = back ? 2 : nw * .46;
  const long = clamp((SL - 25) / 30, 0, 1), a = lerp(30, 44, long) * rad, dir = [Math.cos(a), -Math.sin(a)], nor = [-Math.sin(a), -Math.cos(a)];
  const E = [];
  const seg = (p, q, open, tag) => E.push({ pts: [p, q], open, tag });
  const neck = []; for (let i = 0; i <= 10; i++) { const t = (i / 10) * Math.PI / 2; neck.push([Math.sin(t) * nw / 2, -drop * Math.cos(t) ** .85]); }
  E.push({ pts: neck, open: true, tag: 'neck' });
  seg(ns, sp, false, 'shoulder');
  if (SL > 3) {
    const cw = lerp(W * .335, W * .19, long), top = [sp[0] + dir[0] * SL, sp[1] + dir[1] * SL];
    let bot = [top[0] + nor[0] * cw, top[1] + nor[1] * cw];
    const out = (bot[0] - pit[0]) * dir[0] + (bot[1] - pit[1]) * dir[1];
    if (out < 2.5) bot = [pit[0] + dir[0] * 2.5, pit[1] + dir[1] * 2.5];
    seg(sp, top, false, 'sleeve'); seg(top, bot, true, 'cuff'); seg(bot, pit, false, 'under');
  } else seg(sp, pit, true, 'cuff');
  seg(pit, hemP, false, 'side'); seg(hemP, [0, -L], true, 'hem');
  return { half: E, sp, pit, nw, sleeved: SL > 3 };
}
// Une jambe (le reste s'obtient par symétrie). La fourche dépasse vers l'intérieur, comme sur un vrai patron :
// c'est elle qui passe entre les jambes, sans gonfler les hanches.
function outlineBottom(m) {
  const { waist: W, inseam: I, thigh: T, rise: R, hem: H } = m;
  const ext = T * .17, out = T - ext, hip = Math.max(W / 2 + .5, out * 1.01), y = -R - I;
  const k = clamp((I - 38) / 30, 0, 1), kneeW = lerp(lerp(T, H, .5), lerp(T, H, .72), k), kc = (out - ext) / 2 + 1, hc = lerp(kc, Math.max(kc, H / 2 + .8), .6), ky = -R - I * .5;
  const curve = []; for (let i = 0; i <= 6; i++) { const t = (i / 6) * Math.PI / 2; curve.push([-ext * (1 - Math.sin(t)), -R + ext * 1.35 * (1 - Math.cos(t))]); }
  return { single: true, half: [
    { pts: [[0, 0], [W / 2, 0]], open: true, tag: 'waist' },
    { pts: [[W / 2, 0], [lerp(W / 2, hip, .7), -R * .36], [hip, -R * .7], [out, -R], [kc + kneeW / 2, ky], [hc + H / 2, y]], open: false, tag: 'side' },
    { pts: [[hc + H / 2, y], [hc - H / 2, y]], open: true, tag: 'hem' },
    { pts: [[hc - H / 2, y], [kc - kneeW / 2, ky], [lerp(-ext, kc - kneeW / 2, .55), -R - I * .16], [-ext, -R]], open: false, tag: 'inner' },
    { pts: [...curve, [0, 0]], open: false, tag: 'centre' },
  ] };
}
function outlineSkirt(m) {
  const { waist: W, hips: P, length: L, hem: H } = m, hy = Math.min(20, L * .45);
  return { half: [
    { pts: [[0, 0], [W / 2, 0]], open: true, tag: 'waist' },
    { pts: [[W / 2, 0], [lerp(W, P, .7) / 2, -hy * .5], [P / 2, -hy], [H / 2, -L]], open: false, tag: 'side' },
    { pts: [[H / 2, -L], [0, -L]], open: true, tag: 'hem' },
  ] };
}

// ---------- maillage ----------
function resample(pts, h) {
  const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = len[len.length - 1], n = Math.max(1, Math.round(L / h)), out = [];
  for (let i = 0; i <= n; i++) { const s = (L * i) / n; let j = 1; while (j < pts.length - 1 && len[j] < s) j++; const t = (s - len[j - 1]) / (len[j] - len[j - 1] || 1); out.push([lerp(pts[j - 1][0], pts[j][0], t), lerp(pts[j - 1][1], pts[j][1], t)]); }
  return out;
}
const inside = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
// Delaunay (Bowyer-Watson) : quelques centaines de points, balayés de gauche à droite pour ne garder que les triangles actifs
function delaunay(P) {
  const n = P.length, ord = P.map((_, i) => i).sort((a, b) => P[a][0] - P[b][0]), Q = [...P, [-1e4, -1e4], [1e4, -1e4], [0, 1e4]];
  const circ = (a, b, c) => { const [ax, ay] = Q[a], [bx, by] = Q[b], [cx, cy] = Q[c]; const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by)); const A = ax * ax + ay * ay, B = bx * bx + by * by, C = cx * cx + cy * cy; const x = (A * (by - cy) + B * (cy - ay) + C * (ay - by)) / d, y = (A * (cx - bx) + B * (ax - cx) + C * (bx - ax)) / d; return { a, b, c, x, y, r: (ax - x) ** 2 + (ay - y) ** 2 }; };
  let open = [circ(n, n + 1, n + 2)]; const done = [];
  for (const i of ord) {
    const [x, y] = Q[i], edges = new Map(), next = [];
    for (const t of open) {
      const dx = x - t.x;
      if (dx > 0 && dx * dx > t.r) { done.push(t); continue; }
      if (dx * dx + (y - t.y) ** 2 < t.r - 1e-9) for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) { const k = u < v ? u * 1e5 + v : v * 1e5 + u; edges.has(k) ? edges.set(k, null) : edges.set(k, [u, v]); }
      else next.push(t);
    }
    for (const e of edges.values()) if (e) next.push(circ(e[0], e[1], i));
    open = next;
  }
  return [...done, ...open].filter((t) => t.a < n && t.b < n && t.c < n).map((t) => [t.a, t.b, t.c]);
}
function meshPanel({ half, single }, h) {
  const R = half.map((e) => ({ ...e, pts: resample(e.pts, h) }));
  // contour complet : moitié droite, puis son reflet
  const poly = [], tag = [];
  const push = (p, open, t) => { const l = poly[poly.length - 1]; if (l && Math.hypot(l[0] - p[0], l[1] - p[1]) < 1e-6) { if (!open) tag[tag.length - 1].open = false; tag[tag.length - 1].also = t; return; } poly.push(p); tag.push({ open, tag: t }); };
  for (const e of R) e.pts.forEach((p, i) => push(p, e.open && i > 0 && i < e.pts.length - 1, e.tag));
  if (!single) for (const e of [...R].reverse()) [...e.pts].reverse().forEach((p, i) => push([-p[0], p[1]], e.open && i > 0 && i < e.pts.length - 1, e.tag));
  if (Math.hypot(poly[0][0] - poly[poly.length - 1][0], poly[0][1] - poly[poly.length - 1][1]) < 1e-6) { tag[0].also = tag[0].also || tag[tag.length - 1].tag; poly.pop(); tag.pop(); }
  // les points du milieu d'un bord ouvert (x = 0) restent ouverts
  if (!single) poly.forEach((p, i) => { if (Math.abs(p[0]) < 1e-6) tag[i].open = true; });
  const P = [...poly], xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]), row = h * .866;
  const far = (x, y) => { for (const q of poly) if ((q[0] - x) ** 2 + (q[1] - y) ** 2 < (h * .62) ** 2) return false; return true; };
  let r = 0; for (let y = Math.min(...ys); y < Math.max(...ys); y += row, r++) for (let x = -Math.ceil(Math.max(...xs) / h) * h + (r % 2 ? h / 2 : 0); x < Math.max(...xs); x += h) if (inside(poly, x, y) && far(x, y)) P.push([x, y]);
  const tris = delaunay(P).filter(([a, b, c]) => {
    if (!inside(poly, (P[a][0] + P[b][0] + P[c][0]) / 3, (P[a][1] + P[b][1] + P[c][1]) / 3)) return false;
    return Math.abs((P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0])) > .02;
  }).map(([a, b, c]) => ((P[b][0] - P[a][0]) * (P[c][1] - P[a][1]) - (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]) > 0 ? [a, b, c] : [a, c, b]));
  return { P, tris, nb: poly.length, tag, poly };
}

// ---------- gabarit du corps, par tranches de 2 cm ----------
export function profileOf(body, worn) {
  const n = Math.ceil(body.height / 2) + 2, mk = () => Array.from({ length: n }, () => ({ x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }));
  const torso = mk(), leg = mk(), used = new Set(); for (let i = 0; i < body.nTights; i++) used.add(body.index[i]);
  const add = (s, x, z) => { s.x0 = Math.min(s.x0, x); s.x1 = Math.max(s.x1, x); s.z0 = Math.min(s.z0, z); s.z1 = Math.max(s.z1, z); };
  for (const v of used) {
    const x = body.pos[v * 3], y = body.pos[v * 3 + 1], z = body.pos[v * 3 + 2], i = Math.round(y / 2);
    if (i < 0 || i >= n || body.arm[v] > 40) continue;
    for (const j of [i - 1, i, i + 1]) if (j >= 0 && j < n) { add(torso[j], x, z); if (x > 0) add(leg[j], x, z); }
  }
  if (worn) for (let v = 0; v < worn.length; v += 3) { const i = Math.round(worn[v + 1] / 2); for (const j of [i - 1, i, i + 1]) if (j >= 0 && j < n) add(torso[j], worn[v], worn[v + 2]); }
  const at = (T) => (y) => { let i = clamp(Math.round(y / 2), 0, n - 1); while (i > 0 && T[i].x1 < -1e8) i--; while (i < n - 1 && T[i].x1 < -1e8) i++; return T[i]; };
  return { torso: at(torso), leg: at(leg) };
}
// Axe et grosseur du bras gauche, relevés sur le corps tous les 3 cm
function armOf(body) {
  const K = body.marks, J = [K.armJoint, K.elbow, K.wrist].map((p) => [p.x, p.y, p.z]), used = new Set(); for (let i = 0; i < body.nTights; i++) used.add(body.index[i]);
  const sub = (a, b) => a.map((x, i) => x - b[i]), len = (a) => Math.hypot(...a), L1 = len(sub(J[1], J[0])), L2 = len(sub(J[2], J[1])), n = Math.floor((L1 + L2) / 3) + 1;
  const d1 = sub(J[1], J[0]).map((x) => x / L1), d2 = sub(J[2], J[1]).map((x) => x / L2), on = (s) => (s < L1 ? J[0].map((x, i) => x + d1[i] * s) : J[1].map((x, i) => x + d2[i] * (s - L1)));
  const V = [...used].filter((v) => body.arm[v] > 70 && body.pos[v * 3] > 0).map((v) => [body.pos[v * 3], body.pos[v * 3 + 1], body.pos[v * 3 + 2]]);
  const C = Array.from({ length: n }, (_, k) => {
    const s = k * 3, o = on(s), t = clamp((s - L1 + 7) / 14, 0, 1), d = d1.map((x, i) => lerp(x, d2[i], t)), l = len(d), D = d.map((x) => x / l);
    const near = V.filter((p) => Math.abs(sub(p, o).reduce((a, x, i) => a + x * D[i], 0)) < 2.4 && len(sub(p, o)) < 14);
    if (near.length < 6 || s < 7) return { p: o, d: D, r: body.measures.biceps / 6.283 + 1.4 };
    const lo = [0, 1, 2].map((i) => Math.min(...near.map((p) => p[i]))), hi = [0, 1, 2].map((i) => Math.max(...near.map((p) => p[i]))), c = lo.map((x, i) => (x + hi[i]) / 2);
    return { p: c, d: D, r: Math.max(...near.map((p) => { const q = sub(p, c), a = q.reduce((m, x, i) => m + x * D[i], 0); return Math.sqrt(Math.max(0, len(q) ** 2 - a * a)); })) + 1.3 };
  });
  // axe lissé : le tissu ne se croise pas dans le pli du coude
  for (let pass = 0; pass < 4; pass++) { const B = C.map((c) => ({ ...c })); for (let i = 1; i < n - 1; i++) { const mean = (k) => B[i][k].map((x, j) => (B[i - 1][k][j] + 2 * x + B[i + 1][k][j]) / 4); C[i] = { p: mean('p'), d: mean('d'), r: Math.max(B[i].r, (B[i - 1].r + 2 * B[i].r + B[i + 1].r) / 4) }; } }
  const at = (s) => { const k = clamp(s / 3, 0, n - 1.001), i = Math.floor(k), t = k - i, a = C[i], b = C[i + 1], over = Math.max(0, s - (n - 1) * 3); const m = (u, v) => u.map((x, j) => lerp(x, v[j], t)), d = m(a.d, b.d), p = m(a.p, b.p); return { p: { x: p[0] + d[0] * over, y: p[1] + d[1] * over, z: p[2] + d[2] * over }, d: { x: d[0], y: d[1], z: d[2] }, r: lerp(a.r, b.r, t) }; };
  return { at, length: L1 + L2 };
}

/** Hauteur de la ceinture d'un bas porté : l'entrejambe du vêtement touche presque celui du corps. */
export const beltHeight = (body, m) => Math.min(body.marks.waistY + 3, body.marks.crotch.y - 2.5 + (m.rise ?? 27) * .93);

/**
 * Vêtement cousu, posé autour du corps et prêt à tomber.
 * edges / bends : liens et leur longueur sur le patron ; from : pièce et points du patron de chaque triangle.
 */
export function sewGarment(shape, measures, body, { h = 2, worn } = {}) {
  const m = measures, prof = profileOf(body, worn), K = body.marks;
  const O = shape === 'top' ? [outlineTop(m, false), outlineTop(m, true)] : shape === 'skirt' ? [outlineSkirt(m)] : [outlineBottom(m)];
  const meshes = O.map((o) => meshPanel(o, h));
  // pièces cousues : devant (s = 1) et dos (s = -1) ; pour un pantalon, une pièce par jambe (fx = côté)
  const panels = shape === 'bottom' ? [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([s, fx]) => ({ ...meshes[0], s, fx })) : [1, -1].map((s, i) => ({ ...meshes[i % meshes.length], s, fx: 1 }));
  // numérotation : deux points cousus ensemble ne font qu'un
  const P2 = [], side = [], tag = [], fold = [], seen = new Map();
  panels.forEach((p) => { p.id = p.P.map((q, i) => {
    const t = i < p.nb ? p.tag[i] : null, is = (...k) => t && (k.includes(t.tag) || k.includes(t.also)), at = `${q[0].toFixed(3)},${q[1].toFixed(3)}`;
    const mid = is('centre'), key = !t || t.open ? null : mid && is('inner') ? 'fourche' : mid ? `m${p.s}|${at}` : `c${p.fx}|${at}`;
    if (key && seen.has(key)) return seen.get(key);
    const id = P2.length; P2.push([q[0], q[1]]); side.push(key && !mid ? 0 : p.s); tag.push(t); fold.push({ fx: p.fx, mid });
    if (key) seen.set(key, id);
    return id;
  }); });
  const N = P2.length, tris = [], from = [];
  panels.forEach((p, k) => p.tris.forEach((t) => { const q = p.s * p.fx < 0 ? [t[0], t[2], t[1]] : t; tris.push(q.map((i) => p.id[i])); from.push({ k, i: q }); }));
  // distance à la couture la plus proche : l'épaisseur du volume de départ
  const segs = O[0].half.filter((e) => !e.open && e.tag !== 'centre').flatMap((e) => e.pts.slice(1).map((b, i) => [e.pts[i], b])).flatMap(([a, b]) => [[a, b], [[-a[0], a[1]], [-b[0], b[1]]]]);
  const dSeam = ([x, y]) => { let best = 1e9; for (const [[ax, ay], [bx, by]] of segs) { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1); best = Math.min(best, Math.hypot(x - ax - dx * t, y - ay - dy * t)); } return best; };
  const bulge = (d, D) => Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, d / D)) ** 2)), sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const pos = new Float32Array(N * 3), M = 1.6;
  const belt = shape === 'top' ? 0 : shape === 'skirt' ? Math.min(K.waistY, K.crotch.y + 22) : beltHeight(body, m);
  if (shape === 'top') {
    const o = O[0], ridgeY = lerp(K.neck.y, K.shoulder.y, clamp((o.nw / 2 - K.neck.x) / (K.shoulder.x - K.neck.x), 0, 1)) + 1.2;
    const lx = o.pit[0] - o.sp[0], ly = o.pit[1] - o.sp[1], ll = Math.hypot(lx, ly), nx = -ly / ll, ny = lx / ll; // vers l'extérieur de l'emmanchure
    const c0 = [(o.sp[0] + o.pit[0]) / 2, (o.sp[1] + o.pit[1]) / 2], cuff = o.half.find((e) => e.tag === 'cuff').pts, c1 = [(cuff[0][0] + cuff[1][0]) / 2, (cuff[0][1] + cuff[1][1]) / 2];
    const dl = Math.hypot(c1[0] - c0[0], c1[1] - c0[1]) || 1, dx = (c1[0] - c0[0]) / dl, dy = (c1[1] - c0[1]) / dl;
    const { at: arm, length: armL } = armOf(body);
    // manche plus longue que le bras : elle est froncée dès le départ et s'arrête au poignet
    const off = 5 + Math.max(0, o.sp[0] - K.shoulder.x), gather = Math.min(1, (armL + 1.5 - off) / dl);
    // vêtement large : ses côtés partent entre le buste et le bras, jamais dans le bras
    const inner = (Y) => { for (let s = 9; s < 62; s += 1.5) { const a = arm(s); if (a.p.y <= Y) return a.p.x - a.r - .6; } return 1e3; };
    const halfAt = (y) => (y > o.pit[1] ? null : lerp(m.width, m.hem, (y - o.pit[1]) / (-m.length - o.pit[1])) / 2);
    P2.forEach((q, i) => {
      const sx = q[0] < 0 ? -1 : 1, x = Math.abs(q[0]), y = q[1], ds = dSeam(q), s = side[i];
      const Y = ridgeY + y, b = prof.torso(Math.min(Y, K.shoulder.y - 4)), hw = halfAt(y);
      let X = x; if (hw) { const need = Math.max(b.x1, -b.x0) + M; X = x * Math.min(Math.max(1, need / hw), Math.max(need, inner(Y)) / hw); }
      const zc = (b.z0 + b.z1) / 2, zt = lerp(zc, K.shoulder.z, sstep(-14, 0, y));
      let p = { x: X, y: Y, z: zt + s * ((b.z1 - b.z0) / 2 + M) * bulge(ds, 11) * (y > -4 ? .55 : 1) };
      const e = o.sleeved ? (x - o.sp[0]) * nx + (y - o.sp[1]) * ny : -1;
      if (e > -3) {
        const a = Math.max(0, (x - c0[0]) * dx + (y - c0[1]) * dy), bb = -(x - c0[0]) * dy + (y - c0[1]) * dx; // bb : du dessous (-) vers le dessus (+)
        const t = a / dl, hwS = lerp(ll / 2, Math.hypot(cuff[0][0] - cuff[1][0], cuff[0][1] - cuff[1][1]) / 2, t);
        const st = off + a * gather, { p: c, d, r } = arm(st);
        const ux = -d.y, uy = d.x, ul = Math.hypot(ux, uy); // en travers du bras, dans le plan de face
        const fx = uy / ul * d.z, fy = -(ux / ul) * d.z, fz = (ux / ul) * d.y - (uy / ul) * d.x, sg = fz < 0 ? -1 : 1;
        const u = clamp(bb / hwS, -1, 1), W = Math.max(hwS * .8, r * 1.12), dp = s * r * 1.12 * bulge(ds, hwS);
        const v = { x: c.x + (ux / ul) * u * W + sg * fx * dp, y: c.y + (uy / ul) * u * W + sg * fy * dp, z: c.z + sg * fz * dp }, w = sstep(-3, 7, e);
        p = { x: lerp(p.x, v.x, w), y: lerp(p.y, v.y, w), z: lerp(p.z, v.z, w) };
        // jamais dans le bras : on écarte le point de l'axe, dans son plan de coupe
        if (e > 0) {
          const q = [p.x - c.x, p.y - c.y, p.z - c.z], t2 = q[0] * d.x + q[1] * d.y + q[2] * d.z; q[0] -= d.x * t2; q[1] -= d.y * t2; q[2] -= d.z * t2;
          const l = Math.hypot(...q), R = r * 1.1 + Math.max(0, 9 - st) * .3; if (l < R && l > .01) { const k = R / l - 1; p.x += q[0] * k; p.y += q[1] * k; p.z += q[2] * k; }
        }
      }
      pos[i * 3] = p.x * sx; pos[i * 3 + 1] = p.y; pos[i * 3 + 2] = p.z;
    });
  } else {
    const R = shape === 'skirt' ? 1e9 : m.rise, H = O[0].half.find((e) => e.tag === 'side').pts;
    const outer = (y) => { let i = 1; while (i < H.length - 1 && H[i][1] > y) i++; const t = clamp((y - H[i - 1][1]) / (H[i][1] - H[i - 1][1] || 1), 0, 1); return lerp(H[i - 1][0], H[i][0], t); };
    const I = shape === 'skirt' ? null : O[0].half.find((e) => e.tag === 'inner').pts.slice().reverse();
    const innerX = (y) => { let i = 1; while (i < I.length - 1 && I[i][1] > y) i++; const t = clamp((y - I[i - 1][1]) / (I[i][1] - I[i - 1][1] || 1), 0, 1); return lerp(I[i - 1][0], I[i][0], t); };
    P2.forEach((q, i) => {
      const { fx, mid } = fold[i], sx = shape === 'skirt' ? (q[0] < 0 ? -1 : 1) : fx, x = shape === 'skirt' ? Math.abs(q[0]) : q[0], y = q[1], Y = belt + y, ds = dSeam(q), s = side[i], b = prof.torso(Y), hw = outer(y);
      const need = Math.max(b.x1, -b.x0) + M, k = Math.max(1, need / hw);
      let p = { x: Math.max(0, x) * k, y: Y, z: (b.z0 + b.z1) / 2 + s * ((b.z1 - b.z0) / 2 + M) * bulge(ds, hw * .75) };
      if (y < -R + 4) {
        const l = prof.leg(Math.max(Y, 6)), c = (l.x0 + l.x1) / 2, a = innerX(y), cm = (a + hw) / 2, hh = Math.max(1, (hw - a) / 2), rr = (l.x1 - l.x0) / 2 + M;
        const v = { x: Math.max(.3, c + ((x - cm) / hh) * Math.max(hh * .92, rr)), y: Y, z: (l.z0 + l.z1) / 2 + s * ((l.z1 - l.z0) / 2 + M) * bulge(ds, hh) }, w = sstep(-R + 4, -R - 9, y);
        p = { x: lerp(p.x, v.x, w), y: Y, z: lerp(p.z, v.z, w) };
      }
      if (mid) p.x = 0;
      pos[i * 3] = p.x * sx; pos[i * 3 + 1] = Math.max(1, p.y); pos[i * 3 + 2] = p.z;
    });
  }
  // liens : arêtes (longueur du patron) et plis (sommets opposés de deux triangles voisins)
  const eMap = new Map();
  tris.forEach((t, n) => { const { k, i: q } = from[n], P = panels[k].P; for (let i = 0; i < 3; i++) { const a = t[i], b = t[(i + 1) % 3], A = P[q[i]], B = P[q[(i + 1) % 3]], key = a < b ? a * 1e5 + b : b * 1e5 + a, o = { v: t[(i + 2) % 3], P: P[q[(i + 2) % 3]], k }; if (eMap.has(key)) eMap.get(key).o.push(o); else eMap.set(key, { a, b, l: Math.hypot(A[0] - B[0], A[1] - B[1]), o: [o] }); } });
  const edges = [], bends = [];
  for (const { a, b, l, o } of eMap.values()) { edges.push([a, b, l]); if (o.length === 2 && o[0].k === o[1].k) bends.push([o[0].v, o[1].v, Math.hypot(o[0].P[0] - o[1].P[0], o[0].P[1] - o[1].P[1])]); }
  const pins = shape === 'top' ? [] : tag.flatMap((t, i) => (t && (t.tag === 'waist' || t.also === 'waist') && Math.abs(P2[i][1]) < .01 ? [i] : []));
  return { shape, pos, tris, from, panels, side, edges, bends, pins, belt, outline: O };
}
