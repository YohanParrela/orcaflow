import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export default function MarketingLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-svh flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-5">
          <Link href="/" aria-label="OrçaFlow — início">
            <Logo />
          </Link>
          <nav className="flex items-center gap-2 text-sm">
            <Link href="/#planos" className="hidden px-2 text-muted-foreground hover:text-foreground sm:block">
              Planos
            </Link>
            <Button variant="ghost" render={<Link href="/entrar" />} nativeButton={false}>
              Entrar
            </Button>
            <Button render={<Link href="/cadastrar" />} nativeButton={false}>
              Criar conta grátis
            </Button>
          </nav>
        </div>
      </header>
      <div className="flex-1">{children}</div>
      <footer className="border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-8 text-sm text-muted-foreground">
          <Logo className="text-base text-foreground" />
          <nav className="flex gap-5">
            <Link href="/termos" className="hover:text-foreground">Termos de uso</Link>
            <Link href="/privacidade" className="hover:text-foreground">Privacidade</Link>
          </nav>
          <p>© {new Date().getFullYear()} OrçaFlow</p>
        </div>
      </footer>
    </div>
  );
}
