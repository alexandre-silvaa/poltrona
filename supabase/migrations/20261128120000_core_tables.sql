-- =============================================================================
-- Tabelas principais.
--
-- No primeiro banco elas foram criadas pelo painel do Supabase. Esta migration
-- permite criar um banco novo só com o que está no projeto, no Supabase ou em
-- outro Postgres. Onde as tabelas já existem, não muda nada.
--
-- O RLS já nasce ligado e sem regras, ou seja, ninguém lê nem grava. As regras de
-- acesso vêm na migration seguinte.
-- =============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users (id),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id),
  name text not null,
  email text,
  phone text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.billing_plans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id),
  customer_id uuid not null references public.customers (id),
  type text not null,
  amount numeric(12, 2) not null,
  amount_mode text not null,
  occurrences_per_month integer,
  start_date date not null,
  end_date date,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id),
  customer_id uuid not null references public.customers (id),
  billing_plan_id uuid references public.billing_plans (id),
  amount numeric(12, 2) not null,
  due_date date not null,
  paid_at timestamptz,
  status text not null default 'PENDING',
  payment_method text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.billing_plans enable row level security;
alter table public.payments enable row level security;
