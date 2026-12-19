// Accès aux données : la même API que l'interface actuelle.
// - Electron : window.api (preload.js)
// - web app iPhone : window.api posé par web-boot.js
// - navigateur seul : API de démonstration
import { illustrations } from './preview-images.js';

let api = window.api;
export const isDemo = !api;
if (!api) {
  const demo = (await import('@legacy/demo-api.js')).default;
  // En démo, des visuels dessinés remplacent les images d'exemple
  const getDb = demo.getDb;
  demo.getDb = async () => {
    const db = await getDb();
    for (const it of db.items) if (illustrations[it.id]) it.image = illustrations[it.id];
    return db;
  };
  api = demo;
}
export default api;
