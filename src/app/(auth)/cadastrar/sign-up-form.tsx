"use client";

import Link from "next/link";
import { MailCheckIcon } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/forms/field";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { useFormAction } from "@/components/forms/use-form-action";
import { signUp } from "@/modules/auth/actions";

export function SignUpForm({ next, email }: { next?: string; email?: string }) {
  const { state, onSubmit, pending, fieldErrors: fe } = useFormAction(signUp, { toastSuccess: false });

  if (state?.ok) {
    return (
      <div className="grid gap-3 rounded-xl border p-6">
        <MailCheckIcon className="size-6 text-brand-ink" />
        <p className="font-medium">Confira seu e-mail</p>
        <p className="text-sm text-muted-foreground">{state.message} {next?.startsWith("/convite/") ? "Clique no link para ativar a conta e entrar na equipe." : "Clique no link para ativar a conta e configurar sua empresa."}</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <FormAlert state={state} />
      {next && <input type="hidden" name="next" value={next} />}
      <Field label="Seu nome" error={fe?.fullName}>
        {(p) => <Input {...p} name="fullName" autoComplete="name" required className="h-9" />}
      </Field>
      <Field label="E-mail" error={fe?.email}>
        {(p) => <Input {...p} name="email" type="email" autoComplete="email" required defaultValue={email} className="h-9" />}
      </Field>
      <Field label="Senha" error={fe?.password} hint="Mínimo de 8 caracteres.">
        {(p) => <Input {...p} name="password" type="password" autoComplete="new-password" required minLength={8} className="h-9" />}
      </Field>
      <label className="flex items-start gap-2.5 text-xs text-muted-foreground">
        <input type="checkbox" name="acceptTerms" className="mt-0.5 size-4 accent-[var(--primary)]" required />
        <span>
          Li e aceito os{" "}
          <Link href="/termos" target="_blank" className="text-foreground underline underline-offset-2">termos de uso</Link> e a{" "}
          <Link href="/privacidade" target="_blank" className="text-foreground underline underline-offset-2">política de privacidade</Link>.
        </span>
      </label>
      {fe?.acceptTerms && <p className="-mt-2 text-xs text-destructive">{fe.acceptTerms[0]}</p>}
      <SubmitButton pending={pending} size="lg" className="h-10" pendingLabel="Criando conta…">
        Criar conta grátis
      </SubmitButton>
    </form>
  );
}
