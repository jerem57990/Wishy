// Ce que donnent les mesures d'un vêtement sur ce corps, en mots : coupe, aisance, endroit où il s'arrête.
import { girthAt } from './body.js';
import { beltHeight, fabricOf, fillMeasures, shapeOf } from './garment.js';

const cm = (v) => `${Math.round(Math.abs(v))} cm`;
const extra = (e) => (Math.round(e) < 1 ? 'au plus près du corps.' : `${cm(e)} de tour en plus que toi.`);
const STRETCH = { jersey: 5, knit: 6, fleece: 3, woven: 0, denim: 1, thick: 0 };

function topVerdict(it, m, body, belt) {
  const K = body.marks, f = fabricOf(it), ease = 2 * m.width - body.measures.chest, layer = { thick: 8, fleece: 4, knit: 2 }[f] || 0, e = ease - layer;
  const lines = [], tight = ease < -STRETCH[f];
  let cut = tight ? 'Trop serré' : e < 3 ? 'Moulante' : e < 9 ? 'Ajustée' : e < 19 ? 'Droite' : e < 29 ? 'Ample' : 'Oversize';
  if (e >= 13 && m.width / m.length >= .84) cut = 'Boxy';
  lines.push(tight ? `Poitrine : il manque ${cm(ease)} de tour, tu ne seras pas à l'aise.` : `Poitrine : ${extra(ease)}`);
  // hauteur du bas : le haut de l'épaule moins la longueur (le tissu suit le buste, il remonte d'environ 1 cm)
  const ridge = K.neck.y + (K.shoulder.y - K.neck.y) * Math.max(0, Math.min(1, (m.shoulders * .18 - K.neck.x) / (K.shoulder.x - K.neck.x)));
  const hem = ridge - m.length + 1, d = belt - hem;
  const where = Math.abs(d) < 1.5 ? 'arrive pile à la ceinture' : d < 0 ? `s'arrête ${cm(d)} au-dessus de la ceinture` : `descend ${cm(d)} sous la ceinture`;
  const seat = hem < K.crotch.y - 1.5 ? `, ${cm(K.crotch.y - hem)} sous l'entrejambe` : hem < K.hipsY ? ', et couvre les fesses' : '';
  lines.push(`Longueur : ${where}${seat}.`);
  const len = d < 3 ? 'courte' : hem < K.crotch.y - 4 ? 'longue' : null;
  const drop = (m.shoulders - body.measures.shoulders) / 2;
  if (m.given.shoulders) lines.push(drop > 2 ? `Épaules : la couture tombe ${cm(drop)} sur le bras.` : drop < -1.5 ? `Épaules : trop étroites de ${cm(drop)} de chaque côté.` : 'Épaules : la couture tombe au bon endroit.');
  if (m.given.sleeve) {
    const end = m.shoulders / 2 + m.sleeve, wrist = body.measures.shoulders / 2 + body.measures.arm, upper = Math.hypot(K.elbow.x - K.shoulder.x, K.elbow.y - K.shoulder.y), k = (end - body.measures.shoulders / 2) / upper;
    if (m.sleeve < 3) lines.push('Manches : aucune.');
    else if (end > wrist - 12) { const g = end - wrist; lines.push(g > 3 ? `Manches : ${cm(g)} de trop, elles plissent au poignet.` : g < -3 ? `Manches : s'arrêtent ${cm(g)} avant le poignet.` : 'Manches : arrivent au poignet.'); }
    else lines.push(k < .45 ? 'Manches : très courtes, en haut du bras.' : k < .8 ? 'Manches : au milieu du haut du bras.' : k < 1.1 ? 'Manches : arrivent au coude.' : 'Manches : trois-quarts.');
  }
  return { cut: len && cut !== 'Trop serré' ? `${cut}, ${len}` : cut, bad: tight, lines };
}

const waistLine = (m, girth) => {
  const e = 2 * m.waist - girth;
  return e < -5 ? [true, `Taille : trop serrée, il manque ${cm(e)} de tour.`] : e < -1.5 ? [false, 'Taille : juste, un peu serrée à la ceinture.'] : e < 4.5 ? [false, 'Taille : bien à ta taille.'] : e < 9 ? [false, `Taille : ${cm(e)} de trop, prévois une ceinture.`] : [false, `Taille : beaucoup trop large, ${cm(e)} de trop.`];
};

function bottomVerdict(it, m, body) {
  const K = body.marks, belt = beltHeight(body, m), ease = 2 * m.thigh - body.measures.thigh, lines = [];
  const [bad, w] = waistLine(m, girthAt(body, belt - 2)), tight = ease < -3;
  let cut = tight || bad ? 'Trop serré' : ease < 2 ? 'Skinny' : ease < 5.5 ? 'Slim' : ease < 12 ? 'Droite' : ease < 20 ? 'Ample' : 'Baggy';
  if (!tight && !bad && ease >= 8 && m.inseam > 50 && m.hem / m.thigh < .56) cut = 'Fuselée';
  lines.push(w);
  if (m.given.thigh) lines.push(tight ? `Cuisses : trop serrées de ${cm(ease)}.` : `Cuisses : ${extra(ease)}`);
  const end = K.crotch.y - 2.5 - m.inseam;
  if (end > K.knee.y - 8) { const d = end - K.knee.y; lines.push(Math.abs(d) < 2 ? 'Longueur : arrive au genou.' : d > 0 ? `Longueur : ${cm(d)} au-dessus du genou.` : `Longueur : ${cm(d)} sous le genou.`); }
  else lines.push(end > 13 ? `Longueur : 7/8, s'arrête à ${cm(end)} du sol.` : end > 5 ? 'Longueur : arrive à la cheville.' : end > -2.5 ? 'Longueur : tombe sur la chaussure.' : `Longueur : ${cm(end)} de trop, le tissu plisse en bas.`);
  return { cut, bad: tight || bad, lines };
}

function skirtVerdict(it, m, body) {
  const K = body.marks, belt = Math.min(K.waistY, K.crotch.y + 22), ease = 2 * m.hips - body.measures.hips, [bad, w] = waistLine(m, girthAt(body, belt)), lines = [w], tight = ease < -3;
  if (m.given.hips) lines.push(tight ? `Hanches : trop serrées de ${cm(ease)}.` : `Hanches : ${extra(ease)}`);
  const d = belt - m.length - K.knee.y;
  lines.push(Math.abs(d) < 2 ? 'Longueur : arrive au genou.' : d > 0 ? `Longueur : ${cm(d)} au-dessus du genou.` : `Longueur : ${cm(d)} sous le genou.`);
  return { cut: tight || bad ? 'Trop serré' : ease < 5 ? 'Près du corps' : m.hem > m.hips * 1.25 ? 'Évasée' : 'Droite', bad: tight || bad, lines };
}

/** @param belt hauteur de la ceinture du bas porté, sinon celle d'un pantalon courant */
export function verdict(it, piece, raw, body, belt) {
  const shape = shapeOf(it, piece), m = { ...fillMeasures(shape, raw, it), given: raw };
  if (shape === 'top') return topVerdict(it, m, body, belt ?? beltHeight(body, { rise: 27 }));
  return shape === 'skirt' ? skirtVerdict(it, m, body) : bottomVerdict(it, m, body);
}
