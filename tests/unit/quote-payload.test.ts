import { describe, expect, it } from "vitest";
import { buildQuotePayload, quoteEditorSchema } from "@/modules/quotes/schemas";

const base = {
  title: "Portão",
  items: [
    { description: "Material", quantity: "1", unit_price: "1.200,00" },
    { description: "Mão de obra", quantity: "1", unit_price: "800" },
  ],
};

describe("buildQuotePayload", () => {
  it("converte textos em centavos e calcula no servidor", () => {
    const r = buildQuotePayload(quoteEditorSchema.parse({ ...base, discount: { type: "percent", value: "10" } }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.totals.subtotalCents).toBe(200000);
    expect(r.totals.discountCents).toBe(20000);
    expect(r.totals.totalCents).toBe(180000);
    expect(r.items.map((i) => i.total_cents)).toEqual([120000, 80000]);
  });

  it("preço vazio fica pendente e bloqueia o salvamento", () => {
    const r = buildQuotePayload(
      quoteEditorSchema.parse({ ...base, items: [{ description: "Instalação", quantity: "1", unit_price: "" }] }),
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.itemErrors[0]).toMatchObject({ index: 0, field: "unit_price", message: "Preço pendente." });
  });

  it("rejeita desconto acima de 100%", () => {
    const r = buildQuotePayload(quoteEditorSchema.parse({ ...base, discount: { type: "percent", value: "150" } }));
    expect(r.ok).toBe(false);
  });

  it("exige pelo menos um item e título", () => {
    expect(quoteEditorSchema.safeParse({ title: "", items: [] }).success).toBe(false);
  });
});
