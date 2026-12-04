"use client";

import { useState } from "react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/forms/field";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { useFormAction } from "@/components/forms/use-form-action";
import { saveCatalogItem } from "@/modules/catalog/actions";
import { UNITS } from "@/modules/catalog/schemas";
import { centsToInput } from "@/lib/money";
import { cn } from "@/lib/utils";

export type CatalogValues = {
  id?: string;
  kind?: "product" | "service";
  name?: string;
  description?: string | null;
  unit?: string;
  unit_price_cents?: number | null;
  category?: string | null;
  is_active?: boolean;
};

export function CatalogSheet({ trigger, values, categories }: { trigger: React.ReactElement; values?: CatalogValues; categories: string[] }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<"product" | "service">(values?.kind ?? "service");
  const { onSubmit, pending, fieldErrors: fe, errorState } = useFormAction(saveCatalogItem, { onSuccess: () => setOpen(false) });

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger render={trigger} />
      <SheetContent className="w-full overflow-y-auto data-[side=right]:sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{values?.id ? "Editar item" : "Novo item do catálogo"}</SheetTitle>
          <SheetDescription>Itens do catálogo entram nos orçamentos com um clique e ajudam a IA a reconhecer seus serviços.</SheetDescription>
        </SheetHeader>
        <form onSubmit={onSubmit} className="grid gap-4 px-4 pb-6" noValidate>
          <input type="hidden" name="id" value={values?.id ?? ""} />
          <input type="hidden" name="kind" value={kind} />
          <FormAlert state={errorState} />
          <div role="radiogroup" aria-label="Tipo" className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
            {(["service", "product"] as const).map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={kind === k}
                onClick={() => setKind(k)}
                className={cn("rounded-md py-1.5 text-sm text-muted-foreground transition", kind === k && "bg-background font-medium text-foreground shadow-sm")}
              >
                {k === "service" ? "Serviço" : "Produto"}
              </button>
            ))}
          </div>
          <Field label="Nome" error={fe?.name}>
            {(p) => <Input {...p} name="name" defaultValue={values?.name ?? ""} placeholder={kind === "service" ? "Ex.: Instalação de portão" : "Ex.: Tubo metalon 30×30"} autoFocus />}
          </Field>
          <Field label="Descrição" optional error={fe?.description} hint="Aparece no orçamento abaixo do nome.">
            {(p) => <Textarea {...p} name="description" rows={3} defaultValue={values?.description ?? ""} />}
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Preço unitário (R$)" optional error={fe?.price} hint="Deixe vazio se o preço varia.">
              {(p) => (
                <Input
                  {...p}
                  name="price"
                  inputMode="decimal"
                  placeholder="0,00"
                  defaultValue={values?.unit_price_cents != null ? centsToInput(values.unit_price_cents) : ""}
                />
              )}
            </Field>
            <Field label="Unidade" error={fe?.unit}>
              {(p) => (
                <>
                  <Input {...p} name="unit" list="units" defaultValue={values?.unit ?? (kind === "service" ? "serviço" : "un")} />
                  <datalist id="units">{UNITS.map((u) => <option key={u} value={u} />)}</datalist>
                </>
              )}
            </Field>
          </div>
          <Field label="Categoria" optional error={fe?.category}>
            {(p) => (
              <>
                <Input {...p} name="category" list="categories" defaultValue={values?.category ?? ""} placeholder="Ex.: Portões" />
                <datalist id="categories">{categories.map((c) => <option key={c} value={c} />)}</datalist>
              </>
            )}
          </Field>
          {values?.id && (
            <label className="flex items-center gap-2 text-sm">
              <input type="hidden" name="is_active" value="off" />
              <input type="checkbox" name="is_active" value="on" defaultChecked={values.is_active ?? true} className="size-4 accent-[var(--primary)]" />
              Ativo (disponível nos orçamentos e na IA)
            </label>
          )}
          <div>
            <SubmitButton pending={pending} pendingLabel="Salvando…">
              {values?.id ? "Salvar alterações" : "Adicionar ao catálogo"}
            </SubmitButton>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
