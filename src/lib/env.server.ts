import "server-only";
import { z } from "zod";

/** Variáveis exclusivas do servidor. Nunca importe este arquivo em Client Components. */
const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),
  DEEPSEEK_API_KEY: z.string().min(10).optional(),
  DEEPSEEK_BASE_URL: z.url().default("https://api.deepseek.com"),
  DEEPSEEK_MODEL: z.string().default("deepseek-chat"),
  IP_HASH_SALT: z.string().min(16).default("orcaflow-dev-salt-change-me"),
  // Segredo para cifrar os tokens dos links públicos (mín. 32 caracteres).
  LINK_TOKEN_SECRET: z.string().min(32).default("orcaflow-dev-link-secret-change-me-please"),
  // (em produção os dois são obrigatórios: ver productionSchema abaixo)
  // Modo de validação comercial: permite trocar de plano sem cobrança.
  PLAN_SELF_SERVICE: z.enum(["true", "false"]).default("false"),
  // E-mails de aviso (Resend). Sem a chave, os avisos ficam só no sino do app.
  RESEND_API_KEY: z.string().min(10).optional(),
  EMAIL_FROM: z.string().default("OrçaFlow <onboarding@resend.dev>"),
  // Cobrança (Asaas). Sem a chave, a contratação online fica desativada.
  ASAAS_API_KEY: z.string().min(20).optional(),
  ASAAS_ENV: z.enum(["sandbox", "production"]).default("sandbox"),
  ASAAS_WEBHOOK_TOKEN: z.string().min(32).optional(),
});

const DEV_DEFAULTS = {
  IP_HASH_SALT: "orcaflow-dev-salt-change-me",
  LINK_TOKEN_SECRET: "orcaflow-dev-link-secret-change-me-please",
} as const;

/**
 * Em produção os segredos não podem cair no valor padrão (que está no repositório público):
 * com o sal conhecido, os hashes de IP voltam a ser IPs; com o segredo conhecido, os links
 * cifrados no banco podem ser decifrados. Falhar ao subir é melhor que rodar assim.
 */
const productionSchema = serverSchema.superRefine((env, ctx) => {
  if (process.env.VERCEL_ENV !== "production") return;
  for (const [key, devValue] of Object.entries(DEV_DEFAULTS)) {
    if (env[key as keyof typeof DEV_DEFAULTS] === devValue) {
      ctx.addIssue({ code: "custom", path: [key], message: `${key} precisa ser configurada em produção` });
    }
  }
});

export const serverEnv = productionSchema.parse({
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || undefined,
  DEEPSEEK_API_KEY: process.env.DEEPSEEK_API_KEY || undefined,
  DEEPSEEK_BASE_URL: process.env.DEEPSEEK_BASE_URL || undefined,
  DEEPSEEK_MODEL: process.env.DEEPSEEK_MODEL || undefined,
  IP_HASH_SALT: process.env.IP_HASH_SALT || undefined,
  PLAN_SELF_SERVICE: process.env.PLAN_SELF_SERVICE || undefined,
  LINK_TOKEN_SECRET: process.env.LINK_TOKEN_SECRET || undefined,
  RESEND_API_KEY: process.env.RESEND_API_KEY || undefined,
  EMAIL_FROM: process.env.EMAIL_FROM || undefined,
  ASAAS_API_KEY: process.env.ASAAS_API_KEY || undefined,
  ASAAS_ENV: process.env.ASAAS_ENV || undefined,
  ASAAS_WEBHOOK_TOKEN: process.env.ASAAS_WEBHOOK_TOKEN || undefined,
});
