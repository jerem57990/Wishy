// Vérification planifiée des prix (appelée par pg_cron toutes les 3 h).
// Met à jour les prix de tous les utilisateurs et envoie une notification push sur l'iPhone
// quand un prix baisse ou atteint le prix cible, ou quand un vêtement revient en stock. Complète aussi les articles ajoutés depuis l'iPhone.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { fetchProduct, keepFx, guardPrice } from '../_shared/scraper.js';
import { restockMessage, restockPending, takeRestock, trackStock, watchesStock } from '../_shared/stock-core.mjs';
import { sendPush } from '../_shared/webpush.js';
import { json } from '../_shared/http.js';

const MAX_ITEMS = 45;          // par exécution (limite de durée des fonctions gratuites)
const MIN_GAP_MIN = 20;        // anti-rafale entre deux exécutions
const CONCURRENCY = 4;

const fmt = (n) => new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(n);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

Deno.serve(async () => {
  const sb = createClient(Deno.env.get('SUPABASE_URL'), Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

  const { data: last } = await sb.from('price_runs').select('started_at').order('started_at', { ascending: false }).limit(1).maybeSingle();
  if (last && Date.now() - Date.parse(last.started_at) < MIN_GAP_MIN * 60000) return json({ ok: true, skipped: 'trop tôt' });
  const { data: run } = await sb.from('price_runs').insert({}).select('id').single();

  const { data: secrets } = await sb.from('app_secrets').select('key,value');
  const sec = Object.fromEntries((secrets || []).map((s) => [s.key, s.value]));
  const vapid = sec.vapid_private ? { publicKey: sec.vapid_public, privateKey: sec.vapid_private, subject: sec.vapid_subject || 'mailto:wishy@example.com' } : null;
  const appUrl = sec.app_url || '';

  const { data: rows, error } = await sb.from('items').select('id,user_id,data,needs_fetch').eq('deleted', false);
  if (error) return json({ ok: false, error: error.message }, 500);
  // prix saisi à la main : on ne touche pas au prix, mais le stock des vêtements reste suivi
  const priceLocked = (d) => !!(d?.manual || d?.priceManual);
  const todo = rows
    .filter((r) => r.data?.url && (priceLocked(r.data) ? watchesStock(r.data) : r.needs_fetch || r.data.status === 'wish'))
    .sort((a, b) => (b.needs_fetch - a.needs_fetch) || (restockPending(b.data) - restockPending(a.data)) || String(a.data?.lastCheck || '').localeCompare(String(b.data?.lastCheck || '')))
    .slice(0, MAX_ITEMS);

  const subsCache = new Map();
  async function notify(userId, message) {
    if (!vapid) return;
    if (!subsCache.has(userId)) subsCache.set(userId, (await sb.from('push_subscriptions').select('endpoint,keys').eq('user_id', userId)).data || []);
    for (const s of subsCache.get(userId)) {
      try {
        const r = await sendPush({ endpoint: s.endpoint, keys: s.keys }, message, vapid);
        if (r.gone) await sb.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
      } catch (_) { /* une notification ratée ne bloque pas les autres */ }
    }
  }

  // Réglage « Notifications de retour en stock » (activé par défaut)
  const restockOn = new Map();
  async function wantsRestock(userId) {
    if (!restockOn.has(userId)) restockOn.set(userId, (await sb.from('settings').select('data').eq('user_id', userId).maybeSingle()).data?.data?.notifyRestock !== false);
    return restockOn.get(userId);
  }
  // À appeler quand l'article est à jour : pose l'état du stock et prévient une fois par retour en stock
  async function stock(row, it, info, altInfos, now) {
    trackStock(it, info, altInfos, now);
    const where = takeRestock(it, now);
    if (!where) return;
    restocks++;
    if (await wantsRestock(row.user_id)) await notify(row.user_id, { ...restockMessage(it, where, fmt), url: `${appUrl}#item=${row.id}`, tag: `${row.id}-restock` });
  }

  let checked = 0, drops = 0, restocks = 0;
  async function work(row) {
    const it = { ...row.data };
    const now = new Date().toISOString();
    const raw = await fetchProduct(it.url);
    if (priceLocked(it)) {
      const altInfos = [];
      for (const alt of it.alternatives || []) altInfos.push(await fetchProduct(alt.url));
      await stock(row, it, raw, altInfos, now);
      it.lastCheck = now;
      await sb.from('items').update({ data: it, updated_at: now }).eq('id', row.id);
      checked++;
      return;
    }
    const seen = raw.price;
    const info = guardPrice(it, keepFx(it, raw));
    // relevé aberrant : on garde une trace pour comprendre d'où il vient
    if (info.suspect) {
      let ctx = String(raw._raw || '');
      try {
        // on relit la page pour retrouver où ce prix apparaît
        const html = await (await fetch(it.url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36', 'Accept-Language': 'fr-FR,fr;q=0.9', Cookie: 'i18n-prefs=EUR; lc-acbfr=fr_FR' } })).text();
        const needles = [String(seen), String(seen).replace('.', ','), Number(seen).toFixed(2).replace('.', ',')];
        const at = needles.map((n) => html.indexOf(n)).filter((i) => i >= 0).sort((x, y) => x - y)[0];
        ctx += ` || len=${html.length} || ` + (at != null ? html.slice(Math.max(0, at - 300), at + 200) : html.slice(0, 400));
      } catch (e) { ctx += ' || refetch: ' + e.message; }
      await sb.from('price_debug').insert({ item_id: row.id, url: it.url, price_seen: seen, price_kept: it.price, src: raw._src || null, raw: ctx.slice(0, 1500), currency: raw.currency || null, status: raw.status || null }).then(() => {}, () => {});
    }
    if (info.ok && info.price) {
      if (row.needs_fetch) {
        if (!it.titleEdited && info.title) it.title = info.title;
        it.image = it.image || info.image || null;
        it.store = info.store || it.store;
        if (!it.categoryEdited && info.category) it.category = info.category;
        it.fetchError = null;
      }
      const old = it.price;
      it.history = it.history || [];
      const ref = old && info.price < old - 0.009 ? Math.max(old, info.listPrice || 0) : (info.listPrice && !it.listPrice ? info.listPrice : null);
      if (ref) {
        drops++;
        const pct = Math.round((1 - info.price / ref) * 100);
        await notify(row.user_id, {
          title: `🔥 -${pct} % sur ${String(it.title).slice(0, 50)}`,
          body: `${fmt(ref)} → ${fmt(info.price)} chez ${it.store}${it.targetPrice && info.price <= it.targetPrice ? ' · Prix cible atteint !' : ''}`,
          url: `${appUrl}#item=${row.id}`, tag: row.id,
        });
        it.lastDrop = { from: ref, to: info.price, d: now };
      }
      it.listPrice = info.listPrice || null;
      if (old !== info.price) it.history.push({ d: now, p: info.price });
      it.price = info.price;
      it.fetchError = null;
    } else if (row.needs_fetch) {
      if (!it.titleEdited && info.title) it.title = info.title;
      it.image = it.image || info.image || null;
      if (!it.price) it.fetchError = info.error || 'Prix non détecté — tu peux le saisir à la main';
    }
    const altInfos = [];
    for (const alt of it.alternatives || []) {
      const a = await fetchProduct(alt.url);
      altInfos.push(a);
      if (a.ok && a.price && (!alt.price || (a.price / alt.price <= 3 && a.price / alt.price >= 1 / 3))) { alt.price = a.price; alt.lastCheck = now; }
    }
    await stock(row, it, raw, altInfos, now);
    it.lastCheck = now;
    delete it.needsFetch;
    await sb.from('items').update({ data: it, needs_fetch: false, updated_at: now }).eq('id', row.id);
    checked++;
  }

  const queue = [...todo];
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) { const r = queue.shift(); try { await work(r); } catch (_) {} await sleep(500); }
  }));
  if (run) await sb.from('price_runs').update({ checked, drops }).eq('id', run.id);
  return json({ ok: true, checked, drops, restocks });
});
