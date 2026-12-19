// Fenêtre de dialogue (base shadcn/ui sur Radix) : feuille qui monte sur téléphone, fenêtre centrée sur PC
import { useState } from 'react';
import * as D from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

export function Dialog({ open, onOpenChange, title, description, children, wide }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-40 bg-black/45 data-[state=open]:animate-[fade-in_.2s_ease]" />
        <D.Content className={cn('fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto bg-page p-6 pb-[max(24px,env(safe-area-inset-bottom))] text-ink outline-none data-[state=open]:animate-[sheet-up_.3s_var(--ease-out-soft)] md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:data-[state=open]:animate-[fade-in_.2s_ease]', wide ? 'md:w-[min(640px,calc(100vw-32px))]' : 'md:w-[min(500px,calc(100vw-32px))]')}>
          <D.Title className="m-0 pr-10 text-2xl font-semibold tracking-[-.02em]">{title}</D.Title>
          <D.Description className={cn('mb-0 mt-1 text-[15px] text-ink-2', !description && 'sr-only')}>{description || title}</D.Description>
          <div className="mt-5">{children}</div>
          <D.Close aria-label="Fermer" className="absolute right-3 top-3 grid size-11 cursor-pointer place-items-center hover:bg-soft"><X className="size-5" /></D.Close>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}

// Remplace window.prompt : un champ, un bouton d'action. ask = { title, label, value, ok, danger, confirmWord, onOk }
export function AskDialog({ ask, onClose }) {
  const [v, setV] = useState(ask?.value ?? '');
  if (!ask) return null;
  const valid = ask.confirmWord ? v.trim().toUpperCase() === ask.confirmWord : ask.allowEmpty || v.trim() !== '';
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={ask.title} description={ask.description}>
      <form onSubmit={(e) => { e.preventDefault(); if (!valid) return; ask.onOk(v.trim()); onClose(); }} className="flex flex-col gap-5">
        <label className="flex flex-col gap-1.5 text-[13px] text-ink-2">{ask.label}
          <Input autoFocus value={v} onChange={(e) => setV(e.target.value)} placeholder={ask.placeholder} maxLength={ask.maxLength || 120} type={ask.type || 'text'} inputMode={ask.type === 'number' ? 'decimal' : undefined} />
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Annuler</Button>
          <Button type="submit" disabled={!valid} className={ask.danger ? 'bg-danger text-white hover:bg-danger/85' : ''}>{ask.ok || 'OK'}</Button>
        </div>
      </form>
    </Dialog>
  );
}
