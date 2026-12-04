import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { formatDate, initials } from "@/lib/format";
import { requireOrg } from "@/modules/auth/session";
import { InviteDialog, LeaveTeamButton, RemoveMemberButton, RevokeInviteButton, RoleSelect } from "./team-controls";

export const metadata: Metadata = { title: "Equipe" };

const ROLE_LABEL = { owner: "Dono", admin: "Administrador", member: "Membro" } as const;

export default async function TeamPage() {
  const ctx = await requireOrg();
  const supabase = await createClient();
  const manager = ctx.role === "owner" || ctx.role === "admin";
  const [{ data: members }, { data: invites }] = await Promise.all([
    supabase.rpc("team_members"),
    manager
      ? supabase
          .from("invitations")
          .select("id, email, role, expires_at, created_at")
          .eq("organization_id", ctx.org.id)
          .is("accepted_at", null)
          .is("revoked_at", null)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] as { id: string; email: string; role: string; expires_at: string; created_at: string }[] }),
  ]);

  const maxUsers = ctx.plan.limits.max_users;
  const now = new Date().toISOString();
  const activeInvites = (invites ?? []).filter((i) => i.expires_at > now);
  const used = (members?.length ?? 0) + activeInvites.length;
  const full = maxUsers !== null && used >= maxUsers;
  const orgName = ctx.org.trade_name || ctx.org.name;

  return (
    <div className="grid gap-8">
      <section className="grid gap-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Pessoas</h2>
            <p className="text-sm text-muted-foreground">
              {maxUsers === null ? `${used} usuários` : `${used} de ${maxUsers} ${maxUsers === 1 ? "vaga usada" : "vagas usadas"}`} no plano {ctx.plan.name}
              {activeInvites.length > 0 && ", contando convites pendentes"}.
            </p>
          </div>
          {manager && !full && <InviteDialog canInviteAdmin={ctx.role === "owner"} orgName={orgName} />}
        </div>

        {manager && full && (
          <p className="rounded-lg border bg-muted/40 p-3 text-sm">
            {maxUsers === 1 ? `O plano ${ctx.plan.name} é para uma pessoa.` : "Todas as vagas do plano estão em uso."}{" "}
            {ctx.role === "owner" ? (
              <Link href="/app/configuracoes/plano" className="font-medium underline underline-offset-2">
                {ctx.plan.id === "business" ? "Veja os planos" : "Mude para o Business"}
              </Link>
            ) : (
              "Peça ao dono da conta para mudar de plano"
            )}{" "}
            para convidar {maxUsers === 1 ? "sua equipe (até 10 pessoas)" : "mais gente"}.
          </p>
        )}

        <ul className="divide-y rounded-xl border">
          {members?.map((m) => {
            const name = m.full_name || m.email;
            const me = m.user_id === ctx.user.id;
            return (
              <li key={m.user_id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
                  {initials(name)}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">
                    {name}
                    {me && <span className="font-normal text-muted-foreground"> (você)</span>}
                  </span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {m.email} · desde {formatDate(m.joined_at)}
                  </span>
                </span>
                {ctx.role === "owner" && m.role !== "owner" ? (
                  <RoleSelect userId={m.user_id} role={m.role as "admin" | "member"} name={name} />
                ) : (
                  <span className="text-sm text-muted-foreground">{ROLE_LABEL[m.role as keyof typeof ROLE_LABEL]}</span>
                )}
                {!me && m.role !== "owner" && (ctx.role === "owner" || (ctx.role === "admin" && m.role === "member")) && (
                  <RemoveMemberButton userId={m.user_id} name={name} />
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {manager && (invites?.length ?? 0) > 0 && (
        <section className="grid gap-3">
          <h2 className="text-lg font-semibold">Convites pendentes</h2>
          <ul className="divide-y rounded-xl border">
            {invites!.map((i) => {
              const expired = i.expires_at <= now;
              return (
                <li key={i.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{i.email}</span>
                    <span className="block text-xs text-muted-foreground">
                      {ROLE_LABEL[i.role as keyof typeof ROLE_LABEL]} · {expired ? `expirou em ${formatDate(i.expires_at)}` : `vale até ${formatDate(i.expires_at)}`}
                    </span>
                  </span>
                  <InviteDialog canInviteAdmin={ctx.role === "owner"} orgName={orgName} presetEmail={i.email} triggerLabel="Reenviar" />
                  <RevokeInviteButton id={i.id} email={i.email} />
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="grid gap-2 text-sm text-muted-foreground">
        <h2 className="text-base font-semibold text-foreground">O que cada papel pode fazer</h2>
        <p>
          <strong className="font-medium text-foreground">Membro</strong> cria, envia e acompanha orçamentos, clientes e catálogo.{" "}
          <strong className="font-medium text-foreground">Administrador</strong> também altera os dados da empresa, a marca, os padrões e a equipe,
          e pode excluir orçamentos. Só o <strong className="font-medium text-foreground">dono</strong> cuida do plano, da cobrança e da exclusão da conta.
        </p>
      </section>

      {ctx.role !== "owner" && (
        <section className="grid gap-2">
          <h2 className="text-base font-semibold">Sair da empresa</h2>
          <LeaveTeamButton orgName={orgName} />
        </section>
      )}
    </div>
  );
}
