"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangleIcon, ArrowDownIcon, ArrowUpIcon, Loader2Icon, PlusIcon, SparklesIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { formatBRL, parseMoneyToCents, parsePercentToBps, parseQuantityToMilli } from "@/lib/money";
import { centsToInput } from "@/lib/money";
import { calculateQuote, type Adjustment } from "@/modules/quotes/calc";
import { saveQuote } from "@/modules/quotes/actions";
import { ClientPicker } from "./client-picker";
import { CatalogPicker } from "./catalog-picker";
import { blankItem, type EditorAdjustment, type EditorItem, type EditorState } from "./types";

type ItemErrors = Record<string, { quantity?: string; unit_price?: string }>;

type Props = {
  initial: EditorState;
  quoteId?: string;
  /** aviso exibido quando editar cria nova versão */
  revisionNotice?: string | null;
  /** campos sinalizados como ausentes pela IA */
  missingFields?: string[];
};

function toAdjustment(a: EditorAdjustment): Adjustment | null {
  if (!a.value.trim()) return null;
  const v = a.type === "percent" ? parsePercentToBps(a.value.replace("%", "")) : parseMoneyToCents(a.value);
  return v === null ? null : { type: a.type, value: v };
}

export function QuoteEditor({ initial, quoteId, revisionNotice, missingFields = [] }: Props) {
  const router = useRouter();
  const [state, setState] = useState<EditorState>(initial);
  const [dirty, setDirty] = useState(false);
  const [itemErrors, setItemErrors] = useState<ItemErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, startSave] = useTransition();

  useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty]);

  const set = <K extends keyof EditorState>(key: K, value: EditorState[K]) => {
    setState((s) => ({ ...s, [key]: value }));
    setDirty(true);
  };
  const updateItem = (key: string, patch: Partial<EditorItem>) => {
    setState((s) => ({ ...s, items: s.items.map((i) => (i.key === key ? { ...i, ...patch, ...(patch.unit_price !== undefined ? { pendingPrice: false } : {}) } : i)) }));
    setItemErrors((e) => ({ ...e, [key]: {} }));
    setDirty(true);
  };
  const moveItem = (index: number, dir: -1 | 1) => {
    setState((s) => {
      const items = [...s.items];
      const target = index + dir;
      if (target < 0 || target >= items.length) return s;
      [items[index], items[target]] = [items[target]!, items[index]!];
      return { ...s, items };
    });
    setDirty(true);
  };

  // Totais exibidos em tempo real. O servidor recalcula tudo ao salvar.
  const totals = useMemo(() => {
    const rows = state.items.map((i) => ({
      quantityMilli: parseQuantityToMilli(i.quantity) ?? 0,
      unitPriceCents: parseMoneyToCents(i.unit_price) ?? 0,
    }));
    try {
      return calculateQuote({ items: rows, discount: toAdjustment(state.discount), surcharge: toAdjustment(state.surcharge) });
    } catch {
      return null;
    }
  }, [state.items, state.discount, state.surcharge]);

  const pendingCount = state.items.filter((i) => i.unit_price.trim() === "").length;

  function save() {
    setFormError(null);
    startSave(async () => {
      const result = await saveQuote({
        id: quoteId ?? null,
        client_id: state.client?.id ?? null,
        title: state.title,
        description: state.description,
        issue_date: state.issue_date || null,
        valid_until: state.valid_until || null,
        execution_time: state.execution_time,
        payment_terms: state.payment_terms,
        commercial_terms: state.commercial_terms,
        warranty: state.warranty,
        notes: state.notes,
        discount: state.discount.value.trim() ? state.discount : null,
        surcharge: state.surcharge.value.trim() ? state.surcharge : null,
        items: state.items.map(({ catalog_item_id, kind, description, unit, quantity, unit_price }) => ({
          catalog_item_id,
          kind,
          description,
          unit,
          quantity,
          unit_price,
        })),
        ai_generated: state.ai_generated,
      });
      if (!result.ok) {
        setFormError(result.error);
        if ("itemErrors" in result && result.itemErrors) {
          const errs: ItemErrors = {};
          for (const e of result.itemErrors) {
            const key = state.items[e.index]?.key;
            if (key) errs[key] = { ...errs[key], [e.field]: e.message };
          }
          setItemErrors(errs);
        }
        toast.error(result.error);
        return;
      }
      setDirty(false);
      toast.success(result.message);
      router.push(`/app/orcamentos/${result.data!.id}`);
      router.refresh();
    });
  }

  return (
    <div className="@container/editor">
    <div className="grid gap-6 @4xl/editor:grid-cols-[minmax(0,1fr)_16rem]">
      <div className="@container grid min-w-0 gap-8">
        {revisionNotice && (
          <div role="status" className="flex gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm">
            <AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
            {revisionNotice}
          </div>
        )}
        {state.ai_generated && missingFields.length > 0 && (
          <div role="status" className="grid gap-1 rounded-lg border border-brand/50 bg-accent p-3 text-sm text-accent-foreground">
            <p className="flex items-center gap-2 font-medium">
              <SparklesIcon className="size-4" /> Rascunho gerado pela IA. Revise antes de salvar.
            </p>
            <p>Não foram informados: {missingFields.join(", ")}. Esses campos ficaram em branco para você completar.</p>
          </div>
        )}

        <Section title="Cliente e identificação">
          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label className="text-[0.8rem]">Cliente</Label>
              <ClientPicker value={state.client} onChange={(c) => set("client", c)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="q-title" className="text-[0.8rem]">Título</Label>
              <Input id="q-title" value={state.title} onChange={(e) => set("title", e.target.value)} placeholder="Ex.: Portão de correr para garagem" className="h-9" maxLength={200} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="q-desc" className="text-[0.8rem]">
                Descrição <span className="font-normal text-muted-foreground">(opcional)</span>
              </Label>
              <Textarea id="q-desc" value={state.description} onChange={(e) => set("description", e.target.value)} rows={3} placeholder="Escopo do serviço, medidas, materiais…" />
            </div>
          </div>
        </Section>

        <Section
          title="Itens"
          action={
            <div className="flex gap-2">
              <CatalogPicker
                onPick={(c) =>
                  set("items", [
                    ...state.items.filter((i) => i.description || i.unit_price),
                    blankItem({
                      catalog_item_id: c.id,
                      kind: c.kind,
                      description: c.description ? `${c.name} — ${c.description}` : c.name,
                      unit: c.unit,
                      unit_price: c.unit_price_cents != null ? centsToInput(c.unit_price_cents) : "",
                    }),
                  ])
                }
              />
              <Button variant="outline" size="sm" onClick={() => set("items", [...state.items, blankItem()])}>
                <PlusIcon /> Item
              </Button>
            </div>
          }
        >
          <div className="hidden grid-cols-[minmax(0,1fr)_4.5rem_4.5rem_7rem_6.5rem_4.5rem] gap-2 px-1 pb-2 text-xs text-muted-foreground @[38rem]:grid">
            <span>Descrição</span>
            <span>Qtd.</span>
            <span>Unid.</span>
            <span>Preço unit. (R$)</span>
            <span className="text-right">Total</span>
            <span />
          </div>
          <ol className="grid gap-3 @[38rem]:gap-2">
            {state.items.map((item, index) => {
              const err = itemErrors[item.key] ?? {};
              const pending = item.unit_price.trim() === "";
              return (
                <li key={item.key} className="grid grid-cols-2 gap-2 rounded-lg border p-3 @[38rem]:grid-cols-[minmax(0,1fr)_4.5rem_4.5rem_7rem_6.5rem_4.5rem] @[38rem]:items-start @[38rem]:border-0 @[38rem]:p-0">
                  <Textarea
                    aria-label={`Descrição do item ${index + 1}`}
                    value={item.description}
                    onChange={(e) => updateItem(item.key, { description: e.target.value })}
                    rows={1}
                    className="col-span-2 min-h-9 resize-y py-1.5 @[38rem]:col-span-1"
                    placeholder="Descrição do produto ou serviço"
                  />
                  <div>
                    <Input aria-label={`Quantidade do item ${index + 1}`} aria-invalid={err.quantity ? true : undefined} value={item.quantity} onChange={(e) => updateItem(item.key, { quantity: e.target.value })} inputMode="decimal" className="h-9" />
                    {err.quantity && <p className="mt-1 text-xs text-destructive">{err.quantity}</p>}
                  </div>
                  <Input aria-label={`Unidade do item ${index + 1}`} value={item.unit} onChange={(e) => updateItem(item.key, { unit: e.target.value })} className="h-9" maxLength={20} />
                  <div className="col-span-1">
                    <Input
                      aria-label={`Preço unitário do item ${index + 1}`}
                      aria-invalid={err.unit_price ? true : undefined}
                      value={item.unit_price}
                      onChange={(e) => updateItem(item.key, { unit_price: e.target.value })}
                      inputMode="decimal"
                      placeholder={pending ? "Pendente" : "0,00"}
                      className={cn("h-9", pending && "border-dashed border-brand-ink/60 bg-accent/60 placeholder:text-accent-foreground")}
                    />
                    {err.unit_price && <p className="mt-1 text-xs text-destructive">{err.unit_price}</p>}
                  </div>
                  <p className="flex h-9 items-center text-sm font-medium @[38rem]:justify-end">
                    {totals && !pending ? formatBRL(totals.itemTotals[index] ?? 0) : <span className="text-muted-foreground">—</span>}
                  </p>
                  <div className="flex h-9 items-center justify-end gap-0.5">
                    <Button variant="ghost" size="icon-xs" onClick={() => moveItem(index, -1)} disabled={index === 0} aria-label={`Mover item ${index + 1} para cima`}>
                      <ArrowUpIcon />
                    </Button>
                    <Button variant="ghost" size="icon-xs" onClick={() => moveItem(index, 1)} disabled={index === state.items.length - 1} aria-label={`Mover item ${index + 1} para baixo`}>
                      <ArrowDownIcon />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => set("items", state.items.filter((i) => i.key !== item.key))}
                      disabled={state.items.length === 1}
                      aria-label={`Remover item ${index + 1}`}
                    >
                      <Trash2Icon />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
        </Section>

        <Section title="Desconto e acréscimo">
          <div className="grid gap-4 @xl:grid-cols-2">
            <AdjustmentInput label="Desconto" value={state.discount} onChange={(v) => set("discount", v)} />
            <AdjustmentInput label="Acréscimo" value={state.surcharge} onChange={(v) => set("surcharge", v)} hint="Ex.: frete, taxa de cartão." />
          </div>
        </Section>

        <Section title="Condições">
          <div className="grid gap-4 @xl:grid-cols-2">
            <TextField id="q-issue" label="Data de emissão" type="date" value={state.issue_date} onChange={(v) => set("issue_date", v)} />
            <TextField id="q-valid" label="Válido até" type="date" value={state.valid_until} onChange={(v) => set("valid_until", v)} missing={missingFields.includes("validade")} />
            <TextField id="q-exec" label="Prazo de execução" value={state.execution_time} onChange={(v) => set("execution_time", v)} placeholder="Ex.: 15 dias após a aprovação" missing={missingFields.includes("prazo de execução")} className="@xl:col-span-2" />
            <AreaField id="q-pay" label="Formas de pagamento" value={state.payment_terms} onChange={(v) => set("payment_terms", v)} missing={missingFields.includes("forma de pagamento")} />
            <AreaField id="q-warranty" label="Garantia" value={state.warranty} onChange={(v) => set("warranty", v)} />
            <AreaField id="q-terms" label="Condições comerciais" value={state.commercial_terms} onChange={(v) => set("commercial_terms", v)} />
            <AreaField id="q-notes" label="Observações" value={state.notes} onChange={(v) => set("notes", v)} />
          </div>
        </Section>
      </div>

      <aside className="@4xl/editor:sticky @4xl/editor:top-20 @4xl/editor:self-start">
        <div className="grid gap-3 rounded-xl border bg-card p-5">
          <p className="text-sm font-medium">Resumo</p>
          <dl className="grid gap-1.5 text-sm">
            <Row label="Subtotal" value={totals ? formatBRL(totals.subtotalCents) : "—"} />
            {totals && totals.discountCents > 0 && <Row label="Desconto" value={`− ${formatBRL(totals.discountCents)}`} />}
            {totals && totals.surchargeCents > 0 && <Row label="Acréscimo" value={`+ ${formatBRL(totals.surchargeCents)}`} />}
          </dl>
          <div className="flex items-baseline justify-between border-t pt-3">
            <span className="text-sm text-muted-foreground">Total</span>
            <span className="font-heading text-2xl font-semibold">{totals ? formatBRL(totals.totalCents) : "—"}</span>
          </div>
          {pendingCount > 0 && (
            <p className="rounded-md bg-accent px-2.5 py-2 text-xs text-accent-foreground">
              {pendingCount === 1 ? "1 item está" : `${pendingCount} itens estão`} com preço pendente. O total considera apenas os valores preenchidos.
            </p>
          )}
          {formError && (
            <p role="alert" className="text-xs text-destructive">
              {formError}
            </p>
          )}
          <Button onClick={save} disabled={saving} size="lg" className="h-10">
            {saving && <Loader2Icon className="animate-spin" />}
            {quoteId ? "Salvar alterações" : "Salvar orçamento"}
          </Button>
          <p className="text-xs text-muted-foreground">Salvo como rascunho. Você revisa e compartilha com o cliente na próxima tela.</p>
        </div>
      </aside>
    </div>
    </div>
  );
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="grid gap-4">
      <div className="flex items-center justify-between gap-3 border-b pb-2">
        <h2 className="text-base font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function MissingTag() {
  return <span className="ml-1.5 rounded bg-accent px-1.5 py-px text-[0.7rem] font-medium text-accent-foreground">não informado</span>;
}

function TextField(props: { id: string; label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string; missing?: boolean; className?: string }) {
  return (
    <div className={cn("grid gap-1.5", props.className)}>
      <Label htmlFor={props.id} className="text-[0.8rem]">
        {props.label}
        {props.missing && !props.value && <MissingTag />}
      </Label>
      <Input id={props.id} type={props.type} value={props.value} onChange={(e) => props.onChange(e.target.value)} placeholder={props.placeholder} className="h-9" />
    </div>
  );
}

function AreaField(props: { id: string; label: string; value: string; onChange: (v: string) => void; missing?: boolean }) {
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={props.id} className="text-[0.8rem]">
        {props.label}
        {props.missing && !props.value && <MissingTag />}
      </Label>
      <Textarea id={props.id} value={props.value} onChange={(e) => props.onChange(e.target.value)} rows={2} />
    </div>
  );
}

function AdjustmentInput({ label, value, onChange, hint }: { label: string; value: EditorAdjustment; onChange: (v: EditorAdjustment) => void; hint?: string }) {
  const id = `adj-${label}`;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id} className="text-[0.8rem]">{label}</Label>
      <div className="flex gap-2">
        <div role="radiogroup" aria-label={`Tipo de ${label.toLowerCase()}`} className="flex shrink-0 rounded-lg bg-muted p-0.5">
          {(["percent", "amount"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={value.type === t}
              onClick={() => onChange({ ...value, type: t })}
              className={cn("w-10 rounded-md text-sm text-muted-foreground", value.type === t && "bg-background font-medium text-foreground shadow-sm")}
            >
              {t === "percent" ? "%" : "R$"}
            </button>
          ))}
        </div>
        <Input id={id} value={value.value} onChange={(e) => onChange({ ...value, value: e.target.value })} inputMode="decimal" placeholder={value.type === "percent" ? "0" : "0,00"} className="h-9" />
      </div>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}
