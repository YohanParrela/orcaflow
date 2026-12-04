import "server-only";
import { todayISO } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/types";
import { applyEvent, type AsaasEvent, type PaidPlan, type SubState, type SubStatus, type Transition } from "./state";

export type SubscriptionRow = Database["public"]["Tables"]["subscriptions"]["Row"];

export const toState = (row: SubscriptionRow): SubState => ({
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
  return t;
}
