"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { fail, type ActionResult } from "@/lib/errors";
import { serverEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireOrg } from "@/modules/auth/session";

/**
 * Troca de plano SEM cobrança — habilitada apenas com PLAN_SELF_SERVICE=true
 * (fase de validação do produto). A cobrança recorrente real entra numa etapa futura.
 */
export async function switchPlan(planId: string): Promise<ActionResult> {
  if (serverEnv.PLAN_SELF_SERVICE !== "true") return fail("A troca de plano ainda não está disponível.");
  const ctx = await requireOrg();
  if (ctx.role !== "owner") return fail("Somente o dono da conta pode trocar o plano.");
  const parsed = z.enum(["free", "pro", "business"]).safeParse(planId);
  if (!parsed.success) return fail("Plano inválido.");
  const { error } = await createAdminClient().from("organizations").update({ plan_id: parsed.data }).eq("id", ctx.org.id);
  if (error) return fail("Não foi possível trocar o plano.");
  revalidatePath("/app", "layout");
  return { ok: true, message: "Plano atualizado." };
}
