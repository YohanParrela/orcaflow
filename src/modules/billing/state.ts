/**
 * Regras de cobrança: como cada evento do Asaas muda a assinatura e o plano efetivo.
 * Função pura (sem banco nem rede) para ser testada isoladamente.
 */

export const GRACE_DAYS = 7;

export type PaidPlan = "pro" | "business";
export type SubStatus = "pending" | "active" | "past_due" | "canceled";

export type SubState = {
  status: SubStatus;
  /** Plano contratado agora (pode ter acabado de mudar, ainda sem pagamento). */
  planId: PaidPlan;
  /** Valor mensal combinado com o Asaas para `planId`, em centavos. */
  priceCents: number;
  /** Plano cujo preço foi pago no período atual (cancelar volta para ele). */
  paidPlanId: PaidPlan | null;
  currentPeriodEnd: string | null; // YYYY-MM-DD
  graceUntil: string | null; // YYYY-MM-DD
};

export type AsaasEvent = {
  id: string;
  event: string;
  payment?: { id: string; subscription?: string | null; dueDate?: string; invoiceUrl?: string | null; value?: number } | null;
  subscription?: { id: string } | null;
};

export type BillingNotice = "billing_paid" | "billing_overdue" | "billing_downgraded";

export type Transition = {
  state: SubState;
  /** Novo plano da empresa; null = não muda. */
  effectivePlan: PaidPlan | "free" | null;
  invoiceUrl: string | null;
  notify: BillingNotice | null;
  /** Pagamento recebido com valor abaixo do preço do plano: nada foi ativado. */
  underpaid?: boolean;
};

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** Soma meses a uma data ISO, ajustando para o último dia quando o mês é mais curto (31/01 + 1 → 28/02). */
export function addMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, lastDay));
  return target.toISOString().slice(0, 10);
}

export function addDays(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const maxDate = (a: string | null, b: string) => (a && a > b ? a : b);

/** Aplica um evento. `today` (YYYY-MM-DD, horário de Brasília) é injetado para os testes. */
export function applyEvent(current: SubState, ev: AsaasEvent, today: string): Transition {
  const same = (patch: Partial<Transition> = {}): Transition => ({
    state: current,
    effectivePlan: null,
    invoiceUrl: null,
    notify: null,
    ...patch,
  });
  const due = ev.payment?.dueDate && ISO.test(ev.payment.dueDate) ? ev.payment.dueDate : today;
  const invoiceUrl = ev.payment?.invoiceUrl ?? null;

  switch (ev.event) {
    case "PAYMENT_CREATED":
    case "PAYMENT_UPDATED":
      return same({ invoiceUrl });

    case "PAYMENT_CONFIRMED":
    case "PAYMENT_RECEIVED": {
      // O plano só é liberado se o valor pago cobre o preço do plano contratado
      // (ex.: boleto de R$ 49 pago depois de trocar para o Business não libera o Business).
      const value = ev.payment?.value;
      const paidCents = typeof value === "number" && Number.isFinite(value) ? Math.round(value * 100) : null;
      if (paidCents === null || paidCents < current.priceCents) return same({ invoiceUrl, underpaid: true });

      const periodEnd = maxDate(current.currentPeriodEnd, addMonths(due, 1));
      const isNews = current.status !== "active" || periodEnd !== current.currentPeriodEnd || current.paidPlanId !== current.planId;
      return {
        state: { ...current, status: "active", currentPeriodEnd: periodEnd, graceUntil: null, paidPlanId: current.planId },
        effectivePlan: current.planId,
        invoiceUrl,
        notify: isNews ? "billing_paid" : null,
      };
    }

    case "PAYMENT_OVERDUE": {
      // Primeira fatura nunca paga: a empresa nem chegou a subir de plano.
      if (current.status === "pending" || current.status === "canceled") return same({ invoiceUrl });
      const grace = addDays(due, GRACE_DAYS);
      return {
        state: { ...current, status: "past_due", graceUntil: grace },
        effectivePlan: null,
        invoiceUrl,
        notify: current.status === "past_due" && current.graceUntil === grace ? null : "billing_overdue",
      };
    }

    case "PAYMENT_REFUNDED":
    case "PAYMENT_CHARGEBACK_REQUESTED":
      if (current.status === "pending") return same();
      return {
        state: { ...current, status: "past_due", graceUntil: today, currentPeriodEnd: today, paidPlanId: null },
        effectivePlan: "free",
        invoiceUrl: null,
        notify: "billing_downgraded",
      };

    case "SUBSCRIPTION_DELETED":
    case "SUBSCRIPTION_INACTIVATED": {
      // Assinatura nunca paga não mudou o plano da empresa; cancelá-la também não muda.
      if (current.status === "pending") {
        return { state: { ...current, status: "canceled", graceUntil: null }, effectivePlan: null, invoiceUrl: null, notify: null };
      }
      const stillPaid = current.currentPeriodEnd !== null && current.currentPeriodEnd >= today && current.status !== "past_due";
      // Até o fim do período vale o plano que foi PAGO, não o que acabou de ser escolhido
      // (trocar Pro → Business e cancelar em seguida não deixa a empresa no Business).
      const keep = stillPaid && current.paidPlanId && current.paidPlanId !== current.planId ? current.paidPlanId : null;
      return {
        state: { ...current, status: "canceled", graceUntil: null },
        effectivePlan: stillPaid ? keep : "free",
        invoiceUrl: null,
        notify: null,
      };
    }

    default:
      return same();
  }
}
