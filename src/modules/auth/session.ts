import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/types";

export type Organization = Database["public"]["Tables"]["organizations"]["Row"];
export type Plan = Database["public"]["Tables"]["plans"]["Row"];
export type MemberRole = Database["public"]["Enums"]["member_role"];

export type PlanLimits = {
  quotes_per_month: number | null;
  ai_requests_per_month: number | null;
  custom_branding: boolean;
  max_users: number | null;
  reports: boolean;
  advanced_reports: boolean;
};

/** Usuário autenticado (validado no servidor do Supabase Auth) ou null. */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
});

export async function requireUser() {
  const user = await getUser();
  // sessão ausente ou inválida: limpa cookies antes de ir ao login (evita loop com o proxy)
  if (!user) redirect("/auth/sair");
  return user;
}

/** Empresa atual do usuário (MVP: uma empresa por usuário). */
export const getMembership = cache(async () => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("memberships")
    .select("role, organization:organizations(*, plan:plans(*))")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!data?.organization) return null;
  const { plan, ...org } = data.organization as Organization & { plan: Plan };
  return {
    user,
    role: data.role as MemberRole,
    org: org as Organization,
    plan: { ...plan, limits: plan.limits as unknown as PlanLimits },
  };
});

export type OrgContext = NonNullable<Awaited<ReturnType<typeof getMembership>>>;

/** Exige usuário com empresa configurada; caso contrário redireciona. */
export async function requireOrg(): Promise<OrgContext> {
  await requireUser();
  const ctx = await getMembership();
  if (!ctx) redirect("/onboarding");
  return ctx;
}

export function canManageOrg(role: MemberRole) {
  return role === "owner" || role === "admin";
}
