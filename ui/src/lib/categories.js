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
