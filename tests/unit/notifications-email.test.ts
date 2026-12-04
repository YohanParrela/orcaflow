import { describe, expect, it } from "vitest";
import { buildResponseEmail, escapeHtml, notificationHeadline } from "@/modules/notifications/email";

const base = {
  orgName: "Ferro Forte",
  quote: { code: "ORC-2026-0003", title: "Portão de correr", total_cents: 200000 },
  quoteUrl: "https://app.exemplo/app/orcamentos/abc",
  settingsUrl: "https://app.exemplo/app/configuracoes/conta",
};

describe("texto dos avisos", () => {
  it("monta a frase de cada tipo", () => {
    expect(notificationHeadline("quote_viewed", "Maria", "ORC-1")).toBe("Maria abriu o orçamento ORC-1");
    expect(notificationHeadline("quote_approved", "Maria", "ORC-1")).toBe("Maria aprovou o orçamento ORC-1");
    expect(notificationHeadline("quote_rejected", "Maria", "ORC-1")).toBe("Maria recusou o orçamento ORC-1");
    expect(notificationHeadline("quote_changes_requested", "Maria", "ORC-1")).toBe("Maria pediu alterações no orçamento ORC-1");
  });

  it("sem nome usa 'O cliente'", () => {
    expect(notificationHeadline("quote_approved", "  ", "ORC-1")).toBe("O cliente aprovou o orçamento ORC-1");
    expect(notificationHeadline("quote_viewed", null, "ORC-1")).toBe("O cliente abriu o orçamento ORC-1");
  });
});

describe("e-mail de resposta", () => {
  it("assunto, valor e link", () => {
    const m = buildResponseEmail({ ...base, action: "approved", respondentName: "Maria Souza", message: null });
    expect(m.subject).toBe("Maria Souza aprovou o orçamento ORC-2026-0003");
    expect(m.text).toMatch(/R\$\s2\.000,00/);
    expect(m.html).toContain('href="https://app.exemplo/app/orcamentos/abc"');
    expect(m.text).not.toContain("Mensagem do cliente");
  });

  it("inclui a mensagem do cliente", () => {
    const m = buildResponseEmail({ ...base, action: "changes_requested", respondentName: "Carlos", message: "Trocar a cor para cinza" });
    expect(m.subject).toBe("Carlos pediu alterações no orçamento ORC-2026-0003");
    expect(m.text).toContain("Trocar a cor para cinza");
    expect(m.html).toContain("Trocar a cor para cinza");
  });

  it("escapa HTML vindo do cliente", () => {
    const m = buildResponseEmail({
      ...base,
      action: "rejected",
      respondentName: '<img src=x onerror="alert(1)">',
      message: "<script>alert(1)</script>",
    });
    expect(m.html).not.toContain("<script>");
    expect(m.html).not.toContain("<img src=x");
    expect(m.html).toContain("&lt;script&gt;");
    expect(escapeHtml(`a&b"'`)).toBe("a&amp;b&quot;&#39;");
  });
});
