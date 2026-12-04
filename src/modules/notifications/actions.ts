"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/modules/auth/session";
import { fail, type ActionResult } from "@/lib/errors";
import { notificationHeadline, type NotificationKind } from "./email";

export type NotificationItem = {
  id: string;
  href: string;
  kind: NotificationKind;
  headline: string;
  quoteTitle: string;
  message: string | null;
  createdAt: string;
  read: boolean;
};

/** Últimos avisos do usuário e quantos ainda não foram lidos (RLS limita aos próprios). */
export async function getNotifications(): Promise<{ items: NotificationItem[]; unread: number }> {
  const user = await requireUser();
  const supabase = await createClient();
  const [{ data }, { count }] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, quote_id, kind, actor_name, message, read_at, created_at, quotes(code, title)")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase.from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null),
  ]);
  const items = (data ?? []).map((n) => {
    const q = n.quotes as unknown as { code: string; title: string } | null;
    return {
      id: n.id,
      href: n.quote_id ? `/app/orcamentos/${n.quote_id}` : "/app/configuracoes/plano",
      kind: n.kind as NotificationKind,
      headline: notificationHeadline(n.kind as NotificationKind, n.actor_name, q?.code ?? ""),
      quoteTitle: q?.title ?? (n.quote_id ? "" : "Plano e cobrança"),
      message: n.message,
      createdAt: n.created_at,
      read: n.read_at !== null,
    };
  });
  return { items, unread: count ?? 0 };
}

export async function markNotificationRead(id: string): Promise<void> {
  if (!z.uuid().safeParse(id).success) return;
  const user = await requireUser();
  const supabase = await createClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", id).eq("user_id", user.id).is("read_at", null);
}

export async function markAllNotificationsRead(): Promise<void> {
  const user = await requireUser();
  const supabase = await createClient();
  await supabase.from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", user.id).is("read_at", null);
}

export async function setEmailNotifications(enabled: boolean): Promise<ActionResult> {
  const user = await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ email_notifications: enabled }).eq("id", user.id);
  if (error) return fail("Não foi possível salvar a preferência.");
  revalidatePath("/app/configuracoes/conta");
  return { ok: true, message: enabled ? "Avisos por e-mail ativados." : "Avisos por e-mail desativados." };
}
