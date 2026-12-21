-- =============================================================================
-- NESTLÉ SMART STOCK AI — 0001_init.sql (Neon / Lakebase Postgres)
-- Skema awal: master data, demand history, forecast, inventory, alerts,
-- skenario, audit, data sources, pengguna & sesi login aplikasi.
--
-- Jalankan di Neon SQL Editor, atau lewat `npm run db:migrate` (butuh DATABASE_URL).
-- Aman dijalankan ulang (idempotent) untuk objek-objek utama.
--
-- Catatan keamanan:
-- - Aplikasi mengakses database HANYA dari server (route handler/server action/
--   server component) memakai DATABASE_URL. Tidak ada kredensial database yang
--   pernah dikirim ke browser.
-- - Otorisasi (peran planner/manager/admin/viewer) ditegakkan di Data Access
--   Layer aplikasi (lib/auth.ts, lib/data/dashboard.ts).
-- - RLS diaktifkan tanpa policy pada semua tabel agar role non-owner (mis. role
--   read-only yang dibuat kemudian) tidak dapat membaca data secara default.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. ENUM TYPES
-- -----------------------------------------------------------------------------
do $$ begin
  create type public.user_role as enum ('planner', 'manager', 'admin', 'viewer');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.channel_type as enum ('modern_trade', 'general_trade', 'ecommerce', 'horeca');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.alert_type as enum ('stockout_risk', 'overstock', 'forecast_bias', 'expiry_risk', 'data_quality');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.alert_severity as enum ('critical', 'high', 'medium', 'low');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.alert_status as enum ('open', 'acknowledged', 'resolved', 'dismissed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.recommendation_status as enum ('open', 'accepted', 'adjusted', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.data_source_status as enum ('connected', 'pending', 'degraded');
exception when duplicate_object then null; end $$;

-- -----------------------------------------------------------------------------
-- 2. TABLES
-- -----------------------------------------------------------------------------
-- Pengguna aplikasi (login email + password untuk mode live).
create table if not exists public.app_users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  full_name text not null default '',
  role public.user_role not null default 'viewer',
  region text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Sesi login: hanya hash SHA-256 dari token cookie yang disimpan.
create table if not exists public.user_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.app_users (id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_user_sessions_user on public.user_sessions (user_id);
create index if not exists idx_user_sessions_expires on public.user_sessions (expires_at);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  sku text not null unique,
  name text not null,
  brand text not null,
  category text not null,
  unit text not null default 'case',
  case_size integer not null default 1 check (case_size > 0),
  shelf_life_days integer check (shelf_life_days is null or shelf_life_days > 0),
  unit_cost numeric(14, 2) not null default 0 check (unit_cost >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.locations (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  type text not null default 'dc' check (type in ('dc', 'plant', 'distributor')),
  city text,
  region text,
  lead_time_days integer not null default 7 check (lead_time_days >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.channel_partners (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  channel_type public.channel_type not null default 'modern_trade',
  region text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.demand_history (
  id bigserial primary key,
  product_id uuid not null references public.products (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  channel_id uuid not null references public.channel_partners (id) on delete cascade,
  week_start date not null,
  actual_qty numeric(14, 2) not null default 0 check (actual_qty >= 0),
  promo_flag boolean not null default false,
  price_index numeric(6, 3) not null default 1.000 check (price_index > 0),
  holiday_flag boolean not null default false,
  created_at timestamptz not null default now(),
  unique (product_id, location_id, channel_id, week_start)
);

create table if not exists public.forecasts (
  id bigserial primary key,
  product_id uuid not null references public.products (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  channel_id uuid not null references public.channel_partners (id) on delete cascade,
  forecast_week date not null,
  horizon_weeks integer not null default 1 check (horizon_weeks >= 0),
  p10 numeric(14, 2) not null check (p10 >= 0),
  p50 numeric(14, 2) not null check (p50 >= 0),
  p90 numeric(14, 2) not null check (p90 >= 0),
  model_version text not null default 'ensemble-v0.4',
  mape numeric(6, 4) check (mape is null or mape >= 0),
  drivers jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  unique (product_id, location_id, channel_id, forecast_week, model_version),
  check (p10 <= p50 and p50 <= p90)
);

create table if not exists public.inventory_snapshots (
  id bigserial primary key,
  product_id uuid not null references public.products (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  snapshot_date date not null,
  on_hand_qty numeric(14, 2) not null default 0 check (on_hand_qty >= 0),
  in_transit_qty numeric(14, 2) not null default 0 check (in_transit_qty >= 0),
  reserved_qty numeric(14, 2) not null default 0 check (reserved_qty >= 0),
  avg_daily_demand numeric(14, 2) not null default 0 check (avg_daily_demand >= 0),
  safety_stock numeric(14, 2) not null default 0 check (safety_stock >= 0),
  reorder_point numeric(14, 2) not null default 0 check (reorder_point >= 0),
  lead_time_days integer not null default 7 check (lead_time_days >= 0),
  created_at timestamptz not null default now(),
  unique (product_id, location_id, snapshot_date)
);

create table if not exists public.reorder_recommendations (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  location_id uuid not null references public.locations (id) on delete cascade,
  recommended_qty numeric(14, 2) not null check (recommended_qty >= 0),
  order_by_date date not null,
  rationale text not null default '',
  expected_service_level numeric(5, 4) not null default 0.9500 check (expected_service_level between 0 and 1),
  status public.recommendation_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  product_id uuid references public.products (id) on delete set null,
  location_id uuid references public.locations (id) on delete set null,
  type public.alert_type not null,
  severity public.alert_severity not null default 'medium',
  status public.alert_status not null default 'open',
  title text not null,
  description text not null default '',
  recommended_action text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.scenarios (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  product_id uuid references public.products (id) on delete set null,
  location_id uuid references public.locations (id) on delete set null,
  assumptions jsonb not null default '{}'::jsonb,
  result jsonb not null default '{}'::jsonb,
  created_by uuid references public.app_users (id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id bigserial primary key,
  user_id uuid references public.app_users (id) on delete set null,
  action text not null,
  entity text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.data_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  kind text not null,
  status public.data_source_status not null default 'pending',
  last_synced_at timestamptz,
  freshness_sla text,
  notes text,
  created_at timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- 3. INDEXES
-- -----------------------------------------------------------------------------
create index if not exists idx_demand_history_series
  on public.demand_history (product_id, location_id, week_start desc);
create index if not exists idx_demand_history_channel
  on public.demand_history (channel_id, week_start desc);

create index if not exists idx_forecasts_series
  on public.forecasts (product_id, location_id, forecast_week);
create index if not exists idx_forecasts_week
  on public.forecasts (forecast_week, model_version);

create index if not exists idx_inventory_snapshots_latest
  on public.inventory_snapshots (product_id, location_id, snapshot_date desc);

create index if not exists idx_alerts_status_severity
  on public.alerts (status, severity);
create index if not exists idx_alerts_product
  on public.alerts (product_id, created_at desc);

create index if not exists idx_recommendations_queue
  on public.reorder_recommendations (status, order_by_date);

create index if not exists idx_audit_logs_entity
  on public.audit_logs (entity, entity_id, created_at desc);

-- -----------------------------------------------------------------------------
-- 4. TRIGGERS
-- -----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_app_users_updated_at on public.app_users;
create trigger trg_app_users_updated_at
  before update on public.app_users
  for each row execute function public.set_updated_at();

drop trigger if exists trg_recommendations_updated_at on public.reorder_recommendations;
create trigger trg_recommendations_updated_at
  before update on public.reorder_recommendations
  for each row execute function public.set_updated_at();

drop trigger if exists trg_alerts_updated_at on public.alerts;
create trigger trg_alerts_updated_at
  before update on public.alerts
  for each row execute function public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. VIEW — snapshot inventori terbaru per produk–lokasi
-- -----------------------------------------------------------------------------
create or replace view public.v_inventory_position
with (security_invoker = true) as
select distinct on (i.product_id, i.location_id)
  i.id,
  i.product_id,
  i.location_id,
  i.snapshot_date,
  i.on_hand_qty,
  i.in_transit_qty,
  i.reserved_qty,
  i.avg_daily_demand,
  i.safety_stock,
  i.reorder_point,
  i.lead_time_days
from public.inventory_snapshots i
order by i.product_id, i.location_id, i.snapshot_date desc;

-- -----------------------------------------------------------------------------
-- 6. ROW LEVEL SECURITY (deny-by-default untuk role non-owner)
-- -----------------------------------------------------------------------------
alter table public.app_users enable row level security;
alter table public.user_sessions enable row level security;
alter table public.products enable row level security;
alter table public.locations enable row level security;
alter table public.channel_partners enable row level security;
alter table public.demand_history enable row level security;
alter table public.forecasts enable row level security;
alter table public.inventory_snapshots enable row level security;
alter table public.reorder_recommendations enable row level security;
alter table public.alerts enable row level security;
alter table public.scenarios enable row level security;
alter table public.audit_logs enable row level security;
alter table public.data_sources enable row level security;
