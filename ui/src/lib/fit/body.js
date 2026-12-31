// Corps aux mensurations de la personne : on déforme le mannequin de body-data.js jusqu'à ce que ses tours
// et ses longueurs, mesurés comme avec un mètre ruban, tombent sur les valeurs saisies. Tout est en centimètres.

// min / max : bornes acceptées à la saisie. Les mesures vides sont déduites de la silhouette.
export const BODY_FIELDS = [
  { key: 'height', label: 'Taille (hauteur)', min: 140, max: 215, need: true, hint: 'Sans chaussures.' },
  { key: 'chest', label: 'Tour de poitrine', min: 65, max: 150, need: true, hint: 'À l’endroit le plus fort, mètre à l’horizontale.' },
  { key: 'waist', label: 'Tour de taille', min: 50, max: 150, need: true, hint: 'Au creux de la taille, au-dessus du nombril.' },
  { key: 'hips', label: 'Tour de hanches', min: 65, max: 155, need: true, hint: 'À l’endroit le plus fort des fesses.' },
  { key: 'shoulders', label: 'Largeur d’épaules', min: 30, max: 60, hint: 'Dans le dos, d’un os d’épaule à l’autre.' },
  { key: 'arm', label: 'Longueur de bras', min: 45, max: 80, hint: 'De l’os de l’épaule au poignet.' },
  { key: 'inseam', label: 'Entrejambe', min: 60, max: 105, hint: 'De l’entrejambe au sol, pieds nus.' },
  { key: 'thigh', label: 'Tour de cuisse', min: 38, max: 90, hint: 'Juste sous l’entrejambe.' },
  { key: 'biceps', label: 'Tour de bras', min: 20, max: 55, hint: 'Au milieu du haut du bras.' },
];
export const bodyReady = (b) => !!b && BODY_FIELDS.every((f) => !f.need || (b[f.key] >= f.min && b[f.key] <= f.max));
export const cleanBody = (b) => {
  const out = { sex: b?.sex === 'female' ? 'female' : 'male' };
  for (const f of BODY_FIELDS) { const v = parseFloat(String(b?.[f.key] ?? '').replace(',', '.')); if (v >= f.min && v <= f.max) out[f.key] = v; }
  return out;
};

const MORPHS = ['chest', 'waist', 'hips', 'shoulders', 'biceps', 'thigh', 'legUp', 'legLow', 'armUp', 'armLow'];
let model = null;
export async function loadBodyModel() {
  if (model) return model;
  const { head, blob } = await import('./body-data.js');
  const bin = Uint8Array.from(atob(blob), (c) => c.charCodeAt(0)).buffer;
  const T = { i16: Int16Array, u16: Uint16Array, i8: Int8Array, u8: Uint8Array };
  const part = (k) => { const p = head.parts[k]; return new T[p.t](bin, p.o, p.l); };
  const full = (k) => { // déplacement de chaque sommet, en décimètres
    const p = head.parts[k], src = part(k), out = new Float32Array(head.n * 3);
    if (head.parts[k + ':i']) part(k + ':i').forEach((v, i) => { for (let c = 0; c < 3; c++) out[v * 3 + c] = src[i * 3 + c] * p.s; });
    else for (let i = 0; i < out.length; i++) out[i] = src[i] * p.s;
    return out;
  };
  const shapes = {};
  for (const k of ['male', 'female', 'male.min', 'male.max', 'female.min', 'female.max', ...MORPHS]) shapes[k] = full(k);
  model = { n: head.n, nTights: head.nTights, index: part('index'), arm: part('arm'), marks: head.marks, joints: head.joints, shapes };
  return model;
}

// Longueur de l'enveloppe convexe : ce que lit un mètre ruban tendu
function tape(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  const hull = [...half(pts), ...half([...pts].reverse())];
  let L = 0;
  hull.forEach((p, i) => { const q = hull[(i + 1) % hull.length]; L += Math.hypot(p[0] - q[0], p[1] - q[1]); });
  return L;
}

// mélange linéaire : poids de chaque forme pour un jeu de réglages u (u[0] = corpulence, puis MORPHS)
const mixOf = (sex, u) => [[sex, 1], u[0] >= 0 ? [`${sex}.max`, u[0]] : [`${sex}.min`, -u[0]], ...MORPHS.map((k, i) => [k, u[i + 1]])].filter(([, w]) => w);

function measureWith(M, sex, u, height) {
  const mix = mixOf(sex, u), { rings, points, axis } = M.marks[sex];
  const at = (v) => { let x = 0, y = 0, z = 0; for (const [k, w] of mix) { const s = M.shapes[k]; x += s[v * 3] * w; y += s[v * 3 + 1] * w; z += s[v * 3 + 2] * w; } return [x, y, z]; };
  const joint = (n) => { const o = [0, 0, 0]; for (const [k, w] of mix) for (let c = 0; c < 3; c++) o[c] += M.joints[k][n][c] * w; return o; };
  const cross = (r) => r.map(([a, b, t]) => { const p = at(a), q = at(b); return p.map((x, c) => x * (1 - t) + q[c] * t); });
  const floor = at(points.floor)[1], k = height / (at(points.top)[1] - floor);
  const flat = (r) => tape(cross(r).map((p) => [p[0], p[2]])) * k;
  const acr = at(points.acromion), el = joint('l-elbow'), wr = joint('l-hand');
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const [ax, ay] = axis;
  return {
    k, floor,
    chest: flat(rings.chest), waist: flat(rings.waist), hips: flat(rings.hips), thigh: flat(rings.thigh),
    biceps: tape(cross(rings.biceps).map((p) => [p[0] * ay - p[1] * ax, p[2]])) * k,
    shoulders: 2 * acr[0] * k, arm: (d(acr, el) + d(el, wr)) * k,
    inseam: (at(points.crotch)[1] - floor) * k,
    at, joint,
  };
}

// Petit moindres carrés amorti (Gauss-Newton) : 11 réglages, 9 mesures au plus
function solve(M, sex, want, soft, height) {
  const keys = Object.keys({ ...soft, ...want }), wt = (k) => (k in want ? 1 : .15), n = MORPHS.length + 1, u = new Array(n).fill(0);
  const lam = [.02, ...MORPHS.map(() => .12)];
  for (let it = 0; it < 24; it++) {
    const f0 = measureWith(M, sex, u, height);
    const J = keys.map(() => new Array(n)), r = keys.map((k) => ((k in want ? want : soft)[k] - f0[k]) * wt(k));
    for (let j = 0; j < n; j++) { const v = [...u]; v[j] += .02; const f = measureWith(M, sex, v, height); keys.forEach((k, i) => { J[i][j] = (f[k] - f0[k]) / .02 * wt(k); }); }
    const A = Array.from({ length: n }, (_, a) => Array.from({ length: n + 1 }, (_, b) => (b === n ? keys.reduce((s, _, i) => s + J[i][a] * r[i], 0) - lam[a] * u[a] : keys.reduce((s, _, i) => s + J[i][a] * J[i][b], 0) + (a === b ? lam[a] + 1e-6 : 0))));
    for (let c = 0; c < n; c++) {
      let p = c; for (let i = c + 1; i < n; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i;
      [A[c], A[p]] = [A[p], A[c]];
      for (let i = 0; i < n; i++) if (i !== c) { const q = A[i][c] / A[c][c]; for (let j = c; j <= n; j++) A[i][j] -= q * A[c][j]; }
    }
    let big = 0;
    for (let j = 0; j < n; j++) { const step = Math.max(-.6, Math.min(.6, A[j][n] / A[j][j])); u[j] = Math.max(j ? -3 : -1.4, Math.min(j ? 3 : 2.6, u[j] + step)); big = Math.max(big, Math.abs(step)); }
    if (big < .002) break;
  }
  return u;
}

/** Corps prêt à afficher : positions en cm, pieds au sol (y = 0), plus les repères utiles aux vêtements. */
export async function buildBody(input) {
  const M = await loadBodyModel(), b = cleanBody(input), sex = b.sex, height = b.height || 175;
  const want = Object.fromEntries(['chest', 'waist', 'hips', 'shoulders', 'arm', 'inseam', 'thigh', 'biceps'].filter((k) => b[k]).map((k) => [k, b[k]]));
  // longueurs non saisies : proportions moyennes, que les autres mesures peuvent faire bouger
  const soft = sex === 'female' ? { inseam: height * .452, shoulders: height * .218, arm: height * .325 } : { inseam: height * .456, shoulders: height * .232, arm: height * .335 };
  const u = solve(M, sex, want, soft, height), m = measureWith(M, sex, u, height);
  const pos = new Float32Array(M.n * 3);
  for (const [k, w] of mixOf(sex, u)) { const s = M.shapes[k]; for (let i = 0; i < pos.length; i++) pos[i] += s[i] * w; }
  // recentre sur l'axe du corps, pieds au sol
  const cz = (m.joint('l-shoulder')[2] + m.joint('l-upper-leg')[2]) / 2;
  for (let i = 0; i < pos.length; i += 3) { pos[i] *= m.k; pos[i + 1] = (pos[i + 1] - m.floor) * m.k; pos[i + 2] = (pos[i + 2] - cz) * m.k; }
  const P = ([x, y, z]) => ({ x: x * m.k, y: (y - m.floor) * m.k, z: (z - cz) * m.k });
  const { points, rings } = M.marks[sex];
  const level = (r) => r.reduce((s, [a, c, t]) => s + m.at(a)[1] * (1 - t) + m.at(c)[1] * t, 0) / r.length;
  const y = (v) => (v - m.floor) * m.k;
  return {
    pos, index: M.index, nTights: M.nTights, arm: M.arm, sex, height,
    measures: Object.fromEntries(['chest', 'waist', 'hips', 'shoulders', 'arm', 'inseam', 'thigh', 'biceps'].map((k) => [k, m[k]])),
    marks: {
      shoulder: P(m.at(points.acromion)), neck: P(m.at(points.neck)), crotch: P(m.at(points.crotch)),
      elbow: P(m.joint('l-elbow')), wrist: P(m.joint('l-hand')), hip: P(m.joint('l-upper-leg')), knee: P(m.joint('l-knee')), ankle: P(m.joint('l-ankle')), armJoint: P(m.joint('l-shoulder')),
      chestY: y(level(rings.chest)), waistY: y(level(rings.waist)), hipsY: y(level(rings.hips)),
    },
  };
}

/** Tour du corps à une hauteur donnée, sans les bras, comme avec un mètre ruban. */
export function girthAt(body, y) {
  const { pos, index, nTights, arm } = body, pts = [];
  for (let t = 0; t < nTights; t += 3) {
    if (arm[index[t]] > 40) continue;
    for (let i = 0; i < 3; i++) {
      const a = index[t + i] * 3, b = index[t + (i + 1) % 3] * 3, u = pos[a + 1] - y, v = pos[b + 1] - y;
      if (u * v < 0) { const k = u / (u - v); pts.push([pos[a] + (pos[b] - pos[a]) * k, pos[a + 2] + (pos[b + 2] - pos[a + 2]) * k]); }
    }
  }
  return pts.length > 2 ? tape(pts) : 0;
}
