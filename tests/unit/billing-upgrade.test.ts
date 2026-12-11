import { describe, expect, it } from "vitest";
import type { SubState } from "@/modules/billing/state";
import { applyUpgradePayment, parseUpgradeRef, upgradeChargeCents, upgradeRef } from "@/modules/billing/upgrade";

const active: SubState = { status: "active", planId: "pro", priceCents: 4900, paidPlanId: "pro", currentPeriodEnd: "2027-01-04", graceUntil: null };

describe("valor do upgrade", () => {
  it("cobra a diferença proporcional aos dias que faltam", () => {
    // período 04/12 → 04/01 (31 dias), faltam 10 dias: 8000 × 10 / 31
    expect(upgradeChargeCents(4900, 12900, "2027-01-04", "2026-12-25")).toBe(Math.round((8000 * 10) / 31));
  });

  it("no primeiro dia do período cobra a diferença cheia", () => {
    expect(upgradeChargeCents(4900, 12900, "2027-01-04", "2026-12-04")).toBe(8000);
  });

  it("respeita o mínimo do Asaas no fim do período", () => {
    expect(upgradeChargeCents(4900, 12900, "2027-01-04", "2027-01-03")).toBe(500);
  });

  it("sem período conhecido cobra a diferença cheia", () => {
    expect(upgradeChargeCents(4900, 12900, null, "2026-12-25")).toBe(8000);
  });

  it("rebaixar não cobra nada", () => {
    expect(upgradeChargeCents(12900, 4900, "2027-01-04", "2026-12-25")).toBe(0);
  });
});

describe("referência da cobrança", () => {
  it("ida e volta", () => {
    const ref = upgradeRef("sub_abc123", "business", 2581);
    expect(parseUpgradeRef(ref)).toEqual({ asaasSubscriptionId: "sub_abc123", planId: "business", cents: 2581 });
  });

  it("recusa referências de outros formatos", () => {
    expect(parseUpgradeRef(null)).toBeNull();
    expect(parseUpgradeRef("org-uuid")).toBeNull();
    expect(parseUpgradeRef("upgrade:sub_1:free:100")).toBeNull();
    expect(parseUpgradeRef("upgrade:sub_1:business:-5")).toBeNull();
  });
});

describe("pagamento do upgrade", () => {
  const ref = { planId: "business" as const, cents: 2581 };

  it("libera o plano novo e passa a assinatura ao preço dele", () => {
    const r = applyUpgradePayment(active, ref, 12900, 2581);
    expect(r.kind).toBe("apply");
    if (r.kind !== "apply") return;
    expect(r.transition.state).toMatchObject({ planId: "business", priceCents: 12900, paidPlanId: "business", currentPeriodEnd: "2027-01-04" });
    expect(r.transition.effectivePlan).toBe("business");
    expect(r.transition.notify).toBe("billing_paid");
  });

  it("valor abaixo da diferença não libera", () => {
    expect(applyUpgradePayment(active, ref, 12900, 2000).kind).toBe("error");
    expect(applyUpgradePayment(active, ref, 12900, null).kind).toBe("error");
  });

  it("assinatura cancelada não sobe de plano", () => {
    expect(applyUpgradePayment({ ...active, status: "canceled" }, ref, 12900, 2581).kind).toBe("error");
  });

  it("segundo evento do mesmo pagamento não muda nada", () => {
    const after: SubState = { ...active, planId: "business", priceCents: 12900, paidPlanId: "business" };
    expect(applyUpgradePayment(after, ref, 12900, 2581).kind).toBe("noop");
  });
});
