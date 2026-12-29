-- Só para os testes: imita o que já existe no Supabase antes das migrations.
-- As tabelas principais foram criadas pelo painel, e por isso não estão em supabase/migrations.
create role anon nologin;
create role authenticated nologin;

create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated;

create table public.profiles (
  id uuid primary key references auth.users (id),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.customers (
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

create table public.billing_plans (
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

create table public.payments (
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

-- O Supabase libera as tabelas para estes papéis; quem protege é o RLS.
grant usage on schema public to anon, authenticated;
grant all on all tables in schema public to anon, authenticated;

-- Regras que o painel criou junto com as tabelas. No Postgres basta uma permitir,
-- então elas anulavam as regras das migrations. A de payments foi vista no banco
-- real; as outras estão aqui por precaução.
create policy "Users can manage own profile" on public.profiles for all using (auth.uid() = id);
create policy "Users can manage own customers" on public.customers for all using (auth.uid() = owner_id);
create policy "Users can manage own billing plans" on public.billing_plans for all using (auth.uid() = owner_id);
create policy "Users can manage own payments" on public.payments for all using (auth.uid() = owner_id);
