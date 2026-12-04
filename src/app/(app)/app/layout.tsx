import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { AppSidebar } from "@/components/layout/app-sidebar";
import { CommandMenu } from "@/components/layout/command-menu";
import { NotificationBell } from "@/components/layout/notification-bell";
import { requireOrg } from "@/modules/auth/session";
import { getUsage } from "@/modules/billing/usage";
import { logoUrl } from "@/modules/orgs/logo";

export default async function AppLayout({ children }: LayoutProps<"/app">) {
  const ctx = await requireOrg();
  if (!ctx.org.onboarded_at) redirect("/onboarding");
  const usage = await getUsage(ctx.org.id);
  const defaultOpen = (await cookies()).get("sidebar_state")?.value !== "false";

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <AppSidebar
        orgName={ctx.org.trade_name || ctx.org.name}
        logo={logoUrl(ctx.org.logo_path)}
        planName={ctx.plan.name}
        usage={{ used: usage.quotes, limit: ctx.plan.limits.quotes_per_month }}
        user={{ name: (ctx.user.user_metadata?.full_name as string) ?? "", email: ctx.user.email ?? "" }}
      />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1" aria-label="Alternar menu lateral" />
          <Separator orientation="vertical" className="mr-1 h-5" />
          <CommandMenu />
          <div className="ml-auto">
            <NotificationBell />
          </div>
        </header>
        <div className="min-w-0 flex-1">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
