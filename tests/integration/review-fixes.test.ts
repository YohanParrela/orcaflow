import { beforeAll, describe, expect, it } from "vitest";
import { admin, baseItems, baseQuote, createLink, createUserWithOrg } from "./helpers";

type Ctx = Awaited<ReturnType<typeof createUserWithOrg>>;
let a: Ctx;

async function newQuote(data: Record<string, unknown>) {
  const { data: id, error } = await a.client.rpc("save_quote", {
    p_quote_id: null as unknown as string, p_org: a.orgId, p_data: { ...baseQuote, ...data }, p_items: baseItems,
  });
  expect(error).toBeNull();
  return id as string;
}

beforeAll(async () => {
  a = await createUserWithOrg("Vidraçaria Revisão");
});

describe("correções da revisão (migration 20261213000100)", () => {
  it("orçamento enviado sem cliente cadastrado não troca de destinatário", async () => {
    const id = await newQuote({ client_snapshot: { name: "Maria" } });
    await createLink(a.client, id);
    const { error } = await a.client.rpc("save_quote", {
      p_quote_id: id, p_org: a.orgId, p_data: { ...baseQuote, client_snapshot: { name: "João" } }, p_items: baseItems,
    });
    expect(error?.message).toContain("CLIENT_LOCKED");
    const ok = await a.client.rpc("save_quote", {
      p_quote_id: id, p_org: a.orgId, p_data: { ...baseQuote, title: "Novo título", client_snapshot: { name: "maria " } }, p_items: baseItems,
    });
    expect(ok.error).toBeNull();
  });

  it("não cria link para orçamento com a validade vencida", async () => {
    const id = await newQuote({ client_snapshot: { name: "Ana" }, issue_date: "2020-01-01", valid_until: "2020-01-10" });
    await expect(createLink(a.client, id)).rejects.toMatchObject({ message: expect.stringContaining("QUOTE_EXPIRED") });
  });

  it("data de emissão padrão é a de São Paulo", async () => {
    const id = await newQuote({ client_snapshot: { name: "Bia" } });
    const { data } = await a.client.from("quotes").select("issue_date").eq("id", id).single();
    const { data: today } = await a.client.rpc("today_sp");
    expect(data?.issue_date).toBe(today);
  });

  it("só a service role devolve cota de IA", async () => {
    const { error } = await a.client.rpc("refund_ai_request", { p_org: a.orgId });
    expect(error).not.toBeNull();
    const { error: adminErr } = await admin.rpc("refund_ai_request", { p_org: a.orgId });
    expect(adminErr).toBeNull();
  });
});
