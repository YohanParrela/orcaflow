"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { publicEnv } from "@/lib/env";
import { safeNext as safePath } from "@/lib/safe-next";
import { fail, type ActionResult } from "@/lib/errors";
import { forgotSchema, resetSchema, signInSchema, signUpSchema } from "./schemas";

/** Só caminhos internos (evita redirecionamento para outro site). */
const safeNext = (next: FormDataEntryValue | null, fallback = "/app") => safePath(next, fallback);

/**
 * Endereço do app nos links enviados por e-mail. Vem da configuração, nunca do header
 * Host da requisição (que quem chama pode escolher).
 */
const appUrl = () => publicEnv.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");

export async function signIn(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Confira os campos destacados.", z.flattenError(parsed.error).fieldErrors);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") return fail("Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.");
    if (error.status === 429) return fail("Muitas tentativas. Aguarde alguns minutos e tente novamente.");
    return fail("E-mail ou senha incorretos.");
  }
  redirect(safeNext(formData.get("next")));
}

export async function signUp(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Confira os campos destacados.", z.flattenError(parsed.error).fieldErrors);

  const next = safeNext(formData.get("next"), "/onboarding");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { full_name: parsed.data.fullName },
      emailRedirectTo: `${appUrl()}/auth/callback?next=${encodeURIComponent(next)}`,
    },
  });
  if (error) {
    if (error.code === "user_already_exists") return fail("Já existe uma conta com este e-mail.");
    if (error.code === "weak_password") return fail("Escolha uma senha mais forte.");
    if (error.status === 429) return fail("Muitas tentativas. Aguarde alguns minutos.");
    return fail("Não foi possível criar a conta. Tente novamente.");
  }
  if (data.session) redirect(next);
  return { ok: true, message: "Enviamos um link de confirmação para o seu e-mail." };
}

export async function requestPasswordReset(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = forgotSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Informe um e-mail válido.", z.flattenError(parsed.error).fieldErrors);
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${appUrl()}/auth/callback?next=/redefinir-senha`,
  });
  // resposta idêntica exista ou não a conta (evita enumeração de e-mails)
  return { ok: true, message: "Se houver uma conta com este e-mail, você receberá um link para redefinir a senha." };
}

export async function updatePassword(_prev: ActionResult | null, formData: FormData): Promise<ActionResult> {
  const parsed = resetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail("Confira os campos destacados.", z.flattenError(parsed.error).fieldErrors);
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return fail("O link expirou. Solicite uma nova redefinição de senha.");
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) {
    if (error.code === "same_password") return fail("A nova senha precisa ser diferente da atual.");
    return fail("Não foi possível alterar a senha.");
  }
  redirect("/app?senha=alterada");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/entrar");
}
