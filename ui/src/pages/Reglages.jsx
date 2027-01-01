// Réglages : compte et synchro, préférences, mises à jour, sauvegarde (mêmes réglages que l'appli actuelle)
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/field';
import api from '@/lib/api';
import { ago } from '@/lib/wishy';
import { cn } from '@/lib/utils';

export const platform = api.platform || (window.api ? 'desktop' : 'demo');

function Switch({ checked, onChange, label }) {
  return (
    <button type="button" role="switch" aria-checked={!!checked} aria-label={label} onClick={() => onChange(!checked)}
      className={cn('relative h-7 w-12 shrink-0 cursor-pointer rounded-full transition-colors duration-200', checked ? 'bg-cta' : 'bg-line-strong')}>
      <span className={cn('absolute left-0 top-1 size-5 rounded-full shadow-sm transition-transform duration-200', checked ? 'translate-x-6 bg-cta-ink' : 'translate-x-1 bg-page')} />
    </button>
  );
}
function Row({ title, desc, children, col }) {
  return (
    <div className={cn('flex gap-4 border-b border-line py-5', col ? 'flex-col' : 'flex-col md:flex-row md:items-center md:justify-between')}>
      <div className="flex max-w-[60ch] flex-col gap-1"><b className="text-base font-semibold">{title}</b>{desc && <span className="text-[15px] text-ink-2">{desc}</span>}</div>
      {children && <div className="flex shrink-0 flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}
const Kbd = ({ children }) => <kbd className="border border-line-strong bg-soft px-1.5 py-0.5 font-sans text-[13px]">{children}</kbd>;

function CloudDesktop() {
  const [st, setSt] = useState(null);
  const [f, setF] = useState({ email: '', password: '' });
  const [msg, setMsg] = useState('');
  useEffect(() => { api.cloudStatus?.().then(setSt); api.on('cloud:status', setSt); }, []);
  if (!st) return null;
  if (!st.connected) {
    const go = async (mode) => {
      if (!f.email.trim() || f.password.length < 6) return setMsg('Saisis ton email et un mot de passe de 6 caractères minimum.');
      setMsg(mode === 'signup' ? 'Création du compte…' : 'Connexion…');
      const r = await api.cloudLogin(f.email.trim(), f.password, mode);
      setMsg(r.ok ? r.message || '' : r.error);
    };
    return (
      <Row col title="Synchronisation avec l'iPhone" desc={`Connecte-toi pour retrouver ta wishlist sur ton iPhone (${st.appUrl.replace('https://', '')}). Utilise le même compte sur les deux appareils.`}>
        <form className="grid w-full gap-3 md:grid-cols-[1fr_1fr_auto_auto]" onSubmit={(e) => { e.preventDefault(); go('login'); }}>
          <label><span className="sr-only">Email</span><Input type="email" autoComplete="email" placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
          <label><span className="sr-only">Mot de passe</span><Input type="password" autoComplete="current-password" placeholder="Mot de passe" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></label>
          <Button type="submit">Se connecter</Button>
          <Button type="button" variant="outline" onClick={() => go('signup')}>Créer mon compte</Button>
        </form>
        {msg && <p role="status" className="m-0 w-full text-[15px] text-ink-2">{msg}</p>}
      </Row>
    );
  }
  const label = { ok: `synchronisé ${ago(st.at)}`, sync: 'synchronisation…', error: `erreur : ${st.error}`, idle: 'connecté' }[st.state] || '';
  return (
    <Row col title="Synchronisation avec l'iPhone" desc={<>Compte {st.email}, <b className={cn('font-semibold', st.state === 'error' ? 'text-danger' : 'text-ink')}>{label}</b></>}>
      <Button variant="outline" size="sm" onClick={async () => setSt(await api.cloudSync())}>Synchroniser maintenant</Button>
      <Button variant="outline" size="sm" onClick={() => api.open(st.appUrl)}>Ouvrir la version iPhone</Button>
      <Button variant="ghost" size="sm" onClick={async () => setSt(await api.cloudLogout())}>Se déconnecter</Button>
    </Row>
  );
}

function WebAccount() {
  const w = window.wishyWeb;
  const [sync, setSync] = useState(w?.syncStatus || {});
  const [push, setPush] = useState(null);
  const [token, setToken] = useState('…');
  useEffect(() => {
    if (!w) return;
    api.on('sync', setSync);
    w.pushState().then(setPush);
    w.loadToken().then((t) => setToken(t || 'indisponible'));
  }, []);
  if (!w) return null;
  const syncTxt = sync.state === 'error' ? `erreur de synchronisation (${sync.error})` : sync.state === 'sync' ? 'synchronisation…' : sync.at ? 'synchronisé' : '';
  return (
    <>
      <Row title="Connexion" desc={<>{w.email}{syncTxt && <>, <b className={cn('font-semibold', sync.state === 'error' ? 'text-danger' : 'text-ink')}>{syncTxt}</b></>}</>}>
        <Button variant="outline" size="sm" onClick={w.logout}>Se déconnecter</Button>
      </Row>
      {push && (
        <Row title="Notifications sur ce téléphone" desc={push.info}>
          {push.canToggle && <Button variant="outline" size="sm" onClick={async () => setPush(await w.togglePush())}>{push.subscribed ? 'Désactiver' : 'Activer'}</Button>}
        </Row>
      )}
      {/Android/i.test(navigator.userAgent) ? (
        <Row title="Ajouter depuis le bouton Partager" desc="Dans ton navigateur ou une app de shopping : Partager, puis Wishy. L'article s'ajoute tout seul. Il faut avoir installé Wishy depuis Chrome (menu, puis Installer l'application). S'il n'apparaît pas encore, désinstalle Wishy et réinstalle-le : ta wishlist est gardée dans ton compte." />
      ) : <Row col title="Raccourci « Ajouter à Wishy »" desc="Pour ajouter un article depuis le bouton Partager de Safari ou d'une app de shopping, sans ouvrir Wishy. Colle cette clé dans le raccourci :">
        <code className="min-w-0 flex-1 truncate bg-soft px-3 py-2.5 text-[13px]">{token}</code>
        <Button variant="outline" size="sm" onClick={async () => { try { await navigator.clipboard.writeText(token); toast('Clé copiée'); } catch { /* refus */ } }}>Copier</Button>
        <Button variant="link" size="sm" onClick={() => api.open('https://github.com/jerem57990/Wishy/blob/main/docs/raccourci-ios.md')}>Comment créer le raccourci</Button>
      </Row>}
    </>
  );
}

function Updates() {
  const [u, setU] = useState(null);
  useEffect(() => { api.getUpdate?.().then(setU); api.on('update:status', setU); }, []);
  if (!api.getUpdate) return <Row title="Version" desc="Démonstration" />;
  const info = u && {
    unsupported: "Mises à jour automatiques indisponibles dans cette version (portable ou mode développeur). Utilise l'installateur Wishy-Setup.",
    checking: 'Recherche de mise à jour…', uptodate: 'Tu as la dernière version.',
    downloading: `Téléchargement de la version ${u.next || ''}… ${u.percent || 0} %`,
    ready: `Version ${u.next} téléchargée : redémarre pour l'installer.`,
    error: `Vérification impossible pour le moment (${u.error || 'erreur réseau'}).`, idle: 'Wishy se met à jour tout seul depuis GitHub.',
  }[u.status];
  return (
    <Row title={`Version ${u?.version || ''}`} desc={info}>
      {u?.status === 'ready' ? <Button size="sm" onClick={() => api.installUpdate()}>Redémarrer et installer</Button>
        : <Button variant="outline" size="sm" disabled={!u || ['checking', 'downloading', 'unsupported'].includes(u.status)} onClick={async () => setU(await api.checkUpdate())}>Rechercher une mise à jour</Button>}
    </Row>
  );
}

export function Reglages({ db, reload }) {
  const s = db.settings || {};
  const [token, setToken] = useState(s.hfToken || '');
  const set = async (patch) => { await api.setSettings(patch); await reload(); };
  const desktop = platform === 'desktop';
  const exportData = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }));
    a.download = `wishy-sauvegarde-${new Date().toLocaleDateString('sv-SE')}.json`;
    a.click();
  };
  const importData = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try { await api.importData(JSON.parse(await file.text())); await reload(); toast('Sauvegarde restaurée'); } catch { toast.error("Ce fichier n'est pas une sauvegarde Wishy"); }
  };
  return (
    <section className="mx-auto max-w-[920px] px-4 pb-32 pt-8 md:px-12 md:pb-20 md:pt-12">
      <h1 className="m-0 mb-6 text-[38px] font-semibold leading-none tracking-[-.035em] md:text-[56px]">Réglages</h1>

      {platform !== 'demo' && <h2 className="m-0 mt-8 text-[13px] font-semibold text-ink-2">Compte</h2>}
      {desktop ? <CloudDesktop /> : <WebAccount />}

      <h2 className="m-0 mt-10 text-[13px] font-semibold text-ink-2">Suivi des prix</h2>
      <Row title="Notifications de baisse de prix" desc={desktop ? "Une notification Windows dès qu'un article baisse." : "Une alerte dès qu'un article baisse."}><Switch label="Notifications de baisse de prix" checked={s.notify !== false} onChange={(v) => set({ notify: v })} /></Row>
      <Row title="Notifications de retour en stock" desc={`Pour les vêtements : une alerte quand un article épuisé revient, dans ta taille si tu l'as indiquée. Ce choix vaut pour tous tes appareils.${desktop ? '' : " Sur ce téléphone, active aussi les notifications plus haut."}`}><Switch label="Notifications de retour en stock" checked={s.notifyRestock !== false} onChange={(v) => set({ notifyRestock: v })} /></Row>
      <Row title="Fréquence de vérification" desc="Plus souvent = plus de requêtes vers les boutiques.">
        <label><span className="sr-only">Fréquence de vérification</span>
          <Select className="w-56" value={String(s.checkHours || 6)} onChange={(e) => set({ checkHours: +e.target.value })}>
            {[['1', 'Toutes les heures'], ['3', 'Toutes les 3 h'], ['6', 'Toutes les 6 h'], ['12', 'Toutes les 12 h'], ['24', 'Une fois par jour']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </Select>
        </label>
      </Row>
      <Row title="Budget mensuel" desc="Sert à la jauge de l'écran Dépenses.">
        <label className="flex items-center gap-2"><span className="sr-only">Budget mensuel en euros</span><Input key={s.monthlyBudget} type="number" inputMode="decimal" min="0" step="10" defaultValue={s.monthlyBudget ?? 300} className="w-32 text-right tabular" onBlur={(e) => +e.target.value !== s.monthlyBudget && set({ monthlyBudget: +e.target.value })} />€</label>
      </Row>

      {desktop && <>
        <h2 className="m-0 mt-10 text-[13px] font-semibold text-ink-2">Fenêtre</h2>
        <Row title="Lancer Wishy au démarrage de Windows" desc="Il démarre discrètement dans la barre des tâches."><Switch label="Lancer au démarrage" checked={!!s.autostart} onChange={(v) => set({ autostart: v })} /></Row>
        <Row title="Toujours au premier plan" desc="Le widget reste visible au-dessus des autres fenêtres."><Switch label="Toujours au premier plan" checked={!!s.alwaysOnTop} onChange={(v) => set({ alwaysOnTop: v })} /></Row>
        <Row title="Raccourcis clavier" desc={<><Kbd>Ctrl</Kbd> <Kbd>Alt</Kbd> <Kbd>W</Kbd> ajoute le lien copié. <Kbd>Ctrl</Kbd> <Kbd>Alt</Kbd> <Kbd>Espace</Kbd> affiche ou masque Wishy.</>} />
      </>}

      <h2 className="m-0 mt-10 text-[13px] font-semibold text-ink-2">Cabine d'essayage</h2>
      <Row col title="Jeton Hugging Face" desc={<>Facultatif mais conseillé : un compte gratuit donne plus d'essayages par jour. Crée un jeton « Read » sur <button className="cursor-pointer font-semibold text-ink underline underline-offset-4" onClick={() => api.open('https://huggingface.co/settings/tokens')}>huggingface.co/settings/tokens</button>.</>}>
        <label className="w-full max-w-md"><span className="sr-only">Jeton Hugging Face</span><Input type="password" autoComplete="off" placeholder="hf_…" value={token} onChange={(e) => setToken(e.target.value)} onBlur={() => token.trim() !== (s.hfToken || '') && set({ hfToken: token.trim() })} /></label>
      </Row>

      <h2 className="m-0 mt-10 text-[13px] font-semibold text-ink-2">Application</h2>
      {desktop && <Updates />}
      {platform !== 'demo' && (
        <Row title="Ancienne interface" desc="Tu préfères l'interface d'avant ? Tu peux y revenir, avec les mêmes données. Un bouton dans ses Réglages te ramène ici.">
          <Button variant="outline" size="sm" onClick={async () => {
            if (platform === 'web') { localStorage.setItem('wishy-ui', 'classic'); location.href = './classic/'; return; }
            toast("Wishy redémarre avec l'ancienne interface…");
            await api.setSettings({ legacyUI: true });
          }}>Revenir à l'ancienne interface</Button>
        </Row>
      )}
      <Row title="Sauvegarde" desc="Exporte ou restaure toute ta wishlist et tes achats.">
        <Button variant="outline" size="sm" onClick={exportData}>Exporter</Button>
        <label className="inline-flex h-11 cursor-pointer items-center border border-ink px-4 text-[15px] font-semibold hover:bg-soft focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink">Importer<input type="file" accept=".json" className="sr-only" onChange={importData} /></label>
      </Row>
      <p className="mt-6 text-[13px] text-ink-2">Le mode sombre suit automatiquement le réglage de ton {platform === 'web' ? 'iPhone' : 'appareil'}.</p>
    </section>
  );
}
