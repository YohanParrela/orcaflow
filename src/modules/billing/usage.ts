import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";

export function currentPeriod(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit" })
    .format(date)
    .slice(0, 7);
}

export const getUsage = cache(async (orgId: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("usage_counters")
    .select("quotes_created, ai_requests")
    .eq("organization_id", orgId)
    .eq("period", currentPeriod())
    .maybeSingle();
  return { quotes: data?.quotes_created ?? 0, ai: data?.ai_requests ?? 0 };
});
