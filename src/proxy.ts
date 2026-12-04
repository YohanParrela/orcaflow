import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Ignora estáticos, imagens, a página pública do orçamento e as APIs públicas.
    "/((?!_next/static|_next/image|favicon.ico|o/|api/public/|api/webhooks/|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
