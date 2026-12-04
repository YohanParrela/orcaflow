import { z } from "zod";
import { parseMoneyToCents } from "@/lib/money";

export const UNITS = ["un", "m", "m²", "m³", "kg", "h", "dia", "serviço", "par", "cx", "l", "pç", "vb"] as const;

export const moneyField = z
  .string()
  .trim()
  .transform((v, ctx) => {
    if (v === "") return null;
    const cents = parseMoneyToCents(v);
    if (cents === null) {
      ctx.addIssue({ code: "custom", message: "Valor inválido. Use o formato 1.200,00." });
      return z.NEVER;
    }
    return cents;
  });

export const catalogItemSchema = z.object({
  id: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  kind: z.enum(["product", "service"]),
  name: z.string().trim().min(1, "Informe o nome.").max(160),
  description: z.string().trim().max(2000).transform((v) => v || null),
  unit: z.string().trim().min(1, "Informe a unidade.").max(20),
  price: moneyField,
  category: z.string().trim().max(80),
  is_active: z.enum(["on", "off"]).optional().transform((v) => v !== "off"),
});
