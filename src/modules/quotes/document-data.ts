import type { Address } from "@/modules/orgs/schemas";

/** Dados necessários para renderizar o documento (tela, página pública e PDF). */
export type QuoteDocumentData = {
  org: {
    name: string;
    trade_name: string | null;
    document: string | null;
    email: string | null;
    phone: string | null;
    whatsapp: string | null;
    website: string | null;
    address: Address | null;
    logoUrl: string | null;
    brandColor: string | null;
  };
  quote: {
    code: string;
    title: string;
    description: string | null;
    issue_date: string;
    valid_until: string | null;
    execution_time: string | null;
    payment_terms: string | null;
    commercial_terms: string | null;
    warranty: string | null;
    notes: string | null;
    discount_type: "percent" | "amount" | null;
    discount_value: number;
    surcharge_type: "percent" | "amount" | null;
    surcharge_value: number;
    subtotal_cents: number;
    discount_cents: number;
    surcharge_cents: number;
    total_cents: number;
    version: number;
  };
  client: { name?: string | null; company?: string | null; email?: string | null; phone?: string | null; document?: string | null; address?: Address | null } | null;
  items: { description: string; unit: string; quantity_milli: number; unit_price_cents: number; total_cents: number }[];
  /** marca "Feito com OrçaFlow" (plano gratuito) */
  showPoweredBy: boolean;
};

export function addressLine(a: Address | null | undefined): string {
  if (!a) return "";
  return [
    a.street && `${a.street}${a.number ? `, ${a.number}` : ""}${a.complement ? ` – ${a.complement}` : ""}`,
    a.district,
    a.city && `${a.city}${a.state ? `/${a.state.toUpperCase()}` : ""}`,
    a.cep && `CEP ${a.cep}`,
  ]
    .filter(Boolean)
    .join(" · ");
}
