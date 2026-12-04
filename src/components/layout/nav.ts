import { BoxesIcon, FileTextIcon, LayoutDashboardIcon, SettingsIcon, UsersIcon } from "lucide-react";

export const MAIN_NAV = [
  { href: "/app", label: "Painel", icon: LayoutDashboardIcon, exact: true },
  { href: "/app/orcamentos", label: "Orçamentos", icon: FileTextIcon },
  { href: "/app/clientes", label: "Clientes", icon: UsersIcon },
  { href: "/app/catalogo", label: "Catálogo", icon: BoxesIcon },
] as const;

export const SECONDARY_NAV = [{ href: "/app/configuracoes", label: "Configurações", icon: SettingsIcon }] as const;
