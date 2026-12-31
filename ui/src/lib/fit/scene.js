// Scène 3D de « Ma coupe » : le mannequin aux mensurations, les vêtements qui tombent dessus, la rotation au doigt.
import * as THREE from '@legacy/vendor/three.module.js';
import { OrbitControls } from '@legacy/vendor/OrbitControls.js';
import { buildBody } from './body.js';
import { fabricOf, fillMeasures, sewGarment, shapeOf } from './garment.js';
import { Cloth, bodyCollider, normalsOf } from './cloth.js';
import { panelTexture } from './fabric.js';


// Rentre légèrement ce qui est caché sous un vêtement : rien ne perce à travers le tissu
function tuckUnder(pos, nor, cover, n, depth, only) {
  const C = 3, H = new Map(), key = (x, y, z) => (Math.floor(x / C) + 100) * 1e6 + (Math.floor(y / C) + 100) * 1e3 + Math.floor(z / C) + 100;
  for (const p of cover) for (let i = 0; i < p.length; i += 3) { const k = key(p[i], p[i + 1], p[i + 2]); H.has(k) ? H.get(k).push(p[i], p[i + 1], p[i + 2]) : H.set(k, [p[i], p[i + 1], p[i + 2]]); }
  const out = Float32Array.from(pos);
  for (let v = 0; v < n; v++) {
    if (only && !only[v]) continue;
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]; let hit = false;
    for (let a = -1; a < 2 && !hit; a++) for (let b = -1; b < 2 && !hit; b++) for (let c = -1; c < 2 && !hit; c++) { const L = H.get(key(x + a * C, y + b * C, z + c * C)); if (L) for (let i = 0; i < L.length; i += 3) if ((L[i] - x) ** 2 + (L[i + 1] - y) ** 2 + (L[i + 2] - z) ** 2 < 6.5) { hit = true; break; } }
    if (hit) for (let c = 0; c < 3; c++) out[v * 3 + c] -= nor[v * 3 + c] * depth;
  }
  return out;
}

export async function createFitScene(host, { reduced = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  host.append(renderer.domElement);
  Object.assign(renderer.domElement.style, { display: 'block', width: '100%', height: '100%' });
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(22, 3 / 4, 10, 2000);
  scene.add(new THREE.HemisphereLight('#ffffff', '#b9b4ab', 1.5));
  const key = new THREE.DirectionalLight('#fff8ef', 2.3); key.position.set(95, 390, 190); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 5; key.shadow.bias = -.0012; key.shadow.normalBias = 1.2;
  Object.assign(key.shadow.camera, { left: -110, right: 110, top: 130, bottom: -120, near: 60, far: 700 }); key.target.position.set(0, 90, 0);
  const rim = new THREE.DirectionalLight('#eaf0ff', .9); rim.position.set(-180, 160, -200);
  scene.add(key, key.target, rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(150, 48), new THREE.ShadowMaterial({ opacity: .16 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const ctl = new OrbitControls(cam, renderer.domElement);
  Object.assign(ctl, { enablePan: false, enableDamping: !reduced, dampingFactor: .1, minPolarAngle: .7, maxPolarAngle: 1.62, rotateSpeed: .8 });
  renderer.domElement.style.touchAction = 'pan-y'; // sur téléphone, le glissé vertical fait défiler la page
  ctl.enableZoom = false;

  let body = null, bodyMesh = null, collider = null, wear = {}, job = 0, raf = 0, dead = false;
  let dirty = true;
  const invalidate = () => { dirty = true; if (!raf && !dead) raf = requestAnimationFrame(tick); };
  function tick() { raf = 0; const moving = ctl.update(); if (dirty || moving) { dirty = false; renderer.render(scene, cam); } if (moving) raf = requestAnimationFrame(tick); }
  ctl.addEventListener('change', invalidate);
  let zoom = 1;
  const frame = () => {
    const h = body?.height || 178, dir = cam.position.clone().sub(ctl.target); if (dir.lengthSq() < 1) dir.set(.32, .06, 1);
    const span = h * 1.12 / zoom, y = zoom > 1 ? h * .64 : h * .5, d = Math.max(span / (2 * Math.tan(cam.fov * Math.PI / 360)), (125 / zoom) / (2 * Math.tan(cam.fov * Math.PI / 360) * cam.aspect));
    ctl.target.set(0, y, 0); cam.position.copy(ctl.target).add(dir.setLength(d)); ctl.minDistance = ctl.maxDistance = d; ctl.update(); invalidate();
  };
  const ro = new ResizeObserver(() => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); frame(); });
  ro.observe(host);

  const free = (o) => { if (!o) return; scene.remove(o); o.traverse?.((m) => { m.geometry?.dispose(); [m.material].flat().forEach((x) => { x?.map?.dispose(); x?.dispose(); }); }); };
  const skin = () => new THREE.MeshStandardMaterial({ color: document.documentElement.classList.contains('dark') ? '#a9a39b' : '#cfc9c1', roughness: .82 });

  function drawBody(cover = []) {
    const nor = normalsOf(body.pos, body.index), tights = body.isTights ||= (() => { const u = new Uint8Array(body.pos.length / 3); for (let i = 0; i < body.nTights; i++) u[body.index[i]] = 1; return u; })();
    const pos = tuckUnder(body.pos, nor, cover, tights.length, .7, tights);
    // haut de la combinaison : fondu dans le cou, pour ne pas laisser de bord visible
    const y0 = body.marks.neck.y; for (let v = 0; v < tights.length; v++) { const k = tights[v] && !body.arm[v] ? Math.min(1, (body.pos[v * 3 + 1] - y0) / 5) : 0; if (k > 0) for (let c = 0; c < 3; c++) pos[v * 3 + c] -= nor[v * 3 + c] * 1.1 * k; }
    if (!bodyMesh) { const g = new THREE.BufferGeometry(); g.setIndex(new THREE.BufferAttribute(body.index, 1)); bodyMesh = new THREE.Mesh(g, skin()); bodyMesh.castShadow = bodyMesh.receiveShadow = true; scene.add(bodyMesh); }
    bodyMesh.geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3)); bodyMesh.geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); bodyMesh.geometry.computeBoundingSphere();
  }

  function dress(g, it, hex, m) {
    const group = new THREE.Group(), flat = Uint32Array.from(g.tris.flat()), parts = [], tex = new Map();
    g.panels.forEach((p, k) => {
      const tk = `${p.s}${p.fx}`; if (!tex.has(tk)) tex.set(tk, panelTexture(g, k, it, hex, m)); const { tex: map, uv } = tex.get(tk);
      const geo = new THREE.BufferGeometry(), idx = [], n = p.P.length; g.from.forEach((f) => { if (f.k === k) idx.push(...f.i); });
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(Float32Array.from(p.P.flatMap(uv)), 2)); geo.setIndex(idx);
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map, roughness: .92, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide })); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
      group.add(mesh); parts.push({ geo, id: p.id });
    });
    const update = (pos = g.pos) => {
      const nor = normalsOf(pos, flat);
      for (const { geo, id } of parts) { const P = geo.attributes.position, N = geo.attributes.normal; id.forEach((v, i) => { for (let c = 0; c < 3; c++) { P.array[i * 3 + c] = pos[v * 3 + c]; N.array[i * 3 + c] = nor[v * 3 + c]; } }); P.needsUpdate = N.needsUpdate = true; }
      return nor;
    };
    return { group, update, flat };
  }

  const pause = () => new Promise((r) => { let ok = false; const go = () => { if (!ok) { ok = true; r(); } }; requestAnimationFrame(go); setTimeout(go, 60); });
  // Une pièce : couture, chute animée, puis elle devient un obstacle pour la suivante
  async function drop(slot, spec, base, worn, id) {
    const shape = shapeOf(spec.it, slot), m = fillMeasures(shape, spec.measures, spec.it), g = sewGarment(shape, m, body, { worn });
    const cl = new Cloth(g, base, fabricOf(spec.it)), d = dress(g, spec.it, spec.color, m);
    await pause(); if (id !== job) return null;
    for (let i = 0; i < 45; i++) cl.step();
    free(wear[slot]?.group); scene.add(d.group); wear[slot] = { ...d, g, m, sig: spec.sig, color: spec.color };
    while (!cl.done) {
      const t0 = performance.now(), budget = reduced ? 40 : 11; do cl.step(); while (!cl.done && performance.now() - t0 < budget && (reduced || cl.steps % 12));
      if (!reduced) { d.update(); invalidate(); }
      await pause(); if (id !== job) return null;
    }
    if (g.pos.some((v) => !Number.isFinite(v))) { free(d.group); delete wear[slot]; return null; }
    d.nor = d.update(); wear[slot].nor = d.nor; invalidate();
    return wear[slot];
  }

  // Même vêtement, autre couleur : on le reteint sans refaire tomber le tissu
  function recolor(slot, spec) {
    const w = wear[slot]; if (!w || w.color === spec.color) return;
    const d = dress(w.g, spec.it, spec.color, w.m); free(w.group); scene.add(d.group); d.update(); Object.assign(w, d, { color: spec.color });
  }

  return {
    get marks() { return body?.marks; }, get body() { return body; },
    async setBody(b) {
      const id = ++job, next = await buildBody(b); if (id !== job || dead) return null;
      body = next; for (const k of Object.keys(wear)) { free(wear[k].group); } wear = {}; collider = null; drawBody(); frame(); return body;
    },
    /** specs = { bottom, top } ; chacun : { it, measures, color, sig } ou null. Ne recalcule que ce qui a changé. */
    async setOutfit(specs) {
      if (!body) return false;
      const id = ++job;
      for (const k of ['bottom', 'top']) if (!specs[k] && wear[k]) { free(wear[k].group); delete wear[k]; }
      collider ||= bodyCollider(body);
      const same = specs.bottom ? wear.bottom?.sig === specs.bottom.sig && wear.bottom.nor : true;
      if (!same) { drawBody(); if (wear.top) { free(wear.top.group); delete wear.top; } if (!(await drop('bottom', specs.bottom, collider, null, id))) return false; }
      else if (specs.bottom) recolor('bottom', specs.bottom);
      const under = wear.bottom, tsig = specs.top && `${specs.top.sig}|${specs.bottom?.sig || ''}`;
      if (specs.top && !(wear.top?.sig === tsig && wear.top.nor)) {
        const col = under ? collider.clone() : collider; if (under) { under.update(); col.add(under.g.pos, under.flat, under.nor, .2); }
        if (!(await drop('top', { ...specs.top, sig: tsig }, col, under?.g.pos, id))) return false;
      } else if (specs.top) recolor('top', specs.top);
      const all = Object.values(wear).map((w) => w.g.pos);
      drawBody(all);
      if (under) under.update(wear.top ? tuckUnder(under.g.pos, under.nor, [wear.top.g.pos], under.g.pos.length / 3, .9) : under.g.pos);
      invalidate();
      return true;
    },
    turn(a) { cam.position.sub(ctl.target).applyAxisAngle(new THREE.Vector3(0, 1, 0), a).add(ctl.target); ctl.update(); invalidate(); },
    face(back) { const d = cam.position.distanceTo(ctl.target); cam.position.set(0, d * .06, back ? -d : d).add(ctl.target); ctl.update(); frame(); },
    zoom(z) { zoom = z; frame(); },
    dispose() { dead = true; job++; cancelAnimationFrame(raf); ro.disconnect(); ctl.dispose(); Object.values(wear).forEach((w) => free(w.group)); free(bodyMesh); renderer.dispose(); renderer.domElement.remove(); },
  };
}
