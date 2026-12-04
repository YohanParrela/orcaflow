import { bpsToInput, centsToInput, milliToInput } from "@/lib/money";
import { todayISO } from "@/lib/format";
import type { EditorState } from "@/components/quotes/editor/types";
import { blankItem } from "@/components/quotes/editor/types";
import type { OrgDefaults } from "@/modules/orgs/schemas";
import type { QuoteItemRow, QuoteRow } from "./queries";

export function stateFromDefaults(defaults: OrgDefaults, client: EditorState["client"] = null): EditorState {
  return {
    client,
    title: "",
    description: "",
    issue_date: todayISO(),
    valid_until: todayISO(defaults.validity_days ?? 15),
    execution_time: defaults.execution_time ?? "",
    payment_terms: defaults.payment_terms ?? "",
    commercial_terms: defaults.commercial_terms ?? "",
    warranty: defaults.warranty ?? "",
    notes: defaults.notes ?? "",
    discount: { type: "percent", value: "" },
    surcharge: { type: "amount", value: "" },
    items: [blankItem()],
    ai_generated: false,
  };
}

function adjToInput(type: QuoteRow["discount_type"], value: number) {
  if (!type || value === 0) return { type: type ?? "percent", value: "" } as const;
  return { type, value: type === "percent" ? bpsToInput(value) : centsToInput(value) };
}

export function stateFromQuote(quote: QuoteRow, items: QuoteItemRow[]): EditorState {
  const snap = quote.client_snapshot as { name?: string; company?: string | null };
  return {
    client: quote.client_id ? { id: quote.client_id, name: snap.name ?? "Cliente", company: snap.company ?? null } : null,
    title: quote.title,
    description: quote.description ?? "",
    issue_date: quote.issue_date,
    valid_until: quote.valid_until ?? "",
    execution_time: quote.execution_time ?? "",
    payment_terms: quote.payment_terms ?? "",
    commercial_terms: quote.commercial_terms ?? "",
    warranty: quote.warranty ?? "",
    notes: quote.notes ?? "",
    discount: adjToInput(quote.discount_type, quote.discount_value),
    surcharge: adjToInput(quote.surcharge_type ?? "amount", quote.surcharge_value),
    items: items.length
      ? items.map((i) =>
          blankItem({
            catalog_item_id: i.catalog_item_id,
            kind: i.kind,
            description: i.description,
            unit: i.unit,
            quantity: milliToInput(i.quantity_milli),
            unit_price: centsToInput(i.unit_price_cents),
          }),
        )
      : [blankItem()],
    ai_generated: quote.ai_generated,
  };
}
