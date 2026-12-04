import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "./forgot-form";

export const metadata: Metadata = { title: "Recuperar senha" };

export default function ForgotPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Recuperar senha</h1>
      <p className="mt-1.5 mb-7 text-sm text-muted-foreground">
        Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.
      </p>
      <ForgotForm />
      <p className="mt-6 text-sm text-muted-foreground">
        Lembrou?{" "}
        <Link href="/entrar" className="font-medium text-foreground underline underline-offset-4">Voltar para o login</Link>
      </p>
    </>
  );
}
