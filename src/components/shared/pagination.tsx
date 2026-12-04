import Link from "next/link";
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Pagination({ page, total, pageSize, basePath, params }: { page: number; total: number; pageSize: number; basePath: string; params: Record<string, string | undefined> }) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;
  const href = (p: number) => {
    const sp = new URLSearchParams(Object.entries(params).filter(([, v]) => v) as [string, string][]);
    if (p > 1) sp.set("pagina", String(p));
    else sp.delete("pagina");
    return `${basePath}${sp.size ? `?${sp}` : ""}`;
  };
  return (
    <nav aria-label="Paginação" className="flex items-center justify-between pt-4 text-sm text-muted-foreground">
      <span>
        Página {page} de {pages} · {total} registros
      </span>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} render={page > 1 ? <Link href={href(page - 1)} /> : undefined} nativeButton={page <= 1}>
          <ChevronLeftIcon /> Anterior
        </Button>
        <Button variant="outline" size="sm" disabled={page >= pages} render={page < pages ? <Link href={href(page + 1)} /> : undefined} nativeButton={page >= pages}>
          Próxima <ChevronRightIcon />
        </Button>
      </div>
    </nav>
  );
}
