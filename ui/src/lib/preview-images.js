// Visuels dessinés, utilisés seulement en démonstration (hors Electron et hors web app connectée).
// Dans l'appli, ce sont les vraies photos des boutiques qui s'affichent.
const S = '#2B2B2B';
const shapes = {
  sneaker: () => `<path d="M22 168c0-10 6-16 16-18l46-10 26-30c4-5 11-6 16-2l10 8c6 5 14 7 22 6l18-2c8-1 14 5 14 13v30c0 8-6 13-13 13H34c-7 0-12-3-12-8z" fill="#F7F5EF" stroke="${S}" stroke-width="3" stroke-linejoin="round"/><path d="M22 168h156v14c0 5-4 9-9 9H31c-5 0-9-4-9-9z" fill="#FFD21F" stroke="${S}" stroke-width="3"/><path d="M96 128l10 18M108 118l10 18M120 112l8 16" stroke="${S}" stroke-width="3" stroke-linecap="round"/>`,
  headphones: () => `<path d="M52 150v-34a48 48 0 0 1 96 0v34" fill="none" stroke="#3A3A3A" stroke-width="10" stroke-linecap="round"/><rect x="34" y="132" width="36" height="62" rx="16" fill="#D9D6CF" stroke="#3A3A3A" stroke-width="3"/><rect x="130" y="132" width="36" height="62" rx="16" fill="#D9D6CF" stroke="#3A3A3A" stroke-width="3"/>`,
  bottle: (t) => `<rect x="80" y="40" width="40" height="34" rx="6" fill="${S}"/><rect x="90" y="74" width="20" height="14" fill="#B79A62"/><rect x="54" y="88" width="92" height="118" rx="18" fill="${t}" stroke="${S}" stroke-width="3"/><rect x="72" y="128" width="56" height="34" rx="3" fill="#fff" opacity=".85"/><path d="M82 140h36M88 150h24" stroke="${S}" stroke-width="2.5" stroke-linecap="round"/>`,
  hoodie: (t) => `<path d="M72 52c8-10 48-10 56 0l34 22 18 70-24 8-10-34v100H54V118l-10 34-24-8 18-70z" fill="${t}" stroke="${S}" stroke-width="3" stroke-linejoin="round"/><path d="M78 54c4 22 40 22 44 0" fill="none" stroke="${S}" stroke-width="3"/><path d="M92 78v26M108 78v26" stroke="${S}" stroke-width="2.5" stroke-linecap="round"/><path d="M74 178h52v24H74z" fill="none" stroke="${S}" stroke-width="2.5"/>`,
  game: (t) => `<rect x="46" y="34" width="108" height="182" rx="8" fill="${t}" stroke="${S}" stroke-width="3"/><rect x="46" y="34" width="108" height="24" rx="8" fill="${S}"/><circle cx="100" cy="128" r="34" fill="#fff" opacity=".9"/><path d="M84 128h32M100 112v32" stroke="${S}" stroke-width="4" stroke-linecap="round"/><rect x="62" y="186" width="76" height="10" rx="5" fill="#fff" opacity=".7"/>`,
  shirt: (t) => `<path d="M74 48l26 14 26-14 40 22-16 40-16-8v114H66V102l-16 8-16-40z" fill="${t}" stroke="${S}" stroke-width="3" stroke-linejoin="round"/><path d="M86 52l14 20 14-20" fill="none" stroke="${S}" stroke-width="3" stroke-linejoin="round"/>`,
  jeans: (t) => `<path d="M62 40h76l10 176h-34l-14-120-14 120H52z" fill="${t}" stroke="${S}" stroke-width="3" stroke-linejoin="round"/><path d="M62 58h76M100 58v38" stroke="#C99A3A" stroke-width="2.5"/>`,
  lamp: () => `<path d="M40 120a60 60 0 0 1 120 0z" fill="#FFD21F" stroke="${S}" stroke-width="3"/><rect x="92" y="120" width="16" height="70" fill="#F7F5EF" stroke="${S}" stroke-width="3"/><rect x="66" y="190" width="68" height="14" rx="7" fill="#F7F5EF" stroke="${S}" stroke-width="3"/>`,
};
const svg = (kind, tone) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 250">${shapes[kind](tone)}</svg>`);

export const illustrations = {
  a1: svg('sneaker'), a2: svg('jeans', '#3E5A86'), a3: svg('hoodie', '#5E7F63'), a4: svg('game', '#2C5C9A'), a5: svg('game', '#C23B5A'),
  a6: svg('headphones'), a7: svg('lamp'), a8: svg('bottle', '#E9D4DF'), a9: svg('shirt', '#EDE7DA'), b1: svg('bottle', '#F1D9C9'),
  b2: svg('bottle', '#CFE0FF'), c1: svg('shirt', '#BCD3EA'), c2: svg('jeans', '#C19A6B'), c3: svg('shirt', '#7B2A3F'),
};
