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
  payment: { id: "pay_1", subscription: asaasSub, dueDate, invoiceUrl: "https://sandbox.asaas.com/i/pay_1", status: "PENDING" },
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
    .insert({ organization_id: a.orgId, plan_id: "pro", status: "pending", asaas_customer_id: "cus_test", asaas_subscription_id: asaasSub, billing_document: "11144477735" })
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
