-- OrçaFlow — Row Level Security, privilégios, storage e agendamentos

-- ─── RLS em todas as tabelas ────────────────────────────────────────────────
alter table public.plans enable row level security;
alter table public.profiles enable row level security;
alter table public.organizations enable row level security;
alter table public.memberships enable row level security;
alter table public.usage_counters enable row level security;
alter table public.org_counters enable row level security;
alter table public.clients enable row level security;
alter table public.catalog_categories enable row level security;
alter table public.catalog_items enable row level security;
alter table public.quotes enable row level security;
alter table public.quote_items enable row level security;
alter table public.quote_versions enable row level security;
alter table public.quote_public_links enable row level security;
alter table public.quote_responses enable row level security;
alter table public.quote_activities enable row level security;
alter table public.ai_generations enable row level security;
alter table public.rate_limits enable row level security;

-- ─── Privilégios base ───────────────────────────────────────────────────────
-- anon não acessa nenhuma tabela diretamente: só as RPCs públicas abaixo.
revoke all on all tables in schema public from anon;
revoke all on public.org_counters, public.rate_limits from authenticated;
revoke insert, update, delete on public.plans, public.usage_counters, public.quote_versions,
  public.quote_responses, public.memberships from authenticated;
grant select on public.plans to anon;

-- organizations: usuários não podem alterar plano, id nem datas de sistema
revoke insert, update, delete on public.organizations from authenticated;
grant update (name, trade_name, document, email, phone, whatsapp, website, address, logo_path,
  brand_color, defaults, onboarded_at) on public.organizations to authenticated;

-- quotes: número, código, empresa e autor são imutáveis
revoke update on public.quotes from authenticated;
grant update (client_id, client_snapshot, title, description, status, issue_date, valid_until,
  execution_time, payment_terms, commercial_terms, warranty, notes, discount_type, discount_value,
  surcharge_type, surcharge_value, subtotal_cents, discount_cents, surcharge_cents, total_cents,
  sent_at, viewed_at, responded_at, approved_at) on public.quotes to authenticated;

-- links públicos: criação só via RPC (gera o token); revogação via RPC
revoke insert, update, delete on public.quote_public_links from authenticated;
revoke update, delete on public.quote_activities, public.ai_generations from authenticated;

-- ─── Políticas ──────────────────────────────────────────────────────────────
create policy plans_read on public.plans for select to anon, authenticated using (is_public);

create policy profiles_self on public.profiles for select to authenticated
  using (id = auth.uid() or exists (
    select 1 from public.memberships a join public.memberships b on a.organization_id = b.organization_id
    where a.user_id = auth.uid() and b.user_id = profiles.id));
create policy profiles_update_self on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy organizations_read on public.organizations for select to authenticated
  using (public.is_org_member(id));
create policy organizations_update on public.organizations for update to authenticated
  using (public.has_org_role(id, array['owner', 'admin']::public.member_role[]))
  with check (public.has_org_role(id, array['owner', 'admin']::public.member_role[]));

create policy memberships_read on public.memberships for select to authenticated
  using (user_id = auth.uid() or public.is_org_member(organization_id));

create policy usage_read on public.usage_counters for select to authenticated
  using (public.is_org_member(organization_id));

-- Tabelas de negócio: acesso total para membros da empresa
do $$
declare
  t text;
begin
  foreach t in array array['clients', 'catalog_categories', 'catalog_items', 'quotes', 'quote_items'] loop
    execute format('create policy %1$s_select on public.%1$s for select to authenticated using (public.is_org_member(organization_id))', t);
    execute format('create policy %1$s_insert on public.%1$s for insert to authenticated with check (public.is_org_member(organization_id))', t);
    execute format('create policy %1$s_update on public.%1$s for update to authenticated using (public.is_org_member(organization_id)) with check (public.is_org_member(organization_id))', t);
    execute format('create policy %1$s_delete on public.%1$s for delete to authenticated using (public.is_org_member(organization_id))', t);
  end loop;
end $$;

-- Exclusão de orçamentos só para owner/admin (preparado para Business)
drop policy quotes_delete on public.quotes;
create policy quotes_delete on public.quotes for delete to authenticated
  using (public.has_org_role(organization_id, array['owner', 'admin']::public.member_role[]));

create policy quote_versions_read on public.quote_versions for select to authenticated
  using (public.is_org_member(organization_id));
create policy quote_links_read on public.quote_public_links for select to authenticated
  using (public.is_org_member(organization_id));
create policy quote_responses_read on public.quote_responses for select to authenticated
  using (public.is_org_member(organization_id));
create policy quote_activities_read on public.quote_activities for select to authenticated
  using (public.is_org_member(organization_id));
create policy quote_activities_insert on public.quote_activities for insert to authenticated
  with check (public.is_org_member(organization_id) and actor_type = 'user' and actor_id = auth.uid());
create policy ai_generations_read on public.ai_generations for select to authenticated
  using (public.is_org_member(organization_id));
create policy ai_generations_insert on public.ai_generations for insert to authenticated
  with check (public.is_org_member(organization_id) and user_id = auth.uid());

-- ─── Funções: execução explícita ────────────────────────────────────────────
revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;
revoke execute on function public.hit_rate_limit(text, int, int) from authenticated;
revoke execute on function public.expire_overdue_quotes(uuid) from authenticated;
revoke execute on function public.resolve_public_link(text) from authenticated;
revoke execute on function public.quote_snapshot(uuid) from authenticated;
-- RPCs públicas (página do cliente)
grant execute on function public.get_public_quote(text) to anon, authenticated;
grant execute on function public.mark_public_quote_viewed(text) to anon, authenticated;
grant execute on function public.respond_public_quote(text, public.response_action, text, text, text, text) to anon, authenticated;

alter default privileges in schema public revoke execute on functions from public, anon;

-- ─── Storage: logotipos ─────────────────────────────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('logos', 'logos', true, 2097152, array['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy logos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'logos'
    and public.has_org_role(((storage.foldername(name))[1])::uuid, array['owner', 'admin']::public.member_role[]));
create policy logos_update on storage.objects for update to authenticated
  using (bucket_id = 'logos'
    and public.has_org_role(((storage.foldername(name))[1])::uuid, array['owner', 'admin']::public.member_role[]));
create policy logos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'logos'
    and public.has_org_role(((storage.foldername(name))[1])::uuid, array['owner', 'admin']::public.member_role[]));

-- ─── Agendamento diário de expiração (pg_cron, se disponível) ───────────────
do $$
begin
  create extension if not exists pg_cron;
  perform cron.schedule('orcaflow-expire-quotes', '15 6 * * *', 'select public.expire_overdue_quotes()');
exception when others then
  raise notice 'pg_cron indisponível (%). A expiração também ocorre sob demanda.', sqlerrm;
end $$;
