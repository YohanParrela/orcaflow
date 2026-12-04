// Regressão da auditoria de segurança de 04/12/2026 (migration 20261204001000_quotes_hardening).
import { createHash, randomBytes, randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import type { Database } from "@/lib/supabase/types";
import { admin, anon, baseItems, baseQuote, createLink, createUserWithOrg } from "./helpers";

type Ctx = Awaited<ReturnType<typeof createUserWithOrg>>;
let A: Ctx; // dono da empresa A
let B: Ctx; // dono de outra empresa
let M: { client: SupabaseClient<Database>; id: string }; // membro comum da A
let quoteA: string;
let clientA: string;

const hashOf = (t: string) => createHash("sha256").update(t).digest("hex");

async function newQuote(c: Ctx, extra: Record<string, unknown> = {}) {
  const { data, error } = await c.client.rpc("save_quote", {
    p_quote_id: null as unknown as string, p_org: c.orgId,
    p_data: { ...baseQuote, client_snapshot: { name: "Maria" }, ...extra }, p_items: baseItems,
  });
  if (error) throw error;
  return data as string;
}

const respond = (token: string, action: "approved" | "rejected" | "changes_requested", version = 1, message = "") =>
  admin.rpc("respond_public_quote", { p_token: token, p_action: action, p_name: "Maria", p_message: message, p_version: version });

const quote = async (id: string) => (await admin.from("quotes").select("*").eq("id", id).single()).data!;

beforeAll(async () => {
  A = await createUserWithOrg("Empresa A (segurança)");
  B = await createUserWithOrg("Empresa B (segurança)");
  await admin.from("organizations").update({ plan_id: "business" }).eq("id", A.orgId);

  const email = `membro-${randomUUID().slice(0, 8)}@exemplo.com`;
  const password = `Senha-${randomUUID()}`;
  const { data: u } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  const token = randomBytes(32).toString("base64url");
  const inv = await A.client.rpc("create_invitation", { p_email: email, p_role: "member", p_token_hash: hashOf(token) });
  if (inv.error) throw inv.error;
  const mc: SupabaseClient<Database> = anon();
  await mc.auth.signInWithPassword({ email, password });
  const acc = await mc.rpc("accept_invitation", { p_token_hash: hashOf(token) });
  if (acc.error) throw acc.error;
  M = { client: mc, id: u!.user!.id };

  const { data: cl } = await A.client.from("clients").insert({ organization_id: A.orgId, name: "Cliente da A" }).select("id").single();
  clientA = cl!.id;
  quoteA = await newQuote(A, { client_id: clientA });
});

describe("orçamentos só mudam pelas RPCs (B1)", () => {
  it("membro não muda status nem totais direto pela API", async () => {
    const q = await newQuote(A);
    const upd = await M.client.from("quotes").update({ status: "approved", total_cents: 1 }).eq("id", q);
    expect(upd.error).not.toBeNull();
    expect(await quote(q)).toMatchObject({ status: "draft", total_cents: 200000 });
  });

  it("ninguém insere orçamento ou item direto (só save_quote)", async () => {
    const ins = await A.client.from("quotes").insert({ organization_id: A.orgId, number: 1, code: "x", title: "Direto", status: "approved" } as never);
    expect(ins.error).not.toBeNull();
    const item = await A.client.from("quote_items").insert({
      quote_id: quoteA, organization_id: A.orgId, description: "x", quantity_milli: 1000, unit_price_cents: 1, total_cents: 1,
    });
    expect(item.error).not.toBeNull();
  });

  it("set_quote_status aplica as regras de transição e registra o histórico", async () => {
    const q = await newQuote(A);
    const draft = await M.client.rpc("set_quote_status", { p_quote_id: q, p_status: "approved" });
    expect(draft.error?.message).toContain("INVALID_TRANSITION");
    await createLink(A.client, q);
    const ok = await M.client.rpc("set_quote_status", { p_quote_id: q, p_status: "approved" });
    expect(ok.error).toBeNull();
    expect((await quote(q)).status).toBe("approved");
    const { data: act } = await admin.from("quote_activities").select("event, actor_id").eq("quote_id", q).eq("event", "status_changed");
    expect(act?.[0]?.actor_id).toBe(M.id);
  });

  it("outra empresa não muda status de orçamento da A", async () => {
    const r = await B.client.rpc("set_quote_status", { p_quote_id: quoteA, p_status: "approved" });
    expect(r.error).not.toBeNull();
  });

  it("totais incoerentes são recusados pelo banco", async () => {
    const r = await A.client.rpc("save_quote", {
      p_quote_id: null as unknown as string, p_org: A.orgId,
      p_data: { ...baseQuote, total_cents: 1 }, p_items: baseItems,
    });
    expect(r.error).not.toBeNull();
  });
});

describe("referências entre empresas (B5)", () => {
  it("save_quote recusa cliente de outra empresa", async () => {
    const r = await B.client.rpc("save_quote", {
      p_quote_id: null as unknown as string, p_org: B.orgId,
      p_data: { ...baseQuote, client_id: clientA }, p_items: baseItems,
    });
    expect(r.error?.message).toContain("CLIENT_NOT_FOUND");
  });

  it("item de catálogo de outra empresa vira item avulso", async () => {
    const { data: cat } = await A.client.from("catalog_items").insert({ organization_id: A.orgId, name: "Portão", unit_price_cents: 100 }).select("id").single();
    const { data: id } = await B.client.rpc("save_quote", {
      p_quote_id: null as unknown as string, p_org: B.orgId, p_data: baseQuote,
      p_items: baseItems.map((i) => ({ ...i, catalog_item_id: cat!.id })),
    });
    const { data: items } = await admin.from("quote_items").select("catalog_item_id").eq("quote_id", id as string);
    expect(items!.every((i) => i.catalog_item_id === null)).toBe(true);
  });
});

describe("funções internas (B6)", () => {
  it("plan_limit não é chamável pela API", async () => {
    const { error } = await B.client.rpc("plan_limit" as never, { p_org: A.orgId, p_key: "max_users" } as never);
    expect(error).not.toBeNull();
  });
});

describe("link público (M4, M5, B2, B7)", () => {
  it("anônimo não chama respond_public_quote nem mark_public_quote_viewed direto", async () => {
    const q = await newQuote(A);
    const t = await createLink(A.client, q);
    const r1 = await anon().rpc("respond_public_quote", {
      p_token: t, p_action: "rejected", p_name: "Maria", p_message: "", p_version: 1, p_ip_hash: "forjado",
    });
    const r2 = await anon().rpc("mark_public_quote_viewed", { p_token: t });
    expect(r1.error).not.toBeNull();
    expect(r2.error).not.toBeNull();
    expect((await quote(q)).status).toBe("sent");
  });

  it("não aprova orçamento vencido depois de pedir alteração", async () => {
    const q = await newQuote(A, { valid_until: "2099-01-01" });
    const t = await createLink(A.client, q);
    expect((await respond(t, "changes_requested", 1, "baixar preço")).error).toBeNull();
    await admin.from("quotes").update({ valid_until: "2020-01-01" }).eq("id", q);
    const r = await respond(t, "approved", 1);
    expect(r.error?.message).toContain("INVALID_STATUS");
    expect((await quote(q)).status).toBe("changes_requested"); // a resposta recusada desfaz tudo
    // e a expiração (job diário ou sob demanda) agora também alcança pedidos de alteração
    await A.client.rpc("expire_org_quotes", { p_org: A.orgId });
    expect((await quote(q)).status).toBe("expired");
  });

  it("editar orçamento enviado abre nova versão; resposta à versão antiga é recusada", async () => {
    const q = await newQuote(A);
    const t = await createLink(A.client, q);
    const pub = (await anon().rpc("get_public_quote", { p_token: t })).data as { quote: { version: number } };
    expect(pub.quote.version).toBe(1);
    const edit = await A.client.rpc("save_quote", {
      p_quote_id: q, p_org: A.orgId,
      p_data: { ...baseQuote, subtotal_cents: 900000, total_cents: 900000 },
      p_items: [{ description: "Material", quantity_milli: 1000, unit_price_cents: 900000, total_cents: 900000 }],
    });
    expect(edit.error).toBeNull();
    expect(await quote(q)).toMatchObject({ status: "sent", version: 2, total_cents: 900000 });
    expect((await respond(t, "approved", 1)).error?.message).toContain("QUOTE_CHANGED");
    expect((await respond(t, "approved", 2)).error).toBeNull();
    const { data: versions } = await admin.from("quote_versions").select("version, reason").eq("quote_id", q).order("version");
    expect(versions).toEqual([
      { version: 1, reason: "superseded" },
      { version: 2, reason: "approved" },
    ]);
  });

  it("um pedido de alteração por versão", async () => {
    const q = await newQuote(A);
    const t = await createLink(A.client, q);
    expect((await respond(t, "changes_requested", 1, "trocar cor")).error).toBeNull();
    expect((await respond(t, "changes_requested", 1, "de novo")).error?.message).toContain("CHANGES_ALREADY_REQUESTED");
    // ainda pode aprovar ou recusar esta versão
    expect((await respond(t, "approved", 1)).error).toBeNull();
  });
});

describe("orçamento enviado continua sendo do mesmo cliente (B3)", () => {
  it("não troca o cliente depois de enviado; duplicar continua possível", async () => {
    const { data: other } = await A.client.from("clients").insert({ organization_id: A.orgId, name: "Outro" }).select("id").single();
    const q = await newQuote(A, { client_id: clientA });
    await createLink(A.client, q);
    const r = await A.client.rpc("save_quote", {
      p_quote_id: q, p_org: A.orgId, p_data: { ...baseQuote, client_id: other!.id }, p_items: baseItems,
    });
    expect(r.error?.message).toContain("CLIENT_LOCKED");
    const dup = await A.client.rpc("duplicate_quote", { p_quote_id: q });
    expect(dup.error).toBeNull();
  });

  it("rascunho nunca enviado pode trocar de cliente", async () => {
    const { data: other } = await A.client.from("clients").insert({ organization_id: A.orgId, name: "Outro 2" }).select("id").single();
    const q = await newQuote(A, { client_id: clientA });
    const r = await A.client.rpc("save_quote", {
      p_quote_id: q, p_org: A.orgId, p_data: { ...baseQuote, client_id: other!.id }, p_items: baseItems,
    });
    expect(r.error).toBeNull();
  });
});

describe("logotipo (B4)", () => {
  it("logo_path só aceita arquivo na pasta da própria empresa", async () => {
    const bad = [`../../../../auth/v1/health`, `${B.orgId}/logo.png`, `${A.orgId}/../x.png`, `${A.orgId}/a/b.png`];
    for (const p of bad) {
      const { error } = await A.client.from("organizations").update({ logo_path: p }).eq("id", A.orgId);
      expect(error, p).not.toBeNull();
    }
    const ok = await A.client.from("organizations").update({ logo_path: `${A.orgId}/logo-123.png` }).eq("id", A.orgId);
    expect(ok.error).toBeNull();
    await A.client.from("organizations").update({ logo_path: null }).eq("id", A.orgId);
  });

  it("bucket de logos não aceita SVG", async () => {
    const { data } = await admin.storage.getBucket("logos");
    expect(data?.allowed_mime_types).not.toContain("image/svg+xml");
  });
});
