import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <div className="cota w-40" aria-hidden="true">404</div>
      <h1 className="text-2xl font-semibold">Página não encontrada</h1>
      <p className="max-w-sm text-sm text-muted-foreground">O endereço pode ter mudado ou o registro foi excluído.</p>
      <Button className="mt-2" render={<Link href="/app" />} nativeButton={false}>
        Ir para o painel
      </Button>
    </main>
  );
}
