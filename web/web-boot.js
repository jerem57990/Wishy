// Démarrage de la web app iPhone : connexion, synchronisation, notifications, puis chargement de l'interface Wishy.
import api, { supabase, startSync, syncNow, syncStatus, resetLocal } from './web-api.js';
import CONFIG from './config.js';

// Interface choisie dans les Réglages : l'ancienne reste disponible dans classic/
if (localStorage.getItem('wishy-ui') === 'classic') { location.replace('./classic/' + location.search + location.hash); await new Promise(() => {}); }

const isStandalone = () => window.navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;

// Service worker (hors-ligne + notifications)
let swReg = null;
if ('serviceWorker' in navigator) {
  swReg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => null);
  navigator.serviceWorker.addEventListener('message', (e) => { if (e.data?.type === 'open-item') location.hash = 'item=' + e.data.id; });
  // Mises à jour : dès qu'une nouvelle version prend le relais, on recharge la page une fois,
  // et on vérifie s'il y en a une à chaque retour dans l'app (l'iPhone la garde souvent ouverte en arrière-plan)
  const hadController = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    location.reload();
  });
  const checkUpdate = () => swReg?.update().catch(() => {});
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkUpdate(); });
  setInterval(checkUpdate, 30 * 60 * 1000);
}

// ---------- Connexion ----------
async function ensureSession() {
  const { data: { session } } = await supabase.auth.getSession();
  if (session) return session;
  return new Promise((resolve) => {
    const box = document.createElement('main');
    box.className = 'wl-login';
    box.innerHTML = `
      <form class="wl-card" novalidate>
        <span class="wl-logo" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg></span>
        <h1>wishy</h1>
        <p class="wl-sub">Connecte-toi pour retrouver ta wishlist sur ton iPhone et sur ton PC.</p>
        <label>Email<input type="email" name="email" autocomplete="email" required /></label>
        <label>Mot de passe<input type="password" name="password" autocomplete="current-password" minlength="6" required /></label>
        <p class="wl-msg" role="status"></p>
        <button class="wl-btn" name="login">Se connecter</button>
        <button class="wl-btn wl-ghost" name="signup" type="button">Créer mon compte</button>
      </form>`;
    document.body.append(box);
    const form = box.querySelector('form'), msg = box.querySelector('.wl-msg');
    const go = async (mode) => {
      const email = form.email.value.trim(), password = form.password.value;
      if (!email || password.length < 6) { msg.textContent = 'Saisis ton email et un mot de passe de 6 caractères minimum.'; return; }
      msg.textContent = mode === 'signup' ? 'Création du compte…' : 'Connexion…';
      const r = mode === 'signup'
        ? await supabase.auth.signUp({ email, password, options: { emailRedirectTo: location.origin + location.pathname } })
        : await supabase.auth.signInWithPassword({ email, password });
      if (r.error) {
        msg.textContent = /Invalid login/i.test(r.error.message) ? 'Email ou mot de passe incorrect.' : /confirm/i.test(r.error.message) ? "Confirme d'abord ton adresse avec le lien reçu par email." : r.error.message;
        return;
      }
      if (!r.data.session) { msg.textContent = 'Compte créé ! Ouvre le lien reçu par email pour le confirmer, puis connecte-toi ici.'; return; }
      box.remove();
      resolve(r.data.session);
    };
    form.addEventListener('submit', (e) => { e.preventDefault(); go('login'); });
    form.signup.addEventListener('click', () => go('signup'));
  });
}

const session = await ensureSession();
// Changement de compte : on repart d'une liste locale vide
if (localStorage.getItem('wishy-user') && localStorage.getItem('wishy-user') !== session.user.id) resetLocal();
localStorage.setItem('wishy-user', session.user.id);

// ---------- Fonctions propres à l'iPhone, utilisées par l'écran Réglages ----------
const b64ToU8 = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); const b = atob(s + '='.repeat((4 - (s.length % 4)) % 4)); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };
async function pushState() {
  if (!('PushManager' in window) || !swReg) {
    return { canToggle: false, info: isStandalone() ? 'Ton iPhone ne prend pas en charge les notifications web (iOS 16.4 minimum).' : "Ajoute d'abord Wishy à ton écran d'accueil (Partager, puis Sur l'écran d'accueil), puis ouvre-le depuis son icône." };
  }
  const sub = await swReg.pushManager.getSubscription();
  return { canToggle: true, subscribed: !!sub, info: sub ? "Activées : tu es prévenu dès qu'un prix baisse ou qu'un vêtement revient en stock." : "Reçois une alerte dès qu'un article de ta wishlist baisse ou revient en stock." };
}
async function togglePush() {
  const sub = await swReg.pushManager.getSubscription();
  if (sub) {
    await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint);
    await sub.unsubscribe();
  } else {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return { canToggle: true, subscribed: false, info: 'Autorisation refusée. Tu peux la changer dans Réglages iPhone, Notifications, Wishy.' };
    const s = await swReg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(CONFIG.VAPID_PUBLIC_KEY) });
    const j = s.toJSON();
    const { error } = await supabase.from('push_subscriptions').upsert({ endpoint: j.endpoint, keys: j.keys }, { onConflict: 'endpoint' });
    if (error) return { canToggle: true, subscribed: false, info: `Erreur : ${error.message}` };
  }
  return pushState();
}
async function loadToken() {
  let { data } = await supabase.from('add_tokens').select('token').maybeSingle();
  if (!data) {
    const token = Array.from(crypto.getRandomValues(new Uint8Array(18)), (b) => b.toString(16).padStart(2, '0')).join('');
    const r = await supabase.from('add_tokens').insert({ token }).select('token').single();
    data = r.data;
  }
  return data?.token || null;
}
window.wishyWeb = {
  email: session.user.email,
  syncStatus,
  logout: async () => { await supabase.auth.signOut(); resetLocal(); localStorage.removeItem('wishy-user'); location.reload(); },
  pushState,
  togglePush,
  loadToken,
};
window.__wishySync = syncNow;

// Lien reçu (ex. ?add=https://…) : l'interface l'ajoute dès son ouverture
const params = new URLSearchParams(location.search);
const shared = ['add', 'url', 'text', 'title'].map((k) => params.get(k) || '');
// les apps partagent souvent une phrase qui contient le lien ; sans lien, on montre ce qu'on a reçu
const toAdd = shared.map((t) => t.match(/https?:\/\/[^\s<>"]+/)?.[0]).find(Boolean) || shared.find(Boolean);
if (toAdd) {
  window.wishyPendingAdd = toAdd;
  history.replaceState(null, '', location.pathname + location.hash);
}

window.api = api;
await import('__WISHY_ENTRY__');
startSync();
