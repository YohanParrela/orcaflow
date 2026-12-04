import type { Metadata } from "next";
import Link from "next/link";
import { PlusIcon, UsersIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { EmptyState } from "@/components/layout/empty-state";
import { SearchInput } from "@/components/shared/search-input";
import { Pagination } from "@/components/shared/pagination";
import { ClientSheet } from "@/components/clients/client-sheet";
import { requireOrg } from "@/modules/auth/session";
import { listClients, PAGE_SIZE } from "@/modules/clients/queries";
import { first, pageParam } from "@/lib/search";
import { formatDocument, formatPhone } from "@/lib/format";

export const metadata: Metadata = { title: "Clientes" };

export default async function ClientsPage({ searchParams }: PageProps<"/app/clientes">) {
  const ctx = await requireOrg();
  const sp = await searchParams;
  const q = first(sp.q);
  const page = pageParam(sp.pagina);
  const { rows, total } = await listClients(ctx.org.id, { q, page });
  const newButton = (
    <Button>
      <PlusIcon /> Novo cliente
    </Button>
  );

  return (
    <PageContainer>
      <PageHeader
        title="Clientes"
        description="Quem recebe seus orçamentos. Os dados são copiados para cada orçamento emitido."
        actions={<ClientSheet trigger={newButton} openParam="novo" />}
      />
      {total === 0 && !q ? (
        <EmptyState
          icon={UsersIcon}
          title="Cadastre seu primeiro cliente"
          description="Com o cliente salvo, você escolhe ele em segundos ao montar um orçamento e acompanha o histórico de propostas."
          action={<ClientSheet trigger={newButton} />}
        />
      ) : (
        <>
          <div className="mb-4">
            <SearchInput placeholder="Buscar por nome, empresa, e-mail ou telefone" />
          </div>
          {rows.length === 0 ? (
            <p className="rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
              Nenhum cliente encontrado para “{q}”.
            </p>
          ) : (
            <div className="overflow-hidden rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="pl-4">Nome</TableHead>
                    <TableHead className="hidden md:table-cell">Contato</TableHead>
                    <TableHead className="hidden lg:table-cell">CPF/CNPJ</TableHead>
                    <TableHead className="pr-4 text-right">Orçamentos</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((c) => (
                    <TableRow key={c.id} className="relative">
                      <TableCell className="pl-4">
                        <Link href={`/app/clientes/${c.id}`} className="font-medium after:absolute after:inset-0 focus-visible:underline focus-visible:outline-none">
                          {c.name}
                        </Link>
                        {c.company && <p className="text-xs text-muted-foreground">{c.company}</p>}
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        {[formatPhone(c.phone), c.email].filter(Boolean).join(" · ") || "—"}
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">{formatDocument(c.document) || "—"}</TableCell>
                      <TableCell className="pr-4 text-right">{c.quoteCount}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          <Pagination page={page} total={total} pageSize={PAGE_SIZE} basePath="/app/clientes" params={{ q }} />
        </>
      )}
    </PageContainer>
  );
}
