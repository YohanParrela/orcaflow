import { cn } from "@/lib/utils";

/** Marca do OrçaFlow: folha de orçamento com linha de cota. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-7 shrink-0", className)}>
      <rect width="32" height="32" rx="7" className="fill-brand" />
      <path d="M10 7.5h9l4.5 4.5v12.5H10z" className="fill-brand-foreground" />
      <path d="M19 7.5V12h4.5" className="fill-brand/70" />
      <path d="M12.5 16.5h8M12.5 19.5h5.5" strokeWidth="1.6" strokeLinecap="round" className="stroke-brand" />
      <path d="M10 27.5h13.5M10 26v3M23.5 26v3" strokeWidth="1.2" className="stroke-brand-foreground" />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 font-heading text-lg font-semibold tracking-tight", className)}>
      <LogoMark />
      OrçaFlow
    </span>
  );
}
