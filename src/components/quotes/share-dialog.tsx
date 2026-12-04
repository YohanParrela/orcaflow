"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckIcon, CopyIcon, LinkIcon, Loader2Icon, MessageCircleIcon, RefreshCwIcon, Share2Icon, UnlinkIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { createShareLink, revokeShareLinks } from "@/modules/quotes/actions";
import { whatsappLink } from "@/lib/format";

type Props = {
  quoteId: string;
  appUrl: string;
  initialToken: string | null;
  hasActiveLink: boolean;
  /** mensagem com o marcador {link} */
  messageTemplate: string;
  clientPhone: string | null;
  disabled?: boolean;
};

export function ShareDialog({ quoteId, appUrl, initialToken, hasActiveLink, messageTemplate, clientPhone, disabled }: Props) {
  const router = useRouter();
  const [token, setToken] = useState(initialToken);
  const [active, setActive] = useState(hasActiveLink);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  const url = token ? `${appUrl}/o/${token}` : null;

  const generate = () =>
    start(async () => {
      const r = await createShareLink(quoteId);
      if (!r.ok) return void toast.error(r.error);
      setToken(r.data!.token);
      setActive(true);
      toast.success(r.message);
      router.refresh();
    });

  const revoke = () =>
    start(async () => {
      const r = await revokeShareLinks(quoteId);
      if (!r.ok) return void toast.error(r.error);
      setToken(null);
      setActive(false);
      toast.success(r.message);
      router.refresh();
    });

  const copy = async () => {
    if (!url) return;
    await navigator.clipboard.writeText(url);
    setCopied(true);
    toast.success("Link copiado.");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog>
      <DialogTrigger
        render={
          <Button disabled={disabled}>
            <Share2Icon /> Compartilhar
          </Button>
        }
      />
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Compartilhar com o cliente</DialogTitle>
          <DialogDescription>
            O cliente abre o orçamento pelo link, sem criar conta, e pode aprovar, recusar ou pedir alterações.
          </DialogDescription>
        </DialogHeader>
        {url ? (
          <div className="grid gap-3">
            <div className="flex gap-2">
              <Input readOnly value={url} aria-label="Link público do orçamento" onFocus={(e) => e.currentTarget.select()} className="h-9 text-xs" />
              <Button variant="outline" size="icon" className="size-9 shrink-0" onClick={copy} aria-label="Copiar link">
                {copied ? <CheckIcon /> : <CopyIcon />}
              </Button>
            </div>
            <Button
              render={<a href={whatsappLink(messageTemplate.replace("{link}", url), clientPhone)} target="_blank" rel="noopener noreferrer" />}
              nativeButton={false}
              className="bg-[#1f9d55] text-white hover:bg-[#1a8a4a]"
            >
              <MessageCircleIcon /> Enviar pelo WhatsApp
            </Button>
            <p className="text-xs text-muted-foreground">
              O WhatsApp abre com a mensagem pronta{clientPhone ? " para o telefone do cliente" : ""}. Você revisa e envia.
            </p>
            <div className="flex flex-wrap gap-2 border-t pt-3">
              <Button variant="ghost" size="sm" onClick={generate} disabled={pending}>
                <RefreshCwIcon /> Gerar novo link
              </Button>
              <Button variant="ghost" size="sm" onClick={revoke} disabled={pending} className="text-destructive">
                <UnlinkIcon /> Desativar link
              </Button>
            </div>
          </div>
        ) : (
          <div className="grid gap-3">
            {active && (
              <p className="rounded-md bg-muted p-3 text-xs text-muted-foreground">
                Existe um link ativo, mas ele não pode ser exibido novamente. Gere um novo link para copiar — o anterior deixará de funcionar.
              </p>
            )}
            <Button onClick={generate} disabled={pending}>
              {pending ? <Loader2Icon className="animate-spin" /> : <LinkIcon />}
              Gerar link do orçamento
            </Button>
            <p className="text-xs text-muted-foreground">Ao gerar o link, o orçamento passa para “Enviado”.</p>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
