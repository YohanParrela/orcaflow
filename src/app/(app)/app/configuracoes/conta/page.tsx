import type { Metadata } from "next";
import Link from "next/link";
import { DownloadIcon, KeyRoundIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requireOrg } from "@/modules/auth/session";
import { createClient } from "@/lib/supabase/server";
import { serverEnv } from "@/lib/env.server";
import { ProfileForm, DeleteAccount, EmailNotificationsToggle } from "./account-forms";

export const metadata: Metadata = { title: "Minha conta" };

export default async function AccountPage() {
  const ctx = await requireOrg();
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("email_notifications").eq("id", ctx.user.id).maybeSingle();
  return (
    <div className="grid gap-10">
      <section className="grid gap-4">
        <h2 className="text-lg font-semibold">Perfil</h2>
        <p className="-mt-2 text-sm text-muted-foreground">E-mail de acesso: {ctx.user.email}</p>
        <ProfileForm name={(ctx.user.user_metadata?.full_name as string) ?? ""} />
        <Button variant="outline" className="w-fit" render={<Link href="/redefinir-senha" />} nativeButton={false}>
          <KeyRoundIcon /> Alterar senha
        </Button>
      </section>
      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">Avisos</h2>
        <EmailNotificationsToggle enabled={profile?.email_notifications ?? true} available={Boolean(serverEnv.RESEND_API_KEY)} />
      </section>
      <section className="grid gap-3">
        <h2 className="text-lg font-semibold">Seus dados</h2>
        <p className="text-sm text-muted-foreground">
          Baixe uma cópia completa dos dados da empresa (clientes, catálogo, orçamentos e respostas) em formato JSON.
        </p>
        <Button variant="outline" className="w-fit" render={<a href="/api/account/export" />} nativeButton={false}>
          <DownloadIcon /> Exportar meus dados
        </Button>
      </section>
      {ctx.role === "owner" && <DeleteAccount />}
    </div>
  );
}
