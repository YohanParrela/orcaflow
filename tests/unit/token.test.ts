import { describe, expect, it } from "vitest";
import { decryptToken, encryptToken, generateToken, hashToken } from "@/modules/public-links/token";

describe("tokens de link público", () => {
  it("gera tokens de 256 bits, únicos", () => {
    const a = generateToken();
    const b = generateToken();
    expect(a.token).toHaveLength(43);
    expect(a.token).not.toBe(b.token);
    expect(a.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(a.token)).toBe(a.hash);
  });

  it("cifra e decifra (AES-GCM) e rejeita adulteração", () => {
    const { token } = generateToken();
    const enc = encryptToken(token);
    expect(enc).not.toContain(token);
    expect(decryptToken(enc)).toBe(token);
    const tampered = enc.slice(0, -2) + (enc.endsWith("A") ? "B" : "A") + enc.slice(-1);
    expect(decryptToken(tampered)).toBeNull();
    expect(decryptToken("lixo")).toBeNull();
  });
});
