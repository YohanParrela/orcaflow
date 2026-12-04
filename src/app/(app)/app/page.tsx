import type { Metadata } from "next";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { requireOrg } from "@/modules/auth/session";

export const metadata: Metadata = { title: "Painel" };

export default async function DashboardPage() {
  const ctx = await requireOrg();
  return (
    <PageContainer>
      <PageHeader title="Painel" description={`Visão geral de ${ctx.org.trade_name || ctx.org.name}`} />
    </PageContainer>
  );
}
