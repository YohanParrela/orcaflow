import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { QuoteShowcase } from "@/components/marketing/quote-showcase";

export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="grid min-h-svh flex-1 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <div className="flex flex-col px-6 py-8 sm:px-12">
        <Link href="/" className="w-fit rounded-md focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
          <Logo />
        </Link>
        <main className="flex flex-1 items-center py-10">
          <div className="mx-auto w-full max-w-sm">{children}</div>
        </main>
        <p className="text-xs text-muted-foreground">
          <Link href="/termos" className="hover:text-foreground">Termos de uso</Link>
          <span className="mx-2">/</span>
          <Link href="/privacidade" className="hover:text-foreground">Privacidade</Link>
        </p>
      </div>
      <aside className="relative hidden overflow-hidden bg-[oklch(0.22_0.03_262)] lg:flex lg:flex-col lg:justify-between lg:p-14">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)",
            backgroundSize: "28px 28px",
          }}
        />
        <p className="relative max-w-md font-heading text-3xl leading-tight font-semibold text-white">
          Do recado no WhatsApp ao orçamento aprovado, sem planilha no meio.
        </p>
        <div className="relative flex justify-center py-10">
          <QuoteShowcase />
        </div>
        <p className="relative max-w-sm text-sm text-white/60">
          Descreva o serviço do seu jeito. O OrçaFlow organiza os itens, faz as contas e gera um link para o cliente aprovar.
        </p>
      </aside>
    </div>
  );
}
