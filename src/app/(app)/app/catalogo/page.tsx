import type { Metadata } from "next";
import { BoxesIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { SearchInput } from "@/components/shared/search-input";
import { FilterSelect } from "@/components/shared/filter-select";
import { Pagination } from "@/components/shared/pagination";
import { CatalogSheet } from "@/components/catalog/catalog-sheet";
import { DeleteCatalogButton } from "./delete-catalog-button";
import { requireOrg } from "@/modules/auth/session";
import { CATALOG_PAGE_SIZE, listCatalog, listCategories } from "@/modules/catalog/queries";
import { first, pageParam } from "@/lib/search";
import { formatBRL } from "@/lib/money";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Catálogo" };

export default async function CatalogPage({ searchParams }: PageProps<"/app/catalogo">) {
  const ctx = await requireOrg();
  const sp = await searchParams;
  const q = first(sp.q);
  const kindParam = first(sp.tipo);
  const kind = kindParam === "produto" ? "product" : kindParam === "servico" ? "service" : undefined;
  const category = first(sp.categoria);
  const page = pageParam(sp.pagina);
  const [{ rows, total }, categories] = await Promise.all([
    listCatalog(ctx.org.id, { q, kind, category: category && /^[0-9a-f-]{36}$/.test(category) ? category : undefined, page }),
    listCategories(ctx.org.id),
  ]);
  const categoryNames = categories.map((c) => c.name);
  const filtered = Boolean(q || kind || category);
  const newButton = (
    <Button>
      <PlusIcon /> Novo item
    </Button>
  );

  return (
    <PageContainer>
      <PageHeader
        title="Catálogo"
        description="Produtos e serviços que você usa com frequência, com preço e unidade."
        actions={<CatalogSheet trigger={newButton} categories={categoryNames} />}
      />
      {total === 0 && !filtered ? (
        <EmptyState
          icon={BoxesIcon}
          title="Monte seu catálogo"
          description="Cadastre os serviços e materiais que você mais orça. Eles entram no orçamento com um clique e a IA passa a reconhecê-los."
          action={<CatalogSheet trigger={newButton} categories={categoryNames} />}
        />
      ) : (
        <>
          <div className="mb-4 flex flex-wrap gap-2">
            <SearchInput placeholder="Buscar no catálogo" />
            <FilterSelect param="tipo" label="Filtrar por tipo" allLabel="Todos os tipos" options={[{ value: "servico", label: "Serviços" }, { value: "produto", label: "Produtos" }]} />
            {categories.length > 0 && (
              <FilterSelect param="categoria" label="Filtrar por categoria" allLabel="Todas as categorias" options={categories.map((c) => ({ value: c.id, label: c.name }))} />
            )}
          </div>
          {rows.length === 0 ? (
            <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">Nenhum item encontrado com esses filtros.</p>
          ) : (
            <div className="overflow-hidden rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="pl-4">Item</TableHead>
                    <TableHead className="hidden sm:table-cell">Categoria</TableHead>
                    <TableHead className="text-right">Preço</TableHead>
                    <TableHead className="w-24 pr-4" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((item) => {
                    const cat = item.category as { name: string } | null;
                    return (
                      <TableRow key={item.id} className={cn(!item.is_active && "opacity-55")}>
                        <TableCell className="max-w-0 pl-4 sm:max-w-none">
                          <p className="truncate font-medium">
                            {item.name}
                            {!item.is_active && <span className="ml-2 text-xs font-normal text-muted-foreground">(inativo)</span>}
                          </p>
                          <p className="truncate text-xs text-muted-foreground">
                            {item.kind === "service" ? "Serviço" : "Produto"}
                            {item.description ? ` — ${item.description}` : ""}
                          </p>
                        </TableCell>
                        <TableCell className="hidden text-muted-foreground sm:table-cell">{cat?.name ?? "—"}</TableCell>
                        <TableCell className="text-right whitespace-nowrap">
                          {item.unit_price_cents != null ? formatBRL(item.unit_price_cents) : <span className="text-muted-foreground">variável</span>}
                          <span className="text-xs text-muted-foreground"> /{item.unit}</span>
                        </TableCell>
                        <TableCell className="pr-4">
                          <div className="flex justify-end gap-1">
                            <CatalogSheet
                              categories={categoryNames}
                              values={{ ...item, category: cat?.name ?? null }}
                              trigger={
                                <Button variant="ghost" size="icon-sm" aria-label={`Editar ${item.name}`}>
                                  <PencilIcon />
                                </Button>
                              }
                            />
                            <DeleteCatalogButton id={item.id} name={item.name}>
                              <Button variant="ghost" size="icon-sm" aria-label={`Excluir ${item.name}`}>
                                <Trash2Icon />
                              </Button>
                            </DeleteCatalogButton>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
          <Pagination page={page} total={total} pageSize={CATALOG_PAGE_SIZE} basePath="/app/catalogo" params={{ q, tipo: kindParam, categoria: category }} />
        </>
      )}
    </PageContainer>
  );
}
