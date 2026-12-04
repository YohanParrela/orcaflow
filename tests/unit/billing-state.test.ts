import { describe, expect, it } from "vitest";
import { addDays, addMonths, applyEvent, type SubState } from "@/modules/billing/state";

const pending: SubState = { status: "pending", planId: "pro", priceCents: 4900, paidPlanId: null, currentPeriodEnd: null, graceUntil: null };
const active: SubState = { status: "active", planId: "pro", priceCents: 4900, paidPlanId: "pro", currentPeriodEnd: "2027-01-04", graceUntil: null };
const pay = (event: string, dueDate = "2026-12-04", extra: Record<string, unknown> = {}) => ({
  id: `evt_${event}`,
  event,
  payment: { id: "pay_1", subscription: "sub_1", dueDate, invoiceUrl: "https://asaas/i/1", value: 49, ...extra },
});

describe("datas", () => {
  it("soma meses respeitando o fim do mês", () => {
    expect(addMonths("2026-12-04", 1)).toBe("2027-01-04");
    expect(addMonths("2027-01-31", 1)).toBe("2027-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
  });
});

describe("pagamento", () => {
  it("primeiro pagamento ativa o plano e define o período", () => {
    const t = applyEvent(pending, pay("PAYMENT_RECEIVED"), "2026-12-04");
    expect(t.state).toMatchObject({ status: "active", currentPeriodEnd: "2027-01-04", graceUntil: null });
    expect(t.effectivePlan).toBe("pro");
    expect(t.notify).toBe("billing_paid");
  });

  it("cartão: CONFIRMED e depois RECEIVED do mesmo pagamento não avisam duas vezes", () => {
    const first = applyEvent(pending, pay("PAYMENT_CONFIRMED"), "2026-12-04");
    const second = applyEvent(first.state, pay("PAYMENT_RECEIVED"), "2027-01-05");
    expect(second.state.currentPeriodEnd).toBe("2027-01-04");
    expect(second.notify).toBeNull();
  });

  it("pagamento de mês seguinte estende o período", () => {
    const t = applyEvent(active, pay("PAYMENT_RECEIVED", "2027-01-04"), "2027-01-03");
    expect(t.state.currentPeriodEnd).toBe("2027-02-04");
    expect(t.notify).toBe("billing_paid");
  });

  it("pagamento atrasado quitado encerra a tolerância", () => {
    const late: SubState = { ...active, status: "past_due", graceUntil: "2027-01-11" };
    const t = applyEvent(late, pay("PAYMENT_RECEIVED", "2027-01-04"), "2027-01-08");
    expect(t.state).toMatchObject({ status: "active", graceUntil: null, currentPeriodEnd: "2027-02-04" });
    expect(t.effectivePlan).toBe("pro");
  });

  it("valor pago abaixo do preço do plano não libera nada", () => {
    const business: SubState = { ...pending, planId: "business", priceCents: 12900 };
    const t = applyEvent(business, pay("PAYMENT_RECEIVED", "2026-12-04", { value: 49 }), "2026-12-04");
    expect(t.underpaid).toBe(true);
    expect(t.state).toBe(business);
    expect(t.effectivePlan).toBeNull();
    expect(t.notify).toBeNull();
  });

  it("pagamento sem valor informado não libera nada", () => {
    const t = applyEvent(pending, pay("PAYMENT_RECEIVED", "2026-12-04", { value: undefined }), "2026-12-04");
    expect(t.underpaid).toBe(true);
    expect(t.effectivePlan).toBeNull();
  });

  it("pagamento que cobre o preço grava o plano pago", () => {
    const business: SubState = { ...active, planId: "business", priceCents: 12900 };
    const t = applyEvent(business, pay("PAYMENT_RECEIVED", "2027-01-04", { value: 129 }), "2027-01-04");
    expect(t.state.paidPlanId).toBe("business");
    expect(t.effectivePlan).toBe("business");
    expect(t.notify).toBe("billing_paid");
  });

  it("PAYMENT_CREATED só guarda o link da fatura", () => {
    const t = applyEvent(active, pay("PAYMENT_CREATED", "2027-01-04"), "2026-12-25");
    expect(t.state).toBe(active);
    expect(t.invoiceUrl).toBe("https://asaas/i/1");
    expect(t.effectivePlan).toBeNull();
  });
});

describe("atraso", () => {
  it("dá 7 dias de tolerância a partir do vencimento, sem mudar o plano", () => {
    const t = applyEvent(active, pay("PAYMENT_OVERDUE", "2027-01-04"), "2027-01-05");
    expect(t.state).toMatchObject({ status: "past_due", graceUntil: "2027-01-11" });
    expect(t.effectivePlan).toBeNull();
    expect(t.notify).toBe("billing_overdue");
  });

  it("evento repetido de atraso não avisa de novo", () => {
    const once = applyEvent(active, pay("PAYMENT_OVERDUE", "2027-01-04"), "2027-01-05");
    expect(applyEvent(once.state, pay("PAYMENT_OVERDUE", "2027-01-04"), "2027-01-06").notify).toBeNull();
  });

  it("primeira fatura vencida sem pagamento mantém 'aguardando'", () => {
    const t = applyEvent(pending, pay("PAYMENT_OVERDUE"), "2026-12-06");
    expect(t.state.status).toBe("pending");
    expect(t.effectivePlan).toBeNull();
  });
});

describe("estorno e cancelamento", () => {
  it("estorno rebaixa na hora", () => {
    const t = applyEvent(active, pay("PAYMENT_REFUNDED"), "2026-12-10");
    expect(t.effectivePlan).toBe("free");
    expect(t.notify).toBe("billing_downgraded");
  });

  it("cancelamento mantém o acesso até o fim do período pago", () => {
    const t = applyEvent(active, { id: "evt_x", event: "SUBSCRIPTION_DELETED", subscription: { id: "sub_1" } }, "2026-12-20");
    expect(t.state.status).toBe("canceled");
    expect(t.effectivePlan).toBeNull();
  });

  it("cancelar assinatura nunca paga não mexe no plano atual da empresa", () => {
    const ev = { id: "evt_p", event: "SUBSCRIPTION_DELETED", subscription: { id: "sub_1" } };
    const t = applyEvent(pending, ev, "2026-12-20");
    expect(t.state.status).toBe("canceled");
    expect(t.effectivePlan).toBeNull();
  });

  it("Pro pago até o fim do mês, nova assinatura Business cancelada antes de pagar: continua no Pro", () => {
    // reassinatura durante período pago: grava 'active' com o período do Pro; o plano da empresa segue Pro
    const upgrade: SubState = { status: "active", planId: "business", priceCents: 12900, paidPlanId: "pro", currentPeriodEnd: "2027-01-04", graceUntil: null };
    const t = applyEvent(upgrade, { id: "evt_b", event: "SUBSCRIPTION_DELETED", subscription: { id: "sub_2" } }, "2026-12-20");
    expect(t.effectivePlan).toBe("pro");
  });

  it("cancelamento em atraso rebaixa na hora", () => {
    const ev = { id: "evt_y", event: "SUBSCRIPTION_DELETED", subscription: { id: "sub_1" } };
    expect(applyEvent({ ...active, status: "past_due", graceUntil: "2027-01-11" }, ev, "2027-01-06").effectivePlan).toBe("free");
  });

  it("trocar Pro → Business e cancelar em seguida volta ao Pro pago (não fica no Business)", () => {
    const trocou: SubState = { ...active, planId: "business", priceCents: 12900 };
    const t = applyEvent(trocou, { id: "evt_c", event: "SUBSCRIPTION_DELETED", subscription: { id: "sub_1" } }, "2026-12-05");
    expect(t.state.status).toBe("canceled");
    expect(t.effectivePlan).toBe("pro");
  });

  it("eventos desconhecidos não mudam nada", () => {
    const t = applyEvent(active, { id: "evt_z", event: "PAYMENT_BANK_SLIP_VIEWED" }, "2026-12-20");
    expect(t).toMatchObject({ state: active, effectivePlan: null, notify: null });
  });
});
