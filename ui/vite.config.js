// Nouvelle interface Wishy (React + Tailwind + composants shadcn/ui).
// Elle utilise la même API que l'ancienne interface : window.api (Electron ou web app iPhone),
// ou l'API de démonstration quand on l'ouvre dans un simple navigateur.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';

export default defineConfig({
  root: __dirname,
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': path.resolve(__dirname, 'src'), '@legacy': path.resolve(__dirname, '../src') } },
  build: { outDir: process.env.WISHY_OUT || path.resolve(__dirname, 'dist'), emptyOutDir: true, target: 'es2022' },
  server: { port: 5180 },
});
