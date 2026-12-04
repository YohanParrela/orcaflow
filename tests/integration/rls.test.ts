import { beforeAll, describe, expect, it } from "vitest";
import { admin, anon, baseItems, baseQuote, createUserWithOrg } from "./helpers";

type Ctx = Awaited<ReturnType<typeof createUserWithOrg>>;
let a: Ctx;
let b: Ctx;
let quoteA: string;

beforeAll(async () => {
  a = await createUserWithOrg("Serralheria A");
  b = await createUserWithOrg("Vidraçaria B");
  await a.client.from("clients").insert({ organization_id: a.orgId, name: "Cliente da A" });
  const { data, error } = await a.client.rpc("save_quote", {
    p_quote_id: null as unknown as string,
    p_org: a.orgId,
    p_data: baseQuote,
    p_items: baseItems,
  });
  if (error) throw error;
  quoteA = data as string;
});

describe("isolamento multi-tenant (RLS)", () => {
  it("empresa B não enxerga clientes nem orçamentos da A", async () => {
    const clients = await b.client.from("clients").select("*").eq("organization_id", a.orgId);
    expect(clients.data).toEqual([]);
    const quotes = await b.client.from("quotes").select("*").eq("id", quoteA);
    expect(quotes.data).toEqual([]);
    const items = await b.client.from("quote_items").select("*").eq("quote_id", quoteA);
    expect(items.data).toEqual([]);
  });

  it("empresa B não consegue inserir dados na A", async () => {
    const { error } = await b.client.from("clients").insert({ organization_id: a.orgId, name: "Invasor" });
    expect(error).not.toBeNull();
  });

  it("empresa B não consegue salvar orçamento na A", async () => {
    const { error } = await b.client.rpc("save_quote", {
      p_quote_id: null as unknown as string,
      p_org: a.orgId,
      p_data: baseQuote,
      p_items: baseItems,
    });
    expect(error?.message).toContain("FORBIDDEN");
  });

  it("empresa B não consegue gerar link público de orçamento da A", async () => {
    const { error } = await b.client.rpc("create_public_link", { p_quote_id: quoteA, p_token_hash: "a".repeat(64), p_token_ciphertext: "x" });
    expect(error).not.toBeNull();
  });

  it("usuário não consegue mudar o próprio plano", async () => {
    const { error } = await a.client.from("organizations").update({ plan_id: "business" } as never).eq("id", a.orgId);
    expect(error).not.toBeNull();
    const { data } = await admin.from("organizations").select("plan_id").eq("id", a.orgId).single();
    expect(data?.plan_id).toBe("free");
  });

  it("anônimo não lê nenhuma tabela", async () => {
    const c = anon();
    for (const table of ["quotes", "clients", "organizations", "quote_items", "quote_public_links"] as const) {
      const { data } = await c.from(table).select("*").limit(1);
      expect(data ?? []).toEqual([]);
    }
  });

  it("usuário só pode ter uma empresa no MVP", async () => {
    const { error } = await a.client.rpc("create_organization", { p_name: "Outra" });
    expect(error?.message).toContain("ALREADY_HAS_ORGANIZATION");
  });
});

describe("orçamentos", () => {
  it("numera sequencialmente por empresa", async () => {
    const { data } = await a.client.from("quotes").select("number, code").eq("id", quoteA).single();
    expect(data?.number).toBe(1);
    expect(data?.code).toMatch(/^ORC-\d{4}-0001$/);
  });

  it("rejeita subtotal inconsistente com os itens", async () => {
    const { error } = await a.client.rpc("save_quote", {
      p_quote_id: null as unknown as string,
      p_org: a.orgId,
      p_data: { ...baseQuote, subtotal_cents: 1 },
      p_items: baseItems,
    });
    expect(error?.message).toContain("SUBTOTAL_MISMATCH");
  });

  it("plano gratuito limita 5 orçamentos por mês", async () => {
    const c = await createUserWithOrg("Limite");
    for (let i = 0; i < 5; i++) {
      const { error } = await c.client.rpc("save_quote", {
        p_quote_id: null as unknown as string, p_org: c.orgId, p_data: baseQuote, p_items: baseItems,
      });
      expect(error).toBeNull();
    }
    const { error } = await c.client.rpc("save_quote", {
      p_quote_id: null as unknown as string, p_org: c.orgId, p_data: baseQuote, p_items: baseItems,
    });
    expect(error?.message).toContain("PLAN_LIMIT_QUOTES");
  });

  it("IA bloqueada no plano gratuito e liberada no Pro", async () => {
    const c = await createUserWithOrg("IA");
    const free = await c.client.rpc("consume_ai_request", { p_org: c.orgId });
    expect((free.data as { allowed: boolean }).allowed).toBe(false);
    await admin.from("organizations").update({ plan_id: "pro" }).eq("id", c.orgId);
    const pro = await c.client.rpc("consume_ai_request", { p_org: c.orgId });
    expect((pro.data as { allowed: boolean }).allowed).toBe(true);
  });
});
