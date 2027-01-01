// Assemble la web app iPhone (PWA) dans le dossier pwa/ : la nouvelle interface (ui/, React) construite par Vite,
// plus les fichiers propres au web (web/ : connexion, synchronisation, page de partage).
// Utilisé par la GitHub Action de publication sur GitHub Pages.
import { build } from 'esbuild';
import { build as viteBuild } from 'vite';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const out = path.join(root, 'pwa');
fs.rmSync(out, { recursive: true, force: true });

// 1. Nouvelle interface (React) : index.html + assets/
await viteBuild({ configFile: path.join(root, 'ui', 'vite.config.js'), logLevel: 'warn', build: { outDir: out, emptyOutDir: true } });

// 2. Fichiers web, et ce dont ils ont besoin
fs.cpSync(path.join(root, 'web'), out, { recursive: true });
for (const f of ['sync-core.mjs', 'stock-core.mjs']) fs.copyFileSync(path.join(root, f), path.join(out, f));
fs.mkdirSync(path.join(out, 'vendor'), { recursive: true });
for (const f of ['three.module.js', 'RoundedBoxGeometry.js']) fs.copyFileSync(path.join(root, 'src', 'vendor', f), path.join(out, 'vendor', f));
fs.copyFileSync(path.join(root, 'assets', 'icon.png'), path.join(out, 'assets', 'icon.png'));
fs.mkdirSync(path.join(out, 'fonts'), { recursive: true });
fs.copyFileSync(path.join(root, 'node_modules', '@fontsource-variable', 'hanken-grotesk', 'files', 'hanken-grotesk-latin-wght-normal.woff2'), path.join(out, 'fonts', 'hanken.woff2'));

// Page de partage : numéro de version dans les liens pour que les navigateurs intégrés
// (Snapchat, Instagram…) qui gardent tout en cache chargent bien la dernière version
{
  const v = Date.now().toString(36);
  const f = path.join(out, 'share.html');
  fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace(/(href|src)="(share\.css|share-view\.js)"/g, `$1="$2?v=${v}"`));
}

// 3. Bibliothèques pour le navigateur
const entries = { supabase: "export { createClient } from '@supabase/supabase-js';", gradio: "export { Client, handle_file } from '@gradio/client';" };
for (const [name, contents] of Object.entries(entries)) {
  await build({ stdin: { contents, resolveDir: root }, bundle: true, format: 'esm', platform: 'browser', minify: true, outfile: path.join(out, 'vendor', `${name}.js`), logLevel: 'warning' });
}

// 4. Page d'accueil adaptée au web : connexion (web-boot.js) avant l'interface
let html = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
const entry = html.match(/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/);
if (!entry) throw new Error("Point d'entrée de l'interface introuvable dans index.html");
html = html
  .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src * data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self' data:; connect-src * data: blob:; worker-src 'self' blob:" />`)
  .replace('<title>Wishy</title>', `<title>Wishy</title>
  <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)" />
  <meta name="theme-color" content="#0f0f0f" media="(prefers-color-scheme: dark)" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-title" content="Wishy" />
  <meta name="apple-mobile-web-app-status-bar-style" content="default" />
  <link rel="manifest" href="manifest.webmanifest" />
  <link rel="apple-touch-icon" href="assets/apple-touch-icon.png" />
  <link rel="icon" href="assets/icon-192.png" />
  <link rel="stylesheet" href="login.css" />`)
  .replace(entry[0], '<script type="module" src="web-boot.js"></script>');
fs.writeFileSync(path.join(out, 'index.html'), html);
const boot = path.join(out, 'web-boot.js');
fs.writeFileSync(boot, fs.readFileSync(boot, 'utf8').replace('__WISHY_ENTRY__', entry[1]));

// 5. Ancienne interface (src/), gardée dans classic/ pour pouvoir y revenir depuis les Réglages
{
  const cl = path.join(out, 'classic');
  fs.cpSync(path.join(root, 'src'), cl, { recursive: true });
  fs.rmSync(path.join(cl, 'demo-api.js'), { force: true });
  fs.cpSync(path.join(root, 'web', 'classic'), cl, { recursive: true });
  for (const f of ['web-api.js', 'web-tryon.js', 'config.js']) fs.copyFileSync(path.join(root, 'web', f), path.join(cl, f));
  for (const f of ['sync-core.mjs', 'stock-core.mjs']) fs.copyFileSync(path.join(root, f), path.join(cl, f));
  for (const f of ['supabase.js', 'gradio.js']) fs.copyFileSync(path.join(out, 'vendor', f), path.join(cl, 'vendor', f));
  let h = fs.readFileSync(path.join(cl, 'index.html'), 'utf8');
  h = h
    .replace(/<meta http-equiv="Content-Security-Policy"[^>]*>/, `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; img-src * data: blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; font-src 'self'; connect-src * data: blob:; worker-src 'self'" />`)
    .replace('<title>Wishy</title>', `<title>Wishy</title>
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <meta name="theme-color" content="#eef0f4" />
  <meta name="apple-mobile-web-app-capable" content="yes" />
  <meta name="mobile-web-app-capable" content="yes" />
  <meta name="apple-mobile-web-app-title" content="Wishy" />
  <link rel="manifest" href="../manifest.webmanifest" />
  <link rel="apple-touch-icon" href="../assets/apple-touch-icon.png" />`)
    .replace('<link rel="stylesheet" href="styles.css" />', '<link rel="stylesheet" href="styles.css" />\n  <link rel="stylesheet" href="mobile.css" />')
    .replaceAll('../assets/icon.png', '../assets/icon.png')
    .replace('<script type="module" src="app.js"></script>', '<script type="module" src="web-boot.js"></script>');
  fs.writeFileSync(path.join(cl, 'index.html'), h);
}

// 6. Service worker : liste des fichiers à garder hors-ligne
const files = [];
(function walk(d, rel = '') {
  for (const f of fs.readdirSync(d)) {
    const p = path.join(d, f), r = rel ? `${rel}/${f}` : f;
    if (fs.statSync(p).isDirectory()) walk(p, r); else if (r !== 'sw.js') files.push(r);
  }
})(out);
const sw = fs.readFileSync(path.join(out, 'sw.js'), 'utf8')
  .replace('__BUILD__', Date.now().toString(36))
  .replace('__SHELL__', JSON.stringify(['./', ...files]));
fs.writeFileSync(path.join(out, 'sw.js'), sw);
fs.writeFileSync(path.join(out, '.nojekyll'), '');
console.log(`PWA prête dans pwa/ (${files.length} fichiers)`);
