import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckCircle2Icon, ClockIcon, DownloadIcon, MessageCircleIcon, PencilLineIcon, XCircleIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuoteDocument } from "@/components/quotes/quote-document";
import { ResponsePanel } from "@/components/public/response-panel";
import { ViewTracker } from "@/components/public/view-tracker";
import { LogoMark } from "@/components/brand/logo";
import { getPublicQuote } from "@/modules/public-links/queries";
import { formatDate, formatDateTime, whatsappLink } from "@/lib/format";
import { formatBRL } from "@/lib/money";

export async function generateMetadata({ params }: PageProps<"/o/[token]">): Promise<Metadata> {
  const { token } = await params;
  const data = await getPublicQuote(token);
  const title = data?.state === "ok" ? `Orçamento ${data.code} · ${data.orgName}` : "Orçamento";
  return { title: { absolute: title }, robots: { index: false, follow: false }, referrer: "no-referrer" };
}

export default async function PublicQuotePage({ params }: PageProps<"/o/[token]">) {
  const { token } = await params;
  const data = await getPublicQuote(token);
  if (!data) notFound();

  if (data.state === "in_revision") {
    return (
      <Shell>
        <div className="mx-auto max-w-md rounded-xl border bg-card p-8 text-center">
          <PencilLineIcon className="mx-auto size-6 text-muted-foreground" />
          <h1 className="mt-3 text-lg font-semibold">Orçamento em revisão</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {data.orgName} está atualizando este orçamento. Você receberá a nova versão em breve.
          </p>
        </div>
      </Shell>
    );
  }

  const { doc, status, lastResponse } = data;
  const canRespond = ["sent", "viewed", "awaiting_response", "changes_requested"].includes(status);
  const contact = data.orgWhatsapp
    ? whatsappLink(`Olá! Tenho uma dúvida sobre o orçamento ${data.code}.`, data.orgWhatsapp)
    : null;

  return (
    <Shell powered={doc.showPoweredBy}>
      <ViewTracker token={token} />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <QuoteDocument data={doc} />
        <aside className="order-first grid content-start gap-4 lg:sticky lg:top-6 lg:order-none">
          <div className="rounded-xl border bg-card p-5">
            <p className="text-sm text-muted-foreground">Total do orçamento</p>
            <p className="font-heading text-3xl font-semibold">{formatBRL(doc.quote.total_cents)}</p>
            {doc.quote.valid_until && (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                <ClockIcon className="size-3.5" /> Válido até {formatDate(doc.quote.valid_until)}
              </p>
            )}
            <div className="mt-5">
              {canRespond ? (
                <>
                  {status === "changes_requested" && lastResponse && (
                    <p className="mb-4 rounded-lg bg-muted p-3 text-sm">
                      Você pediu alterações em {formatDateTime(lastResponse.created_at)}. A empresa ainda pode enviar uma nova versão — ou você pode aprovar esta.
                    </p>
                  )}
                  <ResponsePanel
                    token={token}
                    version={data.version}
                    total={doc.quote.total_cents}
                    brandColor={data.brandColor}
                    canRequestChanges={status !== "changes_requested"}
                  />
                </>
              ) : (
                <Outcome status={status} lastResponse={lastResponse} validUntil={doc.quote.valid_until} />
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" className="flex-1" render={<a href={`/api/public/${token}/pdf`} />} nativeButton={false}>
              <DownloadIcon /> Baixar PDF
            </Button>
            {contact && (
              <Button variant="outline" className="flex-1" render={<a href={contact} target="_blank" rel="noopener noreferrer" />} nativeButton={false}>
                <MessageCircleIcon /> Falar com a empresa
              </Button>
            )}
          </div>
        </aside>
      </div>
    </Shell>
  );
}

function Outcome({ status, lastResponse, validUntil }: { status: string; lastResponse: { respondent_name: string; created_at: string } | null; validUntil: string | null }) {
  if (status === "approved") {
    return (
      <div className="flex gap-3 rounded-lg bg-success/12 p-4 text-sm">
        <CheckCircle2Icon className="size-5 shrink-0 text-success" />
        <div>
          <p className="font-medium">Orçamento aprovado</p>
          {lastResponse && (
            <p className="text-muted-foreground">
              Por {lastResponse.respondent_name} em {formatDateTime(lastResponse.created_at)}.
            </p>
          )}
        </div>
      </div>
    );
  }
  if (status === "rejected") {
    return (
      <div className="flex gap-3 rounded-lg bg-muted p-4 text-sm">
        <XCircleIcon className="size-5 shrink-0 text-muted-foreground" />
        <div>
          <p className="font-medium">Orçamento recusado</p>
          {lastResponse && <p className="text-muted-foreground">Em {formatDateTime(lastResponse.created_at)}.</p>}
        </div>
      </div>
    );
  }
  return (
    <div className="flex gap-3 rounded-lg bg-muted p-4 text-sm">
      <ClockIcon className="size-5 shrink-0 text-muted-foreground" />
      <div>
        <p className="font-medium">Orçamento expirado</p>
        <p className="text-muted-foreground">A validade terminou{validUntil ? ` em ${formatDate(validUntil)}` : ""}. Fale com a empresa para receber uma proposta atualizada.</p>
      </div>
    </div>
  );
}

function Shell({ children, powered = true }: { children: React.ReactNode; powered?: boolean }) {
  return (
    <div className="min-h-svh flex-1 bg-muted/40">
      <main className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">{children}</main>
      {powered && (
        <footer className="flex items-center justify-center gap-1.5 pb-8 text-xs text-muted-foreground">
          <LogoMark className="size-4" /> Orçamentos com OrçaFlow
        </footer>
      )}
    </div>
  );
}
