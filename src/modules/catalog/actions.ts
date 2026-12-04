"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { fail, friendlyDbError, type ActionResult } from "@/lib/errors";
import { requireOrg } from "@/modules/auth/session";
import { catalogItemSchema } from "./schemas";
import { searchCatalog } from "./queries";

export async function saveCatalogItem(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const ctx = await requireOrg();
  const parsed = catalogItemSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Confira os campos destacados.", z.flattenError(parsed.error).fieldErrors);
  const { id, category, price, ...rest } = parsed.data;
  const supabase = await createClient();

  let category_id: string | null = null;
  if (category) {
    const { data: cat, error } = await supabase
      .from("catalog_categories")
      .upsert({ organization_id: ctx.org.id, name: category }, { onConflict: "organization_id,name" })
      .select("id")
      .single();
    if (error) return fail(friendlyDbError(error));
    category_id = cat.id;
  }

  const values = { ...rest, unit_price_cents: price, category_id };
  const { error } = id
    ? await supabase.from("catalog_items").update(values).eq("id", id).eq("organization_id", ctx.org.id)
    : await supabase.from("catalog_items").insert({ ...values, organization_id: ctx.org.id });
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/app/catalogo");
  return { ok: true, message: id ? "Item atualizado." : "Item adicionado ao catálogo." };
}

export async function deleteCatalogItem(id: string): Promise<ActionResult> {
  const ctx = await requireOrg();
  if (!z.uuid().safeParse(id).success) return fail("Item inválido.");
  const supabase = await createClient();
  const { error } = await supabase.from("catalog_items").delete().eq("id", id).eq("organization_id", ctx.org.id);
  if (error) return fail(friendlyDbError(error));
  revalidatePath("/app/catalogo");
  return { ok: true, message: "Item excluído do catálogo." };
}

export async function findCatalogItems(q: string) {
  const ctx = await requireOrg();
  return searchCatalog(ctx.org.id, q, 15);
}
