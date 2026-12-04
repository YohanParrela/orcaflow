"use client";

import { Input } from "@/components/ui/input";
import { Field } from "@/components/forms/field";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { useFormAction } from "@/components/forms/use-form-action";
import { formatDocument, formatPhone } from "@/lib/format";
import type { ActionResult } from "@/lib/errors";
import type { Address } from "@/modules/orgs/schemas";

export type CompanyValues = {
  name?: string | null;
  trade_name?: string | null;
  document?: string | null;
  email?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  website?: string | null;
  address?: Address | null;
};

type Props = {
  action: (prev: ActionResult | null, fd: FormData) => Promise<ActionResult>;
  values?: CompanyValues;
  submitLabel: string;
  onSuccess?: () => void;
  readOnly?: boolean;
};

export function CompanyForm({ action, values, submitLabel, onSuccess, readOnly }: Props) {
  const { onSubmit, pending, fieldErrors: fe, errorState } = useFormAction(action, { onSuccess });
  const a = values?.address ?? {};
  const addrErr = (k: string) => fe?.[`address.${k}`] ?? undefined;

  return (
    <form onSubmit={onSubmit} className="grid gap-6" noValidate>
      <FormAlert state={errorState} />
      <fieldset disabled={readOnly} className="grid gap-4 sm:grid-cols-2">
        <Field label="Razão social ou nome" error={fe?.name} className="sm:col-span-2">
          {(p) => <Input {...p} name="name" defaultValue={values?.name ?? ""} required autoComplete="organization" />}
        </Field>
        <Field label="Nome comercial" optional error={fe?.trade_name} hint="Como seus clientes conhecem a empresa.">
          {(p) => <Input {...p} name="trade_name" defaultValue={values?.trade_name ?? ""} />}
        </Field>
        <Field label="CNPJ ou CPF" optional error={fe?.document}>
          {(p) => <Input {...p} name="document" inputMode="numeric" defaultValue={formatDocument(values?.document)} />}
        </Field>
        <Field label="E-mail comercial" optional error={fe?.email}>
          {(p) => <Input {...p} name="email" type="email" defaultValue={values?.email ?? ""} />}
        </Field>
        <Field label="Telefone" optional error={fe?.phone}>
          {(p) => <Input {...p} name="phone" type="tel" inputMode="tel" defaultValue={formatPhone(values?.phone)} placeholder="(11) 3333-4444" />}
        </Field>
        <Field label="WhatsApp" optional error={fe?.whatsapp}>
          {(p) => <Input {...p} name="whatsapp" type="tel" inputMode="tel" defaultValue={formatPhone(values?.whatsapp)} placeholder="(11) 98888-7777" />}
        </Field>
        <Field label="Site ou Instagram" optional error={fe?.website}>
          {(p) => <Input {...p} name="website" defaultValue={values?.website ?? ""} placeholder="@suaempresa" />}
        </Field>
      </fieldset>

      <fieldset disabled={readOnly} className="grid gap-4 sm:grid-cols-6">
        <legend className="mb-3 text-sm font-medium">Endereço <span className="font-normal text-muted-foreground">(opcional)</span></legend>
        <Field label="CEP" error={addrErr("cep")} className="sm:col-span-2">
          {(p) => <Input {...p} name="address.cep" inputMode="numeric" defaultValue={a.cep ?? ""} />}
        </Field>
        <Field label="Rua" error={addrErr("street")} className="sm:col-span-4">
          {(p) => <Input {...p} name="address.street" defaultValue={a.street ?? ""} />}
        </Field>
        <Field label="Número" error={addrErr("number")} className="sm:col-span-2">
          {(p) => <Input {...p} name="address.number" defaultValue={a.number ?? ""} />}
        </Field>
        <Field label="Complemento" error={addrErr("complement")} className="sm:col-span-4">
          {(p) => <Input {...p} name="address.complement" defaultValue={a.complement ?? ""} />}
        </Field>
        <Field label="Bairro" error={addrErr("district")} className="sm:col-span-2">
          {(p) => <Input {...p} name="address.district" defaultValue={a.district ?? ""} />}
        </Field>
        <Field label="Cidade" error={addrErr("city")} className="sm:col-span-3">
          {(p) => <Input {...p} name="address.city" defaultValue={a.city ?? ""} />}
        </Field>
        <Field label="UF" error={addrErr("state")} className="sm:col-span-1">
          {(p) => <Input {...p} name="address.state" maxLength={2} className="uppercase" defaultValue={a.state ?? ""} />}
        </Field>
      </fieldset>
      {!readOnly && (
        <div>
          <SubmitButton pending={pending} pendingLabel="Salvando…">{submitLabel}</SubmitButton>
        </div>
      )}
    </form>
  );
}
