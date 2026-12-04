import "server-only";
import { createClient } from "@/lib/supabase/server";
import { sanitizeSearch } from "@/lib/search";
import type { Database } from "@/lib/supabase/types";

export type ClientRow = Database["public"]["Tables"]["clients"]["Row"];
export const PAGE_SIZE = 25;

export async function listClients(orgId: string, opts: { q?: string; page?: number } = {}) {
  const supabase = await createClient();
  const page = opts.page ?? 1;
  let query = supabase
    .from("clients")
    .select("*, quotes(count)", { count: "exact" })
    .eq("organization_id", orgId)
    .order("name", { ascending: true })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  const q = sanitizeSearch(opts.q);
  if (q) query = query.or(`name.ilike.%${q}%,company.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q.replace(/\D/g, "") || q}%`);
  const { data, count, error } = await query;
  if (error) throw error;
  return {
    rows: (data ?? []).map((c) => ({ ...c, quoteCount: (c.quotes as unknown as { count: number }[])[0]?.count ?? 0 })),
    total: count ?? 0,
  };
}

export async function getClientWithQuotes(orgId: string, id: string) {
  const supabase = await createClient();
  const [{ data: client }, { data: quotes }] = await Promise.all([
    supabase.from("clients").select("*").eq("organization_id", orgId).eq("id", id).maybeSingle(),
    supabase
      .from("quotes")
      .select("id, code, title, status, total_cents, created_at, valid_until")
      .eq("organization_id", orgId)
      .eq("client_id", id)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  return client ? { client, quotes: quotes ?? [] } : null;
}

export async function searchClientsLite(orgId: string, q: string) {
  const supabase = await createClient();
  const s = sanitizeSearch(q);
  let query = supabase
    .from("clients")
    .select("id, name, company, email, phone, document, address")
    .eq("organization_id", orgId)
    .order("name")
    .limit(20);
  if (s) query = query.or(`name.ilike.%${s}%,company.ilike.%${s}%`);
  const { data } = await query;
  return data ?? [];
}
