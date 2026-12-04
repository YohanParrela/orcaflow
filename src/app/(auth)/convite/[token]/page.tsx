import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Button } from "@/components/ui/button";
import { createAnonClient } from "@/lib/supabase/anon";
import { getMembership, getUser } from "@/modules/auth/session";
import { hashToken } from "@/modules/public-links/token";
import { AcceptInviteButton } from "./accept-button";

export const metadata: Metadata = { title: "Convite para a equipe", robots: { index: false, follow: false } };

type Invitation = { email: string; role: "admin" | "member"; org_name: string; invited_by: string | null; state: "valid" | "expired" | "accepted" | "revoked" };

const TOKEN_RE = /^[A-Za-z0-9_-]{43}$/;

export default async function InvitePage({ params }: PageProps<"/convite/[token]">) {
  const { token } = await params;
  if (!TOKEN_RE.test(token)) notFound();
  const { data } = await createAnonClient().rpc("get_invitation", { p_token_hash: hashToken(token) });
  const inv = data as Invitation | null;
  if (!inv) notFound();

  const here = `/convite/${token}`;
  const user = await getUser();
  const membership = user ? await getMembership() : null;
  const who = inv.invited_by ? `${inv.invited_by} convidou você` : "Você foi convidado(a)";
  const role = inv.role === "admin" ? "administrador(a)" : "membro";

  let body: React.ReactNode;
  if (inv.state === "accepted" && membership && (membership.org.trade_name || membership.org.name) === inv.org_name) {
    body = (
      <>
        <p className="text-sm text-muted-foreground">Você já faz parte desta equipe.</p>
        <Button render={<Link href="/app" />} nativeButton={false} className="w-fit">
          Ir para o painel
        </Button>
      </>
    );
  } else if (inv.state !== "valid") {
    body = (
      <p className="text-sm text-muted-foreground">
        {inv.state === "expired" ? "Este convite expirou." : "Este convite não vale mais."} Peça um novo link a quem convidou você.
      </p>
    );
  } else if (!user) {
    body = (
      <>
        <p className="text-sm text-muted-foreground">
          Crie sua conta com o e-mail <strong className="font-medium text-foreground">{inv.email}</strong> ou entre, se já tiver uma.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button render={<Link href={`/cadastrar?next=${encodeURIComponent(here)}&email=${encodeURIComponent(inv.email)}`} />} nativeButton={false}>
            Criar conta
          </Button>
          <Button variant="outline" render={<Link href={`/entrar?next=${encodeURIComponent(here)}`} />} nativeButton={false}>
            Já tenho conta
          </Button>
        </div>
      </>
    );
  } else if (user.email?.toLowerCase() !== inv.email) {
    body = (
      <>
        <p className="text-sm text-muted-foreground">
          Você está conectado como <strong className="font-medium text-foreground">{user.email}</strong>, mas o convite é para{" "}
          <strong className="font-medium text-foreground">{inv.email}</strong>.
        </p>
        <Button variant="outline" render={<a href={`/auth/sair?next=${encodeURIComponent(here)}`} />} nativeButton={false} className="w-fit">
          Entrar com outro e-mail
        </Button>
      </>
    );
  } else if (membership) {
    body = (
      <p className="text-sm text-muted-foreground">
        Sua conta já está ligada à empresa {membership.org.trade_name || membership.org.name}. No OrçaFlow, cada conta participa de uma única
        empresa: peça o convite para outro e-mail, ou saia da empresa atual em Configurações → Equipe.
      </p>
    );
  } else {
    body = <AcceptInviteButton token={token} />;
  }

  return (
    <>
      <p className="text-sm text-muted-foreground">Convite para a equipe</p>
      <h1 className="mt-1 text-2xl font-semibold">{inv.org_name}</h1>
      <p className="mt-1.5 mb-7 text-sm text-muted-foreground">
        {who} para entrar como {role} no OrçaFlow, onde a empresa cria e acompanha seus orçamentos.
      </p>
      <div className="grid gap-4">{body}</div>
    </>
  );
}
