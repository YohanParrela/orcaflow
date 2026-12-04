import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";

describe("safeNext (redirecionamento depois do login)", () => {
  it.each([
    "/\t/evil.example", // o navegador remove o TAB e vira //evil.example
    "/\n/evil.example",
    "/\\evil.example", // barra invertida vira barra
    "/\\/evil.example",
    "//evil.example",
    "https://evil.example",
    "javascript:alert(1)",
    "evil.example",
    "",
  ])("recusa %j", (v) => {
    expect(safeNext(v)).toBe("/app");
  });

  it("recusa o que não é texto", () => {
    expect(safeNext(null)).toBe("/app");
    expect(safeNext(["/app/clientes"])).toBe("/app");
  });

  it.each([
    ["/app", "/app"],
    ["/app/orcamentos?status=sent", "/app/orcamentos?status=sent"],
    ["/convite/abc_DEF-123", "/convite/abc_DEF-123"],
    ["/redefinir-senha", "/redefinir-senha"],
    ["/app/../onboarding", "/onboarding"],
  ])("aceita caminho interno %j", (v, out) => {
    expect(safeNext(v)).toBe(out);
  });

  it("usa o fallback pedido", () => {
    expect(safeNext("//x.com", "/onboarding")).toBe("/onboarding");
  });
});
