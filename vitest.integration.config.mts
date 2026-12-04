import { defineConfig } from "vitest/config";
import { loadEnvFile } from "node:process";

try {
  loadEnvFile(".env.local");
} catch {
  // variáveis podem vir do ambiente (CI)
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
