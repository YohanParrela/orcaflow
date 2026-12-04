-- Cobrança recorrente pelo Asaas.
-- organizations.plan_id continua sendo o plano EFETIVO (o que os limites usam);
-- só o servidor (webhook, com service role) e o rebaixamento diário o alteram.

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null unique references public.organizations (id) on delete cascade,
  plan_id text not null references public.plans (id) check (plan_id <> 'free'),
  status text not null default 'pending' check (status in ('pending', 'active', 'past_due', 'canceled')),
  asaas_customer_id text not null,
  asaas_subscription_id text unique,
  current_period_end date,
  grace_until date,
  last_invoice_url text,
  billing_name text,
  billing_document text,
  billing_email text,
  canceled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger subscriptions_updated_at before update on public.subscriptions
  for each row execute function public.set_updated_at();

-- Eventos recebidos do Asaas: idempotência (event_id) e auditoria.
create table public.billing_events (
  event_id text primary key,
  event text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  error text
);

-- Avisos de cobrança usam o mesmo sino, sem orçamento associado.
alter table public.notifications alter column quote_id drop not null;
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in (
  'quote_viewed', 'quote_approved', 'quote_rejected', 'quote_changes_requested',
  'billing_paid', 'billing_overdue', 'billing_downgraded'
));

-- ─── Acesso ─────────────────────────────────────────────────────────────────
alter table public.subscriptions enable row level security;
alter table public.billing_events enable row level security;

revoke all on public.subscriptions, public.billing_events from anon, authenticated;
grant select on public.subscriptions to authenticated;
grant select, insert, update, delete on public.subscriptions, public.billing_events to service_role;

-- Dados de cobrança (CPF/CNPJ, e-mail) só para o dono da empresa.
create policy subscriptions_owner_read on public.subscriptions for select to authenticated
  using (public.has_org_role(organization_id, array['owner']::public.member_role[]));

-- ─── Aplicação atômica de um evento (chamada pelo webhook, service role) ────
create or replace function public.apply_billing_state(
  p_subscription_id uuid,
  p_status text,
  p_period_end date,
  p_grace_until date,
  p_invoice_url text,
  p_effective_plan text,
  p_notify text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_sub public.subscriptions;
begin
  update public.subscriptions set
    status = p_status,
    current_period_end = p_period_end,
    grace_until = p_grace_until,
    last_invoice_url = coalesce(p_invoice_url, last_invoice_url),
    canceled_at = case when p_status = 'canceled' then coalesce(canceled_at, now()) else null end
  where id = p_subscription_id
  returning * into v_sub;
  if v_sub.id is null then
    raise exception 'SUBSCRIPTION_NOT_FOUND' using errcode = 'P0002';
  end if;
  if p_effective_plan is not null then
    update public.organizations set plan_id = p_effective_plan where id = v_sub.organization_id;
  end if;
  if p_notify is not null then
    insert into public.notifications (organization_id, user_id, kind)
    select v_sub.organization_id, m.user_id, p_notify
    from public.memberships m
    where m.organization_id = v_sub.organization_id and m.role = 'owner';
  end if;
end $$;

-- ─── Rebaixamento diário: fim da tolerância ou do período pago ──────────────
create or replace function public.apply_billing_downgrades()
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_today date := (now() at time zone 'America/Sao_Paulo')::date;
  v_count int := 0;
  r record;
begin
  for r in
    select s.organization_id
    from public.subscriptions s
    join public.organizations o on o.id = s.organization_id
    where o.plan_id <> 'free'
      and ((s.status = 'past_due' and s.grace_until < v_today)
        or (s.status = 'canceled' and (s.current_period_end is null or s.current_period_end < v_today)))
  loop
    update public.organizations set plan_id = 'free' where id = r.organization_id;
    insert into public.notifications (organization_id, user_id, kind)
    select r.organization_id, m.user_id, 'billing_downgraded'
    from public.memberships m where m.organization_id = r.organization_id and m.role = 'owner';
    v_count := v_count + 1;
  end loop;
  return v_count;
end $$;

revoke execute on function public.apply_billing_state(uuid, text, date, date, text, text, text) from public, anon, authenticated;
revoke execute on function public.apply_billing_downgrades() from public, anon, authenticated;
grant execute on function public.apply_billing_state(uuid, text, date, date, text, text, text) to service_role;
grant execute on function public.apply_billing_downgrades() to service_role;

do $$
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('orcaflow-billing-downgrades', '0 7 * * *', 'select public.apply_billing_downgrades()');
  end if;
end $$;
