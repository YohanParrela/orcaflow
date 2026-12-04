import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "./sign-up-form";

export const metadata: Metadata = { title: "Criar conta" };

export default function SignUpPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Crie sua conta</h1>
      <p className="mt-1.5 mb-7 text-sm text-muted-foreground">
        Grátis para até 5 orçamentos por mês. Já tem conta?{" "}
        <Link href="/entrar" className="font-medium text-foreground underline underline-offset-4">
          Entrar
        </Link>
      </p>
      <SignUpForm />
    </>
  );
}
