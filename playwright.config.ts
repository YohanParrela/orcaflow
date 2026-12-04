import { defineConfig, devices } from "@playwright/test";
import { loadEnvFile } from "node:process";

// O fluxo E2E cria contas de verdade: só roda com o app apontando para o Supabase local.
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
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : { command: "npm run dev", url: "http://localhost:3000", reuseExistingServer: true, timeout: 120_000 },
});
