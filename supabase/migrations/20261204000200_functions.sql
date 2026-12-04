-- OrçaFlow — funções de domínio, triggers e RPCs

-- ─── Autorização ────────────────────────────────────────────────────────────
create or replace function public.is_org_member(p_org uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = p_org and m.user_id = auth.uid()
  );
$$;

create or replace function public.has_org_role(p_org uuid, p_roles public.member_role[])
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.memberships m
    where m.organization_id = p_org and m.user_id = auth.uid() and m.role = any (p_roles)
  );
$$;

create or replace function public.current_period()
returns text language sql stable as $$
  select to_char(now() at time zone 'America/Sao_Paulo', 'YYYY-MM');
$$;

create or replace function public.plan_limit(p_org uuid, p_key text)
returns bigint language sql stable security definer set search_path = '' as $$
  select (p.limits ->> p_key)::bigint
  from public.organizations o join public.plans p on p.id = o.plan_id
  where o.id = p_org;
$$;

-- ─── Novo usuário → perfil ──────────────────────────────────────────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ─── Criação da empresa (onboarding) ────────────────────────────────────────
create or replace function public.create_organization(p_name text, p_trade_name text default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_org uuid;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  if exists (select 1 from public.memberships where user_id = v_uid) then
    raise exception 'ALREADY_HAS_ORGANIZATION' using errcode = 'P0001';
  end if;
  insert into public.organizations (name, trade_name)
  values (trim(p_name), nullif(trim(p_trade_name), ''))
  returning id into v_org;
  insert into public.memberships (organization_id, user_id, role) values (v_org, v_uid, 'owner');
  insert into public.org_counters (organization_id) values (v_org);
  return v_org;
end $$;

-- ─── Orçamentos: numeração, limite do plano e consistência ──────────────────
create or replace function public.quotes_before_insert()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_limit bigint;
  v_used int;
  v_period text := public.current_period();
begin
  -- limite mensal do plano
  v_limit := public.plan_limit(new.organization_id, 'quotes_per_month');
  insert into public.usage_counters (organization_id, period) values (new.organization_id, v_period)
    on conflict do nothing;
  select quotes_created into v_used from public.usage_counters
    where organization_id = new.organization_id and period = v_period for update;
  if v_limit is not null and v_used >= v_limit then
    raise exception 'PLAN_LIMIT_QUOTES' using errcode = 'P0001',
      hint = format('Limite de %s orçamentos/mês atingido', v_limit);
  end if;
  update public.usage_counters set quotes_created = quotes_created + 1
    where organization_id = new.organization_id and period = v_period;

  -- numeração sequencial por empresa
  insert into public.org_counters (organization_id) values (new.organization_id) on conflict do nothing;
  update public.org_counters set last_quote_number = last_quote_number + 1
    where organization_id = new.organization_id
    returning last_quote_number into new.number;
  new.code := 'ORC-' || to_char(now() at time zone 'America/Sao_Paulo', 'YYYY') || '-' || lpad(new.number::text, 4, '0');
  new.created_by := coalesce(new.created_by, auth.uid());
  return new;
end $$;

create trigger quotes_before_insert before insert on public.quotes
  for each row execute function public.quotes_before_insert();

create or replace function public.prevent_immutable_changes()
returns trigger language plpgsql as $$
begin
  if new.organization_id <> old.organization_id then
    raise exception 'IMMUTABLE_ORGANIZATION' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger quotes_immutable before update on public.quotes
  for each row execute function public.prevent_immutable_changes();
create trigger clients_immutable before update on public.clients
  for each row execute function public.prevent_immutable_changes();
create trigger catalog_items_immutable before update on public.catalog_items
  for each row execute function public.prevent_immutable_changes();

-- Itens herdam a empresa do orçamento (impede apontar item para outra empresa)
create or replace function public.quote_items_set_org()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select organization_id into new.organization_id from public.quotes where id = new.quote_id;
  return new;
end $$;

create trigger quote_items_set_org before insert or update on public.quote_items
  for each row execute function public.quote_items_set_org();

-- ─── Salvar orçamento + itens de forma atômica (respeita RLS) ───────────────
-- Os valores financeiros chegam já calculados pelo servidor da aplicação
-- (src/modules/quotes/calc.ts); aqui conferimos a soma dos itens.
create or replace function public.save_quote(p_quote_id uuid, p_org uuid, p_data jsonb, p_items jsonb)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_id uuid := p_quote_id;
  v_item jsonb;
  v_pos int := 0;
  v_sum bigint := 0;
begin
  if not public.is_org_member(p_org) then
    raise exception 'FORBIDDEN' using errcode = '42501';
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
      subtotal_cents, discount_cents, surcharge_cents, total_cents, ai_generated
    ) values (
      p_org, (p_data ->> 'client_id')::uuid, coalesce(p_data -> 'client_snapshot', '{}'::jsonb),
      p_data ->> 'title', p_data ->> 'description',
      coalesce((p_data ->> 'issue_date')::date, current_date), (p_data ->> 'valid_until')::date,
      p_data ->> 'execution_time', p_data ->> 'payment_terms', p_data ->> 'commercial_terms',
      p_data ->> 'warranty', p_data ->> 'notes',
      (p_data ->> 'discount_type')::public.adjustment_type, coalesce((p_data ->> 'discount_value')::bigint, 0),
      (p_data ->> 'surcharge_type')::public.adjustment_type, coalesce((p_data ->> 'surcharge_value')::bigint, 0),
      (p_data ->> 'subtotal_cents')::bigint, (p_data ->> 'discount_cents')::bigint,
      (p_data ->> 'surcharge_cents')::bigint, (p_data ->> 'total_cents')::bigint,
      coalesce((p_data ->> 'ai_generated')::boolean, false)
    ) returning id into v_id;
    insert into public.quote_activities (quote_id, organization_id, event, data)
      values (v_id, p_org, 'created', jsonb_build_object('ai', coalesce((p_data ->> 'ai_generated')::boolean, false)));
  else
    update public.quotes set
      client_id = (p_data ->> 'client_id')::uuid,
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
    where id = v_id and organization_id = p_org;
    if not found then
      raise exception 'NOT_FOUND' using errcode = 'P0002';
    end if;
    delete from public.quote_items where quote_id = v_id;
    insert into public.quote_activities (quote_id, organization_id, event) values (v_id, p_org, 'updated');
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    insert into public.quote_items (
      quote_id, organization_id, position, catalog_item_id, kind, description, unit,
      quantity_milli, unit_price_cents, total_cents
    ) values (
      v_id, p_org, v_pos, (v_item ->> 'catalog_item_id')::uuid,
      coalesce((v_item ->> 'kind')::public.item_kind, 'service'),
      v_item ->> 'description', coalesce(v_item ->> 'unit', 'un'),
      (v_item ->> 'quantity_milli')::bigint, (v_item ->> 'unit_price_cents')::bigint,
      (v_item ->> 'total_cents')::bigint
    );
    v_pos := v_pos + 1;
  end loop;

  return v_id;
end $$;

-- ─── Duplicar orçamento ─────────────────────────────────────────────────────
create or replace function public.duplicate_quote(p_quote_id uuid)
returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_src public.quotes;
  v_new uuid;
begin
  select * into v_src from public.quotes where id = p_quote_id;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  insert into public.quotes (
    organization_id, client_id, client_snapshot, title, description, valid_until,
    execution_time, payment_terms, commercial_terms, warranty, notes,
    discount_type, discount_value, surcharge_type, surcharge_value,
    subtotal_cents, discount_cents, surcharge_cents, total_cents
  ) values (
    v_src.organization_id, v_src.client_id, v_src.client_snapshot, left(v_src.title || ' (cópia)', 200), v_src.description,
    case when v_src.valid_until is not null
      then current_date + greatest(v_src.valid_until - v_src.issue_date, 1) end,
    v_src.execution_time, v_src.payment_terms, v_src.commercial_terms, v_src.warranty, v_src.notes,
    v_src.discount_type, v_src.discount_value, v_src.surcharge_type, v_src.surcharge_value,
    v_src.subtotal_cents, v_src.discount_cents, v_src.surcharge_cents, v_src.total_cents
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

-- ─── Snapshot do orçamento (para versões e página pública) ──────────────────
create or replace function public.quote_snapshot(p_quote_id uuid)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'quote', to_jsonb(q) - 'created_by',
    'items', coalesce((
      select jsonb_agg(to_jsonb(i) - 'organization_id' order by i.position)
      from public.quote_items i where i.quote_id = q.id
    ), '[]'::jsonb)
  )
  from public.quotes q where q.id = p_quote_id;
$$;

-- ─── Nova versão após aprovação ─────────────────────────────────────────────
-- Editar um orçamento aprovado abre uma nova versão (a aprovada fica preservada
-- em quote_versions) e o status volta para rascunho.
create or replace function public.create_quote_revision(p_quote_id uuid)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_q public.quotes;
begin
  select * into v_q from public.quotes where id = p_quote_id for update;
  if not found or not public.is_org_member(v_q.organization_id) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_q.status not in ('approved', 'rejected', 'changes_requested', 'expired') then
    return v_q.version;
  end if;
  insert into public.quote_versions (quote_id, organization_id, version, reason, snapshot)
    values (v_q.id, v_q.organization_id, v_q.version, 'superseded', public.quote_snapshot(v_q.id))
    on conflict do nothing;
  update public.quotes set version = version + 1, status = 'draft', approved_at = null, responded_at = null
    where id = v_q.id;
  insert into public.quote_activities (quote_id, organization_id, event, data)
    values (v_q.id, v_q.organization_id, 'revision_created', jsonb_build_object('version', v_q.version + 1));
  return v_q.version + 1;
end $$;

-- ─── Links públicos ─────────────────────────────────────────────────────────
create or replace function public.hash_token(p_token text)
returns text language sql immutable set search_path = '' as $$
  select encode(extensions.digest(convert_to(p_token, 'UTF8'), 'sha256'), 'hex');
$$;

-- Registra um novo link (revoga os anteriores) e marca o orçamento como enviado.
-- O token é gerado no servidor da aplicação; o banco recebe só o hash SHA-256
-- (para busca) e o token cifrado (para o dono poder copiar o link de novo).
create or replace function public.create_public_link(p_quote_id uuid, p_token_hash text, p_token_ciphertext text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_q public.quotes;
begin
  if p_token_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'INVALID_TOKEN' using errcode = 'P0001';
  end if;
  select * into v_q from public.quotes where id = p_quote_id for update;
  if not found or not public.is_org_member(v_q.organization_id) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if (select count(*) from public.quote_items where quote_id = v_q.id) = 0 then
    raise exception 'QUOTE_WITHOUT_ITEMS' using errcode = 'P0001';
  end if;

  update public.quote_public_links set revoked_at = now()
    where quote_id = v_q.id and revoked_at is null;

  insert into public.quote_public_links (quote_id, organization_id, token_hash, token_ciphertext)
    values (v_q.id, v_q.organization_id, p_token_hash, left(p_token_ciphertext, 500));

  update public.quotes set
    status = case
      when status = 'draft' then 'sent'::public.quote_status
      when status in ('changes_requested', 'expired') then 'awaiting_response'::public.quote_status
      else status end,
    sent_at = coalesce(sent_at, now())
  where id = v_q.id;

  insert into public.quote_activities (quote_id, organization_id, event)
    values (v_q.id, v_q.organization_id, 'link_created');
end $$;

create or replace function public.revoke_public_links(p_quote_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid;
begin
  select organization_id into v_org from public.quotes where id = p_quote_id;
  if v_org is null or not public.is_org_member(v_org) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  update public.quote_public_links set revoked_at = now()
    where quote_id = p_quote_id and revoked_at is null;
  insert into public.quote_activities (quote_id, organization_id, event)
    values (p_quote_id, v_org, 'link_revoked');
end $$;

-- ─── Expiração ──────────────────────────────────────────────────────────────
create or replace function public.expire_overdue_quotes(p_quote_id uuid default null)
returns int language plpgsql security definer set search_path = '' as $$
declare
  v_count int;
begin
  with expired as (
    update public.quotes set status = 'expired'
    where status in ('sent', 'viewed', 'awaiting_response')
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

-- ─── Rate limiting (janela fixa) ────────────────────────────────────────────
create or replace function public.hit_rate_limit(p_key text, p_limit int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  v_window timestamptz := to_timestamp(floor(extract(epoch from now()) / p_window_seconds) * p_window_seconds);
  v_count int;
begin
  insert into public.rate_limits (key, window_start, count) values (p_key, v_window, 1)
    on conflict (key, window_start) do update set count = public.rate_limits.count + 1
    returning count into v_count;
  -- limpeza oportunista
  if random() < 0.01 then
    delete from public.rate_limits where window_start < now() - interval '1 day';
  end if;
  return v_count <= p_limit;
end $$;

-- Versão para usuários autenticados: a chave é sempre amarrada ao próprio usuário.
create or replace function public.check_rate_limit(p_bucket text, p_limit int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  return public.hit_rate_limit('u:' || auth.uid()::text || ':' || left(p_bucket, 40), p_limit, p_window_seconds);
end $$;

-- ─── Página pública ─────────────────────────────────────────────────────────
create or replace function public.resolve_public_link(p_token text)
returns public.quote_public_links language sql stable security definer set search_path = '' as $$
  select * from public.quote_public_links
  where token_hash = public.hash_token(p_token) and revoked_at is null
  limit 1;
$$;

create or replace function public.get_public_quote(p_token text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_link public.quote_public_links;
  v_q public.quotes;
  v_org public.organizations;
  v_branding boolean;
begin
  if p_token is null or char_length(p_token) < 30 or char_length(p_token) > 100 then
    return null;
  end if;
  v_link := public.resolve_public_link(p_token);
  if v_link.id is null then
    return null;
  end if;
  if not public.hit_rate_limit('pub:get:' || v_link.token_hash, 240, 60) then
    raise exception 'RATE_LIMITED' using errcode = 'P0001';
  end if;

  perform public.expire_overdue_quotes(v_link.quote_id);
  select * into v_q from public.quotes where id = v_link.quote_id;
  if v_q.status = 'draft' then
    return jsonb_build_object('state', 'in_revision', 'organization', jsonb_build_object('name', coalesce(
      (select coalesce(trade_name, name) from public.organizations where id = v_q.organization_id), '')));
  end if;
  select * into v_org from public.organizations where id = v_q.organization_id;
  v_branding := coalesce((select (limits ->> 'custom_branding')::boolean from public.plans where id = v_org.plan_id), false);

  return jsonb_build_object(
    'state', 'ok',
    'organization', jsonb_build_object(
      'name', v_org.name, 'trade_name', v_org.trade_name, 'document', v_org.document,
      'email', v_org.email, 'phone', v_org.phone, 'whatsapp', v_org.whatsapp, 'website', v_org.website,
      'address', v_org.address, 'logo_path', v_org.logo_path,
      'brand_color', case when v_branding then v_org.brand_color else null end,
      'custom_branding', v_branding
    ),
    'quote', jsonb_build_object(
      'id', v_q.id, 'code', v_q.code, 'title', v_q.title, 'description', v_q.description,
      'status', v_q.status, 'issue_date', v_q.issue_date, 'valid_until', v_q.valid_until,
      'execution_time', v_q.execution_time, 'payment_terms', v_q.payment_terms,
      'commercial_terms', v_q.commercial_terms, 'warranty', v_q.warranty, 'notes', v_q.notes,
      'discount_type', v_q.discount_type, 'discount_value', v_q.discount_value,
      'surcharge_type', v_q.surcharge_type, 'surcharge_value', v_q.surcharge_value,
      'subtotal_cents', v_q.subtotal_cents, 'discount_cents', v_q.discount_cents,
      'surcharge_cents', v_q.surcharge_cents, 'total_cents', v_q.total_cents,
      'version', v_q.version, 'approved_at', v_q.approved_at, 'responded_at', v_q.responded_at,
      'client', jsonb_build_object('name', v_q.client_snapshot ->> 'name', 'company', v_q.client_snapshot ->> 'company')
    ),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'description', i.description, 'unit', i.unit, 'kind', i.kind,
        'quantity_milli', i.quantity_milli, 'unit_price_cents', i.unit_price_cents, 'total_cents', i.total_cents
      ) order by i.position) from public.quote_items i where i.quote_id = v_q.id
    ), '[]'::jsonb),
    'last_response', (
      select jsonb_build_object('action', r.action, 'respondent_name', r.respondent_name,
        'message', r.message, 'created_at', r.created_at, 'version', r.version)
      from public.quote_responses r where r.quote_id = v_q.id
      order by r.created_at desc limit 1
    )
  );
end $$;

-- Chamado pelo navegador do cliente (não por robôs de pré-visualização de links)
create or replace function public.mark_public_quote_viewed(p_token text)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_link public.quote_public_links;
  v_q public.quotes;
begin
  v_link := public.resolve_public_link(p_token);
  if v_link.id is null then
    return;
  end if;
  if not public.hit_rate_limit('pub:view:' || v_link.token_hash, 30, 3600) then
    return;
  end if;
  update public.quote_public_links set view_count = view_count + 1, last_viewed_at = now()
    where id = v_link.id;
  select * into v_q from public.quotes where id = v_link.quote_id for update;
  if v_q.status = 'sent' then
    update public.quotes set status = 'viewed', viewed_at = coalesce(viewed_at, now()) where id = v_q.id;
    insert into public.quote_activities (quote_id, organization_id, actor_type, actor_id, event)
      values (v_q.id, v_q.organization_id, 'client', null, 'viewed');
  elsif v_q.viewed_at is null then
    update public.quotes set viewed_at = now() where id = v_q.id;
  end if;
end $$;

create or replace function public.respond_public_quote(
  p_token text,
  p_action public.response_action,
  p_name text,
  p_message text,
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

-- ─── IA: consumo de cota mensal ─────────────────────────────────────────────
create or replace function public.consume_ai_request(p_org uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_limit bigint;
  v_used int;
  v_period text := public.current_period();
begin
  if not public.is_org_member(p_org) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  v_limit := public.plan_limit(p_org, 'ai_requests_per_month');
  insert into public.usage_counters (organization_id, period) values (p_org, v_period) on conflict do nothing;
  select ai_requests into v_used from public.usage_counters
    where organization_id = p_org and period = v_period for update;
  if v_limit is not null and v_used >= v_limit then
    return jsonb_build_object('allowed', false, 'used', v_used, 'limit', v_limit);
  end if;
  update public.usage_counters set ai_requests = ai_requests + 1
    where organization_id = p_org and period = v_period;
  return jsonb_build_object('allowed', true, 'used', v_used + 1, 'limit', v_limit);
end $$;

-- ─── Dashboard ──────────────────────────────────────────────────────────────
-- Observação: "aprovado" é valor de orçamento aceito pelo cliente,
-- NÃO é pagamento recebido.
create or replace function public.dashboard_metrics(p_org uuid, p_from date, p_to date)
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  v_from timestamptz := (p_from::timestamp at time zone 'America/Sao_Paulo');
  v_to timestamptz := ((p_to + 1)::timestamp at time zone 'America/Sao_Paulo');
  v_bucket text := case when p_to - p_from <= 45 then 'day' when p_to - p_from <= 200 then 'week' else 'month' end;
  v_result jsonb;
begin
  if not public.is_org_member(p_org) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  with q as (
    select * from public.quotes where organization_id = p_org
  ), period_created as (
    select * from q where created_at >= v_from and created_at < v_to
  ), period_sent as (
    select * from q where sent_at >= v_from and sent_at < v_to
  ), series as (
    select gs::date as bucket from generate_series(
      date_trunc(v_bucket, p_from::timestamp), date_trunc(v_bucket, p_to::timestamp), ('1 ' || v_bucket)::interval
    ) gs
  )
  select jsonb_build_object(
    'bucket', v_bucket,
    'created_count', (select count(*) from period_created),
    'created_cents', (select coalesce(sum(total_cents), 0) from period_created),
    'sent_count', (select count(*) from period_sent),
    'negotiation_count', (select count(*) from q where status in ('sent', 'viewed', 'awaiting_response', 'changes_requested')),
    'negotiation_cents', (select coalesce(sum(total_cents), 0) from q where status in ('sent', 'viewed', 'awaiting_response', 'changes_requested')),
    'approved_count', (select count(*) from q where status = 'approved' and approved_at >= v_from and approved_at < v_to),
    'approved_cents', (select coalesce(sum(total_cents), 0) from q where status = 'approved' and approved_at >= v_from and approved_at < v_to),
    'rejected_count', (select count(*) from q where status = 'rejected' and responded_at >= v_from and responded_at < v_to),
    'approved_of_sent', (select count(*) from period_sent where status = 'approved'),
    'by_status', (select coalesce(jsonb_object_agg(status, c), '{}'::jsonb) from (
      select status, count(*) c from period_created group by status) s),
    'series', (select coalesce(jsonb_agg(jsonb_build_object(
        'bucket', s.bucket,
        'created_cents', (select coalesce(sum(total_cents), 0) from q
          where (created_at at time zone 'America/Sao_Paulo')::date >= s.bucket
            and (created_at at time zone 'America/Sao_Paulo')::date < (s.bucket + ('1 ' || v_bucket)::interval)::date
            and created_at >= v_from and created_at < v_to),
        'approved_cents', (select coalesce(sum(total_cents), 0) from q
          where status = 'approved'
            and (approved_at at time zone 'America/Sao_Paulo')::date >= s.bucket
            and (approved_at at time zone 'America/Sao_Paulo')::date < (s.bucket + ('1 ' || v_bucket)::interval)::date
            and approved_at >= v_from and approved_at < v_to)
      ) order by s.bucket), '[]'::jsonb) from series s)
  ) into v_result;
  return v_result;
end $$;

-- Expira orçamentos vencidos da empresa sob demanda (fallback caso pg_cron não exista)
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
      and status in ('sent', 'viewed', 'awaiting_response')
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
