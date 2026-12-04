"use client";

import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/forms/field";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { useFormAction } from "@/components/forms/use-form-action";
import { formatDocument, formatPhone } from "@/lib/format";
import { saveClient, type SavedClient } from "@/modules/clients/actions";
import type { Address } from "@/modules/orgs/schemas";

export type ClientValues = {
  id?: string;
  name?: string;
  company?: string | null;
  email?: string | null;
  phone?: string | null;
  document?: string | null;
  address?: Address | null;
  notes?: string | null;
};

export function ClientForm({ values, onSaved, compact }: { values?: ClientValues; onSaved?: (c: SavedClient) => void; compact?: boolean }) {
  const { onSubmit, pending, fieldErrors: fe, errorState } = useFormAction(saveClient, {
    onSuccess: (r) => r.ok && r.data && onSaved?.(r.data),
  });
  const a = values?.address ?? {};
  return (
    <form onSubmit={onSubmit} className="grid gap-4" noValidate>
      <input type="hidden" name="id" value={values?.id ?? ""} />
      <FormAlert state={errorState} />
      <Field label="Nome" error={fe?.name}>
        {(p) => <Input {...p} name="name" defaultValue={values?.name ?? ""} required autoFocus />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Telefone / WhatsApp" optional error={fe?.phone}>
          {(p) => <Input {...p} name="phone" type="tel" inputMode="tel" defaultValue={formatPhone(values?.phone)} />}
        </Field>
        <Field label="E-mail" optional error={fe?.email}>
          {(p) => <Input {...p} name="email" type="email" defaultValue={values?.email ?? ""} />}
        </Field>
        <Field label="Empresa" optional error={fe?.company}>
          {(p) => <Input {...p} name="company" defaultValue={values?.company ?? ""} />}
        </Field>
        <Field label="CPF ou CNPJ" optional error={fe?.document}>
          {(p) => <Input {...p} name="document" inputMode="numeric" defaultValue={formatDocument(values?.document)} />}
        </Field>
      </div>
      {!compact && (
        <>
          <fieldset className="grid gap-4 sm:grid-cols-6">
            <legend className="mb-2 text-sm font-medium">
              Endereço <span className="font-normal text-muted-foreground">(opcional)</span>
            </legend>
            <Field label="Rua" className="sm:col-span-4">{(p) => <Input {...p} name="address.street" defaultValue={a.street ?? ""} />}</Field>
            <Field label="Número" className="sm:col-span-2">{(p) => <Input {...p} name="address.number" defaultValue={a.number ?? ""} />}</Field>
            <Field label="Bairro" className="sm:col-span-3">{(p) => <Input {...p} name="address.district" defaultValue={a.district ?? ""} />}</Field>
            <Field label="Cidade" className="sm:col-span-2">{(p) => <Input {...p} name="address.city" defaultValue={a.city ?? ""} />}</Field>
            <Field label="UF" className="sm:col-span-1">{(p) => <Input {...p} name="address.state" maxLength={2} className="uppercase" defaultValue={a.state ?? ""} />}</Field>
          </fieldset>
          <Field label="Observações" optional error={fe?.notes}>
            {(p) => <Textarea {...p} name="notes" rows={3} defaultValue={values?.notes ?? ""} />}
          </Field>
        </>
      )}
      <div>
        <SubmitButton pending={pending} pendingLabel="Salvando…">
          {values?.id ? "Salvar alterações" : "Cadastrar cliente"}
        </SubmitButton>
      </div>
    </form>
  );
}
