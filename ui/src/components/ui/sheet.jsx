// Panneau qui glisse (base shadcn/ui « Sheet », sur Radix Dialog : focus piégé, Échap, lecteurs d'écran)
import * as D from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Sheet = D.Root;
export const SheetTitle = D.Title;
export const SheetDescription = D.Description;

export function SheetContent({ className, children, ...props }) {
  return (
    <D.Portal>
      <D.Overlay className="fixed inset-0 z-40 bg-black/45 data-[state=open]:animate-[fade-in_.2s_ease] data-[state=closed]:animate-[fade-out_.15s_ease]" />
      <D.Content
        className={cn(
          'fixed z-50 flex flex-col overflow-y-auto bg-page text-ink outline-none',
          // téléphone : feuille qui monte du bas ; PC : panneau à droite
          'inset-x-0 bottom-0 max-h-[92dvh] data-[state=open]:animate-[sheet-up_.32s_var(--ease-out-soft)] data-[state=closed]:animate-[sheet-down_.2s_ease-in]',
          'md:inset-y-0 md:left-auto md:right-0 md:max-h-none md:w-[480px] md:data-[state=open]:animate-[sheet-left_.32s_var(--ease-out-soft)] md:data-[state=closed]:animate-[sheet-right_.2s_ease-in]',
          className,
        )}
        {...props}
      >
        {children}
        <D.Close aria-label="Fermer" className="absolute right-2 top-2 grid size-11 place-items-center text-ink hover:bg-soft cursor-pointer">
          <X className="size-5" />
        </D.Close>
      </D.Content>
    </D.Portal>
  );
}
