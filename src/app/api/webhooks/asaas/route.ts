import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { serverEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";
import { applyToSubscription, applyUpgradeToSubscription } from "@/modules/billing/apply";
import { parseUpgradeRef } from "@/modules/billing/upgrade";

/**
 * Webhook do Asaas. Autenticado pelo header `asaas-access-token` (token definido
 * no cadastro do webhook). Entrega "pelo menos uma vez": o id do evento garante
 * que cada evento seja aplicado uma só vez. Só HTTP 200 conta como sucesso para o Asaas.
 */

const eventSchema = z.object({
  id: z.string().min(1).max(200),
  event: z.string().min(1).max(100),
  payment: z
    .object({
      id: z.string(),
      subscription: z.string().nullish(),
      dueDate: z.string().optional(),
      invoiceUrl: z.string().nullish(),
      value: z.number().optional(),
      externalReference: z.string().max(200).nullish(),
    })
    .passthrough()
    .nullish(),
  subscription: z.object({ id: z.string() }).passthrough().nullish(),
});

function sameToken(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

const json = (body: unknown, status = 200) => Response.json(body, { status });

export async function POST(req: Request) {
  const expected = serverEnv.ASAAS_WEBHOOK_TOKEN;
  if (!expected) return json({ error: "not_configured" }, 503);
  if (!sameToken(req.headers.get("asaas-access-token") ?? "", expected)) return json({ error: "unauthorized" }, 401);

  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return json({ error: "invalid_json" }, 400);
  }
  const parsed = eventSchema.safeParse(raw);
  if (!parsed.success) return json({ error: "invalid_event" }, 400);
  const ev = parsed.data;

  const admin = createAdminClient();
  const ins = await admin.from("billing_events").insert({ event_id: ev.id, event: ev.event, payload: raw as never });
  if (ins.error) {
    if (ins.error.code !== "23505") return json({ error: "store_failed" }, 500);
    const { data: prev } = await admin.from("billing_events").select("processed_at").eq("event_id", ev.id).single();
    if (prev?.processed_at) return json({ ok: true, duplicate: true });
  }

  const finish = (error: string | null) =>
    admin.from("billing_events").update({ processed_at: new Date().toISOString(), error }).eq("event_id", ev.id);

  // Cobrança avulsa de upgrade (Pro → Business): libera o plano novo quando for paga.
  const upgrade = ev.payment && !ev.payment.subscription ? parseUpgradeRef(ev.payment.externalReference) : null;
  if (upgrade) {
    const { data: row } = await admin.from("subscriptions").select("*").eq("asaas_subscription_id", upgrade.asaasSubscriptionId).maybeSingle();
    if (!row) {
      await finish("ignorado: upgrade de assinatura desconhecida");
      return json({ ok: true, ignored: true });
    }
    if (ev.event === "PAYMENT_REFUNDED" || ev.event === "PAYMENT_CHARGEBACK_REQUESTED") {
      await finish("estorno de cobrança de upgrade: conferir o plano manualmente");
      return json({ ok: true });
    }
    if (ev.event !== "PAYMENT_CONFIRMED" && ev.event !== "PAYMENT_RECEIVED") {
      await finish(null);
      return json({ ok: true });
    }
    const value = ev.payment?.value;
    const paidCents = typeof value === "number" && Number.isFinite(value) ? Math.round(value * 100) : null;
    let outcome;
    try {
      outcome = await applyUpgradeToSubscription(row, upgrade, paidCents);
    } catch (e) {
      await admin.from("billing_events").update({ error: e instanceof Error ? e.message : String(e) }).eq("event_id", ev.id);
      return json({ error: "apply_failed" }, 500);
    }
    await finish(outcome.kind === "error" ? outcome.reason : null);
    return json({ ok: true, ...(outcome.kind === "error" ? { ignored: true } : {}) });
  }

  const asaasSubscriptionId = ev.payment?.subscription ?? ev.subscription?.id ?? null;
  if (!asaasSubscriptionId) {
    await finish("ignorado: evento sem assinatura");
    return json({ ok: true, ignored: true });
  }
  const { data: row } = await admin.from("subscriptions").select("*").eq("asaas_subscription_id", asaasSubscriptionId).maybeSingle();
  if (!row) {
    await finish("ignorado: assinatura desconhecida");
    return json({ ok: true, ignored: true });
  }

  let underpaid = false;
  try {
    underpaid = Boolean((await applyToSubscription(row, ev)).underpaid);
  } catch (e) {
    // Falha transitória (banco): o Asaas tenta de novo; o evento fica registrado sem processed_at.
    await admin.from("billing_events").update({ error: e instanceof Error ? e.message : String(e) }).eq("event_id", ev.id);
    return json({ error: "apply_failed" }, 500);
  }
  // Valor abaixo do preço do plano: registrado para conferência manual, plano não liberado.
  await finish(underpaid ? "ignorado: valor pago abaixo do preço do plano" : null);
  return json({ ok: true, ...(underpaid ? { underpaid: true } : {}) });
}
