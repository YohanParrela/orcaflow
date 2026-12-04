import { LinkIcon } from "lucide-react";

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-1 items-center justify-center bg-muted/40 p-6">
      <div className="max-w-sm rounded-xl border bg-card p-8 text-center">
        <LinkIcon className="mx-auto size-6 text-muted-foreground" />
        <h1 className="mt-3 text-lg font-semibold">Link indisponível</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Este link de orçamento não existe ou foi desativado pela empresa. Peça um novo link a quem enviou o orçamento.
        </p>
      </div>
    </main>
  );
}
