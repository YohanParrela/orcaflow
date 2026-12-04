"use client";

import { useState } from "react";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { ClientForm, type ClientValues } from "./client-form";

export function ClientSheet({ trigger, values, openParam }: { trigger: React.ReactElement; values?: ClientValues; openParam?: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(openParam ? params.get(openParam) === "1" : false);

  function onOpenChange(o: boolean) {
    setOpen(o);
    if (!o && openParam && params.get(openParam)) router.replace(pathname, { scroll: false });
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetTrigger render={trigger} />
      <SheetContent className="w-full overflow-y-auto data-[side=right]:sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{values?.id ? "Editar cliente" : "Novo cliente"}</SheetTitle>
          <SheetDescription>Só o nome é obrigatório. Os demais dados aparecem no orçamento.</SheetDescription>
        </SheetHeader>
        <div className="px-4 pb-6">
          <ClientForm values={values} onSaved={() => onOpenChange(false)} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
