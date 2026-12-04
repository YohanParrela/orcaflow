"use client";

import { ConfirmAction } from "@/components/shared/confirm-action";
import { deleteCatalogItem } from "@/modules/catalog/actions";

export function DeleteCatalogButton({ id, name, children }: { id: string; name: string; children: React.ReactElement }) {
  return (
    <ConfirmAction
      trigger={children}
      title={`Excluir “${name}”?`}
      description="O item sai do catálogo. Orçamentos que já usam este item não são alterados."
      confirmLabel="Excluir item"
      action={() => deleteCatalogItem(id)}
    />
  );
}
