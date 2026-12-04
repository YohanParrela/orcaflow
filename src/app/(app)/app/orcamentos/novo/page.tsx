import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { QuoteEditor } from "@/components/quotes/editor/quote-editor";
import { PlanLimitNotice } from "@/components/quotes/plan-limit-notice";
import { AiComposer } from "@/components/quotes/ai-composer";
import { Button } from "@/components/ui/button";
import { SparklesIcon } from "lucide-react";
import { getProvider } from "@/modules/ai/provider";
import { createClient } from "@/lib/supabase/server";
import { first } from "@/lib/search";
import { requireOrg } from "@/modules/auth/session";
import { getUsage } from "@/modules/billing/usage";
import { readDefaults } from "@/modules/orgs/schemas";
import { stateFromDefaults } from "@/modules/quotes/editor-state";

export const metadata: Metadata = { title: "Novo orçamento" };

export default async function NewQuotePage({ searchParams }: PageProps<"/app/orcamentos/novo">) {
  const ctx = await requireOrg();
  const sp = await searchParams;
  const clientId = first(sp.cliente);

  let client = null;
  if (clientId && /^[0-9a-f-]{36}$/.test(clientId)) {
    const supabase = await createClient();
    const { data } = await supabase.from("clients").select("id, name, company").eq("organization_id", ctx.org.id).eq("id", clientId).maybeSingle();
    client = data;
  }

  const usage = await getUsage(ctx.org.id);
  const limit = ctx.plan.limits.quotes_per_month;
  const blocked = limit !== null && usage.quotes >= limit;
  const aiMode = first(sp.modo) === "ia";
  const aiLimit = ctx.plan.limits.ai_requests_per_month;
  const aiReason =
    aiLimit === 0
      ? "A geração com IA faz parte dos planos Pro e Business. No plano Gratuito você monta o orçamento manualmente."
      : !getProvider().isConfigured()
        ? "A chave da IA ainda não foi configurada no servidor (DEEPSEEK_API_KEY)."
        : aiLimit !== null && usage.ai >= aiLimit
          ? `Você já usou as ${aiLimit} gerações com IA deste mês.`
          : undefined;
  const base = stateFromDefaults(readDefaults(ctx.org.defaults), client);

  return (
    <PageContainer>
      <Link href="/app/orcamentos" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeftIcon className="size-4" /> Orçamentos
      </Link>
      <PageHeader
        title={aiMode ? "Novo orçamento com IA" : "Novo orçamento"}
        description={aiMode ? "Descreva o serviço e revise o rascunho antes de salvar." : "Monte os itens, confira o total e salve. O número é gerado automaticamente."}
        actions={
          !blocked && !aiMode ? (
            <Button variant="outline" render={<Link href={`/app/orcamentos/novo?modo=ia${client ? `&cliente=${client.id}` : ""}`} />} nativeButton={false}>
              <SparklesIcon /> Gerar com IA
            </Button>
          ) : undefined
        }
      />
      {blocked ? (
        <PlanLimitNotice limit={limit!} />
      ) : aiMode ? (
        <AiComposer base={base} available={!aiReason} unavailableReason={aiReason} />
      ) : (
        <QuoteEditor initial={base} />
      )}
    </PageContainer>
  );
}
