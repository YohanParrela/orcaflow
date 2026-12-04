"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { SearchIcon, PlusIcon, SparklesIcon, UserPlusIcon } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { MAIN_NAV, SECONDARY_NAV } from "./nav";

const ACTIONS = [
  { label: "Novo orçamento", href: "/app/orcamentos/novo", icon: PlusIcon },
  { label: "Novo orçamento com IA", href: "/app/orcamentos/novo?modo=ia", icon: SparklesIcon },
  { label: "Novo cliente", href: "/app/clientes?novo=1", icon: UserPlusIcon },
];

export function CommandMenu() {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        className="w-full max-w-64 justify-start gap-2 text-muted-foreground"
      >
        <SearchIcon />
        <span className="flex-1 text-left">Ir para…</span>
        <kbd className="hidden rounded border bg-muted px-1.5 text-[0.65rem] sm:inline">Ctrl K</kbd>
      </Button>
      <CommandDialog open={open} onOpenChange={setOpen} title="Navegação rápida" description="Busque páginas e ações">
        <CommandInput placeholder="Digite uma página ou ação…" />
        <CommandList>
          <CommandEmpty>Nada encontrado.</CommandEmpty>
          <CommandGroup heading="Ações">
            {ACTIONS.map((a) => (
              <CommandItem key={a.href} onSelect={() => go(a.href)}>
                <a.icon />
                {a.label}
              </CommandItem>
            ))}
          </CommandGroup>
          <CommandGroup heading="Páginas">
            {[...MAIN_NAV, ...SECONDARY_NAV].map((n) => (
              <CommandItem key={n.href} onSelect={() => go(n.href)}>
                <n.icon />
                {n.label}
                {n.href === "/app" && <CommandShortcut>Início</CommandShortcut>}
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
