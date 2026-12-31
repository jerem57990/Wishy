// Petite simulation de tissu : des points reliés par les longueurs du patron, la gravité, et le corps qui les retient.
// Méthode « position based dynamics » à petits pas. Unité : le centimètre.

/** Champ de distance au corps (et aux vêtements déjà portés) : rapide à interroger pour chaque point du tissu. */
export class Collider {
  constructor(box, cell = 2) {
    this.c = cell; this.o = [box[0], box[1], box[2]]; this.n = [0, 1, 2].map((i) => Math.ceil((box[i + 3] - box[i]) / cell) + 1);
    const N = this.n[0] * this.n[1] * this.n[2]; this.d = new Float32Array(N).fill(1e3); this.e = new Float32Array(N).fill(1e3);
  }
  /** Ajoute une surface fermée : positions, triangles, normales, et une épaisseur. */
  add(pos, index, nor, thick = 0, count = index.length) {
    const { c, o, n, d, e } = this, R = 4, B = [[1, 0, 0], [.5, .5, 0], [0, .5, .5], [.5, 0, .5], [.34, .33, .33]];
    for (let t = 0; t < count; t += 3) {
      const a = index[t] * 3, b = index[t + 1] * 3, g = index[t + 2] * 3;
      for (const [u, v, w] of B) {
        const x = pos[a] * u + pos[b] * v + pos[g] * w, y = pos[a + 1] * u + pos[b + 1] * v + pos[g + 1] * w, z = pos[a + 2] * u + pos[b + 2] * v + pos[g + 2] * w;
        let nx = nor[a] * u + nor[b] * v + nor[g] * w, ny = nor[a + 1] * u + nor[b + 1] * v + nor[g + 1] * w, nz = nor[a + 2] * u + nor[b + 2] * v + nor[g + 2] * w; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        const ci = Math.round((x - o[0]) / c), cj = Math.round((y - o[1]) / c), ck = Math.round((z - o[2]) / c);
        for (let j = Math.max(0, cj - R); j <= Math.min(n[1] - 1, cj + R); j++) for (let k = Math.max(0, ck - R); k <= Math.min(n[2] - 1, ck + R); k++) for (let i = Math.max(0, ci - R); i <= Math.min(n[0] - 1, ci + R); i++) {
          const dx = o[0] + i * c - x, dy = o[1] + j * c - y, dz = o[2] + k * c - z, q = dx * dx + dy * dy + dz * dz, id = (j * n[2] + k) * n[0] + i;
          if (q < e[id]) { e[id] = q; const h = dx * nx + dy * ny + dz * nz, r = Math.sqrt(q); d[id] = (r < 2.4 ? h : h < 0 ? -r : r) - thick; }
        }
      }
    }
  }
  clone() { const k = Object.create(Collider.prototype); return Object.assign(k, this, { d: this.d.slice(), e: this.e.slice() }); }
  /** Ajoute une gélule qui s'évase de ra à rb (la main, simplifiée : elle arrête les manches trop longues). */
  capsule(a, b, ra, rb) {
    const r = Math.max(ra, rb);
    const { c, o, n, d } = this, ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
    const lo = [0, 1, 2].map((i) => Math.max(0, Math.floor((Math.min(a[i], b[i]) - r - 6 - o[i]) / c))), hi = [0, 1, 2].map((i) => Math.min(n[i] - 1, Math.ceil((Math.max(a[i], b[i]) + r + 6 - o[i]) / c)));
    for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) for (let i = lo[0]; i <= hi[0]; i++) {
      const x = o[0] + i * c - a[0], y = o[1] + j * c - a[1], z = o[2] + k * c - a[2], t = Math.max(0, Math.min(1, (x * ab[0] + y * ab[1] + z * ab[2]) / L)), id = (j * n[2] + k) * n[0] + i;
      d[id] = Math.min(d[id], Math.hypot(x - ab[0] * t, y - ab[1] * t, z - ab[2] * t) - ra - (rb - ra) * t);
    }
  }
  /** Distance signée et direction de sortie. */
  at(x, y, z, g) {
    const { c, o, n, d } = this, fx = (x - o[0]) / c, fy = (y - o[1]) / c, fz = (z - o[2]) / c, i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz);
    if (i < 0 || j < 0 || k < 0 || i >= n[0] - 1 || j >= n[1] - 1 || k >= n[2] - 1) return 1e3;
    const u = fx - i, v = fy - j, w = fz - k, p = (j * n[2] + k) * n[0] + i, dk = n[0], dj = n[2] * n[0];
    const a = d[p], b = d[p + 1], e = d[p + dk], f = d[p + dk + 1], q = d[p + dj], r = d[p + dj + 1], s = d[p + dj + dk], t = d[p + dj + dk + 1];
    const x00 = a + (b - a) * u, x01 = e + (f - e) * u, x10 = q + (r - q) * u, x11 = s + (t - s) * u, y0 = x00 + (x10 - x00) * v, y1 = x01 + (x11 - x01) * v, D = y0 + (y1 - y0) * w;
    if (D < 1) {
      g[1] = (x10 - x00) * (1 - w) + (x11 - x01) * w; g[2] = y1 - y0;
      g[0] = ((b - a) * (1 - w) + (f - e) * w) * (1 - v) + ((r - q) * (1 - w) + (t - s) * w) * v;
      const l = Math.hypot(g[0], g[1], g[2]) || 1; g[0] /= l; g[1] /= l; g[2] /= l;
    }
    return D;
  }
}

export const FABRICS = {
  jersey: { bend: .05, thick: .45, friction: .35 }, woven: { bend: .13, thick: .5, friction: .3 }, knit: { bend: .14, thick: .8, friction: .45 },
  fleece: { bend: .22, thick: .85, friction: .45 }, denim: { bend: .34, thick: .6, friction: .4 }, thick: { bend: .4, thick: 1.1, friction: .4 },
};

export class Cloth {
  constructor(g, col, fabric) {
    this.g = g; this.col = col; this.f = FABRICS[fabric] || FABRICS.jersey;
    this.p = g.pos; this.q = Float32Array.from(g.pos); this.n = g.pos.length / 3;
    const mix = (L) => { const o = L.map((x, i) => [(i * 7919) % L.length, x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); return { i: Uint32Array.from(o.flatMap((x) => [x[0] * 3, x[1] * 3])), l: Float32Array.from(o.map((x) => x[2])) }; };
    this.E = mix(g.edges); this.B = mix(g.bends); this.steps = 0; this.move = 1e9;
  }
  link({ i, l }, k, onlyPull) {
    const p = this.p;
    for (let e = 0, m = l.length; e < m; e++) {
      const a = i[e * 2], b = i[e * 2 + 1], x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6;
      const c = d - l[e]; if (onlyPull && c < 0 && c > -l[e] * onlyPull) continue;
      const s = (c / d) * .5 * k;
      p[a] += x * s; p[a + 1] += y * s; p[a + 2] += z * s; p[b] -= x * s; p[b + 1] -= y * s; p[b + 2] -= z * s;
    }
  }
  /** Avance d'un petit pas (1/240 s). */
  step() {
    const { p, q, n, f, col, g } = this, dt = 1 / 240, G = -981 * dt * dt, damp = this.steps < 90 ? .93 : this.steps < 380 ? .985 : .95, G3 = [0, 0, 0];
    const vmax = .7;
    for (let i = 0; i < n * 3; i++) { let v = (p[i] - q[i]) * damp; v = v > vmax ? vmax : v < -vmax ? -vmax : v; q[i] = p[i]; p[i] += v; if (i % 3 === 1) p[i] += G; }
    this.link(this.E, 1, .015); this.link(this.B, f.bend); this.link(this.E, 1, .03);
    for (const i of g.pins) { const y = i * 3 + 1; p[y] += (g.belt - p[y]) * .5; }
    // jamais plus d'un demi-bras d'un coup : un tissu serré ne traverse pas le corps
    const MAX = 1;
    for (let i = 0; i < n * 3; i += 3) { const x = p[i] - q[i], y = p[i + 1] - q[i + 1], z = p[i + 2] - q[i + 2], l = Math.sqrt(x * x + y * y + z * z); if (l > MAX) { const k = MAX / l; p[i] = q[i] + x * k; p[i + 1] = q[i + 1] + y * k; p[i + 2] = q[i + 2] + z * k; } }
    let mv = 0;
    for (let i = 0; i < n * 3; i += 3) {
      const d = col.at(p[i], p[i + 1], p[i + 2], G3);
      if (d < f.thick) {
        const h = Math.min(1.2, f.thick - d), mu = f.friction; p[i] += G3[0] * h; p[i + 1] += G3[1] * h; p[i + 2] += G3[2] * h;
        const vx = p[i] - q[i], vy = p[i + 1] - q[i + 1], vz = p[i + 2] - q[i + 2], vn = vx * G3[0] + vy * G3[1] + vz * G3[2];
        p[i] -= (vx - vn * G3[0]) * mu; p[i + 1] -= (vy - vn * G3[1]) * mu; p[i + 2] -= (vz - vn * G3[2]) * mu;
      }
      if (p[i + 1] < .4) p[i + 1] = .4;
      mv += Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]);
    }
    this.move = mv / n; this.steps++;
  }
  get done() { return this.steps > 900 || (this.steps > 320 && this.move < .012); }
}

export function normalsOf(pos, index, out = new Float32Array(pos.length)) {
  out.fill(0);
  for (let t = 0; t < index.length; t += 3) {
    const a = index[t] * 3, b = index[t + 1] * 3, c = index[t + 2] * 3, ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const k of [a, b, c]) { out[k] += x; out[k + 1] += y; out[k + 2] += z; }
  }
  for (let i = 0; i < out.length; i += 3) { const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1; out[i] /= l; out[i + 1] /= l; out[i + 2] /= l; }
  return out;
}

/** Collisions du corps : tout sauf la tête, plus une main simplifiée au bout de chaque bras. */
export function bodyCollider(body) {
  const w = body.marks.wrist, e = body.marks.elbow, X = Math.max(w.x, e.x) + 26;
  const col = new Collider([-X, -3, -48, X, body.marks.neck.y + 12, 56]);
  col.add(body.pos, body.index, normalsOf(body.pos, body.index), 0, body.nTights);
  const l = Math.hypot(w.x - e.x, w.y - e.y, w.z - e.z), t = 11 / l, end = [w.x + (w.x - e.x) * t, w.y + (w.y - e.y) * t, w.z + (w.z - e.z) * t];
  for (const s of [1, -1]) col.capsule([w.x * s, w.y, w.z], [end[0] * s, end[1], end[2]], 2.9, 6);
  return col;
}
