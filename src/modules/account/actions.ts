"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { fail, type ActionResult } from "@/lib/errors";
import { getMembership, requireUser } from "@/modules/auth/session";
import { asaas, asaasConfigured, AsaasError } from "@/modules/billing/asaas";

export async function updateProfile(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  await requireUser();
  const parsed = z.object({ fullName: z.string().trim().min(2, "Informe seu nome.").max(120) }).safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ data: { full_name: parsed.data.fullName } });
  if (error) return fail("Não foi possível salvar.");
  const { data } = await supabase.auth.getUser();
  await supabase.from("profiles").update({ full_name: parsed.data.fullName }).eq("id", data.user!.id);
  revalidatePath("/app", "layout");
  return { ok: true, message: "Perfil atualizado." };
}

/**
 * Exclusão definitiva (LGPD): apaga a empresa (e, em cascata, clientes, catálogo,
 * orçamentos, links e históricos), os arquivos de logotipo e o usuário.
 */
export async function deleteAccount(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const user = await requireUser();
  if (formData.get("confirm") !== "EXCLUIR") return fail("Digite EXCLUIR para confirmar.");
  const ctx = await getMembership();
  const admin = createAdminClient();

  if (ctx) {
    if (ctx.role !== "owner") return fail("Somente o dono pode excluir a conta da empresa.");
    // A assinatura no Asaas não some junto com a empresa: sem cancelar, o Asaas
    // continuaria gerando faturas para quem já saiu do OrçaFlow.
    const { data: sub } = await admin.from("subscriptions").select("asaas_subscription_id, status").eq("organization_id", ctx.org.id).maybeSingle();
    if (sub?.asaas_subscription_id && sub.status !== "canceled") {
      if (!asaasConfigured()) return fail("Não foi possível cancelar a assinatura agora. Fale com o suporte antes de excluir a conta.");
      try {
        await asaas.deleteSubscription(sub.asaas_subscription_id);
      } catch (e) {
        // 404: a assinatura já não existe no Asaas
        if (!(e instanceof AsaasError && e.status === 404)) {
          return fail("Não foi possível cancelar a assinatura no sistema de pagamento. Nada foi excluído; tente de novo em instantes.");
        }
      }
    }
    const { data: files } = await admin.storage.from("logos").list(ctx.org.id);
    if (files?.length) await admin.storage.from("logos").remove(files.map((f) => `${ctx.org.id}/${f.name}`));
    const { error } = await admin.from("organizations").delete().eq("id", ctx.org.id);
    if (error) return fail("Não foi possível excluir os dados da empresa.");
  }
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return fail("Não foi possível excluir o usuário.");
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/?conta=excluida");
}
