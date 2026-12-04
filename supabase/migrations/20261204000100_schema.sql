-- OrçaFlow — esquema base
-- Convenções: dinheiro em centavos (bigint), quantidade em milésimos (bigint),
-- percentuais em basis points (bigint). Todas as tabelas de negócio têm organization_id.

create extension if not exists pgcrypto with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- ─── Tipos ──────────────────────────────────────────────────────────────────
create type public.member_role as enum ('owner', 'admin', 'member');
create type public.quote_status as enum (
  'draft', 'sent', 'viewed', 'awaiting_response', 'approved', 'rejected', 'changes_requested', 'expired'
);
create type public.item_kind as enum ('product', 'service');
create type public.adjustment_type as enum ('percent', 'amount');
create type public.response_action as enum ('approved', 'rejected', 'changes_requested');
create type public.actor_type as enum ('user', 'client', 'system');

-- ─── Utilitários ────────────────────────────────────────────────────────────
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ─── Planos ─────────────────────────────────────────────────────────────────
create table public.plans (
  id text primary key,
  name text not null,
  description text,
  price_cents bigint not null default 0 check (price_cents >= 0),
  -- limites: null = ilimitado
  limits jsonb not null default '{}'::jsonb,
  sort_order int not null default 0,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

insert into public.plans (id, name, description, price_cents, limits, sort_order) values
  ('free', 'Gratuito', 'Para começar a profissionalizar seus orçamentos.', 0,
    '{"quotes_per_month": 5, "ai_requests_per_month": 0, "custom_branding": false, "max_users": 1, "reports": false, "advanced_reports": false}', 1),
  ('pro', 'Pro', 'Orçamentos ilimitados, IA e sua marca.', 4900,
    '{"quotes_per_month": null, "ai_requests_per_month": 100, "custom_branding": true, "max_users": 1, "reports": true, "advanced_reports": false}', 2),
  ('business', 'Business', 'Para equipes, com usuários e permissões.', 12900,
    '{"quotes_per_month": null, "ai_requests_per_month": 400, "custom_branding": true, "max_users": 10, "reports": true, "advanced_reports": true}', 3);

-- ─── Perfis e organizações ──────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  trade_name text check (char_length(trade_name) <= 120),
  document text check (char_length(document) <= 20),
  email text check (char_length(email) <= 200),
  phone text check (char_length(phone) <= 30),
  whatsapp text check (char_length(whatsapp) <= 30),
  website text check (char_length(website) <= 200),
  address jsonb not null default '{}'::jsonb,
  logo_path text,
  brand_color text not null default '#C2662D' check (brand_color ~ '^#[0-9A-Fa-f]{6}$'),
  -- padrões comerciais: validity_days, payment_terms, commercial_terms, warranty, notes, execution_time
  defaults jsonb not null default '{"validity_days": 15}'::jsonb,
  plan_id text not null default 'free' references public.plans (id),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger organizations_updated_at before update on public.organizations
  for each row execute function public.set_updated_at();

create table public.memberships (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null default 'member',
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);
create index memberships_user_idx on public.memberships (user_id);

create table public.usage_counters (
  organization_id uuid not null references public.organizations (id) on delete cascade,
  period text not null check (period ~ '^\d{4}-\d{2}$'),
  quotes_created int not null default 0,
  ai_requests int not null default 0,
  primary key (organization_id, period)
);

create table public.org_counters (
  organization_id uuid primary key references public.organizations (id) on delete cascade,
  last_quote_number int not null default 0
);

-- ─── Clientes ───────────────────────────────────────────────────────────────
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 160),
  email text check (char_length(email) <= 200),
  phone text check (char_length(phone) <= 30),
  company text check (char_length(company) <= 160),
  document text check (char_length(document) <= 20),
  address jsonb not null default '{}'::jsonb,
  notes text check (char_length(notes) <= 4000),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index clients_org_idx on public.clients (organization_id, created_at desc);
create index clients_search_idx on public.clients
  using gin ((coalesce(name, '') || ' ' || coalesce(company, '') || ' ' || coalesce(email, '')) extensions.gin_trgm_ops);
create trigger clients_updated_at before update on public.clients
  for each row execute function public.set_updated_at();

-- ─── Catálogo ───────────────────────────────────────────────────────────────
create table public.catalog_categories (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  created_at timestamptz not null default now(),
  unique (organization_id, name)
);

create table public.catalog_items (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  category_id uuid references public.catalog_categories (id) on delete set null,
  kind public.item_kind not null default 'service',
  name text not null check (char_length(name) between 1 and 160),
  description text check (char_length(description) <= 2000),
  unit text not null default 'un' check (char_length(unit) between 1 and 20),
  unit_price_cents bigint check (unit_price_cents >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index catalog_items_org_idx on public.catalog_items (organization_id, name);
create index catalog_items_search_idx on public.catalog_items
  using gin ((name || ' ' || coalesce(description, '')) extensions.gin_trgm_ops);
create trigger catalog_items_updated_at before update on public.catalog_items
  for each row execute function public.set_updated_at();

-- ─── Orçamentos ─────────────────────────────────────────────────────────────
create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  number int not null,
  code text not null,
  client_id uuid references public.clients (id) on delete set null,
  -- cópia dos dados do cliente no momento da emissão (documento comercial estável)
  client_snapshot jsonb not null default '{}'::jsonb,
  title text not null check (char_length(title) between 1 and 200),
  description text check (char_length(description) <= 4000),
  status public.quote_status not null default 'draft',
  issue_date date not null default current_date,
  valid_until date,
  execution_time text check (char_length(execution_time) <= 200),
  payment_terms text check (char_length(payment_terms) <= 2000),
  commercial_terms text check (char_length(commercial_terms) <= 4000),
  warranty text check (char_length(warranty) <= 2000),
  notes text check (char_length(notes) <= 4000),
  discount_type public.adjustment_type,
  discount_value bigint not null default 0 check (discount_value >= 0),
  surcharge_type public.adjustment_type,
  surcharge_value bigint not null default 0 check (surcharge_value >= 0),
  subtotal_cents bigint not null default 0 check (subtotal_cents >= 0),
  discount_cents bigint not null default 0 check (discount_cents >= 0),
  surcharge_cents bigint not null default 0 check (surcharge_cents >= 0),
  total_cents bigint not null default 0 check (total_cents >= 0),
  version int not null default 1,
  ai_generated boolean not null default false,
  sent_at timestamptz,
  viewed_at timestamptz,
  responded_at timestamptz,
  approved_at timestamptz,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, number)
);
create index quotes_org_status_idx on public.quotes (organization_id, status, updated_at desc);
create index quotes_org_created_idx on public.quotes (organization_id, created_at desc);
create index quotes_client_idx on public.quotes (client_id);
create index quotes_search_idx on public.quotes
  using gin ((code || ' ' || title || ' ' || coalesce(client_snapshot->>'name', '')) extensions.gin_trgm_ops);
create trigger quotes_updated_at before update on public.quotes
  for each row execute function public.set_updated_at();

create table public.quote_items (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  position int not null default 0,
  catalog_item_id uuid references public.catalog_items (id) on delete set null,
  kind public.item_kind not null default 'service',
  description text not null check (char_length(description) between 1 and 1000),
  unit text not null default 'un' check (char_length(unit) between 1 and 20),
  quantity_milli bigint not null check (quantity_milli > 0),
  unit_price_cents bigint not null check (unit_price_cents >= 0),
  total_cents bigint not null check (total_cents >= 0)
);
create index quote_items_quote_idx on public.quote_items (quote_id, position);

create table public.quote_versions (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  version int not null,
  reason text not null default 'approved',
  snapshot jsonb not null,
  created_at timestamptz not null default now(),
  unique (quote_id, version, reason)
);

create table public.quote_public_links (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$'),
  -- token cifrado (AES-256-GCM) com chave que só existe no servidor da aplicação;
  -- permite ao dono copiar o link de novo sem guardar o token em texto puro.
  token_ciphertext text,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz,
  last_viewed_at timestamptz,
  view_count int not null default 0
);
create index quote_public_links_quote_idx on public.quote_public_links (quote_id) where revoked_at is null;

create table public.quote_responses (
  id uuid primary key default gen_random_uuid(),
  quote_id uuid not null references public.quotes (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  version int not null,
  action public.response_action not null,
  respondent_name text check (char_length(respondent_name) <= 160),
  message text check (char_length(message) <= 2000),
  ip_hash text,
  user_agent text,
  created_at timestamptz not null default now()
);
create index quote_responses_quote_idx on public.quote_responses (quote_id, created_at desc);

create table public.quote_activities (
  id bigint generated always as identity primary key,
  quote_id uuid not null references public.quotes (id) on delete cascade,
  organization_id uuid not null references public.organizations (id) on delete cascade,
  actor_type public.actor_type not null default 'user',
  actor_id uuid default auth.uid(),
  event text not null check (char_length(event) <= 60),
  data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create index quote_activities_quote_idx on public.quote_activities (quote_id, created_at desc);

-- ─── IA e limites ───────────────────────────────────────────────────────────
create table public.ai_generations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid default auth.uid() references auth.users (id) on delete set null,
  kind text not null default 'quote_draft',
  input text not null check (char_length(input) <= 4000),
  output jsonb,
  model text,
  prompt_tokens int,
  completion_tokens int,
  status text not null default 'success' check (status in ('success', 'error')),
  error text,
  latency_ms int,
  created_at timestamptz not null default now()
);
create index ai_generations_org_idx on public.ai_generations (organization_id, created_at desc);

create table public.rate_limits (
  key text not null,
  window_start timestamptz not null,
  count int not null default 0,
  primary key (key, window_start)
);
