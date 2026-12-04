import "server-only";
import { createClient } from "@/lib/supabase/server";
import { sanitizeSearch } from "@/lib/search";
import type { Database } from "@/lib/supabase/types";
import type { QuoteStatus } from "./status";

export type QuoteRow = Database["public"]["Tables"]["quotes"]["Row"];
export type QuoteItemRow = Database["public"]["Tables"]["quote_items"]["Row"];
export type ClientSnapshot = {
  name?: string;
  company?: string | null;
  email?: string | null;
  phone?: string | null;
  document?: string | null;
  address?: Record<string, string | null> | null;
};

export async function getQuote(orgId: string, id: string) {
  const supabase = await createClient();
  const [{ data: quote }, { data: items }] = await Promise.all([
    supabase.from("quotes").select("*").eq("organization_id", orgId).eq("id", id).maybeSingle(),
    supabase.from("quote_items").select("*").eq("organization_id", orgId).eq("quote_id", id).order("position"),
  ]);
  if (!quote) return null;
  return { quote, items: items ?? [] };
}

export async function getQuoteTimeline(orgId: string, id: string) {
  const supabase = await createClient();
  const [{ data: activities }, { data: responses }, { data: links }, { data: versions }] = await Promise.all([
    supabase.from("quote_activities").select("*").eq("organization_id", orgId).eq("quote_id", id).order("created_at", { ascending: false }).limit(100),
    supabase.from("quote_responses").select("*").eq("organization_id", orgId).eq("quote_id", id).order("created_at", { ascending: false }),
    supabase.from("quote_public_links").select("id, created_at, revoked_at, view_count, last_viewed_at, token_ciphertext").eq("organization_id", orgId).eq("quote_id", id).order("created_at", { ascending: false }),
    supabase.from("quote_versions").select("id, version, reason, created_at").eq("organization_id", orgId).eq("quote_id", id).order("version", { ascending: false }),
  ]);
  return {
    activities: activities ?? [],
    responses: responses ?? [],
    activeLink: (links ?? []).find((l) => !l.revoked_at) ?? null,
    versions: versions ?? [],
  };
}

export type QuoteListFilters = {
  q?: string;
  status?: QuoteStatus;
  sort?: "recentes" | "antigos" | "maior-valor" | "menor-valor" | "validade";
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
};

export async function listQuotes(orgId: string, f: QuoteListFilters = {}) {
  const supabase = await createClient();
  const pageSize = f.pageSize ?? 25;
  const page = f.page ?? 1;
  let query = supabase
    .from("quotes")
    .select("id, code, title, status, total_cents, client_snapshot, client_id, created_at, updated_at, valid_until, sent_at, version", { count: "exact" })
    .eq("organization_id", orgId)
    .range((page - 1) * pageSize, page * pageSize - 1);

  const q = sanitizeSearch(f.q);
  if (q) query = query.or(`code.ilike.%${q}%,title.ilike.%${q}%,client_snapshot->>name.ilike.%${q}%`);
  if (f.status) query = query.eq("status", f.status);
  if (f.from) query = query.gte("created_at", `${f.from}T00:00:00-03:00`);
  if (f.to) query = query.lte("created_at", `${f.to}T23:59:59-03:00`);

  switch (f.sort) {
    case "antigos":
      query = query.order("created_at", { ascending: true });
      break;
    case "maior-valor":
      query = query.order("total_cents", { ascending: false });
      break;
    case "menor-valor":
      query = query.order("total_cents", { ascending: true });
      break;
    case "validade":
      query = query.order("valid_until", { ascending: true, nullsFirst: false });
      break;
    default:
      query = query.order("updated_at", { ascending: false });
  }
  const { data, count, error } = await query;
  if (error) throw error;
  return { rows: data ?? [], total: count ?? 0 };
}
