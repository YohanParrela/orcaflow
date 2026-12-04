-- Avisos para a equipe quando o cliente abre ou responde um orçamento.
-- Gerados no banco (triggers) para que nenhuma resposta fique sem aviso.

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  quote_id uuid not null references public.quotes (id) on delete cascade,
  kind text not null check (kind in ('quote_viewed', 'quote_approved', 'quote_rejected', 'quote_changes_requested')),
  actor_name text check (char_length(actor_name) <= 160),
  message text check (char_length(message) <= 2000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- Preferência por usuário: e-mail quando um cliente responder
alter table public.profiles add column email_notifications boolean not null default true;

-- ─── Triggers ───────────────────────────────────────────────────────────────
create or replace function public.notify_quote_response()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (organization_id, user_id, quote_id, kind, actor_name, message)
  select new.organization_id, m.user_id, new.quote_id, 'quote_' || new.action::text,
         nullif(trim(new.respondent_name), ''), nullif(trim(new.message), '')
  from public.memberships m
  where m.organization_id = new.organization_id;
  return new;
end $$;

create trigger quote_responses_notify after insert on public.quote_responses
  for each row execute function public.notify_quote_response();

create or replace function public.notify_quote_first_view()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.notifications (organization_id, user_id, quote_id, kind, actor_name)
  select new.organization_id, m.user_id, new.id, 'quote_viewed', nullif(trim(new.client_snapshot ->> 'name'), '')
  from public.memberships m
  where m.organization_id = new.organization_id;
  return new;
end $$;

create trigger quotes_notify_first_view after update of viewed_at on public.quotes
  for each row when (old.viewed_at is null and new.viewed_at is not null)
  execute function public.notify_quote_first_view();

revoke execute on function public.notify_quote_response() from public, anon, authenticated;
revoke execute on function public.notify_quote_first_view() from public, anon, authenticated;

-- ─── Acesso: cada usuário vê e marca como lidos só os próprios avisos ───────
alter table public.notifications enable row level security;

revoke all on public.notifications from anon, authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;
grant select, insert, update, delete on public.notifications to service_role;

create policy notifications_read on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy notifications_mark_read on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Limpeza: avisos lidos com mais de 90 dias (junto com a expiração diária)
do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('orcaflow-clean-notifications', '30 6 * * *',
      $q$delete from public.notifications where read_at is not null and read_at < now() - interval '90 days'$q$);
  end if;
end $$;
