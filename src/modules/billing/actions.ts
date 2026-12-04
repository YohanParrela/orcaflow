"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, type ActionResult } from "@/lib/errors";
import { serverEnv } from "@/lib/env.server";
import { isValidCNPJ, isValidCPF, onlyDigits, todayISO } from "@/lib/format";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireOrg, type OrgContext } from "@/modules/auth/session";
import { asaas, asaasConfigured, AsaasError, paymentStatusLabel } from "./asaas";
import { applyToSubscription } from "./apply";

const paidPlan = z.enum(["pro", "business"]);

async function requireOwner(): Promise<OrgContext | ActionResult> {
  const ctx = await requireOrg();
  if (ctx.role !== "owner") return fail("Somente o dono da conta pode gerenciar o plano.");
  return ctx;
}
const isCtx = (x: OrgContext | ActionResult): x is OrgContext => "org" in x;

async function planInfo(planId: string) {
  const { data } = await createAdminClient().from("plans").select("id, name, price_cents, limits").eq("id", planId).single();
  if (!data || data.price_cents <= 0) throw new Error("PLAN_NOT_FOUND");
  return data;
}

const describePlan = (name: string) => `OrçaFlow — plano ${name} (mensal)`;
const reais = (cents: number) => Math.round(cents) / 100;

function asaasMessage(e: unknown): string {
  if (e instanceof AsaasError) {
    if (e.status === 401) return "A cobrança está com a configuração inválida. Avise o suporte.";
    if (e.status && e.status < 500) return `O Asaas recusou os dados: ${e.message}`;
  }
  return "Não foi possível falar com o sistema de pagamento. Tente de novo em instantes.";
}

/**
 * Troca de plano SEM cobrança — apenas com PLAN_SELF_SERVICE=true e sem Asaas
 * (desenvolvimento e fase de validação).
 */
export async function switchPlan(planId: string): Promise<ActionResult> {
  if (serverEnv.PLAN_SELF_SERVICE !== "true" || asaasConfigured()) return fail("A troca de plano ainda não está disponível.");
  const ctx = await requireOrg();
  if (ctx.role !== "owner") return fail("Somente o dono da conta pode trocar o plano.");
  const parsed = z.enum(["free", "pro", "business"]).safeParse(planId);
  if (!parsed.success) return fail("Plano inválido.");
  const { error } = await createAdminClient().from("organizations").update({ plan_id: parsed.data }).eq("id", ctx.org.id);
  if (error) return fail("Não foi possível trocar o plano.");
  revalidatePath("/app", "layout");
  return { ok: true, message: "Plano atualizado." };
}

const subscribeSchema = z.object({
  planId: paidPlan,
  name: z.string().trim().min(2, "Informe o nome ou a razão social.").max(120),
  document: z
    .string()
    .transform(onlyDigits)
    .refine((d) => (d.length === 11 && isValidCPF(d)) || (d.length === 14 && isValidCNPJ(d)), "CPF ou CNPJ inválido."),
  email: z.email("E-mail inválido.").max(200),
});

/** Espera a primeira fatura da assinatura aparecer (o Asaas gera logo após criar). */
async function firstInvoiceUrl(subscriptionId: string): Promise<string | null> {
  for (let i = 0; i < 5; i++) {
    const payments = await asaas.listSubscriptionPayments(subscriptionId).catch(() => []);
    const open = payments.find((p) => p.invoiceUrl && ["PENDING", "OVERDUE"].includes(p.status)) ?? payments.find((p) => p.invoiceUrl);
    if (open?.invoiceUrl) return open.invoiceUrl;
    await new Promise((r) => setTimeout(r, 1000));
  }
  return null;
}

/** Contrata um plano pago: cria (ou reaproveita) o cliente no Asaas e a assinatura mensal. */
export async function startSubscription(_prev: ActionResult<{ invoiceUrl: string | null }> | null, formData: FormData): Promise<ActionResult<{ invoiceUrl: string | null }>> {
  if (!asaasConfigured()) return fail("A contratação online ainda não está disponível.");
  const ctx = await requireOwner();
  if (!isCtx(ctx)) return ctx as ActionResult<{ invoiceUrl: string | null }>;
  const parsed = subscribeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const { planId, name, document, email } = parsed.data;

  const admin = createAdminClient();
  const { data: existing } = await admin.from("subscriptions").select("*").eq("organization_id", ctx.org.id).maybeSingle();
  if (existing && existing.status !== "canceled") return fail("Sua empresa já tem uma assinatura. Use a opção de trocar de plano.");

  try {
    const plan = await planInfo(planId);
    let customerId = existing?.asaas_customer_id;
    if (customerId) await asaas.updateCustomer(customerId, { name, cpfCnpj: document, email });
    else customerId = (await asaas.createCustomer({ name, cpfCnpj: document, email, externalReference: ctx.org.id })).id;

    // Reassinatura antes do fim de um período já pago: a próxima cobrança vence no fim dele.
    const today = todayISO();
    const paidUntil = existing?.current_period_end && existing.current_period_end >= today ? existing.current_period_end : null;
    const sub = await asaas.createSubscription({
      customer: customerId,
      value: reais(plan.price_cents),
      nextDueDate: paidUntil ?? today,
      description: describePlan(plan.name),
      externalReference: ctx.org.id,
    });

    const { error } = await admin.from("subscriptions").upsert(
      {
        organization_id: ctx.org.id,
        plan_id: planId,
        status: paidUntil ? "active" : "pending",
        price_cents: plan.price_cents,
        // reassinatura dentro do período pago: continua valendo o plano que foi pago
        paid_plan_id: paidUntil ? (existing?.paid_plan_id ?? null) : null,
        asaas_customer_id: customerId,
        asaas_subscription_id: sub.id,
        current_period_end: paidUntil,
        grace_until: null,
        canceled_at: null,
        billing_name: name,
        billing_document: document,
        billing_email: email,
      },
      { onConflict: "organization_id" },
    );
    if (error) {
      await asaas.deleteSubscription(sub.id).catch(() => undefined);
      return fail("Não foi possível registrar a assinatura. Nada foi cobrado; tente de novo.");
    }

    const invoiceUrl = await firstInvoiceUrl(sub.id);
    if (invoiceUrl) await admin.from("subscriptions").update({ last_invoice_url: invoiceUrl }).eq("organization_id", ctx.org.id);
    revalidatePath("/app", "layout");
    return { ok: true, data: { invoiceUrl }, message: "Assinatura criada." };
  } catch (e) {
    return fail(asaasMessage(e));
  }
}

/** Troca entre Pro e Business. Vale na hora para assinaturas ativas; faturas em aberto são atualizadas. */
export async function changePlan(planId: string): Promise<ActionResult> {
  if (!asaasConfigured()) return fail("A contratação online ainda não está disponível.");
  const ctx = await requireOwner();
  if (!isCtx(ctx)) return ctx;
  const parsed = paidPlan.safeParse(planId);
  if (!parsed.success) return fail("Plano inválido.");

  const admin = createAdminClient();
  const { data: sub } = await admin.from("subscriptions").select("*").eq("organization_id", ctx.org.id).maybeSingle();
  if (!sub?.asaas_subscription_id || sub.status === "canceled") return fail("Não há assinatura ativa para trocar.");
  // Em atraso, trocar para um plano mais caro daria os recursos dele sem pagamento.
  if (sub.status === "past_due") return fail("Pague a fatura em aberto antes de trocar de plano.");
  if (sub.plan_id === parsed.data) return fail("Este já é o seu plano.");

  try {
    const plan = await planInfo(parsed.data);
    const maxUsers = (plan.limits as { max_users?: number | null }).max_users ?? null;
    if (maxUsers !== null) {
      const { count } = await admin.from("memberships").select("user_id", { count: "exact", head: true }).eq("organization_id", ctx.org.id);
      const pending = await countActiveInvitations(ctx.org.id);
      if ((count ?? 0) + pending > maxUsers) {
        return fail(`O plano ${plan.name} permite ${maxUsers} usuário${maxUsers > 1 ? "s" : ""}. Remova membros ou convites da equipe antes de trocar.`);
      }
    }
    await asaas.updateSubscription(sub.asaas_subscription_id, { value: reais(plan.price_cents), description: describePlan(plan.name) });
    // paid_plan_id não muda: se a renovação for cancelada antes de pagar o plano novo,
    // a empresa volta ao plano que pagou (ver state.ts, SUBSCRIPTION_DELETED).
    const { error: subErr } = await admin.from("subscriptions").update({ plan_id: parsed.data, price_cents: plan.price_cents }).eq("id", sub.id);
    if (subErr) return fail("Não foi possível registrar a troca. Tente de novo.");
    if (sub.status === "active") {
      await admin.from("organizations").update({ plan_id: parsed.data }).eq("id", ctx.org.id);
    }
    revalidatePath("/app", "layout");
    return { ok: true, message: `Plano alterado para ${plan.name}.` };
  } catch (e) {
    return fail(asaasMessage(e));
  }
}

/** Cancela a renovação. O acesso pago continua até o fim do período já pago. */
export async function cancelSubscription(): Promise<ActionResult> {
  if (!asaasConfigured()) return fail("A contratação online ainda não está disponível.");
  const ctx = await requireOwner();
  if (!isCtx(ctx)) return ctx;
  const admin = createAdminClient();
  const { data: sub } = await admin.from("subscriptions").select("*").eq("organization_id", ctx.org.id).maybeSingle();
  if (!sub?.asaas_subscription_id || sub.status === "canceled") return fail("Não há assinatura para cancelar.");
  try {
    await asaas.deleteSubscription(sub.asaas_subscription_id);
    await applyToSubscription(sub, { id: "local-cancel", event: "SUBSCRIPTION_DELETED", subscription: { id: sub.asaas_subscription_id } });
    revalidatePath("/app", "layout");
    return {
      ok: true,
      message: sub.current_period_end ? "Assinatura cancelada. Seu plano continua até o fim do período pago." : "Assinatura cancelada.",
    };
  } catch (e) {
    return fail(asaasMessage(e));
  }
}

export type Invoice = { id: string; dueDate: string; value: number; status: string; label: string; tone: string; url: string | null };

/** Faturas da assinatura (as mais recentes primeiro). */
export async function listInvoices(): Promise<Invoice[]> {
  if (!asaasConfigured()) return [];
  const ctx = await requireOrg();
  if (ctx.role !== "owner") return [];
  const { data: sub } = await createAdminClient().from("subscriptions").select("asaas_subscription_id").eq("organization_id", ctx.org.id).maybeSingle();
  if (!sub?.asaas_subscription_id) return [];
  const payments = await asaas.listSubscriptionPayments(sub.asaas_subscription_id).catch(() => []);
  return payments
    .map((p) => ({ id: p.id, dueDate: p.dueDate, value: Math.round(p.value * 100), status: p.status, ...paymentStatusLabel(p.status), url: p.invoiceUrl ?? null }))
    .sort((a, b) => b.dueDate.localeCompare(a.dueDate));
}

/** Convites pendentes contam no limite de usuários. */
async function countActiveInvitations(orgId: string): Promise<number> {
  const { count, error } = await createAdminClient()
    .from("invitations")
    .select("id", { count: "exact", head: true })
    .eq("organization_id", orgId)
    .is("accepted_at", null)
    .is("revoked_at", null)
    .gt("expires_at", new Date().toISOString());
  return error ? 0 : (count ?? 0);
}
