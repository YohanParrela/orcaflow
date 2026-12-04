import Link from "next/link";
import { GaugeIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/layout/empty-state";

export function PlanLimitNotice({ limit }: { limit: number }) {
  return (
    <EmptyState
      icon={GaugeIcon}
      title="Limite do plano atingido"
      description={`O plano Gratuito inclui ${limit} orçamentos por mês. Mude para o Pro para criar orçamentos ilimitados — ou aguarde o próximo mês.`}
      action={
        <Button render={<Link href="/app/configuracoes/plano" />} nativeButton={false}>
          Ver planos
        </Button>
      }
    />
  );
}
