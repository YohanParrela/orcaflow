"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { LifeBuoyIcon, LogOutIcon, MonitorIcon, MoonIcon, PlusIcon, SunIcon, ChevronsUpDownIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { site } from "@/lib/site";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/brand/logo";
import { MAIN_NAV, SECONDARY_NAV } from "./nav";
import { signOut } from "@/modules/auth/actions";
import { initials } from "@/lib/format";

type Props = {
  orgName: string;
  logo: string | null;
  planName: string;
  usage: { used: number; limit: number | null };
  user: { name: string; email: string };
};

function isActive(pathname: string, href: string, exact?: boolean) {
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppSidebar({ orgName, logo, planName, usage, user }: Props) {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton size="lg" render={<Link href="/app" />} tooltip={orgName}>
              {logo ? (
                <Image src={logo} alt="" width={28} height={28} className="size-7 rounded-md bg-white object-contain p-0.5 ring-1 ring-border" unoptimized />
              ) : (
                <LogoMark />
              )}
              <span className="grid min-w-0 leading-tight">
                <span className="truncate font-medium">{orgName}</span>
                <span className="truncate text-xs text-muted-foreground">Plano {planName}</span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <Button render={<Link href="/app/orcamentos/novo" />} nativeButton={false} className="mt-1 group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0">
          <PlusIcon />
          <span className="group-data-[collapsible=icon]:sr-only">Novo orçamento</span>
        </Button>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {MAIN_NAV.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    render={<Link href={item.href} />}
                    isActive={isActive(pathname, item.href, "exact" in item ? item.exact : false)}
                    tooltip={item.label}
                  >
                    <item.icon />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup className="mt-auto">
          <SidebarGroupContent>
            {usage.limit !== null && (
              <Link
                href="/app/configuracoes/plano"
                className="mx-2 mb-2 grid gap-1.5 rounded-lg border bg-background/60 p-3 text-xs group-data-[collapsible=icon]:hidden hover:bg-background"
              >
                <span className="flex justify-between">
                  <span className="text-muted-foreground">Orçamentos no mês</span>
                  <span className="font-medium">
                    {usage.used} de {usage.limit}
                  </span>
                </span>
                <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <span
                    className="block h-full rounded-full bg-brand"
                    style={{ width: `${Math.min(100, (usage.used / Math.max(usage.limit, 1)) * 100)}%` }}
                  />
                </span>
              </Link>
            )}
            <SidebarMenu>
              {SECONDARY_NAV.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton render={<Link href={item.href} />} isActive={isActive(pathname, item.href)} tooltip={item.label}>
                    <item.icon />
                    <span>{item.label}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              {site.supportEmail && (
                <SidebarMenuItem>
                  <SidebarMenuButton render={<a href={`mailto:${site.supportEmail}?subject=${encodeURIComponent("Ajuda com o OrçaFlow")}`} />} tooltip="Ajuda">
                    <LifeBuoyIcon />
                    <span>Ajuda</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger render={<SidebarMenuButton size="lg" />}>
                <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium">
                  {initials(user.name || user.email)}
                </span>
                <span className="grid min-w-0 leading-tight">
                  <span className="truncate text-sm">{user.name || "Minha conta"}</span>
                  <span className="truncate text-xs text-muted-foreground">{user.email}</span>
                </span>
                <ChevronsUpDownIcon className="ml-auto size-4 text-muted-foreground" />
              </DropdownMenuTrigger>
              <DropdownMenuContent side="top" align="start" className="w-60">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Tema</DropdownMenuLabel>
                  <DropdownMenuRadioGroup value={theme ?? "system"} onValueChange={(v) => setTheme(String(v))}>
                    <DropdownMenuRadioItem value="light">
                      <SunIcon /> Claro
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="dark">
                      <MoonIcon /> Escuro
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="system">
                      <MonitorIcon /> Automático
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem render={<Link href="/app/configuracoes/conta" />}>Minha conta</DropdownMenuItem>
                <DropdownMenuItem onClick={() => signOut()}>
                  <LogOutIcon /> Sair
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
