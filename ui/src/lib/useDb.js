import { useEffect, useState, useCallback } from 'react';
import api from './api.js';

// Charge la base Wishy et se met à jour dès qu'elle change (synchro, vérification des prix…)
export function useDb() {
  const [db, setDb] = useState(null);
  const reload = useCallback(async () => setDb(await api.getDb()), []);
  useEffect(() => {
    reload();
    api.on('db:changed', (d) => (d && d.items ? setDb(d) : reload()));
  }, [reload]);
  return [db, reload];
}

// Réglage « réduire les animations » du système
export function useReducedMotion() {
  const [r, setR] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    const f = () => setR(m.matches);
    m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);
  return r;
}
