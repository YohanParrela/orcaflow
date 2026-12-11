/**
 * Upgrade de plano com assinatura ativa (ex.: Pro → Business): o cliente paga a diferença
 * proporcional aos dias que faltam no período já pago, numa cobrança avulsa do Asaas, e o
 * plano novo só é liberado quando essa cobrança é confirmada (webhook).
 * Funções puras (sem banco nem rede) para serem testadas isoladamente.
 */
import { addMonths, type PaidPlan, type SubState, type Transition } from "./state";

/** Menor valor que o Asaas aceita numa cobrança (R$ 5,00). */
export const MIN_CHARGE_CENTS = 500;

const PREFIX = "upgrade";

/** Referência gravada na cobrança avulsa: liga o pagamento à assinatura e ao plano pedido. */
export function upgradeRef(asaasSubscriptionId: string, planId: PaidPlan, cents: number): string {
  return `${PREFIX}:${asaasSubscriptionId}:${planId}:${cents}`;
}

/** Prefixo comum às cobranças de upgrade de uma assinatura para um plano (o valor muda com o dia). */
export const upgradeRefPrefix = (asaasSubscriptionId: string, planId: PaidPlan) => `${PREFIX}:${asaasSubscriptionId}:${planId}:`;

export function parseUpgradeRef(ref: string | null | undefined): { asaasSubscriptionId: string; planId: PaidPlan; cents: number } | null {
  if (!ref) return null;
  const m = /^upgrade:([^:]+):(pro|business):(\d{1,9})$/.exec(ref);
  if (!m) return null;
  return { asaasSubscriptionId: m[1]!, planId: m[2] as PaidPlan, cents: Number(m[3]) };
}

const dayNumber = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return Date.UTC(y, m - 1, d) / 86_400_000;
};

/**
 * Diferença a cobrar no upgrade: (preço novo − preço atual) × dias que faltam ÷ dias do período,
 * arredondada para centavos, com o mínimo do Asaas. Sem período conhecido, cobra a diferença cheia.
 */
export function upgradeChargeCents(currentPriceCents: number, newPriceCents: number, periodEnd: string | null, today: string): number {
  const diff = newPriceCents - currentPriceCents;
  if (diff <= 0) return 0;
  let cents = diff;
  if (periodEnd && periodEnd > today) {
    const start = addMonths(periodEnd, -1);
    const total = dayNumber(periodEnd) - dayNumber(start);
    const remaining = Math.min(total, dayNumber(periodEnd) - dayNumber(today));
    cents = Math.round((diff * remaining) / total);
  }
  return Math.max(Math.min(MIN_CHARGE_CENTS, diff), cents);
}

export type UpgradeOutcome =
  | { kind: "apply"; transition: Transition }
  | { kind: "noop" }
  | { kind: "error"; reason: string };

/**
 * Pagamento da cobrança de upgrade confirmado: libera o plano novo e passa a assinatura para o preço dele.
 * `paidCents` é o valor pago; `ref` vem da cobrança criada pelo servidor.
 */
export function applyUpgradePayment(
  current: SubState,
  ref: { planId: PaidPlan; cents: number },
  targetPriceCents: number,
  paidCents: number | null,
): UpgradeOutcome {
  if (paidCents === null || paidCents < ref.cents) return { kind: "error", reason: "ignorado: valor pago abaixo da diferença do upgrade" };
  if (current.status === "canceled" || current.status === "pending") {
    return { kind: "error", reason: "upgrade pago com a assinatura cancelada ou sem pagamento: conferir e estornar" };
  }
  // CONFIRMED e depois RECEIVED do mesmo pagamento: o segundo não muda nada.
  if (current.planId === ref.planId && current.paidPlanId === ref.planId && current.priceCents === targetPriceCents) return { kind: "noop" };
  return {
    kind: "apply",
    transition: {
      state: { ...current, planId: ref.planId, priceCents: targetPriceCents, paidPlanId: ref.planId },
      effectivePlan: ref.planId,
      invoiceUrl: null,
      notify: "billing_paid",
    },
  };
}
