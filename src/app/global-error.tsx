"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import "./globals.css";

/** Falha no próprio layout raiz: substitui a página inteira, por isso tem <html> e <body>. */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <html lang="pt-BR">
      <body className="flex min-h-svh flex-col items-center justify-center gap-3 bg-background p-6 text-center text-foreground antialiased">
        <h1 className="text-2xl font-semibold">Algo deu errado</h1>
        <p className="max-w-sm text-sm text-muted-foreground">
          Não foi possível carregar o OrçaFlow. Tente novamente; se o problema continuar, recarregue o navegador.
        </p>
        <button type="button" onClick={() => reset()} className="mt-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
          Tentar novamente
        </button>
      </body>
    </html>
  );
}
