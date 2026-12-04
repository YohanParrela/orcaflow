-- Correções da auditoria de segurança de 04/12/2026 (orçamentos, link público, privilégios).
--   M4  cliente aprovava orçamento vencido depois de pedir alteração
--   M5  orçamento enviado mudava de conteúdo sem nova versão
--   B1  membro mudava status e totais direto pela API
--   B2  IP e navegador da resposta eram escolhidos por quem chamava a RPC
--   B3  orçamento enviado podia ser reaproveitado para outro cliente (limite do plano)
--   B4  logo_path aceitava qualquer texto; SVG no bucket público
--   B5  orçamento podia apontar cliente/item de catálogo de outra empresa
--   B6  plan_limit revelava o plano de qualquer empresa
--   B7  pedidos de alteração repetidos geravam avisos e e-mails em série
--   B8  TRUNCATE/TRIGGER/REFERENCES sobrando para as roles da API

-- ─── B8: privilégios que a API nunca usa (TRUNCATE ignora RLS) ──────────────
revoke truncate, trigger, references on all tables in schema public from anon, authenticated;
alter default privileges in schema public revoke truncate, trigger, references on tables from anon, authenticated;

-- ─── B6: plan_limit é só para uso interno das outras funções ───────────────
revoke execute on function public.plan_limit(uuid, text) from public, anon, authenticated;

-- ─── B1: orçamentos e itens só mudam pelas RPCs ─────────────────────────────
-- (excluir orçamento continua direto, só para dono/admin, pela política quotes_delete)
revoke insert, update on public.quotes from authenticated;
revoke insert, update, delete on public.quote_items from authenticated;

-- Totais coerentes mesmo para quem escrever pelo banco: total = subtotal − desconto + acréscimo,
-- e total do item = quantidade × preço arredondado ao centavo (como src/modules/quotes/calc.ts).
alter table public.quotes add constraint quotes_total_consistent
  check (total_cents = subtotal_cents - discount_cents + surcharge_cents and discount_cents <= subtotal_cents);
alter table public.quote_items add constraint quote_items_total_consistent
  check (total_cents = round(quantity_milli::numeric * unit_price_cents / 1000));

-- ─── M5: editar orçamento já enviado gera nova versão ───────────────────────
-- approved/rejected/changes_requested/expired: nova versão em rascunho (como antes).
-- sent/viewed/awaiting_response: nova versão no mesmo status; o link continua valendo e
-- uma resposta dada à versão anterior é recusada (respond_public_quote confere a versão).
create or replace function public.create_quote_revision(p_quote_id uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_q public.quotes;
begin
  select * into v_q from public.quotes where id = p_quote_id for update;
  if not found or not public.is_org_member(v_q.organization_id) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_q.status = 'draft' then
    return v_q.version;
  end if;
  insert into public.quote_versions (quote_id, organization_id, version, reason, snapshot)
    values (v_q.id, v_q.organization_id, v_q.version, 'superseded', public.quote_snapshot(v_q.id))
    on conflict do nothing;
  if v_q.status in ('approved', 'rejected', 'changes_requested', 'expired') then
    update public.quotes set version = version + 1, status = 'draft', approved_at = null, responded_at = null
      where id = v_q.id;
  else
    update public.quotes set version = version + 1 where id = v_q.id;
  end if;
  insert into public.quote_activities (quote_id, organization_id, event, data)
    values (v_q.id, v_q.organization_id, 'revision_created', jsonb_build_object('version', v_q.version + 1));
  return v_q.version + 1;
end $$;

-- ─── save_quote: security definer, com as checagens que antes ficavam na action ─
create or replace function public.save_quote(p_quote_id uuid, p_org uuid, p_data jsonb, p_items jsonb)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := p_quote_id;
  v_item jsonb;
  v_pos int := 0;
  v_sum bigint := 0;
  v_client uuid := (p_data ->> 'client_id')::uuid;
  v_cur public.quotes;
begin
  if auth.uid() is null or not public.is_org_member(p_org) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  -- B5: cliente e itens do catálogo precisam ser da mesma empresa
  if v_client is not null and not exists (
    select 1 from public.clients c where c.id = v_client and c.organization_id = p_org
  ) then
    raise exception 'CLIENT_NOT_FOUND' using errcode = 'P0002';
  end if;

  select coalesce(sum((i ->> 'total_cents')::bigint), 0) into v_sum from jsonb_array_elements(p_items) i;
  if v_sum <> (p_data ->> 'subtotal_cents')::bigint then
    raise exception 'SUBTOTAL_MISMATCH' using errcode = 'P0001';
  end if;

  if v_id is null then
    insert into public.quotes (
      organization_id, client_id, client_snapshot, title, description, issue_date, valid_until,
      execution_time, payment_terms, commercial_terms, warranty, notes,
      discount_type, discount_value, surcharge_type, surcharge_value,
      subtotal_cents, discount_cents, surcharge_cents, total_cents, ai_generated, created_by
    ) values (
      p_org, v_client, coalesce(p_data -> 'client_snapshot', '{}'::jsonb),
      p_data ->> 'title', p_data ->> 'description',
      coalesce((p_data ->> 'issue_date')::date, current_date), (p_data ->> 'valid_until')::date,
      p_data ->> 'execution_time', p_data ->> 'payment_terms', p_data ->> 'commercial_terms',
      p_data ->> 'warranty', p_data ->> 'notes',
      (p_data ->> 'discount_type')::public.adjustment_type, coalesce((p_data ->> 'discount_value')::bigint, 0),
      (p_data ->> 'surcharge_type')::public.adjustment_type, coalesce((p_data ->> 'surcharge_value')::bigint, 0),
      (p_data ->> 'subtotal_cents')::bigint, (p_data ->> 'discount_cents')::bigint,
      (p_data ->> 'surcharge_cents')::bigint, (p_data ->> 'total_cents')::bigint,
      coalesce((p_data ->> 'ai_generated')::boolean, false), auth.uid()
    ) returning id into v_id;
    insert into public.quote_activities (quote_id, organization_id, event, data)
      values (v_id, p_org, 'created', jsonb_build_object('ai', coalesce((p_data ->> 'ai_generated')::boolean, false)));
  else
    select * into v_cur from public.quotes where id = v_id and organization_id = p_org for update;
    if not found then
      raise exception 'NOT_FOUND' using errcode = 'P0002';
    end if;
    -- B3: um orçamento já enviado continua sendo daquele cliente (para outro, duplique)
    if v_cur.sent_at is not null and v_cur.client_id is not null and v_client is distinct from v_cur.client_id then
      raise exception 'CLIENT_LOCKED' using errcode = 'P0001';
    end if;
    -- M5: guarda a versão anterior e abre a próxima (rascunho não gera versão)
    perform public.create_quote_revision(v_id);

    update public.quotes set
      client_id = v_client,
      client_snapshot = coalesce(p_data -> 'client_snapshot', '{}'::jsonb),
      title = p_data ->> 'title',
      description = p_data ->> 'description',
      issue_date = coalesce((p_data ->> 'issue_date')::date, issue_date),
      valid_until = (p_data ->> 'valid_until')::date,
      execution_time = p_data ->> 'execution_time',
      payment_terms = p_data ->> 'payment_terms',
      commercial_terms = p_data ->> 'commercial_terms',
      warranty = p_data ->> 'warranty',
      notes = p_data ->> 'notes',
      discount_type = (p_data ->> 'discount_type')::public.adjustment_type,
      discount_value = coalesce((p_data ->> 'discount_value')::bigint, 0),
      surcharge_type = (p_data ->> 'surcharge_type')::public.adjustment_type,
      surcharge_value = coalesce((p_data ->> 'surcharge_value')::bigint, 0),
      subtotal_cents = (p_data ->> 'subtotal_cents')::bigint,
      discount_cents = (p_data ->> 'discount_cents')::bigint,
      surcharge_cents = (p_data ->> 'surcharge_cents')::bigint,
      total_cents = (p_data ->> 'total_cents')::bigint
    where id = v_id;
    delete from public.quote_items where quote_id = v_id;
    insert into public.quote_activities (quote_id, organization_id, event) values (v_id, p_org, 'updated');
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    insert into public.quote_items (
      quote_id, organization_id, position, catalog_item_id, kind, description, unit,
      quantity_milli, unit_price_cents, total_cents
    ) values (
      v_id, p_org, v_pos,
      (select c.id from public.catalog_items c
        where c.id = (v_item ->> 'catalog_item_id')::uuid and c.organization_id = p_org),
      coalesce((v_item ->> 'kind')::public.item_kind, 'service'),
      v_item ->> 'description', coalesce(v_item ->> 'unit', 'un'),
      (v_item ->> 'quantity_milli')::bigint, (v_item ->> 'unit_price_cents')::bigint,
      (v_item ->> 'total_cents')::bigint
    );
    v_pos := v_pos + 1;
  end loop;

  return v_id;
end $$;

-- ─── duplicate_quote: definer (quotes não aceita mais INSERT direto) ────────
create or replace function public.duplicate_quote(p_quote_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_src public.quotes;
  v_new uuid;
begin
  select * into v_src from public.quotes where id = p_quote_id;
  if not found or auth.uid() is null or not public.is_org_member(v_src.organization_id) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  insert into public.quotes (
    organization_id, client_id, client_snapshot, title, description, valid_until,
    execution_time, payment_terms, commercial_terms, warranty, notes,
    discount_type, discount_value, surcharge_type, surcharge_value,
    subtotal_cents, discount_cents, surcharge_cents, total_cents, created_by
  ) values (
    v_src.organization_id, v_src.client_id, v_src.client_snapshot, left(v_src.title || ' (cópia)', 200), v_src.description,
    case when v_src.valid_until is not null
      then current_date + greatest(v_src.valid_until - v_src.issue_date, 1) end,
    v_src.execution_time, v_src.payment_terms, v_src.commercial_terms, v_src.warranty, v_src.notes,
    v_src.discount_type, v_src.discount_value, v_src.surcharge_type, v_src.surcharge_value,
    v_src.subtotal_cents, v_src.discount_cents, v_src.surcharge_cents, v_src.total_cents, auth.uid()
  ) returning id into v_new;

  insert into public.quote_items (quote_id, organization_id, position, catalog_item_id, kind, description, unit,
    quantity_milli, unit_price_cents, total_cents)
  select v_new, organization_id, position, catalog_item_id, kind, description, unit,
    quantity_milli, unit_price_cents, total_cents
  from public.quote_items where quote_id = p_quote_id;

  insert into public.quote_activities (quote_id, organization_id, event, data)
    values (v_new, v_src.organization_id, 'duplicated', jsonb_build_object('from', v_src.code));
  return v_new;
end $$;

-- ─── B1: mudança manual de status com as regras de transição no banco ───────
-- (mesmas regras de src/modules/quotes/status.ts)
create function public.set_quote_status(p_quote_id uuid, p_status public.quote_status)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_q public.quotes;
  v_ok boolean;
begin
  select * into v_q from public.quotes where id = p_quote_id for update;
  if not found or auth.uid() is null or not public.is_org_member(v_q.organization_id) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_q.status = p_status then
    return;
  end if;
  v_ok := case v_q.status
    when 'sent' then p_status in ('awaiting_response', 'approved', 'rejected', 'changes_requested')
    when 'viewed' then p_status in ('awaiting_response', 'approved', 'rejected', 'changes_requested')
    when 'awaiting_response' then p_status in ('sent', 'approved', 'rejected', 'changes_requested')
    when 'changes_requested' then p_status in ('awaiting_response', 'approved', 'rejected')
    when 'rejected' then p_status in ('awaiting_response')
    else false end;
  if not v_ok then
    raise exception 'INVALID_TRANSITION' using errcode = 'P0001';
  end if;
  update public.quotes set
    status = p_status,
    approved_at = case when p_status = 'approved' then now()
                       when p_status = 'awaiting_response' then null else approved_at end,
    responded_at = case when p_status in ('approved', 'rejected', 'changes_requested') then now() else responded_at end
  where id = v_q.id;
  insert into public.quote_activities (quote_id, organization_id, actor_type, actor_id, event, data)
    values (v_q.id, v_q.organization_id, 'user', auth.uid(), 'status_changed',
      jsonb_build_object('from', v_q.status, 'to', p_status));
end $$;

revoke execute on function public.set_quote_status(uuid, public.quote_status) from public, anon;
grant execute on function public.set_quote_status(uuid, public.quote_status) to authenticated;

-- ─── M4: pedido de alteração também vence ───────────────────────────────────
create or replace function public.expire_overdue_quotes(p_quote_id uuid default null)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_count int;
begin
  with expired as (
    update public.quotes set status = 'expired'
    where status in ('sent', 'viewed', 'awaiting_response', 'changes_requested')
      and valid_until is not null
      and valid_until < (now() at time zone 'America/Sao_Paulo')::date
      and (p_quote_id is null or id = p_quote_id)
    returning id, organization_id
  ), log as (
    insert into public.quote_activities (quote_id, organization_id, actor_type, actor_id, event)
    select id, organization_id, 'system', null, 'expired' from expired
    returning 1
  )
  select count(*) into v_count from log;
  return v_count;
end $$;

create or replace function public.expire_org_quotes(p_org uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_count int;
begin
  if not public.is_org_member(p_org) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  with expired as (
    update public.quotes set status = 'expired'
    where organization_id = p_org
      and status in ('sent', 'viewed', 'awaiting_response', 'changes_requested')
      and valid_until is not null
      and valid_until < (now() at time zone 'America/Sao_Paulo')::date
    returning id, organization_id
  ), log as (
    insert into public.quote_activities (quote_id, organization_id, actor_type, actor_id, event)
    select id, organization_id, 'system', null, 'expired' from expired
    returning 1
  )
  select count(*) into v_count from log;
  return v_count;
end $$;

-- ─── Resposta do cliente: só pelo servidor do app, conferindo versão e validade ─
-- B2: o IP (com hash) e o navegador vêm do servidor; a RPC deixa de ser chamável por anon.
-- M5: p_version é a versão que a página mostrou; se a empresa editou depois, recusa.
-- B7: um pedido de alteração por versão.
drop function public.respond_public_quote(text, public.response_action, text, text, text, text);

create function public.respond_public_quote(
  p_token text,
  p_action public.response_action,
  p_name text,
  p_message text,
  p_version int,
  p_ip_hash text default null,
  p_user_agent text default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_link public.quote_public_links;
  v_q public.quotes;
  v_name text := nullif(trim(p_name), '');
  v_msg text := nullif(trim(p_message), '');
begin
  v_link := public.resolve_public_link(p_token);
  if v_link.id is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if not public.hit_rate_limit('pub:respond:' || v_link.token_hash, 10, 3600) then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;

  perform public.expire_overdue_quotes(v_link.quote_id);
  select * into v_q from public.quotes where id = v_link.quote_id for update;

  if v_q.status not in ('sent', 'viewed', 'awaiting_response', 'changes_requested') then
    raise exception 'INVALID_STATUS' using errcode = 'P0001', hint = v_q.status::text;
  end if;
  if v_q.valid_until is not null and v_q.valid_until < (now() at time zone 'America/Sao_Paulo')::date then
    raise exception 'INVALID_STATUS' using errcode = 'P0001', hint = 'expired';
  end if;
  if p_version is null or p_version <> v_q.version then
    raise exception 'QUOTE_CHANGED' using errcode = 'P0001';
  end if;
  if p_action = 'changes_requested' and v_q.status = 'changes_requested' then
    raise exception 'CHANGES_ALREADY_REQUESTED' using errcode = 'P0001';
  end if;
  if v_name is null or char_length(v_name) < 2 then
    raise exception 'NAME_REQUIRED' using errcode = 'P0001';
  end if;
  if p_action = 'changes_requested' and v_msg is null then
    raise exception 'MESSAGE_REQUIRED' using errcode = 'P0001';
  end if;

  insert into public.quote_responses (quote_id, organization_id, version, action, respondent_name, message, ip_hash, user_agent)
    values (v_q.id, v_q.organization_id, v_q.version, p_action, left(v_name, 160), left(v_msg, 2000),
      left(p_ip_hash, 128), left(p_user_agent, 300));

  update public.quotes set
    status = p_action::text::public.quote_status,
    responded_at = now(),
    approved_at = case when p_action = 'approved' then now() else null end,
    viewed_at = coalesce(viewed_at, now())
  where id = v_q.id;

  if p_action = 'approved' then
    insert into public.quote_versions (quote_id, organization_id, version, reason, snapshot)
      values (v_q.id, v_q.organization_id, v_q.version, 'approved', public.quote_snapshot(v_q.id))
      on conflict do nothing;
  end if;

  insert into public.quote_activities (quote_id, organization_id, actor_type, actor_id, event, data)
    values (v_q.id, v_q.organization_id, 'client', null, 'client_' || p_action::text,
      jsonb_build_object('name', left(v_name, 160), 'version', v_q.version));

  return jsonb_build_object('status', p_action, 'at', now());
end $$;

revoke execute on function public.respond_public_quote(text, public.response_action, text, text, int, text, text) from public, anon, authenticated;
grant execute on function public.respond_public_quote(text, public.response_action, text, text, int, text, text) to service_role;

-- Visualização: também só pelo servidor (evita que qualquer um infle contadores e avisos).
revoke execute on function public.mark_public_quote_viewed(text) from public, anon, authenticated;
grant execute on function public.mark_public_quote_viewed(text) to service_role;

-- ─── B4: logotipo só dentro da pasta da empresa; sem SVG ────────────────────
alter table public.organizations add constraint organizations_logo_path_own_folder
  check (logo_path is null or (
    logo_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9_-][A-Za-z0-9._-]{0,99}$'
    and split_part(logo_path, '/', 1) = id::text
    and position('..' in logo_path) = 0
  ));

update storage.buckets set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']
  where id = 'logos';
