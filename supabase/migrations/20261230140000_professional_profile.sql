-- =============================================================================
-- Perfil profissional: quem atende, como assina e o nome do atendimento.
--
-- Uma linha por conta, com tudo cifrado no navegador. O servidor só sabe se o
-- perfil existe. Pode ser repetida.
-- =============================================================================

create table if not exists public.professional_profiles (
  owner_id uuid primary key default auth.uid() references auth.users (id),
  -- Mesmo formato das outras tabelas (ver 20261229120000_vault.sql).
  sealed text not null constraint professional_profiles_sealed_format
    check (sealed ~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$' and length(sealed) between 380 and 100000)
);

comment on column public.professional_profiles.sealed is
  'Nome, documento, atuação e registro, cifrados no navegador. O servidor não tem a chave.';

alter table public.professional_profiles enable row level security;

revoke all on public.professional_profiles from anon, authenticated;
grant select, insert, update on public.professional_profiles to authenticated;

drop policy if exists "professional_profiles_select_own" on public.professional_profiles;
create policy "professional_profiles_select_own" on public.professional_profiles
  for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "professional_profiles_insert_own" on public.professional_profiles;
create policy "professional_profiles_insert_own" on public.professional_profiles
  for insert to authenticated with check (owner_id = (select auth.uid()));

drop policy if exists "professional_profiles_update_own" on public.professional_profiles;
create policy "professional_profiles_update_own" on public.professional_profiles
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- restore_backup, agora com o perfil
--
-- O parâmetro novo é opcional: o site da versão anterior e as cópias antigas
-- continuam funcionando. A função antiga sai, porque com as duas o servidor não
-- saberia qual chamar.
-- -----------------------------------------------------------------------------
drop function if exists public.restore_backup(jsonb, jsonb, jsonb, jsonb, jsonb);

create or replace function public.restore_backup(
  p_customers jsonb,
  p_plans jsonb,
  p_payments jsonb,
  p_slots jsonb default '[]',
  p_appointments jsonb default '[]',
  p_profile_sealed text default null
)
returns integer
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_owner uuid := auth.uid();
  v_count integer;
begin
  if v_owner is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  -- Duas restaurações ao mesmo tempo dobrariam tudo: a segunda espera e é recusada.
  perform pg_advisory_xact_lock(hashtextextended('restore_backup:' || v_owner::text, 0));

  if exists (select 1 from public.customers where owner_id = v_owner) then
    raise exception 'account is not empty' using errcode = '55000';
  end if;

  if exists (
    select 1 from jsonb_to_recordset(p_plans) as r(type text, amount_mode text, amount numeric)
    where r.type is null or r.type not in ('MONTHLY', 'PACKAGE', 'SINGLE')
       or r.amount_mode is null or r.amount_mode not in ('TOTAL', 'PER_OCCURRENCE')
       or r.amount is null or r.amount < 0
  ) or exists (
    select 1 from jsonb_to_recordset(p_payments) as r(status text, amount numeric)
    where r.status is null or r.status not in ('PENDING', 'PAID', 'CANCELED')
       or r.amount is null or r.amount < 0
  ) then
    raise exception 'invalid backup' using errcode = '22023';
  end if;

  insert into public.customers (id, owner_id, sealed, is_active, created_at)
  select r.id, v_owner, r.sealed, r.is_active, r.created_at
    from jsonb_to_recordset(p_customers)
      as r(id uuid, sealed text, is_active boolean, created_at timestamptz);
  get diagnostics v_count = row_count;

  insert into public.billing_plans (
    id, owner_id, customer_id, type, amount, amount_mode,
    occurrences_per_month, start_date, end_date, is_active, created_at
  )
  select r.id, v_owner, r.customer_id, r.type, r.amount, r.amount_mode,
         r.occurrences_per_month, r.start_date, r.end_date, r.is_active, r.created_at
    from jsonb_to_recordset(p_plans)
      as r(id uuid, customer_id uuid, type text, amount numeric, amount_mode text,
           occurrences_per_month integer, start_date date, end_date date,
           is_active boolean, created_at timestamptz);

  insert into public.payments (
    id, owner_id, customer_id, billing_plan_id, amount, due_date, paid_at, status,
    payment_method, reference_month, sequence, sealed, created_at
  )
  select r.id, v_owner, r.customer_id, r.billing_plan_id, r.amount, r.due_date, r.paid_at, r.status,
         r.payment_method, r.reference_month, r.sequence, r.sealed, r.created_at
    from jsonb_to_recordset(p_payments)
      as r(id uuid, customer_id uuid, billing_plan_id uuid, amount numeric, due_date date,
           paid_at timestamptz, status text, payment_method text, reference_month date,
           sequence smallint, sealed text, created_at timestamptz);

  insert into public.weekly_slots (
    id, owner_id, customer_id, start_time, start_date, end_date, created_at
  )
  select r.id, v_owner, r.customer_id, r.start_time, r.start_date, r.end_date, r.created_at
    from jsonb_to_recordset(p_slots)
      as r(id uuid, customer_id uuid, start_time time, start_date date, end_date date,
           created_at timestamptz);

  insert into public.appointments (
    id, owner_id, customer_id, weekly_slot_id, slot_date, session_date, start_time, status, created_at
  )
  select r.id, v_owner, r.customer_id, r.weekly_slot_id, r.slot_date, r.session_date, r.start_time,
         r.status, r.created_at
    from jsonb_to_recordset(p_appointments)
      as r(id uuid, customer_id uuid, weekly_slot_id uuid, slot_date date, session_date date,
           start_time time, status text, created_at timestamptz);

  -- Quem já preencheu o perfil nesta conta fica com o dele: restaurar não apaga nada.
  if p_profile_sealed is not null then
    insert into public.professional_profiles (owner_id, sealed)
    values (v_owner, p_profile_sealed)
    on conflict (owner_id) do nothing;
  end if;

  return v_count;
end;
$$;

revoke all on function public.restore_backup(jsonb, jsonb, jsonb, jsonb, jsonb, text) from public, anon;
grant execute on function public.restore_backup(jsonb, jsonb, jsonb, jsonb, jsonb, text) to authenticated;
