import { describe, expect, it } from "vitest";
import { extractMoneyCandidates, postprocessDraft } from "@/modules/ai/postprocess";
import type { AiDraft, CatalogHint } from "@/modules/ai/schema";

const text = "Portão de correr de 4 metros, material 1200 reais, mão de obra 800 reais, instalação inclusa e prazo de 15 dias.";

const base: AiDraft = {
  title: "Portão de correr de 4 metros",
  description: "Fabricação e instalação de portão de correr com 4 metros.",
  client_name: null,
  items: [
    { description: "Material para portão de correr de 4 m", kind: "product", quantity: 1, unit: "un", unit_price: "1200", catalog_item_id: null },
    { description: "Mão de obra de fabricação e instalação", kind: "service", quantity: 1, unit: "serviço", unit_price: 800, catalog_item_id: null },
  ],
  execution_time: "15 dias",
  payment_terms: null,
  warranty: null,
  notes: "Instalação inclusa.",
  validity_days: null,
  discount: null,
};

const catalog: CatalogHint[] = [
  { id: "11111111-1111-4111-8111-111111111111", kind: "service", name: "Pintura eletrostática", description: null, unit: "m²", unit_price_cents: 6500 },
];

describe("extractMoneyCandidates", () => {
  it("reconhece formatos brasileiros e 'mil'", () => {
    const s = extractMoneyCandidates("material 1.200,50, mão de obra R$ 800 e frete 1,2 mil");
    expect(s.has(120050)).toBe(true);
    expect(s.has(80000)).toBe(true);
    expect(s.has(120000)).toBe(true);
  });

  it("ignora prazos, medidas e parcelas, exceto depois de R$", () => {
    const s = extractMoneyCandidates("prazo de 15 dias, portão de 4 metros, 3 m², em 10x, 2 peças, 5%. Valor R$ 80 m²");
    for (const n of [15, 4, 3, 10, 2, 5]) expect(s.has(n * 100)).toBe(false);
    expect(s.has(8000)).toBe(true);
  });
});

describe("postprocessDraft", () => {
  it("aceita preços que aparecem no texto e sinaliza o que falta", () => {
    const r = postprocessDraft(base, text, catalog);
    expect(r.items.map((i) => i.unit_price)).toEqual(["1.200,00", "800,00"]);
    expect(r.items.every((i) => i.priceSource === "user")).toBe(true);
    expect(r.execution_time).toBe("15 dias");
    expect(r.missing).toContain("forma de pagamento");
    expect(r.missing.some((m) => m.startsWith("preço"))).toBe(false);
  });

  it("descarta preço inventado pelo modelo (não está no texto)", () => {
    const r = postprocessDraft(
      { ...base, items: [...base.items, { description: "Motor", kind: "product", quantity: 1, unit: "un", unit_price: 950, catalog_item_id: null }] },
      text,
      catalog,
    );
    expect(r.items[2]!.unit_price).toBe("");
    expect(r.items[2]!.priceSource).toBeNull();
    expect(r.missing.some((m) => m.includes("Motor"))).toBe(true);
  });

  it("usa o preço do catálogo apenas quando o item foi vinculado", () => {
    const r = postprocessDraft(
      { ...base, items: [{ description: "Pintura eletrostática", kind: "service", quantity: "12,5", unit: "m²", unit_price: null, catalog_item_id: catalog[0]!.id }] },
      "pintura eletrostática de 12,5 m²",
      catalog,
    );
    expect(r.items[0]).toMatchObject({ unit_price: "65,00", priceSource: "catalog", quantity: "12,5", catalog_item_id: catalog[0]!.id });
  });

  it("ignora ids de catálogo que não pertencem à empresa", () => {
    const r = postprocessDraft(
      { ...base, items: [{ description: "X", kind: null, quantity: 1, unit: null, unit_price: null, catalog_item_id: "22222222-2222-4222-8222-222222222222" }] },
      "x",
      catalog,
    );
    expect(r.items[0]!.catalog_item_id).toBeNull();
    expect(r.items[0]!.unit_price).toBe("");
  });

  it("desconto só é aceito se informado pelo usuário", () => {
    expect(postprocessDraft({ ...base, discount: { type: "percent", value: 10 } }, text, catalog).discount).toBeNull();
    expect(postprocessDraft({ ...base, discount: { type: "percent", value: 10 } }, `${text} Dar 10% de desconto.`, catalog).discount).toEqual({ type: "percent", value: "10" });
  });
});
