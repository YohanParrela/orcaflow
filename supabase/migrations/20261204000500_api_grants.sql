-- Projetos novos do Supabase Cloud não concedem SELECT/INSERT/UPDATE/DELETE às
-- roles da API (authenticated, service_role) em tabelas criadas no schema public;
-- a stack local concede por padrão. Para os dois ambientes ficarem iguais, os
-- privilégios passam a ser explícitos e as restrições de 0300 são reaplicadas.
-- O isolamento entre empresas continua garantido pelas políticas RLS.

grant select, insert, update, delete on all tables in schema public to authenticated, service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;

-- Tabelas futuras recebem o mesmo padrão (cada migration ainda restringe o que precisar).
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated, service_role;
alter default privileges in schema public grant usage, select on sequences to authenticated, service_role;

-- ─── Restrições (iguais a 0300) ─────────────────────────────────────────────
revoke all on public.org_counters, public.rate_limits from authenticated;
revoke insert, update, delete on public.plans, public.usage_counters, public.quote_versions,
  public.quote_responses, public.memberships from authenticated;
grant select on public.plans to anon;

-- organizations: usuários não podem alterar plano, id nem datas de sistema
-- (revogar UPDATE da tabela também revoga o das colunas, por isso a ordem)
revoke insert, update, delete on public.organizations from authenticated;
grant update (name, trade_name, document, email, phone, whatsapp, website, address, logo_path,
  brand_color, defaults, onboarded_at) on public.organizations to authenticated;

-- quotes: número, código, empresa e autor são imutáveis
revoke update on public.quotes from authenticated;
grant update (client_id, client_snapshot, title, description, status, issue_date, valid_until,
  execution_time, payment_terms, commercial_terms, warranty, notes, discount_type, discount_value,
  surcharge_type, surcharge_value, subtotal_cents, discount_cents, surcharge_cents, total_cents,
  sent_at, viewed_at, responded_at, approved_at) on public.quotes to authenticated;

-- links públicos: criação e revogação só via RPC
revoke insert, update, delete on public.quote_public_links from authenticated;
revoke update, delete on public.quote_activities, public.ai_generations from authenticated;
