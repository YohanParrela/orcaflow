import "server-only";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/format";

export const PERIODS = {
  "7d": { label: "7 dias", days: 7 },
  "30d": { label: "30 dias", days: 30 },
  "90d": { label: "90 dias", days: 90 },
  "12m": { label: "12 meses", days: 365 },
} as const;
export type PeriodKey = keyof typeof PERIODS;

export type DashboardMetrics = {
  bucket: "day" | "week" | "month";
  created_count: number;
  created_cents: number;
  sent_count: number;
  negotiation_count: number;
  negotiation_cents: number;
  approved_count: number;
  approved_cents: number;
  rejected_count: number;
  approved_of_sent: number;
  by_status: Record<string, number>;
  series: { bucket: string; created_cents: number; approved_cents: number }[];
};

export async function getDashboard(orgId: string, period: PeriodKey) {
  const supabase = await createClient();
  await supabase.rpc("expire_org_quotes", { p_org: orgId });
  const from = todayISO(-(PERIODS[period].days - 1));
  const to = todayISO();
  const [metrics, recent, pending, counts] = await Promise.all([
    supabase.rpc("dashboard_metrics", { p_org: orgId, p_from: from, p_to: to }),
    supabase
      .from("quotes")
      .select("id, code, title, status, total_cents, client_snapshot, updated_at")
      .eq("organization_id", orgId)
      .order("updated_at", { ascending: false })
      .limit(6),
    supabase
      .from("quotes")
      .select("id, code, title, status, total_cents, client_snapshot, valid_until, sent_at")
      .eq("organization_id", orgId)
      .in("status", ["sent", "viewed", "awaiting_response", "changes_requested"])
      .order("valid_until", { ascending: true, nullsFirst: false })
      .limit(6),
    Promise.all([
      supabase.from("clients").select("id", { count: "exact", head: true }).eq("organization_id", orgId),
      supabase.from("catalog_items").select("id", { count: "exact", head: true }).eq("organization_id", orgId),
      supabase.from("quotes").select("id", { count: "exact", head: true }).eq("organization_id", orgId),
      supabase.from("quotes").select("id", { count: "exact", head: true }).eq("organization_id", orgId).not("sent_at", "is", null),
    ]),
  ]);
  if (metrics.error) throw metrics.error;
  const [clients, catalog, quotes, sent] = counts;
  return {
    from,
    to,
    metrics: metrics.data as unknown as DashboardMetrics,
    recent: recent.data ?? [],
    pending: pending.data ?? [],
    setup: { clients: clients.count ?? 0, catalog: catalog.count ?? 0, quotes: quotes.count ?? 0, sent: sent.count ?? 0 },
  };
}
