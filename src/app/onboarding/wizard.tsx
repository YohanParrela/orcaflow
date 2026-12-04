"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CompanyForm, type CompanyValues } from "@/components/org/company-form";
import { BrandForm } from "@/components/org/brand-form";
import { DefaultsForm } from "@/components/org/defaults-form";
import { completeOnboarding, createCompany } from "@/modules/orgs/actions";
import type { OrgDefaults } from "@/modules/orgs/schemas";
import { cn } from "@/lib/utils";

const STEPS = ["Dados da empresa", "Logotipo e cor", "Condições padrão"];

type OrgInfo = {
  id: string;
  name: string;
  logoPath: string | null;
  brandColor: string;
  customBranding: boolean;
  defaults: OrgDefaults;
};

export function OnboardingWizard({ initialStep, org, companyValues }: { initialStep: number; org: OrgInfo | null; companyValues?: CompanyValues }) {
  const router = useRouter();
  const [step, setStep] = useState(initialStep);
  const [finishing, startFinish] = useTransition();
  const finish = () => startFinish(() => completeOnboarding());

  return (
    <div className="mt-8">
      <ol className="mb-8 grid grid-cols-3 gap-2" aria-label="Etapas">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? "step" : undefined} className="grid gap-2">
            <span className={cn("h-1 rounded-full bg-border", i <= step && "bg-brand")} />
            <span className={cn("flex items-center gap-1.5 text-xs", i === step ? "font-medium text-foreground" : "text-muted-foreground")}>
              {i < step && <CheckIcon className="size-3.5 text-brand-ink" />}
              {i + 1}. {label}
            </span>
          </li>
        ))}
      </ol>

      {step === 0 && (
        <CompanyForm
          action={createCompany}
          values={companyValues}
          submitLabel="Continuar"
          onSuccess={() => {
            setStep(1);
            router.refresh();
          }}
        />
      )}

      {step === 1 && org && (
        <div className="grid gap-4">
          <BrandForm
            orgId={org.id}
            orgName={org.name}
            logoPath={org.logoPath}
            brandColor={org.brandColor}
            customBranding={org.customBranding}
            submitLabel="Continuar"
            onSuccess={() => setStep(2)}
          />
          <Button variant="link" className="w-fit px-0 text-muted-foreground" onClick={() => setStep(2)}>
            Fazer isso depois
          </Button>
        </div>
      )}
      {step === 1 && !org && <p className="text-sm text-muted-foreground">Carregando…</p>}

      {step === 2 && org && (
        <div className="grid gap-4">
          <DefaultsForm values={org.defaults} submitLabel="Concluir e ir para o painel" onSuccess={finish} />
          <Button variant="link" className="w-fit px-0 text-muted-foreground" onClick={finish} disabled={finishing}>
            Pular e concluir
          </Button>
        </div>
      )}
    </div>
  );
}
