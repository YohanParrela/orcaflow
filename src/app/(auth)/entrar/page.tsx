import type { Metadata } from "next";
import Link from "next/link";
import { safeNext } from "@/lib/safe-next";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Entrar" };

const NOTICES: Record<string, string> = {
  "link-invalido": "O link expirou ou já foi usado. Entre com sua senha ou solicite um novo link.",
};

export default async function SignInPage({ searchParams }: PageProps<"/entrar">) {
  const sp = await searchParams;
  const next = safeNext(sp.next, "") || undefined;
  const notice = typeof sp.erro === "string" ? NOTICES[sp.erro] : undefined;
  return (
    <>
      <h1 className="text-2xl font-semibold">Entrar no OrçaFlow</h1>
      <p className="mt-1.5 mb-7 text-sm text-muted-foreground">
        Ainda não tem conta?{" "}
        <Link href={next ? `/cadastrar?next=${encodeURIComponent(next)}` : "/cadastrar"} className="font-medium text-foreground underline underline-offset-4">
          Crie grátis
        </Link>
      </p>
      <SignInForm next={next} notice={notice} />
    </>
  );
}
