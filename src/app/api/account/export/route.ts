import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getMembership } from "@/modules/auth/session";

const TABLES = ["clients", "catalog_categories", "catalog_items", "quotes", "quote_items", "quote_responses", "quote_activities"] as const;
const PAGE = 1000; // o Supabase devolve no máximo 1000 linhas por consulta

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Lê todas as linhas da tabela, página a página. Erro interrompe a exportação: arquivo incompleto não serve. */
async function readAll(supabase: Supabase, table: (typeof TABLES)[number], org: string) {
  const rows: unknown[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase.from(table).select("*").eq("organization_id", org).order("id").range(from, from + PAGE - 1);
    if (error) throw error;
    rows.push(...data);
    if (data.length < PAGE) return rows;
  }
}

/** Portabilidade (LGPD art. 18): exporta todos os dados da empresa em JSON. */
export async function GET() {
  const ctx = await getMembership();
  if (!ctx) return NextResponse.json({ error: "Não autenticado" }, { status: 401 });
  const supabase = await createClient();
  const org = ctx.org.id;
  let data: unknown[][];
  try {
    data = await Promise.all(TABLES.map((t) => readAll(supabase, t, org)));
  } catch {
    return NextResponse.json({ error: "Não foi possível exportar os dados. Tente de novo." }, { status: 500 });
  }
  const body = {
    exported_at: new Date().toISOString(),
    user: { id: ctx.user.id, email: ctx.user.email, name: ctx.user.user_metadata?.full_name ?? null },
    organization: ctx.org,
    ...Object.fromEntries(TABLES.map((t, i) => [t, data[i]])),
  };
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="orcaflow-dados-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
