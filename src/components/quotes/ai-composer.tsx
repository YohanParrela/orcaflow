"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Loader2Icon, SparklesIcon, WandSparklesIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { QuoteEditor } from "./editor/quote-editor";
import { blankItem, type EditorState } from "./editor/types";
import { generateQuoteDraft, type DraftResponse } from "@/modules/ai/actions";
import { todayISO } from "@/lib/format";

const EXAMPLES = [
  "Portão de correr de 4 metros, material 1200 reais, mão de obra 800 reais, instalação inclusa e prazo de 15 dias.",
  "Box de vidro temperado 8mm para banheiro de 1,20 x 1,90, vidro 950, instalação 250. Pagamento 50% na aprovação.",
  "Pintura de 3 quartos e sala, 120 m², R$ 28 o metro, material por conta do cliente, prazo 10 dias úteis.",
];

function draftToState(base: EditorState, d: DraftResponse): { state: EditorState; missing: string[] } {
  const missing = d.missing.filter((m) => {
    if (m === "prazo de execução") return !base.execution_time;
    if (m === "forma de pagamento") return !base.payment_terms;
    return true;
  });
  return {
    state: {
      ...base,
      client: d.client ?? base.client,
      title: d.title || base.title,
      description: d.description,
      execution_time: d.execution_time || base.execution_time,
      payment_terms: d.payment_terms || base.payment_terms,
      warranty: d.warranty || base.warranty,
      notes: [d.notes, base.notes].filter(Boolean).join("\n"),
      valid_until: d.validity_days ? todayISO(d.validity_days) : base.valid_until,
      discount: d.discount ?? base.discount,
      items: d.items.length ? d.items.map((i) => blankItem({ ...i, pendingPrice: !i.unit_price })) : [blankItem()],
      ai_generated: true,
    },
    missing: d.clientName && !d.client ? [...missing, `cliente (“${d.clientName}” não encontrado no cadastro)`] : missing,
  };
}

export function AiComposer({ base, available, unavailableReason }: { base: EditorState; available: boolean; unavailableReason?: string }) {
  const [text, setText] = useState("");
  const [draft, setDraft] = useState<{ key: number; state: EditorState; missing: string[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const generate = () => {
    setError(null);
    start(async () => {
      const r = await generateQuoteDraft(text);
      if (!r.ok) {
        setError(r.error);
        toast.error(r.error);
        return;
      }
      const { state, missing } = draftToState(base, r.data!);
      setDraft({ key: Date.now(), state, missing });
      toast.success("Rascunho gerado. Revise os itens e os valores antes de salvar.");
    });
  };

  if (!available) {
    return (
      <div className="rounded-xl border border-dashed p-8 text-center">
        <SparklesIcon className="mx-auto size-6 text-brand-ink" />
        <p className="mt-3 font-medium">Geração com IA indisponível</p>
        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">{unavailableReason}</p>
        <div className="mt-5 flex justify-center gap-2">
          <Button variant="outline" render={<Link href="/app/orcamentos/novo" />} nativeButton={false}>
            Montar manualmente
          </Button>
          <Button render={<Link href="/app/configuracoes/plano" />} nativeButton={false}>
            Ver planos
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="grid gap-8">
      <section className="rounded-xl border bg-card p-5">
        <label htmlFor="ai-text" className="flex items-center gap-2 font-medium">
          <WandSparklesIcon className="size-4 text-brand-ink" /> Descreva o serviço do seu jeito
        </label>
        <p className="mt-1 text-sm text-muted-foreground">
          Inclua medidas, materiais, valores e prazos que você já sabe. A IA organiza os itens; o que você não informar fica em branco para completar — nenhum preço é inventado.
        </p>
        <Textarea
          id="ai-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          maxLength={2000}
          className="mt-3"
          placeholder="Ex.: Portão de correr de 4 metros, material 1200 reais, mão de obra 800, prazo de 15 dias."
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && text.trim().length >= 10) generate();
          }}
        />
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            {EXAMPLES.map((ex, i) => (
              <button key={i} type="button" onClick={() => setText(ex)} className="rounded-full border px-2.5 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground">
                Exemplo {i + 1}
              </button>
            ))}
          </div>
          <Button onClick={generate} disabled={pending || text.trim().length < 10}>
            {pending ? <Loader2Icon className="animate-spin" /> : <SparklesIcon />}
            {draft ? "Gerar novamente" : "Gerar rascunho"}
          </Button>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {error}
          </p>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          O texto é processado por um provedor de IA (River AI, modelo DeepSeek) apenas para montar o rascunho. Evite incluir dados pessoais sensíveis do cliente.
        </p>
      </section>

      {pending && !draft && (
        <div className="grid gap-3" aria-busy="true" aria-label="Gerando rascunho">
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-24" />
          <Skeleton className="h-12" />
          <Skeleton className="h-12" />
        </div>
      )}
      {draft && <QuoteEditor key={draft.key} initial={draft.state} missingFields={draft.missing} />}
    </div>
  );
}
