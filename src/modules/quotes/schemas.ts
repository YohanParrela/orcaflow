import { z } from "zod";
import { parseMoneyToCents, parsePercentToBps, parseQuantityToMilli } from "@/lib/money";
import { calculateQuote, type Adjustment } from "./calc";

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .nullish()
    .transform((v) => (v ? v : null));

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida.")
  .nullish()
  .transform((v) => v || null);

export const editorItemSchema = z.object({
  catalog_item_id: z.uuid().nullish(),
  kind: z.enum(["product", "service"]).default("service"),
  description: z.string().trim().min(1, "Descreva o item.").max(1000),
  unit: z.string().trim().min(1).max(20).default("un"),
  /** texto como digitado: "1,5" */
  quantity: z.string().trim(),
  /** texto como digitado: "1.200,00" */
  unit_price: z.string().trim(),
});

export const adjustmentInputSchema = z
  .object({ type: z.enum(["percent", "amount"]), value: z.string().trim() })
  .nullish();

export const quoteEditorSchema = z.object({
  id: z.uuid().nullish(),
  client_id: z.uuid().nullish(),
  title: z.string().trim().min(1, "Dê um título ao orçamento.").max(200),
  description: text(4000),
  issue_date: isoDate,
  valid_until: isoDate,
  execution_time: text(200),
  payment_terms: text(2000),
  commercial_terms: text(4000),
  warranty: text(2000),
  notes: text(4000),
  discount: adjustmentInputSchema,
  surcharge: adjustmentInputSchema,
  items: z.array(editorItemSchema).min(1, "Adicione pelo menos um item.").max(200, "Máximo de 200 itens."),
  ai_generated: z.boolean().optional(),
});
export type QuoteEditorInput = z.input<typeof quoteEditorSchema>;

export type ParsedItem = {
  catalog_item_id: string | null;
  kind: "product" | "service";
  description: string;
  unit: string;
  quantity_milli: number;
  unit_price_cents: number;
  total_cents: number;
};

type ItemError = { index: number; field: "quantity" | "unit_price"; message: string };

function parseAdjustment(adj: { type: "percent" | "amount"; value: string } | null | undefined, kind: "discount" | "surcharge"): Adjustment | null | string {
  if (!adj || adj.value === "") return null;
  if (adj.type === "percent") {
    const bps = parsePercentToBps(adj.value.replace("%", ""));
    if (bps === null) return `Percentual de ${kind === "discount" ? "desconto" : "acréscimo"} inválido.`;
    if (kind === "discount" && bps > 10_000) return "O desconto não pode passar de 100%.";
    if (bps > 100_000) return "Percentual muito alto.";
    return { type: "percent", value: bps };
  }
  const cents = parseMoneyToCents(adj.value);
  if (cents === null) return `Valor de ${kind === "discount" ? "desconto" : "acréscimo"} inválido.`;
  return { type: "amount", value: cents };
}

/**
 * Converte a entrada do editor (textos) em valores inteiros e calcula os totais.
 * É executada no servidor antes de gravar: os totais enviados pelo navegador são ignorados.
 */
export function buildQuotePayload(input: z.output<typeof quoteEditorSchema>) {
  const itemErrors: ItemError[] = [];
  const parsed = input.items.map((item, index) => {
    const quantity = parseQuantityToMilli(item.quantity);
    const price = parseMoneyToCents(item.unit_price);
    if (quantity === null) itemErrors.push({ index, field: "quantity", message: "Quantidade inválida." });
    if (item.unit_price === "") itemErrors.push({ index, field: "unit_price", message: "Preço pendente." });
    else if (price === null) itemErrors.push({ index, field: "unit_price", message: "Preço inválido." });
    return { ...item, quantity_milli: quantity ?? 0, unit_price_cents: price ?? 0 };
  });

  const discount = parseAdjustment(input.discount, "discount");
  const surcharge = parseAdjustment(input.surcharge, "surcharge");
  const adjErrors = [discount, surcharge].filter((a): a is string => typeof a === "string");
  if (itemErrors.length || adjErrors.length) return { ok: false as const, itemErrors, adjErrors };

  const calc = calculateQuote({
    items: parsed.map((p) => ({ quantityMilli: p.quantity_milli, unitPriceCents: p.unit_price_cents })),
    discount: discount as Adjustment | null,
    surcharge: surcharge as Adjustment | null,
  });

  const items: ParsedItem[] = parsed.map((p, i) => ({
    catalog_item_id: p.catalog_item_id ?? null,
    kind: p.kind,
    description: p.description,
    unit: p.unit,
    quantity_milli: p.quantity_milli,
    unit_price_cents: p.unit_price_cents,
    total_cents: calc.itemTotals[i]!,
  }));

  return {
    ok: true as const,
    items,
    discount: discount as Adjustment | null,
    surcharge: surcharge as Adjustment | null,
    totals: calc,
  };
}
