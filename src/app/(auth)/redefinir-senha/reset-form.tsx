"use client";

import { Input } from "@/components/ui/input";
import { Field } from "@/components/forms/field";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { useFormAction } from "@/components/forms/use-form-action";
import { updatePassword } from "@/modules/auth/actions";

export function ResetForm() {
  const { state, onSubmit, pending, fieldErrors: fe } = useFormAction(updatePassword, { toastSuccess: false });
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <FormAlert state={state} />
      <Field label="Nova senha" error={fe?.password}>
        {(p) => <Input {...p} name="password" type="password" autoComplete="new-password" required className="h-9" />}
      </Field>
      <Field label="Confirme a nova senha" error={fe?.confirm}>
        {(p) => <Input {...p} name="confirm" type="password" autoComplete="new-password" required className="h-9" />}
      </Field>
      <SubmitButton pending={pending} size="lg" className="h-10" pendingLabel="Salvando…">
        Salvar nova senha
      </SubmitButton>
    </form>
  );
}
