import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { safeNext } from "@/lib/safe-next";

/** Limpa uma sessão inválida/expirada (cookies) e volta para o login. */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  const url = new URL("/entrar", request.nextUrl.origin);
  const next = safeNext(request.nextUrl.searchParams.get("next"), "");
  if (next) url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}
