import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, FileTextIcon, PencilIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { ClientSheet } from "@/components/clients/client-sheet";
import { StatusBadge } from "@/components/quotes/status-badge";
import { DeleteClientButton } from "./delete-client-button";
import { requireOrg } from "@/modules/auth/session";
import { getClientWithQuotes } from "@/modules/clients/queries";
import { formatBRL } from "@/lib/money";
import { formatDate, formatDocument, formatPhone, whatsappLink } from "@/lib/format";
import type { Address } from "@/modules/orgs/schemas";

export const metadata: Metadata = { title: "Cliente" };

export default async function ClientPage({ params }: PageProps<"/app/clientes/[id]">) {
  const ctx = await requireOrg();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const data = await getClientWithQuotes(ctx.org.id, id);
  if (!data) notFound();
  const { client, quotes } = data;
  const address = client.address as Address;
  const addressText = [address.street && `${address.street}${address.number ? `, ${address.number}` : ""}`, address.district, address.city && `${address.city}${address.state ? `/${address.state}` : ""}`]
    .filter(Boolean)
    .join(" · ");

  return (
    <PageContainer className="max-w-4xl">
      <Link href="/app/clientes" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" /> Clientes
      </Link>
      <PageHeader
        title={client.name}
        description={client.company ?? undefined}
        actions={
          <>
            <ClientSheet
              values={{ ...client, address }}
              trigger={
                <Button variant="outline">
                  <PencilIcon /> Editar
                </Button>
              }
            />
            <DeleteClientButton id={client.id} name={client.name}>
              <Button variant="ghost" aria-label="Excluir cliente">
                <Trash2Icon />
              </Button>
            </DeleteClientButton>
            <Button render={<Link href={`/app/orcamentos/novo?cliente=${client.id}`} />} nativeButton={false}>
              <PlusIcon /> Novo orçamento
            </Button>
          </>
        }
      />

      <dl className="grid gap-x-8 gap-y-4 rounded-xl border p-5 text-sm sm:grid-cols-2">
        <Info label="Telefone">
          {client.phone ? (
            <a className="underline-offset-4 hover:underline" href={whatsappLink(`Olá, ${client.name.split(" ")[0]}!`, client.phone)} target="_blank" rel="noopener noreferrer">
              {formatPhone(client.phone)}
            </a>
          ) : null}
        </Info>
        <Info label="E-mail">{client.email && <a className="underline-offset-4 hover:underline" href={`mailto:${client.email}`}>{client.email}</a>}</Info>
        <Info label="CPF/CNPJ">{formatDocument(client.document)}</Info>
        <Info label="Endereço">{addressText}</Info>
        {client.notes && (
          <Info label="Observações" className="sm:col-span-2">
            <span className="whitespace-pre-line">{client.notes}</span>
          </Info>
        )}
      </dl>

      <h2 className="mt-10 mb-3 text-lg font-semibold">Histórico de orçamentos</h2>
      {quotes.length === 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-dashed p-6 text-sm text-muted-foreground">
          <FileTextIcon className="size-5" /> Nenhum orçamento para este cliente ainda.
        </div>
      ) : (
        <ul className="divide-y rounded-xl border">
          {quotes.map((q) => (
            <li key={q.id}>
              <Link href={`/app/orcamentos/${q.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 hover:bg-muted/40">
                <span className="w-28 text-xs text-muted-foreground">{q.code}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{q.title}</span>
                <StatusBadge status={q.status} />
                <span className="w-24 text-xs text-muted-foreground">{formatDate(q.created_at)}</span>
                <span className="w-28 text-right font-medium">{formatBRL(q.total_cents)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </PageContainer>
  );
}

function Info({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5">{children || "—"}</dd>
    </div>
  );
}
