import { z } from "zod";
import { addressSchema, documentField, emailField, phoneField } from "@/modules/orgs/schemas";

export const clientSchema = z.object({
  id: z.uuid().optional().or(z.literal("").transform(() => undefined)),
  name: z.string().trim().min(1, "Informe o nome do cliente.").max(160),
  company: z.string().trim().max(160).transform((v) => v || null).nullable().optional(),
  email: emailField,
  phone: phoneField,
  document: documentField,
  address: addressSchema.optional(),
  notes: z.string().trim().max(4000).transform((v) => v || null).nullable().optional(),
});
export type ClientInput = z.infer<typeof clientSchema>;
