import { beforeAll, describe, expect, it } from "vitest";
import { admin, baseItems, baseQuote, createLink, createUserWithOrg } from "./helpers";

type Ctx = Awaited<ReturnType<typeof createUserWithOrg>>;
let a: Ctx;
let b: Ctx;
let quoteId: string;
let token: string;

async function newQuote(ctx: Ctx, client = "Maria Souza") {
  const { data, error } = await ctx.client.rpc("save_quote", {
    p_quote_id: null as unknown as string, p_org: ctx.orgId,
    p_data: { ...baseQuote, client_snapshot: { name: client } }, p_items: baseItems,
  });
  if (error) throw error;
  return data as string;
}

const listFor = async (ctx: Ctx, quote: string) =>
  (await ctx.client.from("notifications").select("id, kind, actor_name, message, read_at").eq("quote_id", quote).order("created_at")).data ?? [];

beforeAll(async () => {
  a = await createUserWithOrg("Serralheria Avisos");
  b = await createUserWithOrg("Vidraçaria Vizinha");
  quoteId = await newQuote(a);
  token = await createLink(a.client, quoteId);
});

describe("avisos", () => {
  it("primeira visualização do cliente gera um aviso; as seguintes não", async () => {
    await admin.rpc("mark_public_quote_viewed", { p_token: token });
    await admin.rpc("mark_public_quote_viewed", { p_token: token });
    const list = await listFor(a, quoteId);
    expect(list.filter((n) => n.kind === "quote_viewed")).toHaveLength(1);
    expect(list[0]?.actor_name).toBe("Maria Souza");
  });

  it("resposta do cliente gera aviso com nome e mensagem", async () => {
    const { error } = await admin.rpc("respond_public_quote", { p_version: 1,
      p_token: token, p_action: "approved", p_name: "Maria Souza", p_message: "Pode começar segunda",
    });
    expect(error).toBeNull();
    const approved = (await listFor(a, quoteId)).find((n) => n.kind === "quote_approved");
    expect(approved).toMatchObject({ actor_name: "Maria Souza", message: "Pode começar segunda", read_at: null });
  });

  it("pedido de alteração também avisa", async () => {
    const q = await newQuote(a, "Carlos");
    const t = await createLink(a.client, q);
    await admin.rpc("respond_public_quote", { p_version: 1, p_token: t, p_action: "changes_requested", p_name: "Carlos", p_message: "Trocar a cor" });
    expect((await listFor(a, q)).map((n) => n.kind)).toContain("quote_changes_requested");
  });

  it("outra empresa não vê os avisos", async () => {
    expect(await listFor(b, quoteId)).toHaveLength(0);
    const { data } = await b.client.from("notifications").select("id");
    expect(data).toHaveLength(0);
  });

  it("usuário só marca como lido; não cria nem altera o conteúdo", async () => {
    const [n] = await listFor(a, quoteId);
    const ins = await a.client.from("notifications").insert({
      organization_id: a.orgId, user_id: (await a.client.auth.getUser()).data.user!.id, quote_id: quoteId, kind: "quote_approved",
    });
    expect(ins.error).not.toBeNull();
    const edit = await a.client.from("notifications").update({ kind: "quote_rejected" }).eq("id", n!.id);
    expect(edit.error).not.toBeNull();
    const read = await a.client.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", n!.id).select("read_at");
    expect(read.error).toBeNull();
    expect(read.data?.[0]?.read_at).not.toBeNull();
  });

  it("outra empresa não consegue marcar como lido", async () => {
    const [, second] = await listFor(a, quoteId);
    const r = await b.client.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", second!.id).select("id");
    expect(r.data ?? []).toHaveLength(0);
    const { data } = await admin.from("notifications").select("read_at").eq("id", second!.id).single();
    expect(data?.read_at).toBeNull();
  });

  it("preferência de e-mail começa ativa e o próprio usuário pode desligar", async () => {
    const uid = (await a.client.auth.getUser()).data.user!.id;
    const { data: before } = await a.client.from("profiles").select("email_notifications").eq("id", uid).single();
    expect(before?.email_notifications).toBe(true);
    const { error } = await a.client.from("profiles").update({ email_notifications: false }).eq("id", uid);
    expect(error).toBeNull();
  });
});
