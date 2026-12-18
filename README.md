# OrçaFlow

Acesse: [orcaflow-iota.vercel.app](https://orcaflow-iota.vercel.app)

Plataforma SaaS para criar, enviar e acompanhar **orçamentos comerciais** com ajuda de inteligência artificial. Feita para pequenas empresas e profissionais autônomos — serralherias, vidraçarias, marcenarias, oficinas, construção e prestadores de serviço — que hoje orçam pelo WhatsApp, Word, Excel ou papel.

> O usuário descreve o serviço do seu jeito (“Portão de correr de 4 metros, material 1200 reais, mão de obra 800, prazo de 15 dias”) e recebe um orçamento estruturado, editável e profissional. A IA **não inventa preços**: o que não foi informado fica pendente. **Todas as contas são feitas pelo sistema**, em centavos inteiros.

## Funcionalidades (MVP)

| Área | O que já funciona |
|---|---|
| Conta | Cadastro, login, recuperação de senha, onboarding da empresa em 3 passos |
| Empresa | Dados cadastrais, logotipo, cor da marca, condições comerciais padrão |
| Clientes | CRUD, busca, CPF/CNPJ validados (opcionais), histórico de orçamentos |
| Catálogo | Produtos e serviços com preço, unidade e categoria; filtros |
| Orçamentos | Editor manual com totais ao vivo, desconto/acréscimo (% ou R$), numeração automática por empresa (`ORC-2026-0001`), condições, validade, duplicação, versões |
| IA | Rascunho a partir de texto livre (DeepSeek), consulta ao catálogo, campos ausentes sinalizados, revisão obrigatória antes de salvar |
| PDF | Documento A4 com a identidade visual da empresa (React PDF, no servidor) |
| Link público | Token imprevisível e revogável; cliente vê, baixa o PDF, aprova, recusa ou pede alteração, sem criar conta |
| Gestão | Tabela com busca/filtros/ordenação, Kanban com arrastar e soltar, histórico de atividades |
| Painel | Orçamentos criados, valor em negociação, valor aprovado (≠ pagamento recebido), conversão, gráfico por período |
| Compartilhamento | Copiar link, WhatsApp com mensagem pronta (envio sempre manual) |
| Avisos | Sino no app quando o cliente abre ou responde; e-mail opcional (Resend) quando ele aprova, recusa ou pede alteração |
| Planos e cobrança | Gratuito, Pro e Business; assinatura mensal pelo Asaas (Pix, boleto ou cartão), webhook idempotente, 7 dias de tolerância em atraso, cancelamento e troca de plano |
| Equipe | Convites por link ou e-mail, papéis dono/administrador/membro, limite de usuários do plano |
| LGPD | Exportação de dados (JSON), exclusão definitiva da conta, política de privacidade e termos |

## Stack

- **Next.js 16** (App Router, Server Components, Server Actions, Proxy) + **TypeScript** estrito
- **Tailwind CSS 4** + **shadcn/ui** (Base UI) — tema claro/escuro, acessível
- **Supabase** — Postgres, Auth, Storage, Row Level Security, `pg_cron`
- **Zod** para validação compartilhada cliente/servidor
- **DeepSeek** via qualquer API compatível com OpenAI (DeepSeek direto ou River AI), só no servidor, atrás de uma interface de provedor
- **@react-pdf/renderer** para PDF · **Recharts** para gráficos · **dnd-kit** para o Kanban
- **Vitest** (unidade e integração com o banco) + **Playwright** (E2E)

Detalhes de arquitetura, modelo de dados e segurança: [`docs/arquitetura.md`](docs/arquitetura.md).

## Como construí

Usei inteligência artificial na implementação do código. Fiquei responsável pela definição dos requisitos, pelos testes e pela publicação na Vercel.

## Rodando localmente

Pré-requisitos: Node.js 20.9+ e Docker (para o Supabase local).

```bash
npm install
cp .env.example .env.local        # preencha conforme abaixo
npm run db:start                  # sobe o Supabase local e aplica as migrations
npm run dev                       # http://localhost:3000
```

`npm run db:start` imprime a URL e as chaves locais. Copie para o `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_ANON_KEY=<ANON_KEY>
SUPABASE_SERVICE_ROLE_KEY=<SERVICE_ROLE_KEY>
IP_HASH_SALT=<valor aleatório longo>
LINK_TOKEN_SECRET=<valor aleatório longo>
DEEPSEEK_API_KEY=<sua chave>        # ou AI_PROVIDER=mock para simular a IA
PLAN_SELF_SERVICE=true              # permite trocar de plano sem cobrança (validação)
```

Gerar segredos: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`.

Dados de demonstração (empresa, clientes e catálogo) para o usuário definido em `E2E_EMAIL`/`E2E_PASSWORD` no `.env.local`:

```bash
npm run seed:dev
```

E-mails de confirmação/recuperação no ambiente local ficam no Mailpit: http://127.0.0.1:54324.

## Scripts

| Comando | Descrição |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` · `npm run lint` | Tipos e ESLint |
| `npm test` | Testes unitários (dinheiro, cálculos, IA, tokens, formatação) |
| `npm run test:integration` | RLS, isolamento multi-tenant, limites de plano, link público (requer `db:start`) |
| `npm run test:e2e` | Fluxo completo no navegador (requer `db:start`; sobe o `dev` automaticamente) |
| `npm run db:start` / `db:stop` / `db:reset` | Supabase local |
| `npm run db:types` | Regenera `src/lib/supabase/types.ts` a partir do banco local |
| `npm run seed:dev` | Dados de demonstração no banco local |

## Deploy

Passo a passo para Supabase Cloud + Vercel: [`docs/deploy.md`](docs/deploy.md).

## Estrutura

```
src/
  app/                 rotas (marketing, auth, onboarding, app, página pública /o/[token], APIs de PDF)
  components/          UI (shadcn em ui/, layout, formulários, orçamentos, painel)
  modules/             regras de negócio por domínio (auth, orgs, clients, catalog, quotes, ai, pdf, public-links, billing, dashboard)
  lib/                 dinheiro, formatação pt-BR, env, clientes Supabase, erros
supabase/migrations/   esquema, funções, RLS, storage e agendamentos
tests/                 unit/, integration/, e2e/
```

## Roadmap

- Transcrição de áudio para gerar orçamentos falando (interface `Transcriber` já prevista)
- Modelos de orçamento e relatórios avançados
- Débito automático no cartão (Asaas Checkout) e Pix Automático

## Licença

Proprietário — todos os direitos reservados.
