import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';

// Mode sombre : suit le système, et change en direct
const dark = window.matchMedia('(prefers-color-scheme: dark)');
const root = document.documentElement;
// data-theme (posé par certains lecteurs) a priorité sur le réglage du système
const applyTheme = () => root.classList.toggle('dark', root.dataset.theme ? root.dataset.theme === 'dark' : dark.matches);
new MutationObserver(applyTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
applyTheme();
dark.addEventListener('change', applyTheme);

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);
