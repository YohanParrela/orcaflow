import { beforeAll, describe, expect, it } from "vitest";
import { anon, baseItems, baseQuote, createUserWithOrg } from "./helpers";

type Ctx = Awaited<ReturnType<typeof createUserWithOrg>>;
let a: Ctx;
let quoteId: string;
let token: string;

beforeAll(async () => {
  a = await createUserWithOrg("Marcenaria Pública");
  const { data } = await a.client.rpc("save_quote", {
    p_quote_id: null as unknown as string, p_org: a.orgId,
    p_data: { ...baseQuote, client_snapshot: { name: "Maria" } }, p_items: baseItems,
  });
  quoteId = data as string;
  const link = await a.client.rpc("create_public_link", { p_quote_id: quoteId });
  if (link.error) throw link.error;
  token = link.data as string;
});

describe("link público", () => {
  it("token é imprevisível e o banco guarda apenas o hash", async () => {
    expect(token.length).toBeGreaterThanOrEqual(43);
    const { data } = await a.client.from("quote_public_links").select("token_hash").eq("quote_id", quoteId);
    expect(data?.[0]?.token_hash).not.toBe(token);
    expect(data?.[0]?.token_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("gerar link marca como enviado", async () => {
    const { data } = await a.client.from("quotes").select("status, sent_at").eq("id", quoteId).single();
    expect(data?.status).toBe("sent");
    expect(data?.sent_at).not.toBeNull();
  });

  it("anônimo vê o orçamento pelo token, sem dados internos", async () => {
    const { data, error } = await anon().rpc("get_public_quote", { p_token: token });
    expect(error).toBeNull();
    const d = data as { state: string; quote: { total_cents: number }; items: unknown[] };
    expect(d.state).toBe("ok");
    expect(d.quote.total_cents).toBe(200000);
    expect(d.items).toHaveLength(2);
    expect(JSON.stringify(d)).not.toContain(a.orgId);
  });

  it("token inválido não retorna nada", async () => {
    const { data } = await anon().rpc("get_public_quote", { p_token: "x".repeat(43) });
    expect(data).toBeNull();
  });

  it("visualização muda status para visualizado", async () => {
    await anon().rpc("mark_public_quote_viewed", { p_token: token });
    const { data } = await a.client.from("quotes").select("status").eq("id", quoteId).single();
    expect(data?.status).toBe("viewed");
  });

  it("pedido de alteração exige mensagem", async () => {
    const { error } = await anon().rpc("respond_public_quote", {
      p_token: token, p_action: "changes_requested", p_name: "Maria", p_message: "",
    });
    expect(error?.message).toContain("MESSAGE_REQUIRED");
  });

  it("aprovação registra resposta, data e versão", async () => {
    const { error } = await anon().rpc("respond_public_quote", {
      p_token: token, p_action: "approved", p_name: "Maria Souza", p_message: "Pode fazer",
    });
    expect(error).toBeNull();
    const { data: q } = await a.client.from("quotes").select("status, approved_at, version").eq("id", quoteId).single();
    expect(q?.status).toBe("approved");
    expect(q?.approved_at).not.toBeNull();
    const { data: r } = await a.client.from("quote_responses").select("*").eq("quote_id", quoteId);
    expect(r?.[0]?.respondent_name).toBe("Maria Souza");
    const { data: v } = await a.client.from("quote_versions").select("*").eq("quote_id", quoteId);
    expect(v?.[0]?.reason).toBe("approved");
  });

  it("não aceita nova resposta após aprovação", async () => {
    const { error } = await anon().rpc("respond_public_quote", {
      p_token: token, p_action: "rejected", p_name: "Maria", p_message: "",
    });
    expect(error?.message).toContain("INVALID_STATUS");
  });

  it("editar após aprovação gera nova versão em rascunho", async () => {
    const { data } = await a.client.rpc("create_quote_revision", { p_quote_id: quoteId });
    expect(data).toBe(2);
    const { data: q } = await a.client.from("quotes").select("status, version").eq("id", quoteId).single();
    expect(q).toMatchObject({ status: "draft", version: 2 });
    const pub = await anon().rpc("get_public_quote", { p_token: token });
    expect((pub.data as { state: string }).state).toBe("in_revision");
  });

  it("link revogado deixa de funcionar", async () => {
    await a.client.rpc("revoke_public_links", { p_quote_id: quoteId });
    const { data } = await anon().rpc("get_public_quote", { p_token: token });
    expect(data).toBeNull();
  });
});
