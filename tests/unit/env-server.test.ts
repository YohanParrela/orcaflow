import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe("segredos do servidor em produção", () => {
  it("falha ao subir em produção sem IP_HASH_SALT e LINK_TOKEN_SECRET", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("IP_HASH_SALT", "");
    vi.stubEnv("LINK_TOKEN_SECRET", "");
    await expect(import("@/lib/env.server")).rejects.toThrow(/IP_HASH_SALT|LINK_TOKEN_SECRET/);
  });

  it("sobe em produção com os segredos configurados", async () => {
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("IP_HASH_SALT", "sal-de-teste-com-tamanho-suficiente");
    vi.stubEnv("LINK_TOKEN_SECRET", "segredo-de-teste-com-mais-de-32-caracteres");
    await expect(import("@/lib/env.server")).resolves.toBeTruthy();
  });

  it("fora da produção aceita os valores de desenvolvimento", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("IP_HASH_SALT", "");
    vi.stubEnv("LINK_TOKEN_SECRET", "");
    await expect(import("@/lib/env.server")).resolves.toBeTruthy();
  });
});
