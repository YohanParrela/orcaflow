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
| `PLAN_SELF_SERVICE` | `true` durante a validação (troca de plano sem cobrança) ou `false` |
| `NEXT_PUBLIC_LEGAL_NAME`, `NEXT_PUBLIC_SUPPORT_EMAIL` | dados exibidos em Privacidade/Termos |

3. Deploy. Depois, acesse `/cadastrar`, crie a conta e conclua o onboarding.

## 3. Checklist de produção

- [ ] Domínio próprio com HTTPS e Site URL do Supabase atualizada
- [ ] SMTP próprio configurado e e-mails em português
- [ ] `NEXT_PUBLIC_LEGAL_NAME` e `NEXT_PUBLIC_SUPPORT_EMAIL` preenchidos (LGPD)
- [ ] Limites de uso da conta de IA (DeepSeek/River) definidos no painel do provedor
- [ ] Backups do banco (Supabase Pro faz backups diários)
- [ ] `AI_PROVIDER` **não** definido em produção
- [ ] Planos/limites revisados na tabela `plans` (podem ser alterados por SQL sem novo deploy)

## Ajustar planos e limites

```sql
update plans set limits = jsonb_set(limits, '{ai_requests_per_month}', '200') where id = 'pro';
update plans set price_cents = 5900 where id = 'pro';
-- colocar uma empresa em um plano manualmente
update organizations set plan_id = 'pro' where id = '<uuid>';
```
