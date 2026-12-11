# Deploy (Supabase Cloud + Vercel)

## 1. Supabase

1. Crie um projeto em https://supabase.com (região São Paulo recomendada).
2. Vincule e aplique as migrations:
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref-do-projeto>
   npx supabase db push --remote --dry-run   # confere o que será aplicado
   npx supabase db push --remote
   npm run db:types:remote                   # tipos gerados a partir do projeto
   npx supabase db advisors --remote         # linter de segurança/desempenho
   ```
   Os avisos restantes do linter sobre funções `SECURITY DEFINER` executáveis são intencionais: são as RPCs que o app chama, e cada uma verifica internamente quem é o usuário e a empresa.
3. **Authentication → URL Configuration**
   - Site URL: `https://seu-dominio.com.br`
   - Redirect URLs: `https://seu-dominio.com.br/**` (e a URL de preview da Vercel, se usar)
4. **Authentication → Emails**: configure um SMTP próprio (Resend, SES, etc.) — o SMTP padrão do Supabase tem limite baixo de envios. Traduza os modelos de e-mail para português.
5. **Database → Extensions**: confirme que `pg_cron` está ativo (a migration agenda a expiração diária; sem ele a expiração ocorre sob demanda).
6. Copie de **Settings → API**: Project URL, chave `anon`/publishable e `service_role`.

## 2. Vercel

1. Importe o repositório do GitHub.
2. Variáveis de ambiente (Production e Preview):

| Variável | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | chave anon/publishable |
| `SUPABASE_SERVICE_ROLE_KEY` | chave service_role (**nunca** com prefixo `NEXT_PUBLIC_`) |
| `NEXT_PUBLIC_APP_URL` | `https://seu-dominio.com.br` (usado nos links enviados ao cliente) |
| `IP_HASH_SALT` | segredo aleatório (32+ caracteres) |
| `LINK_TOKEN_SECRET` | segredo aleatório (32+ caracteres) — não troque depois, ou os links atuais não poderão ser copiados de novo |
| `DEEPSEEK_API_KEY` | chave do provedor de IA (DeepSeek ou River AI) |
| `DEEPSEEK_BASE_URL`, `DEEPSEEK_MODEL` | endpoint e modelo compatíveis com OpenAI (exemplos no `.env.example`) |
| `RESEND_API_KEY`, `EMAIL_FROM` | opcional: avisos por e-mail quando o cliente responde (Resend, com domínio verificado) |
| `ASAAS_API_KEY`, `ASAAS_ENV`, `ASAAS_WEBHOOK_TOKEN` | cobrança dos planos (ver seção 3) |
| `NEXT_PUBLIC_SENTRY_DSN` | opcional: avisos de erro no Sentry (sem ele, desligado). `SENTRY_ORG`, `SENTRY_PROJECT` e `SENTRY_AUTH_TOKEN` (só no build) enviam os source maps |
| `PLAN_SELF_SERVICE` | `true` durante a validação (troca de plano sem cobrança) ou `false` |
| `NEXT_PUBLIC_LEGAL_NAME`, `NEXT_PUBLIC_SUPPORT_EMAIL` | dados exibidos em Privacidade/Termos (o e-mail também aparece no item Ajuda do app) |
| `NEXT_PUBLIC_LEGAL_DOCUMENT`, `NEXT_PUBLIC_LEGAL_ADDRESS`, `NEXT_PUBLIC_LEGAL_FORUM` | CNPJ, endereço e comarca do foro exibidos nos Termos |

3. Deploy. Depois, acesse `/cadastrar`, crie a conta e conclua o onboarding.

## 3. Cobrança com Asaas

1. Crie uma conta em https://sandbox.asaas.com para testar (a conta de produção em https://www.asaas.com precisa ser aprovada pelo Asaas).
2. Gere a chave em **Integrações → Chaves de API** e coloque em `ASAAS_API_KEY`, com `ASAAS_ENV=sandbox` (ou `production`).
3. Gere um token para o webhook: `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` e coloque em `ASAAS_WEBHOOK_TOKEN`.
4. Em **Integrações → Webhooks**, crie um webhook:
   - URL: `https://seu-dominio/api/webhooks/asaas`
   - Token de autenticação: o mesmo valor de `ASAAS_WEBHOOK_TOKEN`
   - Envio: **sequencial**; versão da API: v3
   - Eventos: `PAYMENT_CREATED`, `PAYMENT_UPDATED`, `PAYMENT_CONFIRMED`, `PAYMENT_RECEIVED`, `PAYMENT_OVERDUE`, `PAYMENT_REFUNDED`, `PAYMENT_CHARGEBACK_REQUESTED`, `SUBSCRIPTION_DELETED`, `SUBSCRIPTION_INACTIVATED`
5. Faça um novo deploy para as variáveis valerem.
6. Teste no sandbox: assine um plano, confirme a fatura com `POST /v3/sandbox/payment/{id}/confirm` (ou pelo painel) e veja o plano mudar em Configurações → Plano e uso.

Regras: o plano é ativado na confirmação do pagamento; em atraso, os recursos continuam por 7 dias e depois a empresa volta ao Gratuito (job diário `orcaflow-billing-downgrades`); cancelamento mantém o plano até o fim do período pago. Os eventos recebidos ficam em `billing_events` (auditoria e idempotência).

## 4. Checklist de produção

- [ ] Domínio próprio com HTTPS e Site URL do Supabase atualizada
- [ ] SMTP próprio configurado e e-mails em português
- [ ] `NEXT_PUBLIC_LEGAL_NAME`, `NEXT_PUBLIC_SUPPORT_EMAIL`, `NEXT_PUBLIC_LEGAL_DOCUMENT`, `NEXT_PUBLIC_LEGAL_ADDRESS` e `NEXT_PUBLIC_LEGAL_FORUM` preenchidos (LGPD e Termos)
- [ ] Limites de uso da conta de IA (DeepSeek/River) definidos no painel do provedor
- [ ] Backups do banco (Supabase Pro faz backups diários)
- [ ] Sentry: `NEXT_PUBLIC_SENTRY_DSN` na produção e alerta por e-mail ligado no projeto do Sentry
- [ ] `AI_PROVIDER` **não** definido em produção
- [ ] `PLAN_SELF_SERVICE=false` e Asaas com chave de produção e webhook ativo
- [ ] Planos/limites revisados na tabela `plans` (podem ser alterados por SQL sem novo deploy)

## Staging

Ambiente para testar antes da produção: um segundo projeto no Supabase e os deploys de **Preview** da Vercel, que leem só as variáveis do ambiente Preview. O endereço fixo é um alias da Vercel.

- Segredos e ids do staging ficam em `.env.staging.local` (fora do git): senha do banco, URL, ref do projeto, token do webhook.
- Migrations no staging **sem trocar o vínculo da CLI** (que aponta para a produção):
  ```bash
  npx supabase db push --remote=<ref-do-staging> --dry-run
  npx supabase db push --remote=<ref-do-staging> --yes
  ```
  Ordem: staging primeiro, conferir, depois produção.
- Publicar no staging:
  ```bash
  npx vercel deploy                                   # preview, nunca --prod
  npx vercel alias set <url-do-deploy> <alias-do-staging>
  ```
- Cobrança no staging: Asaas **sandbox** (`ASAAS_ENV=sandbox`), com o webhook do sandbox apontando para o alias do staging.
- Os previews da Vercel exigem login (Vercel Authentication). Para o webhook do Asaas passar, use o *Protection Bypass for Automation* da Vercel e acrescente `?x-vercel-protection-bypass=<segredo>` à URL do webhook.
- No Supabase do staging, **Authentication → URL Configuration**: Site URL e Redirect URLs com o alias do staging.

## Ajustar planos e limites

```sql
update plans set limits = jsonb_set(limits, '{ai_requests_per_month}', '200') where id = 'pro';
update plans set price_cents = 5900 where id = 'pro';
-- colocar uma empresa em um plano manualmente
update organizations set plan_id = 'pro' where id = '<uuid>';
```
