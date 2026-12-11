"use client";

import { useState, useTransition } from "react";
import { ExternalLinkIcon, Loader2Icon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/forms/field";
import { toast } from "sonner";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { useFormAction } from "@/components/forms/use-form-action";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { cancelSubscription, changePlan, startSubscription } from "@/modules/billing/actions";

type Defaults = { name: string; document: string; email: string };

export function SubscribeDialog({ planId, planName, price, defaults }: { planId: string; planName: string; price: string; defaults: Defaults }) {
  const [open, setOpen] = useState(false);
  const [invoiceUrl, setInvoiceUrl] = useState<string | null | undefined>(undefined);
  const { onSubmit, pending, fieldErrors: fe, errorState } = useFormAction(startSubscription, {
    toastSuccess: false,
    onSuccess: (r) => setInvoiceUrl(r.ok ? (r.data?.invoiceUrl ?? null) : null),
  });
  const done = invoiceUrl !== undefined;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button className="mt-5" />}>Assinar {planName}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{done ? "Assinatura criada" : `Assinar o plano ${planName}`}</DialogTitle>
          <DialogDescription>
            {done
              ? "Pague a primeira fatura para ativar o plano. Pode ser por Pix, boleto ou cartão, na página segura do Asaas."
              : `${price}, com renovação automática. Você recebe uma fatura por mês e pode cancelar quando quiser.`}
          </DialogDescription>
        </DialogHeader>

        {done ? (
          <div className="grid gap-3">
            {invoiceUrl ? (
              <Button render={<a href={invoiceUrl} target="_blank" rel="noopener noreferrer" />} nativeButton={false}>
                Abrir fatura para pagamento <ExternalLinkIcon />
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">
                A fatura ainda está sendo gerada pelo Asaas. Em instantes ela aparece nesta página e no e-mail de cobrança.
              </p>
            )}
            <p className="text-xs text-muted-foreground">O plano é ativado automaticamente assim que o pagamento for confirmado.</p>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="grid gap-3" noValidate>
            <FormAlert state={errorState} />
            <input type="hidden" name="planId" value={planId} />
            <Field label="Nome ou razão social" error={fe?.name}>
              {(p) => <Input {...p} name="name" defaultValue={defaults.name} autoComplete="organization" />}
            </Field>
            <Field label="CPF ou CNPJ" error={fe?.document} hint="Exigido pelo Asaas para emitir a cobrança.">
              {(p) => <Input {...p} name="document" defaultValue={defaults.document} inputMode="numeric" />}
            </Field>
            <Field label="E-mail para as faturas" error={fe?.email}>
              {(p) => <Input {...p} name="email" type="email" defaultValue={defaults.email} autoComplete="email" />}
            </Field>
            <SubmitButton pending={pending} pendingLabel="Criando assinatura…" className="mt-1">
              Continuar para o pagamento
            </SubmitButton>
            <p className="text-xs text-muted-foreground">
              Os pagamentos são processados pelo Asaas. O OrçaFlow não recebe nem guarda dados de cartão.
            </p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Upgrade com assinatura ativa: gera a cobrança da diferença proporcional e mostra o link para pagar.
 * O plano novo só é liberado quando o Asaas confirma o pagamento.
 */
export function UpgradeDialog({ planId, planName, price, amount, until }: { planId: string; planName: string; price: string; amount: string; until: string | null }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [invoiceUrl, setInvoiceUrl] = useState<string | null | undefined>(undefined);
  const done = invoiceUrl !== undefined;

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" className="mt-5" />}>Mudar para {planName}</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{done ? "Cobrança da diferença gerada" : `Mudar para o plano ${planName}?`}</DialogTitle>
          <DialogDescription>
            {done
              ? `Pague por Pix, boleto ou cartão, na página segura do Asaas. O plano ${planName} é liberado assim que o pagamento for confirmado.`
              : `Você paga agora ${amount}, a diferença proporcional${until ? ` até ${until}` : ""}. Depois, a mensalidade passa a ser ${price}. O plano ${planName} é liberado quando o pagamento for confirmado.`}
          </DialogDescription>
        </DialogHeader>
        {done ? (
          invoiceUrl ? (
            <Button render={<a href={invoiceUrl} target="_blank" rel="noopener noreferrer" />} nativeButton={false}>
              Abrir fatura para pagamento <ExternalLinkIcon />
            </Button>
          ) : (
            <p className="text-sm text-muted-foreground">A fatura ainda está sendo gerada pelo Asaas. Em instantes ela aparece nesta página.</p>
          )
        ) : (
          <Button
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await changePlan(planId);
                if (r.ok) setInvoiceUrl(r.data?.invoiceUrl ?? null);
                else toast.error(r.error);
              })
            }
          >
            {pending && <Loader2Icon className="animate-spin" />}
            Gerar cobrança de {amount}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function ChangePlanButton({ planId, planName, price }: { planId: string; planName: string; price: string }) {
  return (
    <ConfirmAction
      trigger={<Button variant="outline" className="mt-5">Mudar para {planName}</Button>}
      title={`Mudar para o plano ${planName}?`}
      description={`A mensalidade passa a ser ${price}, inclusive na fatura em aberto. Os limites do novo plano valem na hora.`}
      confirmLabel={`Mudar para ${planName}`}
      destructive={false}
      action={() => changePlan(planId)}
    />
  );
}

export function CancelSubscriptionButton({ until }: { until: string | null }) {
  return (
    <ConfirmAction
      trigger={<Button variant="ghost" className="text-destructive hover:text-destructive">Cancelar assinatura</Button>}
      title="Cancelar a assinatura?"
      description={
        until
          ? `Não haverá novas cobranças. Seu plano continua até ${until}; depois a empresa volta ao plano Gratuito. Nenhum dado é apagado.`
          : "A fatura em aberto será cancelada e não haverá novas cobranças. O plano atual da empresa continua como está. Nenhum dado é apagado."
      }
      confirmLabel="Sim, cancelar assinatura"
      cancelLabel="Manter assinatura"
      action={cancelSubscription}
    />
  );
}
