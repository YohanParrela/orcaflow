import "server-only";
import { todayISO } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";
import { asaas, asaasConfigured } from "./asaas";
import { applyEvent, type AsaasEvent, type PaidPlan, type SubState, type SubStatus, type Transition } from "./state";
import { applyUpgradePayment, type UpgradeOutcome } from "./upgrade";

export type SubscriptionRow = Database["public"]["Tables"]["subscriptions"]["Row"];

const toState = (row: SubscriptionRow): SubState => ({
  status: row.status as SubStatus,
  planId: row.plan_id as PaidPlan,
  priceCents: row.price_cents,
  paidPlanId: (row.paid_plan_id as PaidPlan | null) ?? null,
  currentPeriodEnd: row.current_period_end,
  graceUntil: row.grace_until,
});

/** Aplica um evento do Asaas à assinatura gravada, numa única transação no banco. */
export async function applyToSubscription(row: SubscriptionRow, ev: AsaasEvent): Promise<Transition> {
  const t = applyEvent(toState(row), ev, todayISO());
  await saveTransition(row, t);
  return t;
}

async function saveTransition(row: SubscriptionRow, t: Transition) {
  const { error } = await createAdminClient().rpc("apply_billing_state", {
    p_subscription_id: row.id,
    p_status: t.state.status,
    p_period_end: t.state.currentPeriodEnd as string,
    p_grace_until: t.state.graceUntil as string,
    p_invoice_url: t.invoiceUrl as string,
    p_effective_plan: t.effectivePlan as string,
    p_notify: t.notify as string,
    p_paid_plan: t.state.paidPlanId as string,
  });
  if (error) throw new Error(`apply_billing_state: ${error.message}`);
}

const describePlan = (name: string) => `OrçaFlow — plano ${name} (mensal)`;

/**
 * Cobrança avulsa de upgrade paga: a assinatura no Asaas passa ao preço do plano novo
 * (inclusive a fatura em aberto) e a empresa sobe de plano. Cada passo pode ser repetido
 * sem efeito extra, então uma nova tentativa do webhook depois de uma falha é segura.
 */
export async function applyUpgradeToSubscription(
  row: SubscriptionRow,
  ref: { planId: PaidPlan; cents: number },
  paidCents: number | null,
): Promise<UpgradeOutcome> {
  const admin = createAdminClient();
  const { data: plan } = await admin.from("plans").select("name, price_cents").eq("id", ref.planId).single();
  if (!plan || plan.price_cents <= 0) return { kind: "error", reason: "upgrade para plano desconhecido" };
  const outcome = applyUpgradePayment(toState(row), ref, plan.price_cents, paidCents);
  if (outcome.kind !== "apply") return outcome;

  // (sem Asaas configurado, como nos testes de integração, só o banco é atualizado)
  if (row.asaas_subscription_id && asaasConfigured()) {
    await asaas.updateSubscription(row.asaas_subscription_id, { value: plan.price_cents / 100, description: describePlan(plan.name) });
  }
  const { error } = await admin.from("subscriptions").update({ plan_id: ref.planId, price_cents: plan.price_cents }).eq("id", row.id);
  if (error) throw new Error(`subscriptions: ${error.message}`);
  await saveTransition(row, outcome.transition);
  return outcome;
}
