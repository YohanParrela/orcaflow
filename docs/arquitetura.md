# Arquitetura do OrçaFlow

## Visão geral

Monólito modular em Next.js (App Router). Páginas são Server Components que leem dados com o cliente Supabase da sessão do usuário (RLS sempre ativa). Mutações passam por **Server Actions** que revalidam o usuário, validam a entrada com Zod e chamam o banco. Route Handlers existem só onde é preciso responder com arquivo (PDF, exportação de dados).

```
Navegador ──► Proxy (renova sessão, redireciona rotas protegidas)
          ──► Server Components / Server Actions ──► Supabase (Postgres + RLS)
                                                 ──► DeepSeek (somente servidor)
Cliente final ──► /o/[token] ──► RPCs públicas security definer (sem acesso direto às tabelas)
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
- Service role usada apenas em ações administrativas já autorizadas (exclusão de conta, troca de plano em modo de validação).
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

Status: `draft → sent → viewed → (awaiting_response) → approved | rejected | changes_requested`, e `expired` por validade (cron diário + verificação sob demanda). Editar um orçamento aprovado/recusado cria a versão seguinte em rascunho; a anterior fica em `quote_versions`.

## Inteligência artificial

`src/modules/ai/`:

1. Busca no catálogo da empresa os itens parecidos com o texto (até 20).
2. Envia ao provedor (`LlmProvider`; hoje DeepSeek, modo JSON, temperatura baixa) com regras explícitas: não inventar valores, não fazer contas, `null` para o que faltar.
3. Valida a resposta com Zod (uma nova tentativa se vier fora do formato).
4. **Travas pós-processamento:** um preço só é aceito se aparece no texto do usuário ou vem do item do catálogo vinculado; ids de catálogo de outras empresas são descartados; desconto só se o usuário o mencionou.
5. Devolve um rascunho para o editor com os campos ausentes destacados. Nada é salvo sem revisão.

Limites: cota mensal por plano (`consume_ai_request`) e rate limit por usuário. Cada geração fica registrada em `ai_generations`. A interface `Transcriber` prepara a entrada por áudio.

## Testes

- `tests/unit` — dinheiro, cálculos, payload do orçamento, pós-processamento e chamada da IA (provedor simulado), tokens, formatação.
- `tests/integration` — contra o Supabase local: isolamento entre empresas, anônimo sem acesso, limites de plano, numeração, fluxo completo do link público e versionamento.
- `tests/e2e` — Playwright: cadastro → onboarding → cliente → orçamento → PDF → link → aprovação → painel → revogação.
