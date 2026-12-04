"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Field } from "@/components/forms/field";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { useFormAction } from "@/components/forms/use-form-action";
import { deleteAccount, updateProfile } from "@/modules/account/actions";

export function ProfileForm({ name }: { name: string }) {
  const { onSubmit, pending, fieldErrors: fe, errorState } = useFormAction(updateProfile);
  return (
    <form onSubmit={onSubmit} className="grid max-w-md gap-3" noValidate>
      <FormAlert state={errorState} />
      <Field label="Seu nome" error={fe?.fullName}>
        {(p) => <Input {...p} name="fullName" defaultValue={name} autoComplete="name" />}
      </Field>
      <div>
        <SubmitButton pending={pending} pendingLabel="Salvando…">Salvar perfil</SubmitButton>
      </div>
    </form>
  );
}

export function DeleteAccount() {
  const [confirm, setConfirm] = useState("");
  const { onSubmit, pending, errorState } = useFormAction(deleteAccount);
  return (
    <section className="grid gap-3 rounded-xl border border-destructive/30 p-5">
      <h2 className="text-lg font-semibold">Excluir conta</h2>
      <p className="text-sm text-muted-foreground">
        Apaga definitivamente a empresa, clientes, catálogo, orçamentos, links públicos e seu usuário. Não é possível desfazer.
        Recomendamos exportar seus dados antes.
      </p>
      <AlertDialog>
        <AlertDialogTrigger render={<Button variant="destructive" className="w-fit" />}>Excluir minha conta</AlertDialogTrigger>
        <AlertDialogContent>
          <form onSubmit={onSubmit} className="grid gap-4">
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir conta definitivamente?</AlertDialogTitle>
              <AlertDialogDescription>
                Todos os dados serão apagados e os links enviados aos clientes deixarão de funcionar. Digite EXCLUIR para confirmar.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <FormAlert state={errorState} />
            <Input name="confirm" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-label="Digite EXCLUIR" autoComplete="off" />
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <SubmitButton variant="destructive" pending={pending} disabled={confirm !== "EXCLUIR"} pendingLabel="Excluindo…">
                Excluir tudo
              </SubmitButton>
            </AlertDialogFooter>
          </form>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
