import { cn } from "@/lib/utils";
import { STATUS_LABEL, type QuoteStatus } from "@/modules/quotes/status";

const STYLES: Record<QuoteStatus, string> = {
  draft: "bg-muted text-muted-foreground",
  sent: "bg-info/12 text-info",
  viewed: "bg-info/12 text-info",
  awaiting_response: "bg-warning/18 text-[color-mix(in_oklch,var(--warning),var(--foreground)_45%)]",
  changes_requested: "bg-warning/18 text-[color-mix(in_oklch,var(--warning),var(--foreground)_45%)]",
  approved: "bg-success/14 text-success",
  rejected: "bg-destructive/10 text-destructive",
  expired: "bg-muted text-muted-foreground line-through decoration-muted-foreground/50",
};

const DOT: Record<QuoteStatus, string> = {
  draft: "bg-muted-foreground/50",
  sent: "bg-info",
  viewed: "bg-info",
  awaiting_response: "bg-warning",
  changes_requested: "bg-warning",
  approved: "bg-success",
  rejected: "bg-destructive",
  expired: "bg-muted-foreground/50",
};

export function StatusBadge({ status, className }: { status: QuoteStatus; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap", STYLES[status], className)}>
      <span className={cn("size-1.5 rounded-full", DOT[status])} aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function StatusDot({ status }: { status: QuoteStatus }) {
  return <span className={cn("inline-block size-2 rounded-full", DOT[status])} aria-hidden="true" />;
}
