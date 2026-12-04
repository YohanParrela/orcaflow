import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { QuoteEditor } from "@/components/quotes/editor/quote-editor";
import { StatusBadge } from "@/components/quotes/status-badge";
import { requireOrg } from "@/modules/auth/session";
import { getQuote } from "@/modules/quotes/queries";
import { stateFromQuote } from "@/modules/quotes/editor-state";
import { STATUS_LABEL } from "@/modules/quotes/status";

export const metadata: Metadata = { title: "Editar orçamento" };

export default async function EditQuotePage({ params }: PageProps<"/app/orcamentos/[id]/editar">) {
  const ctx = await requireOrg();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const data = await getQuote(ctx.org.id, id);
  if (!data) notFound();
  const { quote, items } = data;

  const revision = ["approved", "rejected", "changes_requested", "expired"].includes(quote.status)
    ? `Este orçamento está "${STATUS_LABEL[quote.status]}". Ao salvar, a versão ${quote.version} fica preservada no histórico e uma nova versão (v${quote.version + 1}) volta para rascunho.`
    : ["sent", "viewed", "awaiting_response"].includes(quote.status)
      ? "Este orçamento já foi compartilhado. As alterações aparecem imediatamente para o cliente no link."
      : null;

  return (
    <PageContainer>
      <Link href={`/app/orcamentos/${id}`} className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" /> {quote.code}
      </Link>
      <PageHeader title={`Editar ${quote.code}`}>
        <div className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
          <StatusBadge status={quote.status} /> Versão {quote.version}
        </div>
      </PageHeader>
      <QuoteEditor initial={stateFromQuote(quote, items)} quoteId={id} revisionNotice={revision} />
    </PageContainer>
  );
}
