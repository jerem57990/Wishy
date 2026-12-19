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

// 1. Interface (React) : index.html + assets/
await viteBuild({ configFile: path.join(root, 'ui', 'vite.config.js'), logLevel: 'warn', build: { outDir: out, emptyOutDir: true } });

// 2. Fichiers web, et ce dont ils ont besoin
fs.cpSync(path.join(root, 'web'), out, { recursive: true });
fs.copyFileSync(path.join(root, 'sync-core.mjs'), path.join(out, 'sync-core.mjs'));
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

// 5. Service worker : liste des fichiers à garder hors-ligne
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
