import "server-only";
import { publicEnv } from "@/lib/env";
import { serverEnv } from "@/lib/env.server";
import { createAdminClient } from "@/lib/supabase/admin";
import { hashToken } from "@/modules/public-links/token";
import { buildResponseEmail, type ResponseAction } from "./email";

/** Envia um e-mail pela API da Resend. Retorna false se não estiver configurado ou falhar. */
export async function sendEmail(to: string, msg: { subject: string; html: string; text: string }): Promise<boolean> {
  if (!serverEnv.RESEND_API_KEY) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${serverEnv.RESEND_API_KEY}` },
    body: JSON.stringify({ from: serverEnv.EMAIL_FROM, to: [to], subject: msg.subject, html: msg.html, text: msg.text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) console.error(`[avisos] Resend respondeu ${res.status}`);
  return res.ok;
}

/**
 * Avisa por e-mail a equipe da empresa que o cliente respondeu (o aviso no app já foi
 * criado pelo banco). Roda depois da resposta ao cliente; falhas não afetam a resposta.
 */
export async function emailQuoteResponse(token: string): Promise<void> {
  if (!serverEnv.RESEND_API_KEY) return;
  try {
    const admin = createAdminClient();
    const { data: link } = await admin.from("quote_public_links").select("quote_id").eq("token_hash", hashToken(token)).maybeSingle();
    if (!link) return;

    const [{ data: quote }, { data: response }] = await Promise.all([
      admin.from("quotes").select("id, code, title, total_cents, organization_id, organizations(name, trade_name)").eq("id", link.quote_id).single(),
      admin.from("quote_responses").select("action, respondent_name, message").eq("quote_id", link.quote_id).order("created_at", { ascending: false }).limit(1).single(),
    ]);
    if (!quote || !response) return;

    const { data: members } = await admin.from("memberships").select("user_id").eq("organization_id", quote.organization_id);
    if (!members?.length) return;
    const { data: recipients } = await admin
      .from("profiles")
      .select("id")
      .in("id", members.map((m) => m.user_id))
      .eq("email_notifications", true);
    if (!recipients?.length) return;

    const org = quote.organizations as unknown as { name: string; trade_name: string | null };
    const base = publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
    const msg = buildResponseEmail({
      action: response.action as ResponseAction,
      respondentName: response.respondent_name,
      message: response.message,
      orgName: org.trade_name || org.name,
      quote: { code: quote.code, title: quote.title, total_cents: quote.total_cents },
      quoteUrl: `${base}/app/orcamentos/${quote.id}`,
      settingsUrl: `${base}/app/configuracoes/conta`,
    });

    for (const r of recipients) {
      const { data } = await admin.auth.admin.getUserById(r.id);
      if (data.user?.email) await sendEmail(data.user.email, msg);
    }
  } catch (e) {
    console.error("[avisos] falha ao enviar e-mail de resposta", e instanceof Error ? e.message : e);
  }
}
