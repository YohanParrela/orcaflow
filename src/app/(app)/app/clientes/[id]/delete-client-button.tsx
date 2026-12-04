"use client";

import { useRouter } from "next/navigation";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { deleteClient } from "@/modules/clients/actions";

export function DeleteClientButton({ id, name, children }: { id: string; name: string; children: React.ReactElement }) {
  const router = useRouter();
  return (
    <ConfirmAction
      trigger={children}
      title={`Excluir ${name}?`}
      description="O cadastro será apagado. Orçamentos já emitidos continuam com os dados do cliente registrados neles."
      confirmLabel="Excluir cliente"
      action={() => deleteClient(id)}
      onDone={() => router.push("/app/clientes")}
    />
  );
}
