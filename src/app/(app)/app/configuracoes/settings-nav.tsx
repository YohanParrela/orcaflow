"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const TABS = [
  { href: "/app/configuracoes", label: "Empresa" },
  { href: "/app/configuracoes/marca", label: "Identidade visual" },
  { href: "/app/configuracoes/padroes", label: "Padrões comerciais" },
  { href: "/app/configuracoes/equipe", label: "Equipe" },
  { href: "/app/configuracoes/plano", label: "Plano e uso" },
  { href: "/app/configuracoes/conta", label: "Minha conta" },
];

export function SettingsNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Configurações" className="-mx-1 mb-8 flex gap-1 overflow-x-auto border-b">
      {TABS.map((t) => {
        const active = pathname === t.href;
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 border-transparent px-3 py-2 text-sm whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground",
              active && "border-foreground font-medium text-foreground",
            )}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
