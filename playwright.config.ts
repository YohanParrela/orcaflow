import { defineConfig, devices } from "@playwright/test";
import { loadEnvFile } from "node:process";

/**
 * O fluxo E2E cria contas de verdade. Por isso ele sobe o próprio servidor (build de
 * produção na porta 3100, apontando para o Supabase local) e nunca reaproveita um
 * `npm run dev` já aberto, que pode estar ligado ao projeto na nuvem.
 * Variáveis exportadas no shell têm prioridade sobre o .env.local.
 */
const PORT = 3100;
const BASE = `http://localhost:${PORT}`;

if (!process.env.E2E_BASE_URL) {
  try {
    loadEnvFile(".env.local");
  } catch {
    // variáveis podem vir do ambiente (CI)
  }
  if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")) {
    throw new Error("test:e2e só roda com NEXT_PUBLIC_SUPABASE_URL apontando para o Supabase local.");
  }
}

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60_000,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL: process.env.E2E_BASE_URL ?? BASE,
    trace: "retain-on-failure",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `npm run build && npx next start -p ${PORT}`,
        url: BASE,
        reuseExistingServer: false,
        timeout: 300_000,
        env: { NEXT_PUBLIC_APP_URL: BASE },
      },
});
