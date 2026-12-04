import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { SettingsNav } from "./settings-nav";

export default function SettingsLayout({ children }: LayoutProps<"/app/configuracoes">) {
  return (
    <PageContainer className="max-w-4xl">
      <PageHeader title="Configurações" description="Dados que aparecem nos seus orçamentos e preferências da conta." className="pb-4" />
      <SettingsNav />
      {children}
    </PageContainer>
  );
}
