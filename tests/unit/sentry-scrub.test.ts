import { describe, expect, it } from "vitest";
import { scrubSecrets } from "@/sentry.shared";

describe("scrubSecrets", () => {
  it("tira tokens de links públicos, convites e login por e-mail", () => {
    const t = "A".repeat(43);
    expect(scrubSecrets(`https://x.app/o/${t}?a=1`)).toBe("https://x.app/o/[token]?a=1");
    expect(scrubSecrets(`/convite/${t}`)).toBe("/convite/[token]");
    expect(scrubSecrets(`/api/public/${t}/pdf`)).toBe("/api/public/[token]/pdf");
    expect(scrubSecrets("/auth/callback?code=abc123&next=/app")).toBe("/auth/callback?code=[removido]&next=/app");
    expect(scrubSecrets("/auth/confirm?token_hash=xyz&type=email")).toBe("/auth/confirm?token_hash=[removido]&type=email");
  });

  it("não mexe em rotas comuns", () => {
    expect(scrubSecrets("/app/orcamentos/123")).toBe("/app/orcamentos/123");
  });
});
