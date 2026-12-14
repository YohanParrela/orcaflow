-- Correções da revisão de dezembro/2026:
-- 1. Datas de emissão no fuso de São Paulo (current_date é UTC: após as 21h virava o dia seguinte).
-- 2. Orçamento enviado sem cliente cadastrado não pode ser reescrito para outra pessoa
--    (isso contornava o limite mensal do plano Gratuito).
-- 3. Não cria link para orçamento com a validade vencida.
-- 4. Devolução da cota de IA quando a geração falha (só a service role chama).
-- 5. Bucket de logos sem WEBP (o gerador de PDF não lê WEBP).

-- ─── 1. Data de hoje em São Paulo ───────────────────────────────────────────
create or replace function public.today_sp()
returns date language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Sao_Paulo')::date;
$$;
revoke execute on function public.today_sp() from public, anon;
grant execute on function public.today_sp() to authenticated, service_role;

alter table public.quotes alter column issue_date set default public.today_sp();

-- ─── 1 e 2. save_quote ──────────────────────────────────────────────────────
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
      coalesce((p_data ->> 'issue_date')::date, public.today_sp()), (p_data ->> 'valid_until')::date,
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
    -- B3: um orçamento já enviado continua sendo daquele cliente (para outro, duplique).
    -- Sem cliente cadastrado, vale o nome que foi enviado (salvar sem nome não troca o destinatário).
    if v_cur.sent_at is not null and (
      v_client is distinct from v_cur.client_id
      or (v_cur.client_id is null
          and btrim(coalesce(p_data -> 'client_snapshot' ->> 'name', '')) <> ''
          and lower(btrim(p_data -> 'client_snapshot' ->> 'name'))
              is distinct from lower(btrim(coalesce(v_cur.client_snapshot ->> 'name', ''))))
    ) then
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

-- ─── 1. duplicate_quote ─────────────────────────────────────────────────────
create or replace function public.duplicate_quote(p_quote_id uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_src public.quotes;
  v_new uuid;
  v_today date := public.today_sp();
begin
  select * into v_src from public.quotes where id = p_quote_id;
  if not found or auth.uid() is null or not public.is_org_member(v_src.organization_id) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  insert into public.quotes (
    organization_id, client_id, client_snapshot, title, description, issue_date, valid_until,
    execution_time, payment_terms, commercial_terms, warranty, notes,
    discount_type, discount_value, surcharge_type, surcharge_value,
    subtotal_cents, discount_cents, surcharge_cents, total_cents, created_by
  ) values (
    v_src.organization_id, v_src.client_id, v_src.client_snapshot, left(v_src.title || ' (cópia)', 200), v_src.description,
    v_today,
    case when v_src.valid_until is not null
      then v_today + greatest(v_src.valid_until - v_src.issue_date, 1) end,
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

-- ─── 3. create_public_link: recusa orçamento vencido ────────────────────────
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
  -- o cliente abriria e veria "expirado": peça para ajustar a validade antes
  if v_q.valid_until is not null and v_q.valid_until < public.today_sp() then
    raise exception 'QUOTE_EXPIRED' using errcode = 'P0001';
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

-- ─── 4. Devolve uma geração de IA que falhou ────────────────────────────────
-- Só a service role: se o usuário pudesse chamar, teria IA sem limite.
create function public.refund_ai_request(p_org uuid)
returns void language sql security definer set search_path = '' as $$
  update public.usage_counters set ai_requests = greatest(ai_requests - 1, 0)
  where organization_id = p_org and period = public.current_period();
$$;
revoke execute on function public.refund_ai_request(uuid) from public, anon, authenticated;
grant execute on function public.refund_ai_request(uuid) to service_role;

-- ─── 5. Logos: PNG e JPG ────────────────────────────────────────────────────
update storage.buckets set allowed_mime_types = array['image/png', 'image/jpeg']
  where id = 'logos';
