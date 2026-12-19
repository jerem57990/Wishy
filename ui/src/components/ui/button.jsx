// Bouton (base shadcn/ui), adapté au style « vitrine » de Wishy : coins droits, noir pour l'action principale
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-[.98] disabled:pointer-events-none disabled:opacity-45 cursor-pointer [&_svg]:size-[18px] [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-cta text-cta-ink hover:bg-cta-hover',
        outline: 'border border-ink bg-transparent text-ink hover:bg-soft',
        ghost: 'text-ink hover:bg-soft',
        link: 'text-ink underline underline-offset-4 hover:text-ink-2',
        chip: 'border border-line-strong bg-page text-ink font-medium hover:border-ink aria-pressed:border-cta aria-pressed:bg-cta aria-pressed:text-cta-ink',
      },
      size: {
        default: 'h-12 px-6 text-[15px]',
        lg: 'h-14 px-7 text-base',
        sm: 'h-11 px-4 text-[15px]',
        icon: 'size-11',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
);

export function Button({ className, variant, size, asChild = false, ...props }) {
  const Comp = asChild ? Slot : 'button';
  return <Comp className={cn(buttonVariants({ variant, size }), className)} {...props} />;
}
