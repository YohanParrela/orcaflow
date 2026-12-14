import "server-only";
import { createClient } from "@/lib/supabase/server";
import { sanitizeSearch } from "@/lib/search";
import { rankCatalog, searchTerms } from "./rank";

export const CATALOG_PAGE_SIZE = 30;

export async function listCatalog(
  orgId: string,
  opts: { q?: string; kind?: "product" | "service"; category?: string; page?: number; activeOnly?: boolean } = {},
) {
  const supabase = await createClient();
  const page = opts.page ?? 1;
  let query = supabase
    .from("catalog_items")
    .select("*, category:catalog_categories(id, name)", { count: "exact" })
    .eq("organization_id", orgId)
    .order("name")
    .range((page - 1) * CATALOG_PAGE_SIZE, page * CATALOG_PAGE_SIZE - 1);
  const q = sanitizeSearch(opts.q);
  if (q) query = query.or(`name.ilike.%${q}%,description.ilike.%${q}%`);
  if (opts.kind) query = query.eq("kind", opts.kind);
  if (opts.category) query = query.eq("category_id", opts.category);
  if (opts.activeOnly) query = query.eq("is_active", true);
  const { data, count, error } = await query;
  if (error) throw error;
  return { rows: data ?? [], total: count ?? 0 };
}

export async function listCategories(orgId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("catalog_categories").select("id, name").eq("organization_id", orgId).order("name");
  return data ?? [];
}

/** Busca por similaridade usada pelo editor e pela IA (até `limit` itens ativos). */
export async function searchCatalog(orgId: string, text: string, limit = 20) {
  const supabase = await createClient();
  // termo a termo: sanitizeSearch corta em 80 caracteres e o texto da IA é longo
  const terms = searchTerms(text.replace(/[,()*%\\:."']/g, " ")).map(sanitizeSearch).filter(Boolean);
  let query = supabase
    .from("catalog_items")
    .select("id, kind, name, description, unit, unit_price_cents")
    .eq("organization_id", orgId)
    .eq("is_active", true)
    // candidatos de sobra; a ordem por relevância é feita aqui
    .limit(terms.length ? 200 : limit);
  if (terms.length) query = query.or(terms.map((t) => `name.ilike.%${t}%,description.ilike.%${t}%`).join(","));
  const { data } = await query.order("name");
  return rankCatalog(data ?? [], terms, limit);
}
