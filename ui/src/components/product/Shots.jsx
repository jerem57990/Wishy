// Captures d'écran jointes à un article, surtout pour les cadeaux : la bonne taille, la couleur,
// le modèle exact… Elles s'affichent sur la liste partagée. Stockées sur l'article : shots: [{ id, src }].
import { useState } from 'react';
import * as D from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, ImagePlus, X } from 'lucide-react';
import { toast } from 'sonner';
import { MAX_SHOTS, newShotId, shotToDataUrl, updateItem } from '@/lib/item';
import { cn } from '@/lib/utils';

// lit plusieurs fichiers choisis, en respectant la limite
export async function readShots(files, already = 0) {
  const room = MAX_SHOTS - already;
  const list = [...(files || [])].filter((f) => f.type.startsWith('image/'));
  if (list.length > room) toast.error(room > 0 ? `${MAX_SHOTS} captures maximum : seules les ${room} premières sont ajoutées` : `${MAX_SHOTS} captures maximum par article`);
  const out = [];
  for (const f of list.slice(0, Math.max(0, room))) { const src = await shotToDataUrl(f); if (src) out.push({ id: newShotId(), src }); }
  return out;
}

export function Lightbox({ shots, index, onClose }) {
  const [i, setI] = useState(index);
  if (index == null || !shots.length) return null;
  const go = (d) => setI((x) => (x + d + shots.length) % shots.length);
  return (
    <D.Root open onOpenChange={(o) => !o && onClose()}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/90 data-[state=open]:animate-[fade-in_.2s_ease]" />
        <D.Content aria-describedby={undefined} onKeyDown={(e) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 outline-none md:p-12">
          <D.Title className="sr-only">Capture {i + 1} sur {shots.length}</D.Title>
          <img src={shots[i].src} alt={`Capture ${i + 1} sur ${shots.length}`} className="max-h-full max-w-full object-contain" />
          <D.Close aria-label="Fermer" className="absolute right-3 top-[max(12px,env(safe-area-inset-top))] grid size-11 cursor-pointer place-items-center bg-white/10 text-white hover:bg-white/20"><X className="size-5" /></D.Close>
          {shots.length > 1 && (
            <>
              <button aria-label="Capture précédente" onClick={() => go(-1)} className="absolute left-2 top-1/2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center bg-white/10 text-white hover:bg-white/20"><ChevronLeft className="size-6" /></button>
              <button aria-label="Capture suivante" onClick={() => go(1)} className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 cursor-pointer place-items-center bg-white/10 text-white hover:bg-white/20"><ChevronRight className="size-6" /></button>
              <span className="absolute bottom-[max(16px,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 text-sm text-white/80 tabular">{i + 1} / {shots.length}</span>
            </>
          )}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

// grille de vignettes + bouton d'ajout (sert à la page article et au formulaire de création)
export function ShotsEditor({ shots, onAdd, onRemove, size = 'md' }) {
  const [open, setOpen] = useState(null);
  const full = shots.length >= MAX_SHOTS;
  const tile = size === 'sm' ? 'w-16' : 'w-20 md:w-24';
  return (
    <div className="flex flex-wrap gap-2">
      {shots.map((s, i) => (
        <div key={s.id} className={cn('relative aspect-[3/4] bg-photo', tile)}>
          <button type="button" onClick={() => setOpen(i)} aria-label={`Voir la capture ${i + 1}`} className="absolute inset-0 cursor-zoom-in">
            <img src={s.src} alt="" className="size-full object-cover object-top" />
          </button>
          <button type="button" onClick={() => onRemove(s.id)} aria-label={`Supprimer la capture ${i + 1}`}
            className="absolute -right-2 -top-2 grid size-8 cursor-pointer place-items-center bg-cta text-cta-ink after:absolute after:-inset-1.5 after:content-['']"><X className="size-4" /></button>
        </div>
      ))}
      {!full && (
        <label className={cn('flex aspect-[3/4] cursor-pointer flex-col items-center justify-center gap-1 border border-dashed border-line-strong text-center text-[12px] font-medium text-ink-2 hover:border-ink hover:text-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ink', tile)}>
          <ImagePlus className="size-5" strokeWidth={1.6} />Ajouter
          <input type="file" accept="image/*" multiple className="sr-only" onChange={async (e) => { const add = await readShots(e.target.files, shots.length); e.target.value = ''; if (add.length) onAdd(add); }} />
        </label>
      )}
      <Lightbox key={open} shots={shots} index={open} onClose={() => setOpen(null)} />
    </div>
  );
}

// bloc de la page article
export function Shots({ it, reload, compact }) {
  const shots = it.shots || [];
  const save = async (next, msg) => { await updateItem(it.id, { shots: next }); await reload?.(); toast(msg); };
  return (
    <section className="flex flex-col gap-3" aria-labelledby={`shots-${it.id}`}>
      <div>
        <h2 id={`shots-${it.id}`} className="m-0 text-[15px] font-semibold">Captures pour les acheteurs</h2>
        {!compact && <p className="m-0 mt-1 text-[13px] text-ink-2">Visibles sur tes listes partagées : la bonne taille, la couleur ou le modèle exact.</p>}
      </div>
      <ShotsEditor shots={shots} size={compact ? 'sm' : 'md'}
        onAdd={(add) => save([...shots, ...add], add.length > 1 ? `${add.length} captures ajoutées` : 'Capture ajoutée')}
        onRemove={(id) => save(shots.filter((s) => s.id !== id), 'Capture supprimée')} />
    </section>
  );
}
