import { cn } from '@/lib/utils';

export function Input({ className, ...props }) {
  return (
    <input
      className={cn(
        'h-12 w-full border border-line-strong bg-page px-4 text-base text-ink placeholder:text-ink-2/80 outline-none transition-[border-color,box-shadow] duration-150 focus:border-ink focus:shadow-[inset_0_0_0_1px_var(--w-ink)] aria-invalid:border-danger',
        className,
      )}
      {...props}
    />
  );
}
