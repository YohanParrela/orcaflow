import { describe, expect, it } from "vitest";
import { formatDate, formatDocument, formatPhone, isValidCNPJ, isValidCPF, whatsappLink } from "@/lib/format";

describe("format", () => {
  it("datas no padrão brasileiro sem deslocar o dia", () => {
    expect(formatDate("2026-01-05")).toBe("05/01/2026");
  });
  it("valida CPF/CNPJ", () => {
    expect(isValidCPF("529.982.247-25")).toBe(true);
    expect(isValidCPF("111.111.111-11")).toBe(false);
    expect(isValidCNPJ("11.222.333/0001-81")).toBe(true);
    expect(isValidCNPJ("11.222.333/0001-80")).toBe(false);
  });
  it("formata documento e telefone", () => {
    expect(formatDocument("52998224725")).toBe("529.982.247-25");
    expect(formatPhone("11987654321")).toBe("(11) 98765-4321");
  });
  it("gera link do WhatsApp com DDI", () => {
    expect(whatsappLink("Olá & tchau", "(11) 98765-4321")).toBe(
      "https://wa.me/5511987654321?text=Ol%C3%A1%20%26%20tchau",
    );
  });
});
