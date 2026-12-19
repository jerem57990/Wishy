// Catégories : mêmes clés que l'app actuelle, icônes Lucide à la place des emojis
import { Shirt, Gamepad2, Laptop, Sofa, BookOpen, Trophy, SprayCan, Gift, Sparkles } from 'lucide-react';

export const CATS = {
  vetements: { label: 'Vêtements', Icon: Shirt },
  jeux: { label: 'Jeux vidéo', Icon: Gamepad2 },
  tech: { label: 'Tech', Icon: Laptop },
  maison: { label: 'Maison', Icon: Sofa },
  livres: { label: 'Livres', Icon: BookOpen },
  sport: { label: 'Sport', Icon: Trophy },
  parfums: { label: 'Parfums', Icon: SprayCan },
  cadeaux: { label: 'Cartes cadeaux', Icon: Gift },
  autre: { label: 'Autre', Icon: Sparkles },
};
export const catOf = (it) => CATS[it.category] || CATS.autre;

// Catégories avec emoji et couleur, pour l'export Word (src/export-docx.js) qui les attend ainsi
export const LEGACY_CATS = {
  vetements: { label: 'Vêtements', emoji: '👕', color: '#ff4f81' }, jeux: { label: 'Jeux vidéo', emoji: '🎮', color: '#4f7cff' },
  tech: { label: 'Tech', emoji: '💻', color: '#17171c' }, maison: { label: 'Maison', emoji: '🛋️', color: '#0fae7b' },
  livres: { label: 'Livres', emoji: '📚', color: '#a35cff' }, sport: { label: 'Sport', emoji: '⚽', color: '#ff8a3d' },
  parfums: { label: 'Parfums', emoji: '🌸', color: '#e05aa8' }, cadeaux: { label: 'Cartes cadeaux', emoji: '🎁', color: '#ff6b4a' },
  autre: { label: 'Autre', emoji: '✨', color: '#f5b800' },
};
