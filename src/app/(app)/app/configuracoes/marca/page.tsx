import type { Metadata } from "next";
import { BrandForm } from "@/components/org/brand-form";
import { requireOrg } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Identidade visual" };

export default async function BrandSettingsPage() {
  const ctx = await requireOrg();
  return (
    <BrandForm
      orgId={ctx.org.id}
      orgName={ctx.org.trade_name || ctx.org.name}
      logoPath={ctx.org.logo_path}
      brandColor={ctx.org.brand_color}
      customBranding={ctx.plan.limits.custom_branding}
    />
  );
}
