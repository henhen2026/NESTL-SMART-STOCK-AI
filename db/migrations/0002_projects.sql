-- =============================================================================
-- NESTLÉ SMART STOCK AI — 0002_projects.sql
-- Tabel proyek / inisiatif supply chain (dibuat dari halaman Manajemen Data).
-- Idempotent: aman dijalankan ulang.
-- =============================================================================

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text not null default '',
  owner text not null default '',
  status text not null default 'active'
    check (status in ('planning', 'active', 'on_hold', 'completed')),
  start_date date,
  target_date date,
  budget numeric(16, 2),
  product_id uuid references public.products (id) on delete set null,
  location_id uuid references public.locations (id) on delete set null,
  created_by uuid references public.app_users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists projects_status_idx on public.projects (status);
create index if not exists projects_created_at_idx on public.projects (created_at desc);

-- RLS tanpa policy: role non-owner tidak dapat membaca/menulis secara default.
alter table public.projects enable row level security;
