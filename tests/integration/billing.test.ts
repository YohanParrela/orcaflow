import { randomUUID } from "node:crypto";
import { beforeAll, describe, expect, it } from "vitest";
import { admin, createUserWithOrg } from "./helpers";

const TOKEN = "test-webhook-token-0123456789abcdef-xyz";
process.env.ASAAS_WEBHOOK_TOKEN = TOKEN;

type Ctx = Awaited<ReturnType<typeof createUserWithOrg>>;
let a: Ctx;
let b: Ctx;
let subId: string;
let POST: (req: Request) => Promise<Response>;

const asaasSub = `sub_${randomUUID().slice(0, 8)}`;
const PAID_EVENT = `evt_pago_${randomUUID()}`;

function hook(body: unknown, token: string | null = TOKEN) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token) headers["asaas-access-token"] = token;
  return POST(new Request("http://localhost/api/webhooks/asaas", { method: "POST", headers, body: JSON.stringify(body) }));
}
const paymentEvent = (event: string, dueDate: string, id = `evt_${randomUUID()}`) => ({
  id,
  event,
  payment: { id: "pay_1", subscription: asaasSub, dueDate, invoiceUrl: "https://sandbox.asaas.com/i/pay_1", status: "PENDING", value: 49 },
});

const org = async () => (await admin.from("organizations").select("plan_id").eq("id", a.orgId).single()).data!;
const sub = async () => (await admin.from("subscriptions").select("*").eq("id", subId).single()).data!;
const billingNotices = async () =>
  (await admin.from("notifications").select("kind").eq("organization_id", a.orgId).like("kind", "billing_%")).data!.map((n) => n.kind);

beforeAll(async () => {
  ({ POST } = await import("@/app/api/webhooks/asaas/route"));
  a = await createUserWithOrg("Serralheria Pagante");
  b = await createUserWithOrg("Outra Empresa");
  const { data, error } = await admin
    .from("subscriptions")
    .insert({ organization_id: a.orgId, plan_id: "pro", price_cents: 4900, status: "pending", asaas_customer_id: "cus_test", asaas_subscription_id: asaasSub, billing_document: "11144477735" })
    .select("id")
    .single();
  if (error) throw error;
  subId = data.id;
});

describe("webhook do Asaas", () => {
  it("recusa sem token ou com token errado", async () => {
    expect((await hook(paymentEvent("PAYMENT_RECEIVED", "2026-12-04"), null)).status).toBe(401);
    expect((await hook(paymentEvent("PAYMENT_RECEIVED", "2026-12-04"), "x".repeat(TOKEN.length))).status).toBe(401);
    expect((await org()).plan_id).toBe("free");
  });

  it("pagamento confirmado ativa o plano e avisa o dono", async () => {
    const ev = paymentEvent("PAYMENT_RECEIVED", "2026-12-04", PAID_EVENT);
    const res = await hook(ev);
    expect(res.status).toBe(200);
    expect((await org()).plan_id).toBe("pro");
    expect(await sub()).toMatchObject({ status: "active", current_period_end: "2027-01-04", last_invoice_url: "https://sandbox.asaas.com/i/pay_1" });
    expect(await billingNotices()).toEqual(["billing_paid"]);
  });

  it("evento repetido não é aplicado de novo", async () => {
    const res = await hook(paymentEvent("PAYMENT_RECEIVED", "2026-12-04", PAID_EVENT));
    expect(await res.json()).toMatchObject({ duplicate: true });
    expect(await billingNotices()).toEqual(["billing_paid"]);
  });

  it("atraso dá 7 dias de tolerância sem rebaixar", async () => {
    await hook(paymentEvent("PAYMENT_OVERDUE", "2027-01-04"));
    expect(await sub()).toMatchObject({ status: "past_due", grace_until: "2027-01-11" });
    expect((await org()).plan_id).toBe("pro");
  });

  it("fim da tolerância rebaixa para o Gratuito no job diário", async () => {
    await admin.from("subscriptions").update({ grace_until: "2020-01-01" }).eq("id", subId);
    const { error } = await admin.rpc("apply_billing_downgrades");
    expect(error).toBeNull();
    expect((await org()).plan_id).toBe("free");
    expect(await billingNotices()).toContain("billing_downgraded");
  });

  it("evento de assinatura desconhecida é aceito e ignorado", async () => {
    const res = await hook({ ...paymentEvent("PAYMENT_RECEIVED", "2026-12-04"), payment: { id: "p", subscription: "sub_nao_existe" } });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ ignored: true });
  });

  it("JSON inválido é recusado", async () => {
    const res = await POST(new Request("http://localhost/api/webhooks/asaas", { method: "POST", headers: { "asaas-access-token": TOKEN }, body: "{" }));
    expect(res.status).toBe(400);
  });
});

describe("valor pago", () => {
  it("pagamento abaixo do preço do plano não libera o plano e fica registrado", async () => {
    const c = await createUserWithOrg("Empresa Business Barata");
    const cSub = `sub_${randomUUID().slice(0, 8)}`;
    const { error } = await admin.from("subscriptions").insert({
      organization_id: c.orgId, plan_id: "business", price_cents: 12900, status: "pending", asaas_customer_id: "cus_c", asaas_subscription_id: cSub,
    });
    if (error) throw error;
    const id = `evt_${randomUUID()}`;
    const res = await hook({ id, event: "PAYMENT_RECEIVED", payment: { id: "pay_c", subscription: cSub, dueDate: "2026-12-04", value: 49 } });
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ underpaid: true });
    expect((await admin.from("organizations").select("plan_id").eq("id", c.orgId).single()).data!.plan_id).toBe("free");
    const ev = (await admin.from("billing_events").select("processed_at, error").eq("event_id", id).single()).data!;
    expect(ev.processed_at).not.toBeNull();
    expect(ev.error).toContain("abaixo do preço");
  });

  it("trocar para o Business e cancelar volta ao plano pago (Pro)", async () => {
    const c = await createUserWithOrg("Empresa Troca e Cancela");
    const cSub = `sub_${randomUUID().slice(0, 8)}`;
    // depois de pagar o Pro e trocar para o Business (o que changePlan grava)
    await admin.from("organizations").update({ plan_id: "business" }).eq("id", c.orgId);
    const { error } = await admin.from("subscriptions").insert({
      organization_id: c.orgId, plan_id: "business", price_cents: 12900, paid_plan_id: "pro", status: "active",
      current_period_end: "2099-01-01", asaas_customer_id: "cus_c", asaas_subscription_id: cSub,
    });
    if (error) throw error;
    await hook({ id: `evt_${randomUUID()}`, event: "SUBSCRIPTION_DELETED", subscription: { id: cSub } });
    expect((await admin.from("organizations").select("plan_id").eq("id", c.orgId).single()).data!.plan_id).toBe("pro");
  });
});

describe("upgrade pago pela diferença", () => {
  it("só libera o Business quando a cobrança da diferença é paga, e uma vez só", async () => {
    const d = await createUserWithOrg("Empresa Upgrade");
    const dSub = `sub_${randomUUID().slice(0, 8)}`;
    await admin.from("organizations").update({ plan_id: "pro" }).eq("id", d.orgId);
    const { data: row, error } = await admin
      .from("subscriptions")
      .insert({
        organization_id: d.orgId, plan_id: "pro", price_cents: 4900, paid_plan_id: "pro", status: "active",
        current_period_end: "2099-01-01", asaas_customer_id: "cus_d", asaas_subscription_id: dSub,
      })
      .select("id")
      .single();
    if (error) throw error;
    const orgPlan = async () => (await admin.from("organizations").select("plan_id").eq("id", d.orgId).single()).data!.plan_id;
    const upgradeEvent = (event: string, value: number, id = `evt_${randomUUID()}`) => ({
      id,
      event,
      payment: { id: "pay_up", subscription: null, externalReference: `upgrade:${dSub}:business:2581`, dueDate: "2026-12-11", value },
    });

    // cobrança criada e valor abaixo da diferença: nada muda
    expect((await hook(upgradeEvent("PAYMENT_CREATED", 25.81))).status).toBe(200);
    expect((await hook(upgradeEvent("PAYMENT_RECEIVED", 10))).status).toBe(200);
    expect(await orgPlan()).toBe("pro");

    // pago: sobe para o Business e a assinatura passa ao preço dele
    expect((await hook(upgradeEvent("PAYMENT_CONFIRMED", 25.81))).status).toBe(200);
    expect(await orgPlan()).toBe("business");
    const after = (await admin.from("subscriptions").select("*").eq("id", row.id).single()).data!;
    expect(after).toMatchObject({ plan_id: "business", price_cents: 12900, paid_plan_id: "business", status: "active", current_period_end: "2099-01-01" });

    // RECEIVED do mesmo pagamento não gera outro aviso
    await hook(upgradeEvent("PAYMENT_RECEIVED", 25.81));
    const notices = (await admin.from("notifications").select("kind").eq("organization_id", d.orgId).eq("kind", "billing_paid")).data!;
    expect(notices).toHaveLength(1);
  });
});

describe("acesso aos dados de cobrança", () => {
  it("o dono lê a própria assinatura; outra empresa não", async () => {
    expect((await a.client.from("subscriptions").select("id").eq("organization_id", a.orgId)).data).toHaveLength(1);
    expect((await b.client.from("subscriptions").select("id")).data).toHaveLength(0);
  });

  it("ninguém altera assinatura nem lê eventos pelo app", async () => {
    const upd = await a.client.from("subscriptions").update({ status: "active" }).eq("id", subId);
    expect(upd.error).not.toBeNull();
    const ev = await a.client.from("billing_events").select("event_id");
    expect(ev.error).not.toBeNull();
    const rpc = await a.client.rpc("apply_billing_downgrades");
    expect(rpc.error).not.toBeNull();
  });
});
