import { formatDateTime } from "@/lib/format";
import { STATUS_LABEL, isQuoteStatus } from "@/modules/quotes/status";
import { cn } from "@/lib/utils";

type Activity = { id: number; event: string; actor_type: "user" | "client" | "system"; data: unknown; created_at: string };

function describe(a: Activity): string {
  const d = (a.data ?? {}) as Record<string, unknown>;
  switch (a.event) {
    case "created":
      return d.ai ? "Orçamento criado com ajuda da IA" : "Orçamento criado";
    case "updated":
      return "Orçamento editado";
    case "duplicated":
      return `Duplicado a partir de ${d.from}`;
    case "link_created":
      return "Link de compartilhamento gerado";
    case "link_revoked":
      return "Link de compartilhamento desativado";
    case "viewed":
      return "Cliente abriu o orçamento";
    case "client_approved":
      return `${d.name ?? "Cliente"} aprovou a versão ${d.version}`;
    case "client_rejected":
      return `${d.name ?? "Cliente"} recusou o orçamento`;
    case "client_changes_requested":
      return `${d.name ?? "Cliente"} pediu alterações`;
    case "revision_created":
      return `Nova versão criada (v${d.version})`;
    case "expired":
      return "Validade vencida — orçamento expirado";
    case "status_changed":
      return `Status alterado para “${isQuoteStatus(d.to) ? STATUS_LABEL[d.to] : d.to}”`;
    default:
      return a.event;
  }
}

export function Timeline({ activities }: { activities: Activity[] }) {
  if (!activities.length) return <p className="text-sm text-muted-foreground">Sem atividades.</p>;
  return (
    <ol className="relative grid gap-4 border-l pl-4">
      {activities.map((a) => (
        <li key={a.id} className="relative text-sm">
          <span
            className={cn(
              "absolute top-1.5 -left-[1.3rem] size-2 rounded-full ring-4 ring-background",
              a.actor_type === "client" ? "bg-brand" : a.actor_type === "system" ? "bg-muted-foreground/50" : "bg-foreground/70",
            )}
            aria-hidden="true"
          />
          <p>{describe(a)}</p>
          <p className="text-xs text-muted-foreground">{formatDateTime(a.created_at)}</p>
        </li>
      ))}
    </ol>
  );
}
