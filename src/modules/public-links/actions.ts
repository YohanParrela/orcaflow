"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { emailQuoteResponse } from "@/modules/notifications/notify";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { fail, friendlyDbError, type ActionResult } from "@/lib/errors";
import { hashIp, hashToken } from "./token";
import { TOKEN_RE } from "./queries";

const respondSchema = z.object({
  token: z.string().regex(TOKEN_RE),
  action: z.enum(["approved", "rejected", "changes_requested"]),
  name: z.string().trim().min(2, "Informe seu nome.").max(160),
  message: z.string().trim().max(2000, "Use no máximo 2000 caracteres.").optional().default(""),
  version: z.coerce.number().int().positive(),
});

export async function respondToQuote(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = respondSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const { token, action, name, message, version } = parsed.data;
  if (action === "changes_requested" && !message) {
    return fail("Descreva as alterações que você precisa.", { message: ["Descreva as alterações que você precisa."] });
  }

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip");
  // A RPC só aceita a service role: o hash do IP e o navegador vêm daqui, não de quem chama.
  // O token (conferido no banco) é a autorização do cliente.
  const { error } = await createAdminClient().rpc("respond_public_quote", {
    p_token: token,
    p_action: action,
    p_name: name,
    p_message: message,
    p_version: version,
    p_ip_hash: hashIp(ip) ?? undefined,
    p_user_agent: h.get("user-agent")?.slice(0, 300) ?? undefined,
  });
  if (error) return fail(friendlyDbError(error));
  after(() => emailQuoteResponse(token));
  revalidatePath(`/o/${token}`);
  const msg = {
    approved: "Aprovação registrada. A empresa recebeu um aviso.",
    rejected: "Resposta registrada. Obrigado por avisar.",
    changes_requested: "Pedido de alteração enviado. A empresa vai revisar o orçamento.",
  }[action];
  return { ok: true, message: msg };
}

/** Registra a visualização. Chamado pelo navegador (não por robôs de pré-visualização de link). */
export async function markViewed(token: string): Promise<void> {
  if (!TOKEN_RE.test(token)) return;
  const admin = createAdminClient();
  // Alguém da própria empresa abrindo o link não conta como visualização do cliente.
  const { data: auth } = await (await createClient()).auth.getUser();
  if (auth.user) {
    const { data: link } = await admin.from("quote_public_links").select("organization_id").eq("token_hash", hashToken(token)).maybeSingle();
    if (link) {
      const { count } = await admin
        .from("memberships")
        .select("user_id", { count: "exact", head: true })
        .eq("organization_id", link.organization_id)
        .eq("user_id", auth.user.id);
      if (count) return;
    }
  }
  await admin.rpc("mark_public_quote_viewed", { p_token: token });
}
