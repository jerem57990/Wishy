// Accordéon (base shadcn/ui sur Radix) : sections repliables d'une fiche produit
import * as A from '@radix-ui/react-accordion';
import { cn } from '@/lib/utils';

export const Accordion = ({ className, ...p }) => <A.Root className={cn('border-t border-line', className)} {...p} />;
export function AccordionItem({ value, title, meta, children }) {
  return (
    <A.Item value={value} className="border-b border-line">
      <A.Header className="m-0">
        <A.Trigger className="group flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 py-3 text-left text-base font-medium text-ink">
          <span>{title}{meta && <span className="ml-2 font-normal text-ink-2">{meta}</span>}</span>
          <svg aria-hidden="true" viewBox="0 0 20 20" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <path d="M4 10h12" />
            <path d="M10 4v12" className="origin-center transition-transform duration-200 group-data-[state=open]:scale-y-0" />
          </svg>
        </A.Trigger>
      </A.Header>
      <A.Content className="overflow-hidden data-[state=closed]:animate-[acc-up_.2s_ease] data-[state=open]:animate-[acc-down_.25s_var(--ease-out-soft)]">
        <div className="pb-6 pt-1">{children}</div>
      </A.Content>
    </A.Item>
  );
}
