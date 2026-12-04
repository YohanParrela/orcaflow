import type { Metadata } from "next";
import Link from "next/link";
import { FileTextIcon, PlusIcon, SparklesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { SearchInput } from "@/components/shared/search-input";
import { FilterSelect } from "@/components/shared/filter-select";
import { Pagination } from "@/components/shared/pagination";
import { StatusBadge } from "@/components/quotes/status-badge";
import { ViewToggle } from "@/components/quotes/view-toggle";
import { KanbanBoard } from "@/components/quotes/kanban-board";
import { createClient } from "@/lib/supabase/server";
import { first, pageParam } from "@/lib/search";
import { formatBRL } from "@/lib/money";
import { formatDate, formatRelative } from "@/lib/format";
import { requireOrg } from "@/modules/auth/session";
import { listQuotes, type QuoteListFilters } from "@/modules/quotes/queries";
import { STATUS_LABEL, STATUS_ORDER, isQuoteStatus } from "@/modules/quotes/status";

export const metadata: Metadata = { title: "Orçamentos" };

const SORTS = [
  { value: "recentes", label: "Atualizados recentemente" },
  { value: "antigos", label: "Mais antigos" },
  { value: "maior-valor", label: "Maior valor" },
  { value: "menor-valor", label: "Menor valor" },
  { value: "validade", label: "Vencem primeiro" },
];

export default async function QuotesPage({ searchParams }: PageProps<"/app/orcamentos">) {
  const ctx = await requireOrg();
  const sp = await searchParams;
  const view = first(sp.visao) === "kanban" ? "kanban" : "tabela";
  const statusParam = first(sp.status);
  const sortParam = first(sp.ordem);
  const filters: QuoteListFilters = {
    q: first(sp.q),
    status: isQuoteStatus(statusParam) ? statusParam : undefined,
    sort: SORTS.some((s) => s.value === sortParam) ? (sortParam as QuoteListFilters["sort"]) : undefined,
    page: pageParam(sp.pagina),
    pageSize: view === "kanban" ? 300 : 25,
  };

  // expira orçamentos vencidos (fallback caso o agendamento diário não esteja ativo)
  const supabase = await createClient();
  await supabase.rpc("expire_org_quotes", { p_org: ctx.org.id });

  const { rows, total } = await listQuotes(ctx.org.id, filters);
  const filtered = Boolean(filters.q || filters.status);

  const actions = (
    <>
      <Button variant="outline" render={<Link href="/app/orcamentos/novo?modo=ia" />} nativeButton={false}>
        <SparklesIcon /> Criar com IA
      </Button>
      <Button render={<Link href="/app/orcamentos/novo" />} nativeButton={false}>
        <PlusIcon /> Novo orçamento
      </Button>
    </>
  );

  return (
    <PageContainer className={view === "kanban" ? "max-w-none" : undefined}>
      <PageHeader title="Orçamentos" description="Acompanhe cada proposta, do rascunho à resposta do cliente." actions={actions} />
      {total === 0 && !filtered ? (
        <EmptyState
          icon={FileTextIcon}
          title="Nenhum orçamento ainda"
          description="Monte o primeiro em poucos minutos — item a item ou descrevendo o serviço para a IA organizar."
          action={<div className="flex flex-wrap justify-center gap-2">{actions}</div>}
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <SearchInput placeholder="Buscar por número, título ou cliente" />
            {view === "tabela" && (
              <FilterSelect param="status" label="Filtrar por status" allLabel="Todos os status" options={STATUS_ORDER.map((s) => ({ value: s, label: STATUS_LABEL[s] }))} />
            )}
            {view === "tabela" && <FilterSelect param="ordem" label="Ordenar" allLabel="Ordenar: recentes" options={SORTS.slice(1)} />}
            <ViewToggle view={view} />
          </div>
          {rows.length === 0 ? (
            <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">Nenhum orçamento encontrado com esses filtros.</p>
          ) : view === "kanban" ? (
            <KanbanBoard quotes={rows.map((r) => ({ ...r, clientName: (r.client_snapshot as { name?: string }).name ?? null }))} />
          ) : (
            <div className="overflow-hidden rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="pl-4">Orçamento</TableHead>
                    <TableHead className="hidden md:table-cell">Cliente</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="hidden lg:table-cell">Validade</TableHead>
                    <TableHead className="pr-4 text-right">Valor</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((q) => (
                    <TableRow key={q.id} className="relative">
                      <TableCell className="max-w-0 pl-4 md:max-w-none">
                        <Link href={`/app/orcamentos/${q.id}`} className="block truncate font-medium after:absolute after:inset-0 focus-visible:underline focus-visible:outline-none">
                          {q.title}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          {q.code} · atualizado {formatRelative(q.updated_at)}
                        </p>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">{(q.client_snapshot as { name?: string }).name ?? "—"}</TableCell>
                      <TableCell>
                        <StatusBadge status={q.status} />
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">{formatDate(q.valid_until)}</TableCell>
                      <TableCell className="pr-4 text-right font-medium whitespace-nowrap">{formatBRL(q.total_cents)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {view === "tabela" && (
            <Pagination page={filters.page!} total={total} pageSize={25} basePath="/app/orcamentos" params={{ q: filters.q, status: statusParam, ordem: sortParam }} />
          )}
        </>
      )}
    </PageContainer>
  );
}
