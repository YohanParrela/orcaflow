import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/brand/logo";
import { getMembership, requireUser } from "@/modules/auth/session";
import { readDefaults } from "@/modules/orgs/schemas";
import { OnboardingWizard } from "./wizard";

export const metadata: Metadata = { title: "Configure sua empresa" };

export default async function OnboardingPage() {
  const user = await requireUser();
  const ctx = await getMembership();
  if (ctx?.org.onboarded_at) redirect("/app");

  const firstName = (user.user_metadata?.full_name as string | undefined)?.split(" ")[0];

  return (
    <div className="flex min-h-svh flex-1 flex-col">
      <header className="border-b px-6 py-4">
        <Logo />
      </header>
      <main className="mx-auto w-full max-w-2xl flex-1 px-6 py-10">
        <h1 className="text-2xl font-semibold">{firstName ? `${firstName}, vamos preparar sua empresa` : "Vamos preparar sua empresa"}</h1>
        <p className="mt-1.5 text-sm text-muted-foreground">
          Esses dados aparecem nos seus orçamentos. Leva cerca de dois minutos e você pode mudar tudo depois.
        </p>
        <OnboardingWizard
          initialStep={ctx ? 1 : 0}
          org={
            ctx
              ? {
                  id: ctx.org.id,
                  name: ctx.org.name,
                  logoPath: ctx.org.logo_path,
                  brandColor: ctx.org.brand_color,
                  customBranding: ctx.plan.limits.custom_branding,
                  defaults: readDefaults(ctx.org.defaults),
                }
              : null
          }
          companyValues={ctx ? { ...ctx.org, address: ctx.org.address as never } : undefined}
        />
      </main>
    </div>
  );
}
