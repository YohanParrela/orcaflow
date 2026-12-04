"use client";

import { Input } from "@/components/ui/input";
import { Field } from "@/components/forms/field";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { useFormAction } from "@/components/forms/use-form-action";
import { requestPasswordReset } from "@/modules/auth/actions";

export function ForgotForm() {
  const { state, onSubmit, pending, fieldErrors: fe } = useFormAction(requestPasswordReset, { toastSuccess: false });
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <FormAlert state={state} />
      <Field label="E-mail" error={fe?.email}>
        {(p) => <Input {...p} name="email" type="email" autoComplete="email" required className="h-9" />}
      </Field>
      <SubmitButton pending={pending} size="lg" className="h-10" pendingLabel="Enviando…">
        Enviar link de recuperação
      </SubmitButton>
    </form>
  );
}
