import type { Metadata } from "next";
import { DefaultsForm } from "@/components/org/defaults-form";
import { requireOrg } from "@/modules/auth/session";
import { readDefaults } from "@/modules/orgs/schemas";

export const metadata: Metadata = { title: "Padrões comerciais" };

export default async function DefaultsSettingsPage() {
  const ctx = await requireOrg();
  return <DefaultsForm values={readDefaults(ctx.org.defaults)} />;
}
