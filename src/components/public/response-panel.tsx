"use client";

import { useState } from "react";
import { CheckIcon, MessageSquareIcon, XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Field } from "@/components/forms/field";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { useFormAction } from "@/components/forms/use-form-action";
import { respondToQuote } from "@/modules/public-links/actions";
import { formatBRL } from "@/lib/money";

type Action = "approved" | "changes_requested" | "rejected";

const COPY: Record<Action, { title: string; submit: string; messageLabel: string; messageRequired: boolean }> = {
  approved: { title: "Aprovar orçamento", submit: "Confirmar aprovação", messageLabel: "Mensagem para a empresa", messageRequired: false },
  changes_requested: { title: "Pedir alteração", submit: "Enviar pedido de alteração", messageLabel: "O que você gostaria de alterar?", messageRequired: true },
  rejected: { title: "Recusar orçamento", submit: "Confirmar recusa", messageLabel: "Quer contar o motivo?", messageRequired: false },
};

export function ResponsePanel({
  token,
  version,
  total,
  brandColor,
  canRequestChanges = true,
}: {
  token: string;
  version: number;
  total: number;
  brandColor: string | null;
  canRequestChanges?: boolean;
}) {
  const [action, setAction] = useState<Action | null>(null);
  const { onSubmit, pending, fieldErrors: fe, errorState } = useFormAction(respondToQuote);
  const brandStyle = brandColor ? { backgroundColor: brandColor, color: "#fff" } : undefined;

  if (!action) {
    return (
      <div className="grid gap-2">
        <Button size="lg" className="h-11 text-base" style={brandStyle} onClick={() => setAction("approved")}>
          <CheckIcon /> Aprovar orçamento
        </Button>
        <div className={canRequestChanges ? "grid grid-cols-2 gap-2" : "grid gap-2"}>
          {canRequestChanges && (
            <Button variant="outline" onClick={() => setAction("changes_requested")}>
              <MessageSquareIcon /> Pedir alteração
            </Button>
          )}
          <Button variant="outline" onClick={() => setAction("rejected")}>
            <XIcon /> Recusar
          </Button>
        </div>
      </div>
    );
  }

  const c = COPY[action];
  return (
    <form onSubmit={onSubmit} className="grid gap-3" noValidate>
      <input type="hidden" name="token" value={token} />
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="version" value={version} />
      <p className="font-medium">{c.title}</p>
      {action === "approved" && (
        <p className="text-sm text-muted-foreground">
          Você está aprovando o valor de <strong className="text-foreground">{formatBRL(total)}</strong> e as condições descritas neste orçamento.
        </p>
      )}
      <FormAlert state={errorState} />
      <Field label="Seu nome" error={fe?.name}>
        {(p) => <Input {...p} name="name" autoComplete="name" required className="h-9" autoFocus />}
      </Field>
      <Field label={c.messageLabel} optional={!c.messageRequired} error={fe?.message}>
        {(p) => <Textarea {...p} name="message" rows={3} required={c.messageRequired} />}
      </Field>
      <div className="flex flex-wrap gap-2">
        <SubmitButton pending={pending} pendingLabel="Enviando…" style={action === "approved" ? brandStyle : undefined} variant={action === "rejected" ? "destructive" : "default"}>
          {c.submit}
        </SubmitButton>
        <Button type="button" variant="ghost" onClick={() => setAction(null)} disabled={pending}>
          Voltar
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">Registramos sua resposta com data e hora para a empresa.</p>
    </form>
  );
}
