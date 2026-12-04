# Arquitetura do OrçaFlow

## Visão geral

Monólito modular em Next.js (App Router). Páginas são Server Components que leem dados com o cliente Supabase da sessão do usuário (RLS sempre ativa). Mutações passam por **Server Actions** que revalidam o usuário, validam a entrada com Zod e chamam o banco. Route Handlers existem só onde é preciso responder com arquivo (PDF, exportação de dados) ou receber chamadas externas (webhook do Asaas).

```
Navegador ──► Proxy (renova sessão, redireciona rotas protegidas)
          ──► Server Components / Server Actions ──► Supabase (Postgres + RLS)
                                                 ──► IA compatível com OpenAI (River AI → DeepSeek)
                                                 ──► Asaas (assinaturas)   ──► Resend (e-mails, opcional)
Cliente final ──► /o/[token] ──► RPCs públicas security definer (sem acesso direto às tabelas)
Convidado     ──► /convite/[token] ──► get_invitation / accept_invitation
Asaas         ──► /api/webhooks/asaas (token no header) ──► apply_billing_state
```

O cache de componentes do Next 16 (`cacheComponents`) está desligado: quase tudo depende da sessão e da empresa, e o modelo dinâmico é mais simples e previsível.

## Dinheiro e cálculos

- Valores em **centavos inteiros** (`bigint` no banco), quantidades em **milésimos**, percentuais em **basis points**.
- `src/modules/quotes/calc.ts` é a única fonte de cálculo (itens, subtotal, desconto, acréscimo, total) com arredondamento comercial e aritmética `BigInt` sem perda de precisão.
- O servidor recalcula tudo ao salvar (`buildQuotePayload`) e o banco confere que a soma dos itens bate com o subtotal (`save_quote`). Totais enviados pelo navegador ou pela IA são ignorados.

## Multi-tenant e segurança

- Toda tabela de negócio tem `organization_id`. RLS usa `is_org_member()` / `has_org_role()` (funções `security definer` com `search_path` vazio).
- Privilégios por coluna impedem que usuários alterem plano, número/código do orçamento ou empresa de um registro.
- Usuários anônimos não têm acesso a nenhuma tabela; a página pública usa apenas `get_public_quote`, `mark_public_quote_viewed` e `respond_public_quote`.
- **Links públicos:** token de 256 bits gerado no servidor (Node `crypto`). O banco guarda o **hash SHA-256** (busca) e uma cópia **cifrada com AES-256-GCM** (para o dono poder copiar o link de novo); a chave (`LINK_TOKEN_SECRET`) só existe no servidor. Links são revogáveis e regenerar invalida os anteriores.
- A visualização é registrada pelo navegador (não por robôs que geram prévia de links no WhatsApp).
- IP de quem responde é guardado apenas como hash com sal.
- **Rate limiting** em Postgres (janela fixa): por token nas rotas públicas e por usuário na IA. Supabase Auth aplica seus próprios limites a login/cadastro.
- Service role usada apenas no servidor, em ações já autorizadas: exclusão de conta, cobrança (webhook e ações do dono), e-mails de aviso e troca de plano em modo de validação.
- Cabeçalhos: `X-Frame-Options: DENY`, `nosniff`, HSTS, `Referrer-Policy` (e `no-referrer` + `noindex` em `/o/*`).

## Modelo de dados (resumo)

| Tabela | Papel |
|---|---|
| `plans` | Planos e limites (`limits` jsonb, `null` = ilimitado) — configuráveis sem deploy |
| `organizations`, `memberships` | Empresa e papéis (`owner`, `admin`, `member`) |
| `usage_counters`, `org_counters` | Uso mensal (orçamentos, IA) e numeração sequencial |
| `clients`, `catalog_categories`, `catalog_items` | Cadastros |
| `quotes`, `quote_items` | Orçamento (com cópia dos dados do cliente) e itens |
| `quote_versions` | Snapshots imutáveis da versão aprovada/substituída |
| `quote_public_links`, `quote_responses`, `quote_activities` | Compartilhamento, respostas do cliente e histórico |
| `ai_generations`, `rate_limits` | Auditoria da IA e controle de abuso |
| `notifications` | Avisos do sino (cliente abriu/respondeu, cobrança), um por usuário |
| `subscriptions`, `billing_events` | Assinatura Asaas da empresa (só o dono lê) e eventos recebidos (idempotência) |
| `invitations` | Convites de equipe (só o hash do token) |

Status: `draft → sent → viewed → (awaiting_response) → approved | rejected | changes_requested`, e `expired` por validade (cron diário + verificação sob demanda). Editar um orçamento aprovado/recusado cria a versão seguinte em rascunho; a anterior fica em `quote_versions`.

## Inteligência artificial

`src/modules/ai/`:

1. Busca no catálogo da empresa os itens parecidos com o texto (até 20).
2. Envia ao provedor (`LlmProvider`; qualquer API compatível com OpenAI configurada em `DEEPSEEK_BASE_URL`/`DEEPSEEK_MODEL`, hoje River AI com o modelo DeepSeek; modo JSON, temperatura baixa) com regras explícitas: não inventar valores, não fazer contas, `null` para o que faltar.
3. Valida a resposta com Zod (uma nova tentativa se vier fora do formato).
4. **Travas pós-processamento:** um preço só é aceito se aparece no texto do usuário ou vem do item do catálogo vinculado; ids de catálogo de outras empresas são descartados; desconto só se o usuário o mencionou.
5. Devolve um rascunho para o editor com os campos ausentes destacados. Nada é salvo sem revisão.

Limites: cota mensal por plano (`consume_ai_request`) e rate limit por usuário. Cada geração fica registrada em `ai_generations`. A interface `Transcriber` prepara a entrada por áudio.

## Avisos

`notifications` é preenchida por **triggers no banco**: primeira visualização do cliente e cada resposta (aprovação, recusa, pedido de alteração) geram um aviso para cada membro da empresa, então nenhuma resposta fica sem aviso mesmo se o servidor falhar. O sino (`src/components/layout/notification-bell.tsx`) busca ao abrir, ao voltar para a aba e a cada minuto. O e-mail (Resend) é opcional, enviado depois da resposta ao cliente (`after()`), e cada usuário pode desligar em Configurações → Conta.

## Cobrança (Asaas)

- Assinatura mensal com fatura (`billingType: UNDEFINED`: o cliente escolhe Pix, boleto ou cartão na página do Asaas; o OrçaFlow nunca vê dados de cartão). Código em `src/modules/billing/`.
- `organizations.plan_id` é o **plano efetivo** (o que os limites usam). Só o servidor altera: webhook, troca de plano e o job diário `apply_billing_downgrades`.
- Regras em `src/modules/billing/state.ts` (função pura, testada): pagamento confirmado ativa e estende o período; atraso dá **7 dias de tolerância**; estorno rebaixa; cancelamento mantém o plano até o fim do período pago; cancelar uma assinatura nunca paga não muda o plano.
- Webhook `/api/webhooks/asaas`: compara o header `asaas-access-token` em tempo constante, grava o evento em `billing_events` (id único = idempotência) e aplica tudo numa transação (`apply_billing_state`). Erro de banco responde 500 para o Asaas tentar de novo.
- Sem `ASAAS_API_KEY`, a contratação fica desligada (ou em modo de validação com `PLAN_SELF_SERVICE=true`, só para desenvolvimento).

## Equipe

- Um usuário pertence a uma única empresa. Papéis: **dono** (plano, cobrança, exclusão da conta), **administrador** (empresa, marca, padrões, equipe, excluir orçamentos) e **membro** (orçamentos, clientes, catálogo).
- Convite por link de 256 bits (banco guarda só o hash), válido por 7 dias e só para o e-mail convidado. Convites pendentes ocupam vaga; o limite vem de `plans.limits.max_users`.
- Toda a lógica fica em RPCs `security definer` (`create_invitation`, `accept_invitation`, `team_members`, `update_member_role`, `remove_member`); remover alguém apaga também os avisos dele naquela empresa.

## Ambientes

- **Local:** Supabase no Docker (`npm run db:start`) e IA simulada opcional (`AI_PROVIDER=mock`, ignorado em produção). Testes de integração e E2E sempre usam o banco local (`scripts/with-local-db.mjs`).
- **Produção:** Supabase Cloud + Vercel (deploy manual pela CLI) + Asaas de produção.
- **Não há ambiente de homologação.** Mudanças vão do local direto para produção; por isso ações em produção exigem confirmação (ver `CLAUDE.md`).

## Testes

- `tests/unit` — dinheiro, cálculos, payload do orçamento, pós-processamento e chamada da IA (provedor simulado), tokens, formatação, textos e e-mails dos avisos, regras de cobrança.
- `tests/integration` — contra o Supabase local: isolamento entre empresas, anônimo sem acesso, limites de plano, numeração, link público e versionamento, avisos, webhook do Asaas, convites e permissões da equipe.
- `tests/e2e` — Playwright (build próprio na porta 3100): cadastro → orçamento → link → aprovação → avisos → painel → revogação; convite de equipe de ponta a ponta.
