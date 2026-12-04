import type { Metadata } from "next";
import { CheckIcon, MinusIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { formatBRL } from "@/lib/money";
import { serverEnv } from "@/lib/env.server";
import { requireOrg, type PlanLimits } from "@/modules/auth/session";
import { getUsage } from "@/modules/billing/usage";
import { cn } from "@/lib/utils";
import { SwitchPlanButton } from "./switch-plan-button";

export const metadata: Metadata = { title: "Plano e uso" };

function limitText(v: number | null, unit: string) {
  return v === null ? `${unit} ilimitados` : v === 0 ? null : `${v} ${unit}/mês`;
}

export default async function PlanPage() {
  const ctx = await requireOrg();
  const supabase = await createClient();
  const [{ data: plans }, usage] = await Promise.all([
    supabase.from("plans").select("*").eq("is_public", true).order("sort_order"),
    getUsage(ctx.org.id),
  ]);
  const limits = ctx.plan.limits;
  const selfService = serverEnv.PLAN_SELF_SERVICE === "true" && ctx.role === "owner";

  return (
    <div className="grid gap-8">
      <section className="grid gap-4 sm:grid-cols-2">
        <UsageMeter label="Orçamentos criados este mês" used={usage.quotes} limit={limits.quotes_per_month} />
        <UsageMeter label="Gerações com IA este mês" used={usage.ai} limit={limits.ai_requests_per_month} />
      </section>

      <section>
        <h2 className="mb-1 text-lg font-semibold">Planos</h2>
        <p className="mb-5 text-sm text-muted-foreground">
          {selfService
            ? "Modo de validação: a troca de plano é imediata e não gera cobrança."
            : "A contratação online dos planos pagos estará disponível em breve."}
        </p>
        <div className="grid gap-4 md:grid-cols-3">
          {plans?.map((p) => {
            const l = p.limits as unknown as PlanLimits;
            const current = p.id === ctx.plan.id;
            const features: [string, boolean][] = [
              [limitText(l.quotes_per_month, "orçamentos") ?? "", true],
              ["Editor manual, PDF e link de aprovação", true],
              [limitText(l.ai_requests_per_month, "gerações com IA") ?? "Geração com IA", l.ai_requests_per_month !== 0],
              ["Sua marca no PDF e na página do cliente", l.custom_branding],
              ["Relatórios", l.reports],
              [l.max_users && l.max_users > 1 ? `Até ${l.max_users} usuários e permissões` : "Múltiplos usuários", (l.max_users ?? 0) > 1],
            ];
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
                {selfService && !current && <SwitchPlanButton planId={p.id} planName={p.name} />}
              </div>
            );
          })}
        </div>
      </section>
    </div>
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
