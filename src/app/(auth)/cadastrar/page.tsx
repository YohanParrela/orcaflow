import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Criar conta" };

export default async function SignUpPage({ searchParams }: PageProps<"/cadastrar">) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : undefined;
  const email = typeof sp.email === "string" ? sp.email.slice(0, 200) : undefined;
  return (
    <>
      <h1 className="text-2xl font-semibold">Crie sua conta</h1>
      <p className="mt-1.5 mb-7 text-sm text-muted-foreground">
        {next?.startsWith("/convite/") ? "Depois de criar a conta, você entra direto na equipe." : "Grátis para até 5 orçamentos por mês."} Já tem conta?{" "}
        <Link href={next ? `/entrar?next=${encodeURIComponent(next)}` : "/entrar"} className="font-medium text-foreground underline underline-offset-4">
          Entrar
        </Link>
      </p>
      <SignUpForm next={next} email={email} />
    </>
  );
}
