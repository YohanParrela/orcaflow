import "server-only";
import { z } from "zod";

/** Variáveis exclusivas do servidor. Nunca importe este arquivo em Client Components. */
const serverSchema = z.object({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20).optional(),
  DEEPSEEK_API_KEY: z.string().min(10).optional(),
  DEEPSEEK_BASE_URL: z.url().default("https://api.deepseek.com"),
  DEEPSEEK_MODEL: z.string().default("deepseek-chat"),
  IP_HASH_SALT: z.string().min(16).default("orcaflow-dev-salt-change-me"),
});

export const serverEnv = serverSchema.parse({
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || undefined,
  DEEPSEEK_API_KEY: process.env.DEEPSEEK_API_KEY || undefined,
  DEEPSEEK_BASE_URL: process.env.DEEPSEEK_BASE_URL || undefined,
  DEEPSEEK_MODEL: process.env.DEEPSEEK_MODEL || undefined,
  IP_HASH_SALT: process.env.IP_HASH_SALT || undefined,
});
