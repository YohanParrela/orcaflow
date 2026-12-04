"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { CheckIcon, CopyIcon, MessageCircleIcon, UserPlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Field } from "@/components/forms/field";
import { FormAlert } from "@/components/forms/form-alert";
import { SubmitButton } from "@/components/forms/submit-button";
import { useFormAction } from "@/components/forms/use-form-action";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { whatsappLink } from "@/lib/format";
import { changeMemberRole, inviteMember, leaveTeam, removeMember, revokeInvitation, type InviteResult } from "@/modules/team/actions";

const selectClass =
  "h-9 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-60 dark:bg-input/30";

export function InviteDialog({ canInviteAdmin, orgName, presetEmail, triggerLabel = "Convidar pessoa" }: { canInviteAdmin: boolean; orgName: string; presetEmail?: string; triggerLabel?: string }) {
  const [open, setOpen] = useState(false);
  const [result, setResult] = useState<InviteResult | null>(null);
  const [copied, setCopied] = useState(false);
  const { onSubmit, pending, fieldErrors: fe, errorState } = useFormAction(inviteMember, {
    onSuccess: (r) => r.ok && r.data && setResult(r.data),
  });

  const reset = (o: boolean) => {
    setOpen(o);
    if (!o) {
      setResult(null);
      setCopied(false);
    }
  };
  const copy = async () => {
    if (!result) return;
    await navigator.clipboard.writeText(result.link);
    setCopied(true);
    toast.success("Link copiado.");
  };

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogTrigger render={<Button variant={presetEmail ? "ghost" : "default"} size={presetEmail ? "sm" : "default"} />}>
        {!presetEmail && <UserPlusIcon />} {triggerLabel}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{result ? "Convite pronto" : "Convidar para a equipe"}</DialogTitle>
          <DialogDescription>
            {result
              ? result.emailed
                ? `Enviamos o convite para ${result.email}. Se preferir, mande também o link abaixo.`
                : `Envie este link para ${result.email}. Ele vale por 7 dias e só funciona com esse e-mail.`
              : "A pessoa recebe um link para criar a conta (ou entrar) e passa a ver os orçamentos da empresa."}
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="grid gap-3">
            <div className="flex gap-2">
              <Input readOnly value={result.link} aria-label="Link do convite" className="font-mono text-xs" onFocus={(e) => e.currentTarget.select()} />
              <Button variant="outline" onClick={copy} aria-label="Copiar link do convite">
                {copied ? <CheckIcon /> : <CopyIcon />}
              </Button>
            </div>
            <Button
              variant="outline"
              render={
                <a
                  href={whatsappLink(`Oi! Estou te convidando para a equipe de ${orgName} no OrçaFlow. Crie sua conta (ou entre) por este link: ${result.link}`)}
                  target="_blank"
                  rel="noopener noreferrer"
                />
              }
              nativeButton={false}
            >
              <MessageCircleIcon /> Enviar pelo WhatsApp
            </Button>
            <p className="text-xs text-muted-foreground">Por segurança, o link aparece só agora. Se perder, use “Reenviar” para gerar outro.</p>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="grid gap-3" noValidate>
            <FormAlert state={errorState} />
            <Field label="E-mail" error={fe?.email}>
              {(p) => <Input {...p} name="email" type="email" autoComplete="off" defaultValue={presetEmail} required />}
            </Field>
            <Field label="Papel" error={fe?.role}>
              {(p) => (
                <select {...p} name="role" defaultValue="member" className={selectClass}>
                  <option value="member">Membro: cria e acompanha orçamentos, clientes e catálogo</option>
                  {canInviteAdmin && <option value="admin">Administrador: também gerencia empresa e equipe</option>}
                </select>
              )}
            </Field>
            <SubmitButton pending={pending} pendingLabel="Criando convite…" className="mt-1">
              Criar convite
            </SubmitButton>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function RoleSelect({ userId, role, name }: { userId: string; role: "admin" | "member"; name: string }) {
  const [value, setValue] = useState(role);
  const [pending, start] = useTransition();
  return (
    <select
      aria-label={`Papel de ${name}`}
      value={value}
      disabled={pending}
      className={selectClass}
      onChange={(e) => {
        const next = e.target.value as "admin" | "member";
        setValue(next);
        start(async () => {
          const r = await changeMemberRole(userId, next);
          if (r.ok) toast.success(r.message);
          else {
            setValue(role);
            toast.error(r.error);
          }
        });
      }}
    >
      <option value="member">Membro</option>
      <option value="admin">Administrador</option>
    </select>
  );
}

export function RemoveMemberButton({ userId, name }: { userId: string; name: string }) {
  return (
    <ConfirmAction
      trigger={<Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">Remover</Button>}
      title={`Remover ${name} da equipe?`}
      description="A pessoa perde o acesso aos orçamentos, clientes e catálogo da empresa na hora. Os orçamentos que ela criou continuam na empresa."
      confirmLabel="Remover"
      action={() => removeMember(userId)}
    />
  );
}

export function RevokeInviteButton({ id, email }: { id: string; email: string }) {
  return (
    <ConfirmAction
      trigger={<Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">Revogar</Button>}
      title="Revogar convite?"
      description={`O link enviado para ${email} deixa de funcionar.`}
      confirmLabel="Revogar"
      action={() => revokeInvitation(id)}
    />
  );
}

export function LeaveTeamButton({ orgName }: { orgName: string }) {
  return (
    <ConfirmAction
      trigger={<Button variant="outline" className="w-fit text-destructive hover:text-destructive">Sair da empresa</Button>}
      title={`Sair de ${orgName}?`}
      description="Você perde o acesso aos dados desta empresa. Para voltar, precisará de um novo convite."
      confirmLabel="Sair da empresa"
      action={leaveTeam}
    />
  );
}
