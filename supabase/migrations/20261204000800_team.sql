-- Equipe: convites por link (token imprevisível, só o hash fica no banco) e gestão de membros.
-- Regra mantida: cada usuário pertence a uma única empresa.

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  email text not null check (email = lower(email) and char_length(email) between 3 and 200),
  role public.member_role not null check (role in ('admin', 'member')),
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  invited_by uuid references auth.users (id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_at timestamptz,
  accepted_by uuid references auth.users (id) on delete set null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index invitations_active_email on public.invitations (organization_id, email)
  where accepted_at is null and revoked_at is null;

alter table public.invitations enable row level security;
revoke all on public.invitations from anon, authenticated;
grant select on public.invitations to authenticated;
grant select, insert, update, delete on public.invitations to service_role;

create policy invitations_managers_read on public.invitations for select to authenticated
  using (public.has_org_role(organization_id, array['owner', 'admin']::public.member_role[]));

-- ─── Auxiliares ─────────────────────────────────────────────────────────────
create or replace function public.my_membership()
returns public.memberships language sql stable security definer set search_path = '' as $$
  select * from public.memberships where user_id = auth.uid() limit 1;
$$;

create or replace function public.team_seats_used(p_org uuid)
returns int language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.memberships where organization_id = p_org)::int
       + (select count(*) from public.invitations
          where organization_id = p_org and accepted_at is null and revoked_at is null and expires_at > now())::int;
$$;

-- ─── Convidar ───────────────────────────────────────────────────────────────
create or replace function public.create_invitation(p_email text, p_role public.member_role, p_token_hash text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_me public.memberships := public.my_membership();
  v_email text := lower(trim(p_email));
  v_max bigint;
  v_id uuid;
begin
  if v_me.user_id is null or v_me.role not in ('owner', 'admin') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_role not in ('admin', 'member') or (p_role = 'admin' and v_me.role <> 'owner') then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'INVALID_EMAIL' using errcode = '22023';
  end if;
  if exists (
    select 1 from public.memberships m join auth.users u on u.id = m.user_id
    where m.organization_id = v_me.organization_id and lower(u.email) = v_email
  ) then
    raise exception 'ALREADY_MEMBER' using errcode = 'P0001';
  end if;

  -- reenviar: o convite anterior para o mesmo e-mail deixa de valer
  update public.invitations set revoked_at = now()
  where organization_id = v_me.organization_id and email = v_email and accepted_at is null and revoked_at is null;

  v_max := public.plan_limit(v_me.organization_id, 'max_users');
  if v_max is not null and public.team_seats_used(v_me.organization_id) >= v_max then
    raise exception 'PLAN_LIMIT_USERS' using errcode = 'P0001';
  end if;

  insert into public.invitations (organization_id, email, role, token_hash, invited_by)
  values (v_me.organization_id, v_email, p_role, p_token_hash, v_me.user_id)
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.revoke_invitation(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me public.memberships := public.my_membership();
begin
  update public.invitations set revoked_at = now()
  where id = p_id and organization_id = v_me.organization_id and v_me.role in ('owner', 'admin')
    and accepted_at is null and revoked_at is null;
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
end $$;

-- ─── Página pública do convite (sem login) ─────────────────────────────────
create or replace function public.get_invitation(p_token_hash text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_inv public.invitations;
begin
  select * into v_inv from public.invitations where token_hash = p_token_hash;
  if v_inv.id is null then
    return null;
  end if;
  return jsonb_build_object(
    'email', v_inv.email,
    'role', v_inv.role,
    'org_name', (select coalesce(o.trade_name, o.name) from public.organizations o where o.id = v_inv.organization_id),
    'invited_by', (select p.full_name from public.profiles p where p.id = v_inv.invited_by),
    'state', case
      when v_inv.revoked_at is not null then 'revoked'
      when v_inv.accepted_at is not null then 'accepted'
      when v_inv.expires_at <= now() then 'expired'
      else 'valid' end
  );
end $$;

-- ─── Aceitar ────────────────────────────────────────────────────────────────
create or replace function public.accept_invitation(p_token_hash text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_inv public.invitations;
  v_current uuid;
  v_max bigint;
begin
  if v_uid is null then
    raise exception 'NOT_AUTHENTICATED' using errcode = '28000';
  end if;
  select lower(email) into v_email from auth.users where id = v_uid;
  select * into v_inv from public.invitations where token_hash = p_token_hash for update;
  if v_inv.id is null or v_inv.revoked_at is not null then
    raise exception 'INVITE_INVALID' using errcode = 'P0001';
  end if;

  select organization_id into v_current from public.memberships where user_id = v_uid limit 1;
  if v_inv.accepted_at is not null then
    if v_current = v_inv.organization_id then
      return v_current; -- já aceito por esta conta
    end if;
    raise exception 'INVITE_INVALID' using errcode = 'P0001';
  end if;
  if v_inv.expires_at <= now() then
    raise exception 'INVITE_EXPIRED' using errcode = 'P0001';
  end if;
  if v_email is distinct from v_inv.email then
    raise exception 'INVITE_EMAIL_MISMATCH' using errcode = 'P0001';
  end if;
  if v_current is not null then
    raise exception 'ALREADY_HAS_ORGANIZATION' using errcode = 'P0001';
  end if;

  -- o próprio convite já ocupa uma vaga; recontar evita passar do limite se o plano mudou
  v_max := public.plan_limit(v_inv.organization_id, 'max_users');
  if v_max is not null and (select count(*) from public.memberships where organization_id = v_inv.organization_id) >= v_max then
    raise exception 'PLAN_LIMIT_USERS' using errcode = 'P0001';
  end if;

  insert into public.memberships (organization_id, user_id, role) values (v_inv.organization_id, v_uid, v_inv.role);
  update public.invitations set accepted_at = now(), accepted_by = v_uid where id = v_inv.id;
  return v_inv.organization_id;
end $$;

-- ─── Membros ────────────────────────────────────────────────────────────────
create or replace function public.team_members()
returns table (user_id uuid, full_name text, email text, role public.member_role, joined_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.user_id, p.full_name, u.email::text, m.role, m.created_at
  from public.memberships m
  join auth.users u on u.id = m.user_id
  left join public.profiles p on p.id = m.user_id
  where m.organization_id = (public.my_membership()).organization_id
  order by case m.role when 'owner' then 0 when 'admin' then 1 else 2 end, m.created_at;
$$;

create or replace function public.update_member_role(p_user uuid, p_role public.member_role)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me public.memberships := public.my_membership();
begin
  if v_me.role is distinct from 'owner' or p_role not in ('admin', 'member') or p_user = v_me.user_id then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  update public.memberships set role = p_role
  where organization_id = v_me.organization_id and user_id = p_user and role <> 'owner';
  if not found then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
end $$;

-- Remove o vínculo e os avisos daquela empresa (o ex-membro não deve continuar lendo dados dela).
create or replace function public.remove_member(p_user uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_me public.memberships := public.my_membership();
  v_target public.memberships;
begin
  select * into v_target from public.memberships where organization_id = v_me.organization_id and user_id = p_user;
  if v_target.user_id is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if v_target.role = 'owner'
     or not (v_me.role = 'owner' or (v_me.role = 'admin' and v_target.role = 'member') or p_user = v_me.user_id) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  delete from public.memberships where organization_id = v_target.organization_id and user_id = p_user;
  delete from public.notifications where organization_id = v_target.organization_id and user_id = p_user;
end $$;

revoke execute on function public.my_membership() from public, anon;
revoke execute on function public.team_seats_used(uuid) from public, anon, authenticated;
revoke execute on function public.create_invitation(text, public.member_role, text) from public, anon;
revoke execute on function public.revoke_invitation(uuid) from public, anon;
revoke execute on function public.accept_invitation(text) from public, anon;
revoke execute on function public.team_members() from public, anon;
revoke execute on function public.update_member_role(uuid, public.member_role) from public, anon;
revoke execute on function public.remove_member(uuid) from public, anon;
grant execute on function public.my_membership(), public.create_invitation(text, public.member_role, text),
  public.revoke_invitation(uuid), public.accept_invitation(text), public.team_members(),
  public.update_member_role(uuid, public.member_role), public.remove_member(uuid) to authenticated;
grant execute on function public.get_invitation(text) to anon, authenticated;
