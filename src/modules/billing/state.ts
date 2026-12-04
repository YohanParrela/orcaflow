/**
 * Regras de cobrança: como cada evento do Asaas muda a assinatura e o plano efetivo.
 * Função pura (sem banco nem rede) para ser testada isoladamente.
 */

export const GRACE_DAYS = 7;

export type PaidPlan = "pro" | "business";
export type SubStatus = "pending" | "active" | "past_due" | "canceled";

export type SubState = {
  status: SubStatus;
  planId: PaidPlan;
  currentPeriodEnd: string | null; // YYYY-MM-DD
  graceUntil: string | null; // YYYY-MM-DD
};

export type AsaasEvent = {
  id: string;
  event: string;
  payment?: { id: string; subscription?: string | null; dueDate?: string; invoiceUrl?: string | null } | null;
  subscription?: { id: string } | null;
};

export type BillingNotice = "billing_paid" | "billing_overdue" | "billing_downgraded";

export type Transition = {
  state: SubState;
  /** Novo plano da empresa; null = não muda. */
  effectivePlan: PaidPlan | "free" | null;
  invoiceUrl: string | null;
  notify: BillingNotice | null;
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
      const periodEnd = maxDate(current.currentPeriodEnd, addMonths(due, 1));
      const isNews = current.status !== "active" || periodEnd !== current.currentPeriodEnd;
      return {
        state: { ...current, status: "active", currentPeriodEnd: periodEnd, graceUntil: null },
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
        state: { ...current, status: "past_due", graceUntil: today, currentPeriodEnd: today },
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
      return {
        state: { ...current, status: "canceled", graceUntil: null },
        effectivePlan: stillPaid ? null : "free",
        invoiceUrl: null,
        notify: null,
      };
    }

    default:
      return same();
  }
}
