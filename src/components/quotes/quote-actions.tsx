"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { CopyPlusIcon, DownloadIcon, EllipsisIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { StatusDot } from "./status-badge";
import { deleteQuote, duplicateQuote, setQuoteStatus } from "@/modules/quotes/actions";
import { STATUS_LABEL, STATUS_ORDER, canTransition, type QuoteStatus } from "@/modules/quotes/status";

export function QuoteActions({ quoteId, status, canDelete }: { quoteId: string; status: QuoteStatus; canDelete: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const targets = STATUS_ORDER.filter((s) => canTransition(status, s));

  const duplicate = () =>
    start(async () => {
      const r = await duplicateQuote(quoteId);
      if (!r.ok) return void toast.error(r.error);
      toast.success(r.message);
      router.push(`/app/orcamentos/${r.data!.id}/editar`);
    });

  const changeStatus = (s: QuoteStatus) =>
    start(async () => {
      const r = await setQuoteStatus(quoteId, s);
      if (r.ok) toast.success(`Status alterado para “${STATUS_LABEL[s]}”.`);
      else toast.error(r.error);
    });

  return (
    <>
      <Button variant="outline" render={<Link href={`/app/orcamentos/${quoteId}/editar`} />} nativeButton={false}>
        <PencilIcon /> Editar
      </Button>
      <Button variant="outline" render={<a href={`/api/quotes/${quoteId}/pdf`} />} nativeButton={false}>
        <DownloadIcon /> PDF
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="Mais ações" disabled={pending} />}>
          <EllipsisIcon />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-60">
          <DropdownMenuItem onClick={duplicate}>
            <CopyPlusIcon /> Duplicar orçamento
          </DropdownMenuItem>
          {targets.length > 0 && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>Marcar como</DropdownMenuLabel>
                {targets.map((s) => (
                  <DropdownMenuItem key={s} onClick={() => changeStatus(s)}>
                    <StatusDot status={s} /> {STATUS_LABEL[s]}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuGroup>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      {canDelete && (
        <ConfirmAction
          trigger={
            <Button variant="ghost" size="icon" aria-label="Excluir orçamento">
              <Trash2Icon />
            </Button>
          }
          title="Excluir este orçamento?"
          description="O orçamento, o histórico e o link público serão apagados definitivamente. Para manter o registro, prefira marcá-lo como recusado."
          confirmLabel="Excluir orçamento"
          action={() => deleteQuote(quoteId)}
          onDone={() => router.push("/app/orcamentos")}
        />
      )}
    </>
  );
}
