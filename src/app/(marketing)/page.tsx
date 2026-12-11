import Link from "next/link";
import { ArrowDownIcon, CheckIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { QuoteShowcase } from "@/components/marketing/quote-showcase";
import { createAnonClient } from "@/lib/supabase/anon";
import { formatBRL } from "@/lib/money";
import type { PlanLimits } from "@/modules/auth/session";
import { asaasConfigured } from "@/modules/billing/asaas";

export const revalidate = 3600;

const STEPS = [
  {
    title: "Descreva o serviço",
    text: "Digite do jeito que você fala com o cliente. Medidas, materiais, valores e prazo — o que você souber.",
  },
  {
    title: "Revise o orçamento",
    text: "A IA organiza os itens e escreve as descrições. As contas são feitas pelo sistema, centavo por centavo. O que faltar fica marcado para você completar.",
  },
  {
    title: "Envie e acompanhe",
    text: "Mande o link pelo WhatsApp. O cliente abre no celular, baixa o PDF e aprova com um toque. Você vê quando ele abriu e quando respondeu.",
  },
];

const FEATURES = [
  "Orçamento com sua logo, cores e dados da empresa",
  "PDF profissional pronto para enviar",
  "Aprovação, recusa ou pedido de alteração pelo próprio cliente",
  "Catálogo de produtos e serviços com preço e unidade",
  "Cadastro de clientes com histórico de propostas",
  "Painel com valores em negociação, aprovados e conversão",
  "Quadro Kanban para acompanhar cada proposta",
  "Seus dados isolados e protegidos, conforme a LGPD",
];

async function getPlans() {
  try {
    const { data } = await createAnonClient().from("plans").select("id, name, description, price_cents, limits").eq("is_public", true).order("sort_order");
    return data ?? [];
  } catch {
    return [];
  }
}

export default async function LandingPage() {
  const plans = await getPlans();
  return (
    <main>
      <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-16 pb-20 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
        <div>
          <h1 className="max-w-xl font-heading text-4xl leading-[1.08] font-semibold sm:text-5xl">
            O orçamento sai do jeito que você fala. Profissional, com as contas certas.
          </h1>
          <p className="mt-5 max-w-lg text-lg text-muted-foreground">
            Para serralherias, vidraçarias, marcenarias, oficinas e prestadores de serviço que hoje orçam pelo WhatsApp, no Word ou no papel.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" className="h-11 px-5 text-base" render={<Link href="/cadastrar" />} nativeButton={false}>
              Começar grátis
            </Button>
            <Button size="lg" variant="outline" className="h-11 px-5 text-base" render={<Link href="#como-funciona" />} nativeButton={false}>
              Ver como funciona
            </Button>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">5 orçamentos por mês no plano gratuito. Sem cartão de crédito.</p>
        </div>

        <div className="relative">
          <div className="mx-auto max-w-sm rounded-2xl rounded-bl-sm border bg-muted/60 p-4 text-sm leading-relaxed shadow-sm">
            Portão de correr de 4 metros, material 1200 reais, mão de obra 800 reais, instalação inclusa e prazo de 15 dias.
          </div>
          <div className="my-4 flex justify-center text-muted-foreground" aria-hidden="true">
            <ArrowDownIcon className="size-5" />
          </div>
          <div className="flex justify-center">
            <QuoteShowcase />
          </div>
        </div>
      </section>

      <section id="como-funciona" className="border-y bg-muted/30">
        <div className="mx-auto max-w-6xl px-5 py-20">
          <h2 className="max-w-lg text-3xl font-semibold">Três passos entre o pedido do cliente e o “pode fazer”</h2>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="flex size-8 items-center justify-center rounded-full bg-brand font-heading text-sm font-semibold text-brand-foreground">{i + 1}</span>
                <h3 className="mt-4 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-muted-foreground">{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl gap-10 px-5 py-20 md:grid-cols-[1fr_1.3fr]">
        <div>
          <h2 className="text-3xl font-semibold">Tudo que o orçamento precisa, nada que atrapalhe</h2>
          <p className="mt-3 text-muted-foreground">
            A inteligência artificial ajuda a escrever, mas não decide preço: valores não informados ficam em branco para você preencher.
          </p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <li key={f} className="flex gap-2.5">
              <CheckIcon className="mt-0.5 size-4 shrink-0 text-brand-ink" />
              <span>{f}</span>
            </li>
          ))}
        </ul>
      </section>

      {plans.length > 0 && (
        <section id="planos" className="border-t bg-muted/30">
          <div className="mx-auto max-w-6xl px-5 py-20">
            <h2 className="text-3xl font-semibold">Planos</h2>
            <p className="mt-2 text-muted-foreground">Comece grátis. Mude quando o volume de orçamentos crescer.</p>
            <div className="mt-10 grid gap-4 md:grid-cols-3">
              {plans.map((p) => {
                const l = p.limits as unknown as PlanLimits;
                const items = [
                  l.quotes_per_month === null ? "Orçamentos ilimitados" : `Até ${l.quotes_per_month} orçamentos por mês`,
                  l.ai_requests_per_month ? `${l.ai_requests_per_month} gerações com IA por mês` : "Editor manual completo",
                  l.custom_branding ? "Sua marca no PDF e no link" : "PDF e link de aprovação",
                  l.max_users && l.max_users > 1 ? `Até ${l.max_users} usuários com permissões` : "Painel de acompanhamento",
                ];
                return (
                  <div key={p.id} className="flex flex-col rounded-xl border bg-card p-6">
                    <h3 className="text-lg font-semibold">{p.name}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">{p.description}</p>
                    <p className="mt-5 font-heading text-3xl font-semibold">
                      {p.price_cents === 0 ? "Grátis" : formatBRL(p.price_cents)}
                      {p.price_cents > 0 && <span className="text-sm font-normal text-muted-foreground"> /mês</span>}
                    </p>
                    <ul className="mt-5 grid flex-1 gap-2 text-sm">
                      {items.map((i) => (
                        <li key={i} className="flex gap-2">
                          <CheckIcon className="mt-0.5 size-4 shrink-0 text-success" />
                          {i}
                        </li>
                      ))}
                    </ul>
                    <Button className="mt-6" variant={p.id === "pro" ? "default" : "outline"} render={<Link href="/cadastrar" />} nativeButton={false}>
                      {p.price_cents === 0 ? "Criar conta grátis" : `Começar com o ${p.name}`}
                    </Button>
                  </div>
                );
              })}
            </div>
            <p className="mt-6 text-sm text-muted-foreground">
              {asaasConfigured()
                ? "Planos pagos com cobrança mensal por Pix, boleto ou cartão. Cancele quando quiser."
                : "A contratação online dos planos pagos estará disponível em breve."}
            </p>
          </div>
        </section>
      )}
    </main>
  );
}
