# Wishy : notes pour Claude Code

Wishy est l'appli wishlist de Jérémy : suivi des prix, promos, listes partagées, calendrier de l'Avent, achats de Noël, dépenses, cabine d'essayage IA. Elle existe en deux versions qui partagent les mêmes données :

- **Appli PC Windows** (Electron) : `main.js`, `preload.js`, `scraper.js`, `cloud.js`, `tryon.js`.
- **Web app mobile** (PWA sur GitHub Pages, installée sur le téléphone) : `web/` + l'interface React, construite par `scripts/build-pwa.mjs`.

Jérémy parle français : réponds et écris l'interface en français.

## Interfaces

- **Nouvelle interface (par défaut, v2)** : React 19 + Vite 6 + Tailwind v4, dans `ui/`. Composants façon shadcn écrits à la main (`ui/src/components/ui/`), Radix, lucide-react, motion, sonner. Police Hanken Grotesk.
  - Pages : `ui/src/pages/` (Wishlist, Product, Promos, Noel, Depenses, Style, Reglages).
  - Règles métier copiées de l'ancienne appli : `ui/src/lib/wishy.js` et `ui/src/lib/item.js`.
  - Les modules de l'ancienne appli sont importés avec l'alias `@legacy` (= `src/`).
- **Ancienne interface** : `src/index.html`, `src/app.js`, `src/styles.css`. Toujours livrée : réglage « Revenir à l'ancienne interface » (PC : `settings.legacyUI` puis relance ; mobile : dossier `classic/`, choix dans `localStorage['wishy-ui']`). Ne pas la supprimer. Toute nouvelle donnée doit survivre à une modification faite depuis l'ancienne interface (garder les champs inconnus avec `{ ...ancien, ...nouveau }`).

## Style (nouvelle interface)

Look « vitrine » type Shopify : fond blanc, encre #121212, gris #616161, traits #E8E8E6, fond photo #F4F4F1, boutons noirs, un seul accent jaune #FFD21F réservé aux promos et à la progression. Angles droits, pas d'ombres sauf calques flottants, chiffres tabulaires, mode sombre (classe `.dark`). Icônes Lucide, jamais d'emoji comme icône. Cibles tactiles de 44 px, contraste AA, `prefers-reduced-motion` respecté. Espacements 4/8/12/16/24/32/48.

## Données

- API commune `window.api` : préchargement Electron (`preload.js`) ou `web/web-api.js` sur mobile ; données de démo `src/demo-api.js` quand aucune des deux n'est là (aperçu, tests).
- `db = { items, purchases, lists, settings }`. Synchro Supabase par `sync-core.mjs` : chaque ligne est `{ id, data (JSON entier), deleted, updated_at }`, tables `items`, `purchases`, `lists`.
- Listes spéciales : `kind: 'xmas'` (achats de Noël : `people`, `buyers`, cadeaux avec `buyerId`) et listes avec `advent` (calendrier de l'Avent).
- Article : `image` (photo, data URL 600 px max si choisie à la main, `imageOrig` garde celle de la boutique), `shots: [{ id, src }]` (captures pour les acheteurs, 1400 px max, 6 max), `priceManual`, `history`, `alternatives`…
- Stock (vêtements `wish` seulement) : `scraper.js` lit `inStock` (`true` / `false` / `null` = inconnu), `sizes`, `sizesAvailable` ; `stock-core.mjs` décide de l'état (`inStock`, `stockCheckedAt`, `stockSize`, `sizesAvailable`, `lastRestockAt`, `restockAlt`, `restockPushedAt`), sur l'article et ses alternatives. Une lecture `null` ne change jamais l'état ; seule une transition `false` → `true` notifie. `settings.notifyRestock` est synchronisé.
- Copies à garder identiques : `supabase/functions/_shared/scraper.js` et `_shared/stock-core.mjs` (vérifié par `npm test`).
- Supabase, projet `yoavmfamksljxswubxzm`. Fonctions Edge dans `supabase/functions/` (`shared-list` est publique, `verify_jwt` désactivé). La clé privée VAPID est dans la table `app_secrets` : ne jamais la mettre dans le dépôt.

## Commandes

```bash
npm ci
npm run ui:dev          # nouvelle interface avec les données de démo
npm run ui:build        # construit app-ui/ (chargé par Electron s'il existe)
npm test                # stock : lecture des pages, suivi, fonction check-prices
npm start               # appli Electron
node scripts/build-pwa.mjs   # web app dans pwa/ (nouvelle interface + classic/)
```

## Publier

- Web app : un push sur `main` déclenche `.github/workflows/pages.yml` (GitHub Pages).
- Appli PC : monter `version` dans `package.json`, pousser, puis `gh workflow run release.yml --ref main -R jerem57990/Wishy`. L'appli se met à jour seule (electron-updater).
- Fonction Edge modifiée : la redéployer sur Supabase. Un changement de `_shared/scraper.js` concerne `check-prices`, `fetch-product` et `quick-add`.

## Habitudes du projet

- Tester chaque changement dans un vrai navigateur (Playwright) sur PC et mobile, sans erreur console, avant de publier.
- Ne pas appeler d'API tierces non documentées.
- Ne pas changer les fonctionnalités existantes ni le modèle de données sans le dire.
