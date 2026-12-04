"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { switchPlan } from "@/modules/billing/actions";

export function SwitchPlanButton({ planId, planName }: { planId: string; planName: string }) {
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      className="mt-5"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await switchPlan(planId);
          if (r.ok) toast.success(`Plano ${planName} ativado.`);
          else toast.error(r.error);
        })
      }
    >
      Mudar para {planName}
    </Button>
  );
}
