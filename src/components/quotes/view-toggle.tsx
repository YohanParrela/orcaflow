"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { KanbanSquareIcon, TableIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function ViewToggle({ view }: { view: "tabela" | "kanban" }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const href = (v: string) => {
    const sp = new URLSearchParams(params.toString());
    sp.delete("pagina");
    if (v === "kanban") sp.set("visao", "kanban");
    else sp.delete("visao");
    return `${pathname}${sp.size ? `?${sp}` : ""}`;
  };
  const item = (v: "tabela" | "kanban", label: string, Icon: typeof TableIcon) => (
    <Link
      href={href(v)}
      aria-current={view === v ? "page" : undefined}
      className={cn("flex items-center gap-1.5 rounded-md px-2.5 py-1 text-sm text-muted-foreground", view === v && "bg-background font-medium text-foreground shadow-sm")}
    >
      <Icon className="size-4" /> {label}
    </Link>
  );
  return (
    <nav aria-label="Modo de visualização" className="ml-auto flex rounded-lg bg-muted p-0.5">
      {item("tabela", "Tabela", TableIcon)}
      {item("kanban", "Kanban", KanbanSquareIcon)}
    </nav>
  );
}
