import { formatBRL } from "@/lib/money";

export type QuoteNotificationKind = "quote_viewed" | "quote_approved" | "quote_rejected" | "quote_changes_requested";
export type BillingNotificationKind = "billing_paid" | "billing_overdue" | "billing_downgraded";
export type NotificationKind = QuoteNotificationKind | BillingNotificationKind;
export type ResponseAction = "approved" | "rejected" | "changes_requested";

/** Frase do aviso, usada no sino do app e no assunto do e-mail. */
export function notificationHeadline(kind: NotificationKind, name: string | null | undefined, code: string): string {
  const who = name?.trim() || "O cliente";
  switch (kind) {
    case "quote_viewed":
      return `${who} abriu o orçamento ${code}`;
    case "quote_approved":
      return `${who} aprovou o orçamento ${code}`;
    case "quote_rejected":
      return `${who} recusou o orçamento ${code}`;
    case "quote_changes_requested":
      return `${who} pediu alterações no orçamento ${code}`;
    case "billing_paid":
      return "Pagamento confirmado: seu plano está ativo";
    case "billing_overdue":
      return "Mensalidade em atraso: pague para manter seu plano";
    case "billing_downgraded":
      return "Sua empresa voltou para o plano Gratuito";
  }
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export type ResponseEmailInput = {
  action: ResponseAction;
  respondentName: string | null;
  message: string | null;
  orgName: string;
  quote: { code: string; title: string; total_cents: number };
  quoteUrl: string;
  settingsUrl: string;
};

const DOT: Record<ResponseAction, string> = { approved: "#15803d", rejected: "#b91c1c", changes_requested: "#b45309" };

export function buildResponseEmail(i: ResponseEmailInput): { subject: string; html: string; text: string } {
  const subject = notificationHeadline(`quote_${i.action}`, i.respondentName, i.quote.code);
  const total = formatBRL(i.quote.total_cents);
  const message = i.message?.trim() || null;
  const footer = `Você recebe este aviso porque faz parte da equipe de ${i.orgName} no OrçaFlow.`;

  const text = [
    `${subject}.`,
    "",
    `${i.quote.title} — ${total}`,
    ...(message ? ["", "Mensagem do cliente:", message] : []),
    "",
    `Abrir orçamento: ${i.quoteUrl}`,
    "",
    footer,
    `Para não receber mais por e-mail: ${i.settingsUrl}`,
  ].join("\n");

  const e = escapeHtml;
  const html = `<!doctype html>
<html lang="pt-BR"><body style="margin:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#1f2a44">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px;border:1px solid #e3e6eb">
<tr><td style="padding:24px 28px 8px">
<p style="margin:0 0 6px;font-size:13px;color:#5b6477">${e(i.orgName)}</p>
<h1 style="margin:0;font-size:20px;line-height:1.35;color:#1f2a44"><span style="display:inline-block;width:10px;height:10px;border-radius:5px;background:${DOT[i.action]};margin-right:8px"></span>${e(subject)}</h1>
</td></tr>
<tr><td style="padding:12px 28px">
<p style="margin:0;font-size:15px">${e(i.quote.title)}</p>
<p style="margin:4px 0 0;font-size:15px;font-weight:bold">${e(total)}</p>
${message ? `<p style="margin:16px 0 4px;font-size:13px;color:#5b6477">Mensagem do cliente</p><div style="padding:12px 14px;background:#f4f5f7;border-left:3px solid #d28e05;border-radius:4px;font-size:14px;white-space:pre-wrap">${e(message)}</div>` : ""}
</td></tr>
<tr><td style="padding:16px 28px 24px">
<a href="${e(i.quoteUrl)}" style="display:inline-block;background:#1f2a44;color:#ffffff;text-decoration:none;padding:11px 18px;border-radius:8px;font-size:14px;font-weight:bold">Abrir orçamento</a>
</td></tr>
</table>
<p style="max-width:520px;margin:16px auto 0;font-size:12px;color:#5b6477;line-height:1.5">${e(footer)} <a href="${e(i.settingsUrl)}" style="color:#5b6477">Desativar avisos por e-mail</a>.</p>
</td></tr></table>
</body></html>`;

  return { subject, html, text };
}

export type InviteEmailInput = { orgName: string; inviterName: string | null; role: "admin" | "member"; link: string };

export function buildInviteEmail(i: InviteEmailInput): { subject: string; html: string; text: string } {
  const who = i.inviterName?.trim() || "Alguém";
  const subject = `${who} convidou você para a equipe de ${i.orgName} no OrçaFlow`;
  const role = i.role === "admin" ? "administrador(a)" : "membro";
  const text = [
    `${subject}.`,
    "",
    `Você vai entrar como ${role} e poderá criar e acompanhar orçamentos da empresa.`,
    "",
    `Aceitar o convite: ${i.link}`,
    "",
    "O link vale por 7 dias. Se você não esperava este convite, pode ignorar este e-mail.",
  ].join("\n");
  const e = escapeHtml;
  const html = `<!doctype html>
<html lang="pt-BR"><body style="margin:0;background:#f4f5f7;font-family:Arial,Helvetica,sans-serif;color:#1f2a44">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px;border:1px solid #e3e6eb">
<tr><td style="padding:24px 28px 8px"><h1 style="margin:0;font-size:20px;line-height:1.35">${e(subject)}</h1></td></tr>
<tr><td style="padding:8px 28px;font-size:15px;line-height:1.5">Você vai entrar como ${e(role)} e poderá criar e acompanhar orçamentos da empresa.</td></tr>
<tr><td style="padding:16px 28px 24px">
<a href="${e(i.link)}" style="display:inline-block;background:#1f2a44;color:#ffffff;text-decoration:none;padding:11px 18px;border-radius:8px;font-size:14px;font-weight:bold">Aceitar convite</a>
<p style="margin:16px 0 0;font-size:12px;color:#5b6477">O link vale por 7 dias. Se você não esperava este convite, pode ignorar este e-mail.</p>
</td></tr>
</table></td></tr></table>
</body></html>`;
  return { subject, html, text };
}
