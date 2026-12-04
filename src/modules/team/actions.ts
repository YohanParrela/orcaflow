"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { publicEnv } from "@/lib/env";
import { fail, friendlyDbError, type ActionResult } from "@/lib/errors";
import { createClient } from "@/lib/supabase/server";
import { requireOrg, requireUser } from "@/modules/auth/session";
import { generateToken, hashToken } from "@/modules/public-links/token";
import { buildInviteEmail } from "@/modules/notifications/email";
import { sendEmail } from "@/modules/notifications/notify";

const TEAM_MESSAGES: Record<string, string> = {
  PLAN_LIMIT_USERS: "Seu plano não tem mais vagas de usuário. Remova alguém, revogue um convite ou mude para o Business.",
  ALREADY_MEMBER: "Esta pessoa já faz parte da equipe.",
  INVALID_EMAIL: "E-mail inválido.",
  INVITE_INVALID: "Este convite não vale mais. Peça um novo link a quem convidou você.",
  INVITE_EXPIRED: "Este convite expirou. Peça um novo link a quem convidou você.",
  INVITE_EMAIL_MISMATCH: "Este convite foi enviado para outro e-mail. Entre com o e-mail convidado.",
  ALREADY_HAS_ORGANIZATION: "Este e-mail já está ligado a uma empresa no OrçaFlow. Use outro e-mail para entrar nesta equipe.",
};

function teamError(error: { message?: string; code?: string }): string {
  const key = Object.keys(TEAM_MESSAGES).find((k) => error.message?.includes(k));
  return key ? TEAM_MESSAGES[key]! : friendlyDbError(error);
}

const inviteSchema = z.object({
  email: z.email("E-mail inválido.").max(200),
  role: z.enum(["admin", "member"]),
});

export type InviteResult = { link: string; emailed: boolean; email: string };

/** Cria um convite e devolve o link (mostrado uma única vez; reenviar gera outro). */
export async function inviteMember(_prev: ActionResult<InviteResult> | null, formData: FormData): Promise<ActionResult<InviteResult>> {
  const ctx = await requireOrg();
  if (ctx.role === "member") return fail("Somente o dono ou administradores convidam pessoas.");
  const parsed = inviteSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Confira os campos.", z.flattenError(parsed.error).fieldErrors);
  const email = parsed.data.email.toLowerCase();

  const { token, hash } = generateToken();
  const supabase = await createClient();
  const { error } = await supabase.rpc("create_invitation", { p_email: email, p_role: parsed.data.role, p_token_hash: hash });
  if (error) return fail(teamError(error));

  const link = `${publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/convite/${token}`;
  const inviterName = (ctx.user.user_metadata?.full_name as string | undefined) ?? null;
  const emailed = await sendEmail(email, buildInviteEmail({ orgName: ctx.org.trade_name || ctx.org.name, inviterName, role: parsed.data.role, link })).catch(() => false);
  revalidatePath("/app/configuracoes/equipe");
  return { ok: true, data: { link, emailed, email }, message: emailed ? "Convite enviado por e-mail." : "Convite criado." };
}

export async function revokeInvitation(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return fail("Convite inválido.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("revoke_invitation", { p_id: id });
  if (error) return fail(teamError(error));
  revalidatePath("/app/configuracoes/equipe");
  return { ok: true, message: "Convite revogado. O link deixou de funcionar." };
}

export async function changeMemberRole(userId: string, role: "admin" | "member"): Promise<ActionResult> {
  if (!z.uuid().safeParse(userId).success || !["admin", "member"].includes(role)) return fail("Dados inválidos.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("update_member_role", { p_user: userId, p_role: role });
  if (error) return fail(teamError(error));
  revalidatePath("/app/configuracoes/equipe");
  return { ok: true, message: role === "admin" ? "Agora é administrador(a)." : "Agora é membro." };
}

export async function removeMember(userId: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(userId).success) return fail("Dados inválidos.");
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_member", { p_user: userId });
  if (error) return fail(teamError(error));
  revalidatePath("/app/configuracoes/equipe");
  return { ok: true, message: "Pessoa removida da equipe." };
}

/** O próprio usuário (que não é dono) sai da empresa. */
export async function leaveTeam(): Promise<ActionResult> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("remove_member", { p_user: user.id });
  if (error) return fail(teamError(error));
  revalidatePath("/", "layout");
  redirect("/onboarding");
}

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export async function acceptInvitation(token: string): Promise<ActionResult> {
  if (!TOKEN_RE.test(token)) return fail(TEAM_MESSAGES.INVITE_INVALID!);
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_invitation", { p_token_hash: hashToken(token) });
  if (error) return fail(teamError(error));
  revalidatePath("/", "layout");
  redirect("/app");
}
