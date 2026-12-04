@AGENTS.md

# OrçaFlow — instruções para o Claude

SaaS em pt-BR para pequenas empresas (serralherias, vidraçarias, marcenarias…) criarem, enviarem e acompanharem orçamentos, com IA que estrutura o texto do usuário. **Está em produção, com clientes e cobrança reais.**

Leia antes de mexer: [README.md](README.md) (funcionalidades e comandos), [docs/arquitetura.md](docs/arquitetura.md) (como funciona e por quê), [docs/deploy.md](docs/deploy.md) (Supabase, Vercel, Asaas). O que mudou recentemente está no `git log`. Este arquivo não guarda "onde estamos": isso fica desatualizado.

## Regras obrigatórias

1. **Produção só com OK explícito do usuário, a cada vez.** Isso inclui `supabase db push --remote`, `supabase db query --remote` que altere dados, `vercel deploy --prod`, `vercel env add/rm` e qualquer chamada à API do Asaas de produção. Consultas somente leitura (`--read-only`) podem ser feitas.
2. **Nunca teste cobrança em produção.** Assinar um plano lá gera cobrança real. Testes de cobrança só no sandbox do Asaas (`ASAAS_ENV=sandbox`, chave `$aact_hmlg_…`).
3. **O repositório é público.** Nada de chaves, tokens, e-mails, CPF/CNPJ, IDs de conta ou dados de clientes em código, commits, testes ou documentos. Segredos só em `.env.local` (fora do git) e nas variáveis da Vercel.
4. **`git push` não publica o site.** O deploy é manual (`vercel deploy --prod`, regra 1).
5. Rode a verificação completa antes de dizer que algo está pronto (ver "Pronto quer dizer").

## Comandos

```bash
npm run db:start            # Supabase local (Docker); necessário para integração/E2E
npm run dev                 # usa o .env.local (pode estar apontando para a NUVEM)
npm run typecheck && npm run lint && npm test
npm run test:integration    # sempre contra o banco local (scripts/with-local-db.mjs)
npm run test:e2e            # sobe um build próprio na porta 3100, banco local
npx supabase migration up   # aplica migrations novas no banco local
npx supabase gen types typescript --local --schema public > src/lib/supabase/types.ts
```

`scripts/with-local-db.mjs` injeta as chaves do Supabase local e desliga o Asaas; as configs de teste recusam rodar contra outro banco. Não contorne essas travas.

## Código

- **Next.js 16 é diferente do que você conhece** (ver `AGENTS.md`): `src/proxy.ts` no lugar de middleware, `PageProps`/`LayoutProps` gerados por `next typegen`. Consulte `node_modules/next/dist/docs/` antes de usar uma API.
- **Dinheiro em centavos inteiros**, quantidade em milésimos, percentual em basis points. Use `src/lib/money.ts` e `src/modules/quotes/calc.ts`. Nunca confie em totais vindos do navegador ou da IA.
- **A IA não inventa preços:** só valem valores do texto do usuário ou do item do catálogo vinculado (`src/modules/ai/postprocess.ts`). Mantenha essa trava e os testes dela.
- Regras de negócio em `src/modules/<domínio>` (schemas Zod, queries, actions); UI em `src/components`. Arquivos com segredos importam `server-only`; variáveis secretas só em `src/lib/env.server.ts`, nunca com prefixo `NEXT_PUBLIC_`.
- Formulários: `useFormAction` (`src/components/forms/use-form-action.ts`), que não apaga o que o usuário digitou quando há erro.
- shadcn sobre **Base UI**: use a prop `render` (não `asChild`); link com cara de botão usa `nativeButton={false}` e fica com papel `button` (importa nos testes E2E).
- Textos da interface em português do Brasil, frases curtas, sem prometer o que o sistema não faz (ex.: não dizer "a empresa foi avisada" sem aviso real).
- Identidade visual: tokens em `src/app/globals.css` (tinta + amarelo de sinalização). Não crie cores novas sem validar contraste.

## Banco (Supabase)

- **Migrations só crescem:** nunca edite uma migration já aplicada; crie a próxima (`supabase/migrations/2026…_nome.sql`).
- **Toda tabela nova precisa de:** RLS ligada, políticas, e **GRANTs explícitos** para `authenticated`/`service_role`. O Supabase Cloud não concede privilégios automaticamente (o Docker local concede, então o erro só aparece na nuvem).
- Funções `security definer`: `set search_path = ''` e `revoke execute … from public, anon` (conceda só o necessário).
- Acesso anônimo só por RPCs públicas (`get_public_quote`, `respond_public_quote`, `get_invitation`…), nunca às tabelas.
- Cada migration nova vem com teste em `tests/integration/` (isolamento entre empresas e permissões por papel).

## Pegadinhas conhecidas

- No `.env.local`, chaves do Asaas começam com `$` e o Next expande variáveis: escreva `ASAAS_API_KEY=\$aact_…`. Na Vercel, cole a chave como está.
- Supabase CLI: comandos na nuvem precisam de `--remote`; alterações exigem `--yes` (regra 1).
- `vercel env rm` exige `--confirm-name NOME`.
- `supabase projects api-keys` devolve a chave `sb_secret_…` **mascarada** sem `--reveal`; a mascarada é aceita pela Vercel e só falha em execução (`Invalid API key`).
- Para gravar segredo na Vercel pelo Git Bash, passe o valor pela entrada padrão de um processo Node (`execFileSync(..., { input })`); um `printf | npx vercel env add` gravou valor que não funcionou.
- Staging: Supabase separado + Preview da Vercel com alias fixo (ver `docs/deploy.md`). Migrations e deploys vão primeiro para lá.
- Webhook do Asaas é idempotente por `billing_events.event_id`; nos testes, use ids de evento únicos por execução.

## Pronto quer dizer

`npm run typecheck`, `npm run lint`, `npm test` e `npm run test:integration` passando; `npm run test:e2e` quando mexer em fluxo de tela; conferência no navegador (claro/escuro e celular) para mudanças visuais; commit por etapa com mensagem em português. Diga com clareza o que não foi testado.
