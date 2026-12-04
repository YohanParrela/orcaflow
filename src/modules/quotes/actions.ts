"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { Json, TablesUpdate } from "@/lib/supabase/types";
import { fail, friendlyDbError, type ActionResult } from "@/lib/errors";
import { canManageOrg, requireOrg } from "@/modules/auth/session";
import { buildQuotePayload, quoteEditorSchema, type QuoteEditorInput } from "./schemas";
import { encryptToken, generateToken } from "@/modules/public-links/token";
import { canTransition, isQuoteStatus, type QuoteStatus } from "./status";

const REVISION_STATUSES: QuoteStatus[] = ["approved", "rejected", "changes_requested", "expired"];

export type SaveQuoteResult = ActionResult<{ id: string }> & {
  itemErrors?: { index: number; field: "quantity" | "unit_price"; message: string }[];
};

export async function saveQuote(input: QuoteEditorInput): Promise<SaveQuoteResult> {
  const ctx = await requireOrg();
  const parsed = quoteEditorSchema.safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return fail(first?.message ?? "Confira os campos do orçamento.", z.flattenError(parsed.error).fieldErrors);
  }
  const data = parsed.data;
  const built = buildQuotePayload(data);
  if (!built.ok) {
    return {
      ok: false,
      error: built.adjErrors[0] ?? (built.itemErrors.some((e) => e.message === "Preço pendente.")
        ? "Há itens com preço pendente. Preencha os valores antes de salvar."
        : "Confira as quantidades e os preços dos itens."),
      itemErrors: built.itemErrors,
    };
  }

  const supabase = await createClient();

  // dados do cliente vêm do banco (nunca do navegador)
  let clientSnapshot: Json = {};
  if (data.client_id) {
    const { data: client } = await supabase
      .from("clients")
      .select("name, company, email, phone, document, address")
      .eq("organization_id", ctx.org.id)
      .eq("id", data.client_id)
      .maybeSingle();
    if (!client) return fail("Cliente não encontrado.");
    clientSnapshot = client;
  }

  // catálogo: só aceita itens da própria empresa
  const catalogIds = [...new Set(built.items.map((i) => i.catalog_item_id).filter(Boolean))] as string[];
  if (catalogIds.length) {
    const { data: found } = await supabase.from("catalog_items").select("id").eq("organization_id", ctx.org.id).in("id", catalogIds);
    const ok = new Set((found ?? []).map((f) => f.id));
    built.items.forEach((i) => {
      if (i.catalog_item_id && !ok.has(i.catalog_item_id)) i.catalog_item_id = null;
    });
  }

  if (data.id) {
    const { data: current } = await supabase.from("quotes").select("status").eq("organization_id", ctx.org.id).eq("id", data.id).maybeSingle();
    if (!current) return fail("Orçamento não encontrado.");
    if (REVISION_STATUSES.includes(current.status)) {
      const { error } = await supabase.rpc("create_quote_revision", { p_quote_id: data.id });
      if (error) return fail(friendlyDbError(error));
    }
  }

  const { data: id, error } = await supabase.rpc("save_quote", {
    p_quote_id: (data.id ?? null) as string,
    p_org: ctx.org.id,
    p_data: {
      client_id: data.client_id ?? null,
      client_snapshot: clientSnapshot,
      title: data.title,
      description: data.description,
      issue_date: data.issue_date,
      valid_until: data.valid_until,
      execution_time: data.execution_time,
      payment_terms: data.payment_terms,
      commercial_terms: data.commercial_terms,
      warranty: data.warranty,
      notes: data.notes,
      discount_type: built.discount?.type ?? null,
      discount_value: built.discount?.value ?? 0,
      surcharge_type: built.surcharge?.type ?? null,
      surcharge_value: built.surcharge?.value ?? 0,
      subtotal_cents: built.totals.subtotalCents,
      discount_cents: built.totals.discountCents,
      surcharge_cents: built.totals.surchargeCents,
      total_cents: built.totals.totalCents,
      ai_generated: data.ai_generated ?? false,
    },
    p_items: built.items as unknown as Json,
  });
  if (error) return fail(friendlyDbError(error));

  revalidatePath("/app", "layout");
  return { ok: true, data: { id: id as string }, message: data.id ? "Orçamento atualizado." : "Orçamento criado." };
}

export async function duplicateQuote(id: string): Promise<ActionResult<{ id: string }>> {
  await requireOrg();
  if (!z.uuid().safeParse(id).success) return fail("Orçamento inválido.");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("duplicate_quote", { p_quote_id: id });
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/app", "layout");
  return { ok: true, data: { id: data as string }, message: "Orçamento duplicado como rascunho." };
}

export async function deleteQuote(id: string): Promise<ActionResult> {
  const ctx = await requireOrg();
  if (!canManageOrg(ctx.role)) return fail("Você não tem permissão para excluir orçamentos.");
  if (!z.uuid().safeParse(id).success) return fail("Orçamento inválido.");
  const supabase = await createClient();
  const { error } = await supabase.from("quotes").delete().eq("id", id).eq("organization_id", ctx.org.id);
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/app", "layout");
  return { ok: true, message: "Orçamento excluído." };
}

/** Mudança manual de status (ex.: cliente aprovou por telefone), com regras de transição. */
export async function setQuoteStatus(id: string, status: string): Promise<ActionResult> {
  const ctx = await requireOrg();
  if (!z.uuid().safeParse(id).success || !isQuoteStatus(status)) return fail("Dados inválidos.");
  const supabase = await createClient();
  const { data: q } = await supabase.from("quotes").select("status").eq("id", id).eq("organization_id", ctx.org.id).maybeSingle();
  if (!q) return fail("Orçamento não encontrado.");
  if (q.status === status) return { ok: true };
  if (!canTransition(q.status, status)) return fail("Essa mudança de status não é permitida.");

  const now = new Date().toISOString();
  const patch: TablesUpdate<"quotes"> = { status };
  if (status === "approved") patch.approved_at = now;
  if (["approved", "rejected", "changes_requested"].includes(status)) patch.responded_at = now;
  if (status === "awaiting_response") patch.approved_at = null;
  const { error } = await supabase.from("quotes").update(patch).eq("id", id).eq("organization_id", ctx.org.id);
  if (error) return fail(friendlyDbError(error));
  await supabase.from("quote_activities").insert({
    quote_id: id,
    organization_id: ctx.org.id,
    actor_type: "user",
    actor_id: ctx.user.id,
    event: "status_changed",
    data: { from: q.status, to: status },
  });
  revalidatePath("/app", "layout");
  return { ok: true, message: "Status atualizado." };
}

export async function createShareLink(id: string): Promise<ActionResult<{ token: string }>> {
  await requireOrg();
  if (!z.uuid().safeParse(id).success) return fail("Orçamento inválido.");
  const supabase = await createClient();
  const { token, hash } = generateToken();
  const { error } = await supabase.rpc("create_public_link", {
    p_quote_id: id,
    p_token_hash: hash,
    p_token_ciphertext: encryptToken(token),
  });
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/app", "layout");
  return { ok: true, data: { token }, message: "Link gerado. Links anteriores deste orçamento deixaram de funcionar." };
}

export async function revokeShareLinks(id: string): Promise<ActionResult> {
  await requireOrg();
  if (!z.uuid().safeParse(id).success) return fail("Orçamento inválido.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_public_links", { p_quote_id: id });
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/app", "layout");
  return { ok: true, message: "Link desativado. O cliente não consegue mais abrir o orçamento." };
}
