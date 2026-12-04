import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Limpa uma sessão inválida/expirada (cookies) e volta para o login. */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  const url = new URL("/entrar", request.nextUrl.origin);
  const next = request.nextUrl.searchParams.get("next");
  if (next?.startsWith("/") && !next.startsWith("//")) url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}
