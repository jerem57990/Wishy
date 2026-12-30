// Liste partagée en lecture seule : renvoie le contenu d'une liste à partir de son lien de partage.
// Aucune connexion requise ; seuls les champs utiles à la consultation sont renvoyés.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { cors, json } from '../_shared/http.js';

const PUBLIC_FIELDS = ['title', 'image', 'price', 'listPrice', 'currency', 'store', 'brand', 'url', 'size', 'notes', 'category', 'priority', 'status', 'piece', 'jersey', 'scent'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const u = new URL(req.url);
  let token = u.searchParams.get('l') || '';
  if (!token && req.method === 'POST') { try { token = (await req.json()).l || ''; } catch { /* ignoré */ } }
  if (!/^[A-Za-z0-9_-]{12,64}$/.test(token)) return json({ ok: false, error: 'Lien de partage invalide' }, 400);

  const sb = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });
  const { data: list } = await sb.from('lists').select('user_id,data,updated_at').eq('deleted', false).eq('data->>shareToken', token).maybeSingle();
  if (!list) return json({ ok: false, error: "Cette liste n'est plus partagée." }, 404);

  const ids = (list.data.itemIds || []).slice(0, 300);
  const { data: rows } = ids.length
    ? await sb.from('items').select('id,data,updated_at').eq('user_id', list.user_id).eq('deleted', false).in('id', ids)
    : { data: [] };
  const order = new Map(ids.map((id, i) => [id, i]));
  const items = (rows || [])
    .sort((a, b) => order.get(a.id) - order.get(b.id))
    .map((r) => {
      const it = Object.fromEntries(PUBLIC_FIELDS.filter((k) => r.data[k] != null && r.data[k] !== '').map((k) => [k, r.data[k]]));
      // prix le plus bas parmi les autres boutiques suivies
      const alt = (r.data.alternatives || []).filter((a) => a.price && (!it.price || a.price < it.price)).sort((a, b) => a.price - b.price)[0];
      if (alt) it.best = { price: alt.price, store: alt.store, url: alt.url };
      // article sans prix (carte cadeau…) : les anciennes versions de la page, gardées en cache par
      // certaines apps (Snapchat…), plantaient faute de « best » ; on le fournit sans prix
      else if (it.price == null) it.best = { store: it.store || null, url: it.url || null };
      // plus haut prix observé, pour afficher les baisses
      // sous-catégorie de la liste (ex. « Maman »)
      const sec = (list.data.sections || []).find((x) => x.id === (list.data.sectionOf || {})[r.id]);
      if (sec) it.section = sec.name;
      // captures jointes pour les acheteurs (taille, couleur, modèle exact…)
      const shots = (r.data.shots || []).map((x) => x?.src).filter((src) => typeof src === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(src)).slice(0, 6);
      if (shots.length) it.shots = shots;
      const seen = Math.max(r.data.price || 0, ...(r.data.history || []).map((h) => h.p || 0));
      if (seen > (it.price || 0)) it.seenHigh = seen;
      return it;
    });
  const updatedAt = [list.updated_at, ...(rows || []).map((r) => r.updated_at)].sort().pop();
  if (list.data.advent) {
    // Calendrier de l'Avent : une case ne se dévoile qu'à sa date (heure de Paris), sans prix ni lien
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(new Date()).map((x) => [x.type, +x.value]));
    const year = list.data.advent.year || parts.year;
    const opened = (d) => parts.year > year || (parts.year === year && parts.month === 12 && parts.day >= d);
    const byId = new Map((rows || []).map((r) => [r.id, r]));
    const doors = Array.from({ length: 24 }, (_, i) => i + 1).map((d) => {
      // une case peut contenir un panier garni (plusieurs articles)
      const rs = [].concat((list.data.advent.days || {})[d] || []).map((id) => byId.get(id)).filter(Boolean);
      if (!rs.length) return { day: d, empty: true, open: opened(d) };
      if (!opened(d)) return { day: d, open: false };
      const its = rs.map((r) => Object.fromEntries(['title', 'image', 'brand', 'store', 'category', 'notes', 'size'].filter((k) => r.data[k]).map((k) => [k, r.data[k]])));
      return { day: d, open: true, item: its[0], items: its };
    });
    return json({ ok: true, name: list.data.name || 'Calendrier de l\'Avent', updatedAt, advent: { year, today: { year: parts.year, month: parts.month, day: parts.day }, doors }, items: [] }, 200);
  }
  return json({ ok: true, name: list.data.name || 'Wishlist', updatedAt, items, sections: (list.data.sections || []).map((x) => x.name) }, 200);
});
