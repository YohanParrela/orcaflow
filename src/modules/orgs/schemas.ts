import { z } from "zod";
import { isValidCNPJ, isValidCPF, onlyDigits } from "@/lib/format";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use no máximo ${max} caracteres.`)
    .transform((v) => (v === "" ? null : v))
    .nullable()
    .optional();

export const documentField = z
  .string()
  .trim()
  .transform((v) => onlyDigits(v))
  .refine((v) => v === "" || (v.length === 11 && isValidCPF(v)) || (v.length === 14 && isValidCNPJ(v)), {
    message: "CPF ou CNPJ inválido.",
  })
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

export const phoneField = z
  .string()
  .trim()
  .transform((v) => onlyDigits(v))
  .refine((v) => v === "" || (v.length >= 10 && v.length <= 13), { message: "Telefone inválido. Inclua o DDD." })
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

export const emailField = z
  .string()
  .trim()
  .toLowerCase()
  .refine((v) => v === "" || z.email().safeParse(v).success, { message: "E-mail inválido." })
  .transform((v) => (v === "" ? null : v))
  .nullable()
  .optional();

export const addressSchema = z.object({
  cep: optionalText(9),
  street: optionalText(160),
  number: optionalText(20),
  complement: optionalText(80),
  district: optionalText(80),
  city: optionalText(80),
  state: optionalText(2),
});
export type Address = z.infer<typeof addressSchema>;

export const companySchema = z.object({
  name: z.string().trim().min(2, "Informe o nome da empresa.").max(120),
  trade_name: optionalText(120),
  document: documentField,
  email: emailField,
  phone: phoneField,
  whatsapp: phoneField,
  website: optionalText(200),
  address: addressSchema,
});
export type CompanyInput = z.input<typeof companySchema>;

export const brandSchema = z.object({
  brand_color: z.string().regex(/^#[0-9A-Fa-f]{6}$/, "Escolha uma cor válida."),
});

export const defaultsSchema = z.object({
  validity_days: z.coerce.number().int().min(1, "Mínimo de 1 dia.").max(365, "Máximo de 365 dias."),
  execution_time: optionalText(200),
  payment_terms: optionalText(2000),
  commercial_terms: optionalText(4000),
  warranty: optionalText(2000),
  notes: optionalText(4000),
});
export type OrgDefaults = z.infer<typeof defaultsSchema>;

export function readDefaults(raw: unknown): OrgDefaults {
  const parsed = defaultsSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : { validity_days: 15 };
}

/** FormData com campos "address.city" → objeto aninhado. */
export function formToObject(formData: FormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value !== "string") continue;
    const [head, sub] = key.split(".");
    if (sub) {
      out[head!] = { ...((out[head!] as object) ?? {}), [sub]: value };
    } else {
      out[key] = value;
    }
  }
  return out;
}
