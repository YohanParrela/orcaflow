"use client";

import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/forms/field";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { useFormAction } from "@/components/forms/use-form-action";
import { signIn } from "@/modules/auth/actions";

export function SignInForm({ next, notice }: { next?: string; notice?: string }) {
  const { state, onSubmit, pending, fieldErrors: fe } = useFormAction(signIn, { toastSuccess: false });
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      {notice && !state && <FormAlert state={{ ok: false, error: notice }} />}
      <FormAlert state={state} />
      <Field label="E-mail" error={fe?.email}>
        {(p) => <Input {...p} name="email" type="email" autoComplete="email" required className="h-9" />}
      </Field>
      <Field label="Senha" error={fe?.password}>
        {(p) => <Input {...p} name="password" type="password" autoComplete="current-password" required className="h-9" />}
      </Field>
      <div className="-mt-1 text-right">
        <Link href="/recuperar-senha" className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
          Esqueci minha senha
        </Link>
      </div>
      <SubmitButton pending={pending} size="lg" className="h-10" pendingLabel="Entrando…">
        Entrar
      </SubmitButton>
    </form>
  );
}
