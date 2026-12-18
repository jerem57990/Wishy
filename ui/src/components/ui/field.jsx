// Champ avec libellé, liste déroulante native (meilleure sur iPhone), zone de texte
import { cn } from '@/lib/utils';

export function Field({ label, hint, className, children }) {
  return (
    <label className={cn('flex flex-col gap-1.5 text-[13px] text-ink-2', className)}>
      <span>{label}</span>
      {children}
      {hint && <span className="text-[13px] text-ink-2">{hint}</span>}
    </label>
  );
}
export function Select({ className, children, ...p }) {
  return (
    <select className={cn("h-12 w-full cursor-pointer appearance-none border border-line-strong bg-page bg-[url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%23888' stroke-width='1.6' viewBox='0 0 24 24'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")] bg-[right_14px_center] bg-no-repeat px-4 pr-10 text-base text-ink outline-none focus:border-ink focus:shadow-[inset_0_0_0_1px_var(--w-ink)]", className)} {...p}>{children}</select>
  );
}
export function Textarea({ className, ...p }) {
  return <textarea className={cn('min-h-24 w-full resize-y border border-line-strong bg-page px-4 py-3 text-base text-ink outline-none placeholder:text-ink-2/80 focus:border-ink focus:shadow-[inset_0_0_0_1px_var(--w-ink)]', className)} {...p} />;
}
