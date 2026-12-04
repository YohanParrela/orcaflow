import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeftIcon, EyeIcon, MessageSquareQuoteIcon } from "lucide-react";
import { PageContainer } from "@/components/layout/page-header";
import { QuoteDocument } from "@/components/quotes/quote-document";
import { QuoteActions } from "@/components/quotes/quote-actions";
import { ShareDialog } from "@/components/quotes/share-dialog";
import { StatusBadge } from "@/components/quotes/status-badge";
import { Timeline } from "@/components/quotes/timeline";
import { publicEnv } from "@/lib/env";
import { formatBRL } from "@/lib/money";
import { formatDateTime } from "@/lib/format";
import { canManageOrg, requireOrg } from "@/modules/auth/session";
import { getQuote, getQuoteTimeline } from "@/modules/quotes/queries";
import { documentFromQuote } from "@/modules/quotes/document-loader";
import { decryptToken } from "@/modules/public-links/token";

export async function generateMetadata({ params }: PageProps<"/app/orcamentos/[id]">): Promise<Metadata> {
  const ctx = await requireOrg();
  const { id } = await params;
  const data = /^[0-9a-f-]{36}$/.test(id) ? await getQuote(ctx.org.id, id) : null;
  return { title: data ? `${data.quote.code} · ${data.quote.title}` : "Orçamento" };
}

const RESPONSE_LABEL = { approved: "aprovou", rejected: "recusou", changes_requested: "pediu alterações" } as const;

export default async function QuotePage({ params }: PageProps<"/app/orcamentos/[id]">) {
  const ctx = await requireOrg();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [data, timeline] = await Promise.all([getQuote(ctx.org.id, id), getQuoteTimeline(ctx.org.id, id)]);
  if (!data) notFound();
  const { quote, items } = data;
  const doc = documentFromQuote(ctx, quote, items);
  const token = decryptToken(timeline.activeLink?.token_ciphertext);
  const snap = quote.client_snapshot as { name?: string; phone?: string | null };
  const orgName = ctx.org.trade_name || ctx.org.name;
  const lastResponse = timeline.responses[0];
  const firstName = snap.name?.split(" ")[0];

  return (
    <PageContainer>
      <Link href="/app/orcamentos" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" /> Orçamentos
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4 pb-6">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
            <span>{quote.code}</span>
            {quote.version > 1 && <span>· v{quote.version}</span>}
            <StatusBadge status={quote.status} />
          </div>
          <h1 className="mt-1 text-2xl font-semibold">{quote.title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {snap.name ?? "Sem cliente"} · <span className="font-medium text-foreground">{formatBRL(quote.total_cents)}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <QuoteActions quoteId={quote.id} status={quote.status} canDelete={canManageOrg(ctx.role)} />
          <ShareDialog
            quoteId={quote.id}
            appUrl={publicEnv.NEXT_PUBLIC_APP_URL}
            initialToken={token}
            hasActiveLink={Boolean(timeline.activeLink)}
            clientPhone={snap.phone ?? null}
            disabled={items.length === 0}
            messageTemplate={`Olá${firstName ? `, ${firstName}` : ""}! Segue o orçamento ${quote.code} — ${quote.title}, de ${orgName}, no valor de ${formatBRL(quote.total_cents)}.

Você pode ver os detalhes, baixar o PDF e aprovar por aqui: {link}`}
            key={timeline.activeLink?.id ?? "none"}
          />
        </div>
      </div>

      {lastResponse && (
        <div className="mb-6 flex gap-3 rounded-xl border bg-accent/50 p-4 text-sm">
          <MessageSquareQuoteIcon className="mt-0.5 size-5 shrink-0 text-brand-ink" />
          <div>
            <p className="font-medium">
              {lastResponse.respondent_name} {RESPONSE_LABEL[lastResponse.action]} a versão {lastResponse.version} em {formatDateTime(lastResponse.created_at)}
            </p>
            {lastResponse.message && <p className="mt-1 whitespace-pre-line text-muted-foreground">“{lastResponse.message}”</p>}
          </div>
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <QuoteDocument data={doc} />
        <aside className="grid content-start gap-6">
          <section className="rounded-xl border p-4 text-sm">
            <h2 className="mb-2 font-medium">Link do cliente</h2>
            {timeline.activeLink ? (
              <p className="flex items-center gap-1.5 text-muted-foreground">
                <EyeIcon className="size-4" />
                {timeline.activeLink.view_count === 0
                  ? "Ativo, ainda não aberto"
                  : `Aberto ${timeline.activeLink.view_count}× · último em ${formatDateTime(timeline.activeLink.last_viewed_at)}`}
              </p>
            ) : (
              <p className="text-muted-foreground">Nenhum link ativo. Use “Compartilhar” para enviar ao cliente.</p>
            )}
          </section>
          <section>
            <h2 className="mb-3 text-sm font-medium">Histórico</h2>
            <Timeline activities={timeline.activities} />
          </section>
        </aside>
      </div>
    </PageContainer>
  );
}
