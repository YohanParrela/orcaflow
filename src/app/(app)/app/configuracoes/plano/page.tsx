import type { Metadata } from "next";
import { AlertTriangleIcon, CheckIcon, ExternalLinkIcon, MinusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { formatBRL } from "@/lib/money";
import { formatDate, formatDocument, todayISO } from "@/lib/format";
import { serverEnv } from "@/lib/env.server";
import { requireOrg, type PlanLimits } from "@/modules/auth/session";
import { getUsage } from "@/modules/billing/usage";
import { asaasConfigured } from "@/modules/billing/asaas";
import { listInvoices, type Invoice } from "@/modules/billing/actions";
import { cn } from "@/lib/utils";
import { SwitchPlanButton } from "./switch-plan-button";
import { upgradeChargeCents } from "@/modules/billing/upgrade";
import { CancelSubscriptionButton, ChangePlanButton, SubscribeDialog, UpgradeDialog } from "./billing-controls";

export const metadata: Metadata = { title: "Plano e uso" };

function limitText(v: number | null, unit: string) {
  return v === null ? `${unit} ilimitados` : v === 0 ? null : `${v} ${unit}/mês`;
}

export default async function PlanPage() {
  const ctx = await requireOrg();
  const supabase = await createClient();
  const isOwner = ctx.role === "owner";
  const billing = asaasConfigured();
  const [{ data: plans }, usage, { data: sub }] = await Promise.all([
    supabase.from("plans").select("*").eq("is_public", true).order("sort_order"),
    getUsage(ctx.org.id),
    // RLS: só o dono lê a assinatura
    supabase.from("subscriptions").select("*").eq("organization_id", ctx.org.id).maybeSingle(),
  ]);
  const invoices = billing && isOwner && sub ? await listInvoices() : [];
  const limits = ctx.plan.limits;
  const selfService = !billing && serverEnv.PLAN_SELF_SERVICE === "true" && isOwner;
  const liveSub = sub && sub.status !== "canceled" ? sub : null;
  const subPlanName = plans?.find((p) => p.id === sub?.plan_id)?.name ?? "";

  const intro = !isOwner
    ? "Somente o dono da conta pode contratar ou alterar o plano."
    : billing
      ? "Cobrança mensal pelo Asaas, por Pix, boleto ou cartão. Cancele quando quiser."
      : selfService
        ? "Modo de validação: a troca de plano é imediata e não gera cobrança."
        : "A contratação online dos planos pagos estará disponível em breve.";

  return (
    <div className="grid gap-8">
      <section className="grid gap-4 sm:grid-cols-2">
        <UsageMeter label="Orçamentos criados este mês" used={usage.quotes} limit={limits.quotes_per_month} />
        <UsageMeter label="Gerações com IA este mês" used={usage.ai} limit={limits.ai_requests_per_month} />
      </section>

      {billing && isOwner && sub && <SubscriptionPanel sub={sub} planName={subPlanName} invoices={invoices} />}

      <section>
        <h2 className="mb-1 text-lg font-semibold">Planos</h2>
        <p className="mb-5 text-sm text-muted-foreground">{intro}</p>
        <div className="grid gap-4 md:grid-cols-3">
          {plans?.map((p) => {
            const l = p.limits as unknown as PlanLimits;
            const current = p.id === ctx.plan.id;
            const price = `${formatBRL(p.price_cents)}/mês`;
            const features: [string, boolean][] = [
              [limitText(l.quotes_per_month, "orçamentos") ?? "", true],
              ["Editor manual, PDF e link de aprovação", true],
              [limitText(l.ai_requests_per_month, "gerações com IA") ?? "Geração com IA", l.ai_requests_per_month !== 0],
              ["Sua marca no PDF e na página do cliente", l.custom_branding],
              [l.max_users && l.max_users > 1 ? `Até ${l.max_users} usuários e permissões` : "Múltiplos usuários", (l.max_users ?? 0) > 1],
            ];
            let action: React.ReactNode = null;
            if (selfService && !current) action = <SwitchPlanButton planId={p.id} planName={p.name} />;
            if (billing && isOwner && p.price_cents > 0) {
              if (!liveSub) {
                action = (
                  <SubscribeDialog
                    planId={p.id}
                    planName={p.name}
                    price={price}
                    defaults={{
                      name: sub?.billing_name ?? ctx.org.name,
                      document: formatDocument(sub?.billing_document ?? ctx.org.document),
                      email: sub?.billing_email ?? ctx.org.email ?? ctx.user.email ?? "",
                    }}
                  />
                );
              } else if (liveSub.plan_id !== p.id) {
                const isUpgrade = liveSub.status === "active" && p.price_cents > liveSub.price_cents && liveSub.paid_plan_id !== p.id;
                action = isUpgrade ? (
                  <UpgradeDialog
                    planId={p.id}
                    planName={p.name}
                    price={price}
                    amount={formatBRL(upgradeChargeCents(liveSub.price_cents, p.price_cents, liveSub.current_period_end, todayISO()))}
                    until={liveSub.current_period_end ? formatDate(liveSub.current_period_end) : null}
                  />
                ) : (
                  <ChangePlanButton planId={p.id} planName={p.name} price={price} />
                );
              }
            }
            return (
              <div key={p.id} className={cn("flex flex-col rounded-xl border p-5", current && "border-foreground/60 ring-1 ring-foreground/20")}>
                <div className="flex items-baseline justify-between">
                  <h3 className="text-base font-semibold">{p.name}</h3>
                  {current && <span className="rounded-md bg-brand px-2 py-0.5 text-xs font-medium text-brand-foreground">Atual</span>}
                </div>
                <p className="mt-1 text-sm text-muted-foreground">{p.description}</p>
                <p className="mt-4 font-heading text-2xl font-semibold">
                  {p.price_cents === 0 ? "Grátis" : formatBRL(p.price_cents)}
                  {p.price_cents > 0 && <span className="text-sm font-normal text-muted-foreground"> /mês</span>}
                </p>
                <ul className="mt-4 grid flex-1 gap-2 text-sm">
                  {features.map(([text, on]) => (
                    <li key={text} className={cn("flex gap-2", !on && "text-muted-foreground line-through decoration-muted-foreground/40")}>
                      {on ? <CheckIcon className="mt-0.5 size-4 shrink-0 text-success" /> : <MinusIcon className="mt-0.5 size-4 shrink-0" />}
                      {text}
                    </li>
                  ))}
                </ul>
                {action}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

type Sub = {
  status: string;
  current_period_end: string | null;
  grace_until: string | null;
  last_invoice_url: string | null;
  billing_name: string | null;
  billing_document: string | null;
  billing_email: string | null;
};

function SubscriptionPanel({ sub, planName, invoices }: { sub: Sub; planName: string; invoices: Invoice[] }) {
  const today = todayISO();
  const openInvoice = invoices.find((i) => !i.upgrade && (i.status === "OVERDUE" || i.status === "PENDING"))?.url ?? sub.last_invoice_url;
  const openUpgrade = sub.status === "active" ? invoices.find((i) => i.upgrade && i.status === "PENDING" && i.url) : undefined;
  const paidUntil = sub.current_period_end && sub.current_period_end >= today ? formatDate(sub.current_period_end) : null;

  let status: { text: string; tone: "ok" | "warn" | "muted" };
  switch (sub.status) {
    case "pending":
      status = { text: `Aguardando o pagamento da primeira fatura. Assim que o Asaas confirmar, o plano ${planName} é ativado.`, tone: "warn" };
      break;
    case "active":
      status = { text: `Plano ${planName} ativo.${sub.current_period_end ? ` Próxima fatura vence em ${formatDate(sub.current_period_end)}.` : ""}`, tone: "ok" };
      break;
    case "past_due":
      status = {
        text: `Pagamento atrasado. O plano ${planName} continua até ${formatDate(sub.grace_until)}; depois disso a empresa volta para o Gratuito.`,
        tone: "warn",
      };
      break;
    default:
      status = { text: paidUntil ? `Assinatura cancelada. O plano ${planName} continua até ${paidUntil}.` : "Assinatura cancelada.", tone: "muted" };
  }

  return (
    <section className="grid gap-4 rounded-xl border p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h2 className="text-lg font-semibold">Assinatura</h2>
          <p className={cn("flex items-start gap-2 text-sm", status.tone === "warn" && "text-[color-mix(in_oklch,var(--warning),var(--foreground)_45%)]")}>
            {status.tone === "warn" && <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />}
            {status.text}
          </p>
          {sub.billing_name && (
            <p className="text-xs text-muted-foreground">
              Cobrança em nome de {sub.billing_name}
              {sub.billing_document ? ` (${formatDocument(sub.billing_document)})` : ""}
              {sub.billing_email ? `, faturas para ${sub.billing_email}` : ""}
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {(sub.status === "pending" || sub.status === "past_due") && openInvoice && (
            <Button render={<a href={openInvoice} target="_blank" rel="noopener noreferrer" />} nativeButton={false}>
              Pagar fatura <ExternalLinkIcon />
            </Button>
          )}
          {openUpgrade?.url && (
            <Button render={<a href={openUpgrade.url} target="_blank" rel="noopener noreferrer" />} nativeButton={false}>
              Pagar diferença do upgrade <ExternalLinkIcon />
            </Button>
          )}
          {sub.status !== "canceled" && <CancelSubscriptionButton until={paidUntil} />}
        </div>
      </div>

      {invoices.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <caption className="sr-only">Faturas da assinatura</caption>
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="py-2 pr-4 font-medium">Vencimento</th>
                <th className="py-2 pr-4 font-medium">Valor</th>
                <th className="py-2 pr-4 font-medium">Situação</th>
                <th className="py-2 font-medium">
                  <span className="sr-only">Fatura</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {invoices.map((i) => (
                <tr key={i.id}>
                  <td className="py-2 pr-4 tabular-nums">{formatDate(i.dueDate)}</td>
                  <td className="py-2 pr-4 tabular-nums">
                    {formatBRL(i.value)}
                    {i.upgrade && <span className="ml-1.5 text-xs text-muted-foreground">(diferença do upgrade)</span>}
                  </td>
                  <td className="py-2 pr-4">
                    <span
                      className={cn(
                        "rounded-md px-2 py-0.5 text-xs font-medium",
                        i.tone === "ok" && "bg-success/14 text-success",
                        i.tone === "wait" && "bg-info/12 text-info",
                        i.tone === "bad" && "bg-destructive/10 text-destructive",
                        i.tone === "muted" && "bg-muted text-muted-foreground",
                      )}
                    >
                      {i.label}
                    </span>
                  </td>
                  <td className="py-2 text-right">
                    {i.url && (
                      <a href={i.url} target="_blank" rel="noopener noreferrer" className="text-xs underline-offset-2 hover:underline">
                        Ver fatura
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function UsageMeter({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const pct = limit ? Math.min(100, (used / limit) * 100) : 0;
  return (
    <div className="rounded-xl border p-4">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 font-heading text-2xl font-semibold">
        {used}
        <span className="text-base font-normal text-muted-foreground">
          {limit === null ? " · ilimitado" : limit === 0 ? " · não incluso no plano" : ` de ${limit}`}
        </span>
      </p>
      {limit ? (
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={used} aria-valuemax={limit} aria-label={label}>
          <div className={cn("h-full rounded-full", pct >= 100 ? "bg-destructive" : "bg-brand")} style={{ width: `${pct}%` }} />
        </div>
      ) : null}
    </div>
  );
}
