import { z } from "zod";

const num = z.union([z.number(), z.string()]).nullish();
const str = z.string().trim().max(4000).nullish();

/** Formato que o modelo deve devolver (validado antes de qualquer uso). */
export const aiDraftSchema = z.object({
  title: z.string().trim().max(200).nullish(),
  description: str,
  client_name: z.string().trim().max(160).nullish(),
  items: z
    .array(
      z.object({
        description: z.string().trim().min(1).max(1000),
        kind: z.enum(["product", "service"]).nullish(),
        quantity: num,
        unit: z.string().trim().max(20).nullish(),
        unit_price: num,
        catalog_item_id: z.string().nullish(),
      }),
    )
    .max(50),
  execution_time: str,
  payment_terms: str,
  warranty: str,
  notes: str,
  validity_days: z.union([z.number(), z.string()]).nullish(),
  discount: z
    .object({ type: z.enum(["percent", "amount"]), value: z.union([z.number(), z.string()]) })
    .nullish(),
});
export type AiDraft = z.infer<typeof aiDraftSchema>;

export type CatalogHint = {
  id: string;
  kind: "product" | "service";
  name: string;
  description: string | null;
  unit: string;
  unit_price_cents: number | null;
};

/** Rascunho pronto para o editor (valores em texto pt-BR, nada salvo ainda). */
export type DraftResult = {
  title: string;
  description: string;
  clientName: string | null;
  items: {
    catalog_item_id: string | null;
    kind: "product" | "service";
    description: string;
    unit: string;
    quantity: string;
    unit_price: string;
    priceSource: "user" | "catalog" | null;
  }[];
  execution_time: string;
  payment_terms: string;
  warranty: string;
  notes: string;
  validity_days: number | null;
  discount: { type: "percent" | "amount"; value: string } | null;
  missing: string[];
};
