"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, friendlyDbError, type ActionResult } from "@/lib/errors";
import { requireOrg } from "@/modules/auth/session";
import { formToObject } from "@/modules/orgs/schemas";
import { clientSchema } from "./schemas";
import { searchClientsLite } from "./queries";

export type SavedClient = { id: string; name: string; company: string | null; email: string | null; phone: string | null; document: string | null };

export async function saveClient(_prev: ActionResult<SavedClient> | null, formData: FormData): Promise<ActionResult<SavedClient>> {
  const ctx = await requireOrg();
  const parsed = clientSchema.safeParse(formToObject(formData));
  if (!parsed.success) return fail("Confira os campos destacados.", z.flattenError(parsed.error).fieldErrors);
  const { id, ...values } = parsed.data;
  const supabase = await createClient();
  const select = "id, name, company, email, phone, document";
  const res = id
    ? await supabase.from("clients").update(values).eq("id", id).eq("organization_id", ctx.org.id).select(select).single()
    : await supabase.from("clients").insert({ ...values, organization_id: ctx.org.id }).select(select).single();
  if (res.error) return fail(friendlyDbError(res.error));
  revalidatePath("/app/clientes", "layout");
  return { ok: true, data: res.data, message: id ? "Cliente atualizado." : "Cliente cadastrado." };
}

export async function deleteClient(id: string): Promise<ActionResult> {
  const ctx = await requireOrg();
  if (!z.uuid().safeParse(id).success) return fail("Cliente inválido.");
  const supabase = await createClient();
  const { error } = await supabase.from("clients").delete().eq("id", id).eq("organization_id", ctx.org.id);
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/app/clientes", "layout");
  return { ok: true, message: "Cliente excluído. Os orçamentos existentes mantêm os dados do cliente." };
}

export async function findClients(q: string) {
  const ctx = await requireOrg();
  return searchClientsLite(ctx.org.id, q);
}
