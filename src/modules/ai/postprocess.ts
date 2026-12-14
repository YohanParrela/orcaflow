import { centsToInput, formatQuantity, parseMoneyToCents, parsePercentToBps, parseQuantityToMilli } from "@/lib/money";
import type { AiDraft, CatalogHint, DraftResult } from "./schema";

/** Unidade logo depois do número: prazo, medida, parcelas, quantidade de peças ou percentual. */
const NOT_MONEY_UNIT =
  /^\s*(?:%|(?:dias?|mes(?:es)?|mês|semanas?|anos?|horas?|h|min(?:utos)?|metros?|m|m²|m2|m³|m3|cm|mm|km|kg|g|litros?|l|x|vezes|un|unid(?:ades?)?|p[çc]s?|pe[çc]as?)(?![a-zà-ú0-9²³]))/i;

/**
 * Extrai do texto do usuário todos os valores que podem ser dinheiro, em centavos.
 * Reconhece "1200", "1.200,50", "R$ 800", "1,2 mil", "3 mil reais".
 */
export function extractMoneyCandidates(text: string): Set<number> {
  const out = new Set<number>();
  const re = /(\d{1,3}(?:[.\s]\d{3})+(?:,\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s*(mil\b|k\b)?/gi;
  for (const m of text.matchAll(re)) {
    const end = m.index + m[0].length;
    // "15 dias", "4 metros", "10x": não é preço (a não ser que venha depois de "R$")
    if (!m[2] && NOT_MONEY_UNIT.test(text.slice(end)) && !/R\$\s*$/i.test(text.slice(0, m.index))) continue;
    const base = parseMoneyToCents(m[1]!.replace(/\s/g, "."));
    if (base === null) continue;
    out.add(m[2] ? base * 1000 : base);
  }
  return out;
}

const toCents = (v: number | string | null | undefined) => (v === null || v === undefined || v === "" ? null : parseMoneyToCents(typeof v === "number" ? v : String(v)));

/**
 * Converte a saída do modelo em rascunho do editor, aplicando as travas:
 * - preço só é aceito se aparece no texto do usuário OU vem do item do catálogo vinculado;
 * - ids de catálogo inexistentes são descartados;
 * - nenhuma conta é feita aqui (os totais são calculados pelo sistema no editor/servidor).
 */
export function postprocessDraft(ai: AiDraft, userText: string, catalog: CatalogHint[]): DraftResult {
  const grounded = extractMoneyCandidates(userText);
  const byId = new Map(catalog.map((c) => [c.id, c]));
  const missing: string[] = [];

  const items = ai.items.map((it) => {
    const cat = it.catalog_item_id ? byId.get(it.catalog_item_id) ?? null : null;
    let price = toCents(it.unit_price);
    let priceSource: "user" | "catalog" | null = null;
    if (price !== null && grounded.has(price)) priceSource = "user";
    else if (cat?.unit_price_cents != null && (price === null || price === cat.unit_price_cents)) {
      price = cat.unit_price_cents;
      priceSource = "catalog";
    } else price = null;

    const qtyMilli = it.quantity === null || it.quantity === undefined ? null : parseQuantityToMilli(typeof it.quantity === "number" ? it.quantity : String(it.quantity));
    const description = it.description.trim();
    if (price === null) missing.push(`preço de “${description.length > 40 ? `${description.slice(0, 40)}…` : description}”`);

    return {
      catalog_item_id: cat?.id ?? null,
      kind: it.kind ?? cat?.kind ?? "service",
      description,
      unit: (it.unit || cat?.unit || "un").slice(0, 20),
      quantity: qtyMilli ? formatQuantity(qtyMilli) : "1",
      unit_price: price !== null ? centsToInput(price) : "",
      priceSource,
    };
  });

  let discount: DraftResult["discount"] = null;
  if (ai.discount) {
    const raw = String(ai.discount.value);
    if (ai.discount.type === "percent") {
      const bps = parsePercentToBps(raw.replace("%", ""));
      if (bps !== null && bps <= 10000 && new RegExp(`\\b${raw.replace("%", "").replace(".", "[.,]")}\\s*%`).test(userText)) {
        discount = { type: "percent", value: raw.replace("%", "").replace(".", ",") };
      }
    } else {
      const cents = toCents(raw);
      if (cents !== null && grounded.has(cents)) discount = { type: "amount", value: centsToInput(cents) };
    }
  }

  const text = (v: string | null | undefined) => (v ?? "").trim();
  if (!items.length) missing.unshift("itens do orçamento");
  if (!text(ai.execution_time)) missing.push("prazo de execução");
  if (!text(ai.payment_terms)) missing.push("forma de pagamento");

  const validity = ai.validity_days === null || ai.validity_days === undefined ? null : Number(ai.validity_days);

  return {
    title: text(ai.title).slice(0, 200),
    description: text(ai.description),
    clientName: text(ai.client_name) || null,
    items,
    execution_time: text(ai.execution_time),
    payment_terms: text(ai.payment_terms),
    warranty: text(ai.warranty),
    notes: text(ai.notes),
    validity_days: validity && Number.isInteger(validity) && validity > 0 && validity <= 365 ? validity : null,
    discount,
    missing,
  };
}
