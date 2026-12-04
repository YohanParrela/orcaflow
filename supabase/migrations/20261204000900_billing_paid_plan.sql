-- Cobrança: o plano só sobe com pagamento que cubra o preço, e cancelar volta ao plano pago.
-- (auditoria de segurança de 04/12/2026, achado M1)
--
-- price_cents: valor mensal combinado com o Asaas para esta assinatura (o que o cliente paga).
-- paid_plan_id: plano cujo preço foi de fato pago no período atual. Trocar de plano muda
-- plan_id na hora, mas cancelar (ou um estorno) devolve a empresa ao plano pago.

alter table public.subscriptions
  add column price_cents bigint check (price_cents > 0),
  add column paid_plan_id text references public.plans (id) check (paid_plan_id <> 'free');

update public.subscriptions s set price_cents = p.price_cents
  from public.plans p where p.id = s.plan_id;

update public.subscriptions set paid_plan_id = plan_id
  where status in ('active', 'past_due')
     or (status = 'canceled' and current_period_end >= (now() at time zone 'America/Sao_Paulo')::date);

alter table public.subscriptions alter column price_cents set not null;

-- Nova assinatura de apply_billing_state: grava também o plano pago.
drop function public.apply_billing_state(uuid, text, date, date, text, text, text);

create function public.apply_billing_state(
  p_subscription_id uuid,
  p_status text,
  p_period_end date,
  p_grace_until date,
  p_invoice_url text,
  p_effective_plan text,
  p_notify text,
  p_paid_plan text
) returns void language plpgsql security definer set search_path = '' as $$
declare
  v_sub public.subscriptions;
begin
  update public.subscriptions set
    status = p_status,
    current_period_end = p_period_end,
    grace_until = p_grace_until,
    last_invoice_url = coalesce(p_invoice_url, last_invoice_url),
    paid_plan_id = p_paid_plan,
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

revoke execute on function public.apply_billing_state(uuid, text, date, date, text, text, text, text) from public, anon, authenticated;
grant execute on function public.apply_billing_state(uuid, text, date, date, text, text, text, text) to service_role;
