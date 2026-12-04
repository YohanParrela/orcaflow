import { mulDivRound } from "@/lib/money";

export type Adjustment = { type: "percent" | "amount"; value: number };

export type CalcItem = {
  /** quantidade em milésimos */
  quantityMilli: number;
  /** preço unitário em centavos */
  unitPriceCents: number;
};

export type CalcInput = {
  items: CalcItem[];
  /** percent → basis points; amount → centavos */
  discount?: Adjustment | null;
  surcharge?: Adjustment | null;
};

export type CalcResult = {
  itemTotals: number[];
  subtotalCents: number;
  discountCents: number;
  surchargeCents: number;
  totalCents: number;
};

function assertNonNegInt(n: number, label: string) {
  if (!Number.isSafeInteger(n) || n < 0) {
    throw new RangeError(`${label} deve ser um inteiro não negativo`);
  }
}

function adjustmentCents(adj: Adjustment | null | undefined, subtotal: number, cap: number) {
  if (!adj || adj.value === 0) return 0;
  assertNonNegInt(adj.value, "Ajuste");
  const raw = adj.type === "percent" ? mulDivRound(subtotal, adj.value, 10_000) : adj.value;
  return Math.min(raw, cap);
}

/**
 * Fonte única da verdade para os valores de um orçamento.
 * Usada no editor (tempo real), no servidor ao salvar, no PDF e na página pública.
 *
 * Regras: total do item = quantidade × preço (arredondado ao centavo);
 * desconto e acréscimo incidem sobre o subtotal; desconto ≤ subtotal; total ≥ 0.
 */
export function calculateQuote(input: CalcInput): CalcResult {
  const itemTotals = input.items.map((item, i) => {
    assertNonNegInt(item.quantityMilli, `Quantidade do item ${i + 1}`);
    assertNonNegInt(item.unitPriceCents, `Preço do item ${i + 1}`);
    return mulDivRound(item.quantityMilli, item.unitPriceCents, 1000);
  });
  const subtotalCents = itemTotals.reduce((a, b) => a + b, 0);
  if (!Number.isSafeInteger(subtotalCents)) throw new RangeError("Subtotal fora do limite");

  const discountCents = adjustmentCents(input.discount, subtotalCents, subtotalCents);
  const surchargeCents = adjustmentCents(input.surcharge, subtotalCents, Number.MAX_SAFE_INTEGER);
  const totalCents = Math.max(0, subtotalCents - discountCents + surchargeCents);

  return { itemTotals, subtotalCents, discountCents, surchargeCents, totalCents };
}
