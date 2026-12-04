import { describe, expect, it } from "vitest";
import { calculateQuote } from "@/modules/quotes/calc";

describe("calculateQuote", () => {
  it("soma itens", () => {
    const r = calculateQuote({
      items: [
        { quantityMilli: 1000, unitPriceCents: 120000 },
        { quantityMilli: 1000, unitPriceCents: 80000 },
      ],
    });
    expect(r.itemTotals).toEqual([120000, 80000]);
    expect(r.subtotalCents).toBe(200000);
    expect(r.totalCents).toBe(200000);
  });

  it("quantidades fracionadas arredondam por item", () => {
    const r = calculateQuote({ items: [{ quantityMilli: 3333, unitPriceCents: 1001 }] });
    // 3,333 × 10,01 = 33,36333 → 33,36
    expect(r.itemTotals[0]).toBe(3336);
  });

  it("aplica desconto percentual e acréscimo em valor", () => {
    const r = calculateQuote({
      items: [{ quantityMilli: 2000, unitPriceCents: 50000 }],
      discount: { type: "percent", value: 1000 }, // 10%
      surcharge: { type: "amount", value: 5000 },
    });
    expect(r.subtotalCents).toBe(100000);
    expect(r.discountCents).toBe(10000);
    expect(r.surchargeCents).toBe(5000);
    expect(r.totalCents).toBe(95000);
  });

  it("acréscimo percentual incide sobre o subtotal", () => {
    const r = calculateQuote({
      items: [{ quantityMilli: 1000, unitPriceCents: 33333 }],
      surcharge: { type: "percent", value: 250 }, // 2,5%
    });
    expect(r.surchargeCents).toBe(833); // 833,325 → 833
    expect(r.totalCents).toBe(34166);
  });

  it("desconto em valor nunca passa do subtotal", () => {
    const r = calculateQuote({
      items: [{ quantityMilli: 1000, unitPriceCents: 1000 }],
      discount: { type: "amount", value: 999999 },
    });
    expect(r.discountCents).toBe(1000);
    expect(r.totalCents).toBe(0);
  });

  it("desconto percentual é limitado a 100%", () => {
    const r = calculateQuote({
      items: [{ quantityMilli: 1000, unitPriceCents: 1000 }],
      discount: { type: "percent", value: 20000 },
    });
    expect(r.discountCents).toBe(1000);
  });

  it("orçamento vazio é zero", () => {
    expect(calculateQuote({ items: [] }).totalCents).toBe(0);
  });

  it("rejeita valores não inteiros", () => {
    expect(() => calculateQuote({ items: [{ quantityMilli: 1.5, unitPriceCents: 1 }] })).toThrow();
    expect(() => calculateQuote({ items: [{ quantityMilli: 1, unitPriceCents: -1 }] })).toThrow();
  });
});
