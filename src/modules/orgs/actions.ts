"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, friendlyDbError, type ActionResult } from "@/lib/errors";
import { canManageOrg, getMembership, requireOrg, requireUser } from "@/modules/auth/session";
import { brandSchema, companySchema, defaultsSchema, formToObject } from "./schemas";

async function requireManager() {
  const ctx = await requireOrg();
  if (!canManageOrg(ctx.role)) throw new Error("FORBIDDEN");
  return ctx;
}

/** Onboarding, passo 1: cria a empresa e grava os dados cadastrais. */
export async function createCompany(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireUser();
  const parsed = companySchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("Confira os campos destacados.", z.flattenError(parsed.error).fieldErrors);

  const supabase = await createClient();
  const existing = await getMembership();
  let orgId = existing?.org.id;
  if (!orgId) {
    const { data, error } = await supabase.rpc("create_organization", { p_name: parsed.data.name });
    if (error) return fail(friendlyDbError(error));
    orgId = data as string;
  }
  const { error } = await supabase.from("organizations").update(parsed.data).eq("id", orgId);
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/", "layout");
  return { ok: true, message: "Dados da empresa salvos." };
}

export async function updateCompany(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const ctx = await requireManager();
  const parsed = companySchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("Confira os campos destacados.", z.flattenError(parsed.error).fieldErrors);
  const supabase = await createClient();
  const { error } = await supabase.from("organizations").update(parsed.data).eq("id", ctx.org.id);
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/app", "layout");
  return { ok: true, message: "Dados da empresa atualizados." };
}

export async function updateBrand(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const ctx = await requireManager();
  const parsed = brandSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("Confira os campos destacados.", z.flattenError(parsed.error).fieldErrors);
  const supabase = await createClient();
  const { error } = await supabase.from("organizations").update(parsed.data).eq("id", ctx.org.id);
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/app", "layout");
  return { ok: true, message: "Identidade visual atualizada." };
}

/** Grava o caminho do logo já enviado ao Storage (a política do bucket valida a pasta da empresa). */
export async function setLogo(path: string | null): Promise<ActionResult> {
  const ctx = await requireManager();
  if (path !== null && (!path.startsWith(`${ctx.org.id}/`) || path.includes(".."))) {
    return fail("Arquivo inválido.");
  }
  const supabase = await createClient();
  const old = ctx.org.logo_path;
  const { error } = await supabase.from("organizations").update({ logo_path: path }).eq("id", ctx.org.id);
  if (error) return fail(friendlyDbError(error));
  if (old && old !== path) await supabase.storage.from("logos").remove([old]);
  revalidatePath("/app", "layout");
  return { ok: true, message: path ? "Logotipo atualizado." : "Logotipo removido." };
}

export async function updateDefaults(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const ctx = await requireManager();
  const parsed = defaultsSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("Confira os campos destacados.", z.flattenError(parsed.error).fieldErrors);
  const supabase = await createClient();
  const { error } = await supabase.from("organizations").update({ defaults: parsed.data }).eq("id", ctx.org.id);
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/app", "layout");
  return { ok: true, message: "Padrões comerciais salvos." };
}

export async function completeOnboarding() {
  const ctx = await requireOrg();
  const supabase = await createClient();
  await supabase
    .from("organizations")
    .update({ onboarded_at: new Date().toISOString() })
    .eq("id", ctx.org.id);
  revalidatePath("/", "layout");
  redirect("/app?bem-vindo=1");
}
