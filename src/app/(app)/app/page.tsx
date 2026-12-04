import type { Metadata } from "next";
import Link from "next/link";
import { CheckIcon, InfoIcon, PlusIcon, SparklesIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { StatusBadge } from "@/components/quotes/status-badge";
import { PerformanceChart } from "@/components/dashboard/performance-chart";
import { requireOrg } from "@/modules/auth/session";
import { getDashboard, PERIODS, type PeriodKey } from "@/modules/dashboard/queries";
import { first } from "@/lib/search";
import { formatBRL } from "@/lib/money";
import { formatDate, formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Painel" };

export default async function DashboardPage({ searchParams }: PageProps<"/app">) {
  const ctx = await requireOrg();
  const sp = await searchParams;
  const p = first(sp.periodo);
  const period: PeriodKey = p && p in PERIODS ? (p as PeriodKey) : "30d";
  const { metrics: m, recent, pending, setup } = await getDashboard(ctx.org.id, period);
  const conversion = m.sent_count > 0 ? Math.round((m.approved_of_sent / m.sent_count) * 100) : null;
  const firstName = (ctx.user.user_metadata?.full_name as string | undefined)?.split(" ")[0];
  const showSetup = setup.sent === 0;

  return (
    <PageContainer>
      <PageHeader
        title={firstName ? `Olá, ${firstName}` : "Painel"}
        description={`Resumo de ${ctx.org.trade_name || ctx.org.name}`}
        actions={
          <>
            <Button variant="outline" render={<Link href="/app/orcamentos/novo?modo=ia" />} nativeButton={false}>
              <SparklesIcon /> Criar com IA
            </Button>
            <Button render={<Link href="/app/orcamentos/novo" />} nativeButton={false}>
              <PlusIcon /> Novo orçamento
            </Button>
          </>
        }
      />

      {showSetup && <SetupChecklist setup={setup} />}

      <nav aria-label="Período" className="mb-4 flex w-fit rounded-lg bg-muted p-0.5 text-sm">
        {(Object.keys(PERIODS) as PeriodKey[]).map((k) => (
          <Link
            key={k}
            href={k === "30d" ? "/app" : `/app?periodo=${k}`}
            aria-current={k === period ? "page" : undefined}
            className={cn("rounded-md px-3 py-1 text-muted-foreground", k === period && "bg-background font-medium text-foreground shadow-sm")}
          >
            {PERIODS[k].label}
          </Link>
        ))}
      </nav>

      <section className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 lg:grid-cols-4" aria-label="Indicadores">
        <Stat label="Orçamentos criados" value={String(m.created_count)} sub={`${formatBRL(m.created_cents)} orçados`} />
        <Stat label="Em negociação agora" value={formatBRL(m.negotiation_cents)} sub={`${m.negotiation_count} aguardando decisão`} />
        <Stat
          label="Valor aprovado"
          value={formatBRL(m.approved_cents)}
          sub={`${m.approved_count} aprovados no período`}
          hint="Soma dos orçamentos aceitos pelos clientes. Não representa pagamento recebido."
        />
        <Stat
          label="Taxa de conversão"
          value={conversion === null ? "—" : `${conversion}%`}
          sub={m.sent_count ? `${m.approved_of_sent} de ${m.sent_count} enviados no período` : "Nenhum orçamento enviado no período"}
        />
      </section>

      <section className="mt-6 rounded-xl border p-5">
        <h2 className="mb-4 text-base font-semibold">Desempenho</h2>
        <PerformanceChart data={m.series} bucket={m.bucket} />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <QuoteList
          title="Aguardando o cliente"
          empty="Nenhum orçamento aguardando resposta."
          rows={pending.map((q) => ({
            ...q,
            meta: q.valid_until ? `válido até ${formatDate(q.valid_until)}` : q.sent_at ? `enviado ${formatRelative(q.sent_at)}` : "",
          }))}
          href="/app/orcamentos?status=sent"
        />
        <QuoteList
          title="Atividade recente"
          empty="Seus orçamentos aparecem aqui."
          rows={recent.map((q) => ({ ...q, meta: `atualizado ${formatRelative(q.updated_at)}` }))}
          href="/app/orcamentos"
        />
      </div>
    </PageContainer>
  );
}

function Stat({ label, value, sub, hint }: { label: string; value: string; sub: string; hint?: string }) {
  return (
    <div className="bg-card p-5">
      <p className="flex items-center gap-1 text-sm text-muted-foreground">
        {label}
        {hint && (
          <Tooltip>
            <TooltipTrigger render={<button type="button" aria-label={hint} className="rounded text-muted-foreground hover:text-foreground" />}>
              <InfoIcon className="size-3.5" />
            </TooltipTrigger>
            <TooltipContent className="max-w-60">{hint}</TooltipContent>
          </Tooltip>
        )}
      </p>
      <p className="mt-1 font-heading text-2xl font-semibold">{value}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}

type Row = { id: string; code: string; title: string; status: Parameters<typeof StatusBadge>[0]["status"]; total_cents: number; client_snapshot: unknown; meta: string };

function QuoteList({ title, rows, empty, href }: { title: string; rows: Row[]; empty: string; href: string }) {
  return (
    <section className="rounded-xl border">
      <header className="flex items-center justify-between px-5 pt-4 pb-2">
        <h2 className="text-base font-semibold">{title}</h2>
        <Link href={href} className="text-xs text-muted-foreground hover:text-foreground">
          Ver todos
        </Link>
      </header>
      {rows.length === 0 ? (
        <p className="px-5 pb-6 text-sm text-muted-foreground">{empty}</p>
      ) : (
        <ul className="divide-y">
          {rows.map((q) => (
            <li key={q.id}>
              <Link href={`/app/orcamentos/${q.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-muted/40">
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">{q.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {q.code}
                    {(q.client_snapshot as { name?: string }).name ? ` · ${(q.client_snapshot as { name?: string }).name}` : ""}
                    {q.meta ? ` · ${q.meta}` : ""}
                  </span>
                </span>
                <StatusBadge status={q.status} className="hidden sm:inline-flex" />
                <span className="w-24 text-right text-sm font-medium">{formatBRL(q.total_cents)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SetupChecklist({ setup }: { setup: { clients: number; catalog: number; quotes: number; sent: number } }) {
  const steps = [
    { done: setup.clients > 0, label: "Cadastre um cliente", href: "/app/clientes?novo=1" },
    { done: setup.catalog > 0, label: "Adicione seus serviços ao catálogo", href: "/app/catalogo" },
    { done: setup.quotes > 0, label: "Crie seu primeiro orçamento", href: "/app/orcamentos/novo" },
    { done: setup.sent > 0, label: "Compartilhe com o cliente pelo link ou WhatsApp", href: "/app/orcamentos" },
  ];
  const done = steps.filter((s) => s.done).length;
  return (
    <section className="mb-8 rounded-xl border bg-accent/40 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold">Primeiros passos</h2>
        <p className="text-sm text-muted-foreground">
          {done} de {steps.length} concluídos
        </p>
      </div>
      <ol className="mt-4 grid gap-2 sm:grid-cols-2">
        {steps.map((s, i) => (
          <li key={s.label}>
            <Link href={s.href} className={cn("flex items-center gap-3 rounded-lg bg-background p-3 text-sm ring-1 ring-border hover:ring-foreground/30", s.done && "text-muted-foreground")}>
              <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full border text-xs", s.done && "border-transparent bg-brand text-brand-foreground")}>
                {s.done ? <CheckIcon className="size-3.5" /> : i + 1}
              </span>
              <span className={cn(s.done && "line-through decoration-muted-foreground/40")}>{s.label}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
