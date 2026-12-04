import { defineConfig } from "vitest/config";
import { loadEnvFile } from "node:process";

try {
  loadEnvFile(".env.local");
} catch {
  // variáveis podem vir do ambiente (CI)
}

// Os testes criam e apagam usuários e empresas: nunca contra o projeto na nuvem.
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "")) {
  throw new Error("test:integration só roda contra o Supabase local (NEXT_PUBLIC_SUPABASE_URL aponta para outro lugar).");
}

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["tests/integration/**/*.test.ts"],
    setupFiles: ["tests/setup.ts"],
    testTimeout: 30_000,
    fileParallelism: false,
  },
});
