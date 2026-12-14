import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { getMembership } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Acesso pausado", robots: { index: false, follow: false } };

export default async function NoAccessPage() {
  const ctx = await getMembership();
  if (!ctx) redirect("/entrar");
  const company = ctx.org.trade_name || ctx.org.name;
  return (
    <>
      <h1 className="text-2xl font-semibold">Acesso pausado</h1>
      <p className="mt-1.5 mb-7 text-sm text-muted-foreground">
        O plano atual de {company} permite menos usuários do que a equipe tem hoje. Peça ao dono da conta para trocar de plano ou
        ajustar a equipe em Configurações → Equipe.
      </p>
      <Button variant="outline" render={<a href="/auth/sair" />} nativeButton={false} className="w-fit">
        Sair
      </Button>
    </>
  );
}
