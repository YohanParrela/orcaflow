"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/forms/field";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { useFormAction } from "@/components/forms/use-form-action";
import { updateDefaults } from "@/modules/orgs/actions";
import type { OrgDefaults } from "@/modules/orgs/schemas";

export function DefaultsForm({ values, submitLabel = "Salvar padrões", onSuccess }: { values: OrgDefaults; submitLabel?: string; onSuccess?: () => void }) {
  const { onSubmit, pending, fieldErrors: fe, errorState } = useFormAction(updateDefaults, { onSuccess });
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <FormAlert state={errorState} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Validade do orçamento (dias)" error={fe?.validity_days}>
          {(p) => <Input {...p} name="validity_days" type="number" min={1} max={365} defaultValue={values.validity_days} />}
        </Field>
        <Field label="Prazo de execução padrão" optional error={fe?.execution_time}>
          {(p) => <Input {...p} name="execution_time" defaultValue={values.execution_time ?? ""} placeholder="Ex.: 15 dias úteis após a aprovação" />}
        </Field>
      </div>
      <Field label="Formas de pagamento" optional error={fe?.payment_terms}>
        {(p) => <Textarea {...p} name="payment_terms" rows={2} defaultValue={values.payment_terms ?? ""} placeholder="Ex.: 50% de entrada e 50% na entrega. Pix, cartão em até 6x." />}
      </Field>
      <Field label="Garantia" optional error={fe?.warranty}>
        {(p) => <Textarea {...p} name="warranty" rows={2} defaultValue={values.warranty ?? ""} placeholder="Ex.: 12 meses para defeitos de fabricação e instalação." />}
      </Field>
      <Field label="Condições comerciais" optional error={fe?.commercial_terms}>
        {(p) => <Textarea {...p} name="commercial_terms" rows={3} defaultValue={values.commercial_terms ?? ""} />}
      </Field>
      <Field label="Observações padrão" optional error={fe?.notes}>
        {(p) => <Textarea {...p} name="notes" rows={2} defaultValue={values.notes ?? ""} />}
      </Field>
      <p className="text-xs text-muted-foreground">Esses textos entram automaticamente em cada novo orçamento e podem ser editados caso a caso.</p>
      <div>
        <SubmitButton pending={pending} pendingLabel="Salvando…">{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}
