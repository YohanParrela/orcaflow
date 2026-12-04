import type { Metadata } from "next";
import { CompanyForm } from "@/components/org/company-form";
import { canManageOrg, requireOrg } from "@/modules/auth/session";
import { updateCompany } from "@/modules/orgs/actions";
import type { Address } from "@/modules/orgs/schemas";

export const metadata: Metadata = { title: "Empresa" };

export default async function CompanySettingsPage() {
  const ctx = await requireOrg();
  return (
    <CompanyForm
      action={updateCompany}
      values={{ ...ctx.org, address: ctx.org.address as Address }}
      submitLabel="Salvar alterações"
      readOnly={!canManageOrg(ctx.role)}
    />
  );
}
