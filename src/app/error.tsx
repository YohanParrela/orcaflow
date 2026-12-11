"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    Sentry.captureException(error);
  }, [error]);

  return (
    <main className="flex min-h-[60svh] flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
      <h1 className="text-2xl font-semibold">Algo deu errado</h1>
      <p className="max-w-sm text-sm text-muted-foreground">Não foi possível carregar esta página. Tente novamente; se o problema continuar, recarregue o navegador.</p>
      <Button className="mt-2" onClick={() => reset()}>
        Tentar novamente
      </Button>
    </main>
  );
}
