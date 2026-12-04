import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMembership } from "@/modules/auth/session";

/** Portabilidade (LGPD art. 18): exporta todos os dados da empresa em JSON. */
export async function GET() {
  const ctx = await getMembership();
  if (!ctx) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const supabase = await createClient();
  const org = ctx.org.id;
  const [clients, categories, catalog, quotes, items, responses, activities] = await Promise.all([
    supabase.from("clients").select("*").eq("organization_id", org),
    supabase.from("catalog_categories").select("*").eq("organization_id", org),
    supabase.from("catalog_items").select("*").eq("organization_id", org),
    supabase.from("quotes").select("*").eq("organization_id", org),
    supabase.from("quote_items").select("*").eq("organization_id", org),
    supabase.from("quote_responses").select("*").eq("organization_id", org),
    supabase.from("quote_activities").select("*").eq("organization_id", org),
  ]);
  const body = {
    exported_at: new Date().toISOString(),
    user: { id: ctx.user.id, email: ctx.user.email, name: ctx.user.user_metadata?.full_name ?? null },
    organization: ctx.org,
    clients: clients.data,
    catalog_categories: categories.data,
    catalog_items: catalog.data,
    quotes: quotes.data,
    quote_items: items.data,
    quote_responses: responses.data,
    quote_activities: activities.data,
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="orcaflow-dados-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
