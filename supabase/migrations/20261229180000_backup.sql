-- =============================================================================
-- Cópia de segurança: restaurar tudo de uma vez e lembrar da última.
--
-- O conteúdo chega cifrado, como em qualquer gravação. Pode ser repetida.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- restore_backup
--
-- Grava pacientes, planos e cobranças em uma conta sem pacientes. Vai tudo ou
-- nada. SECURITY INVOKER: as regras de acesso continuam valendo, e o dono é
-- sempre quem chama, diga o arquivo o que disser.
-- -----------------------------------------------------------------------------
create or replace function public.restore_backup(
  p_customers jsonb,
  p_plans jsonb,
  p_payments jsonb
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

  return v_count;
end;
$$;

revoke all on function public.restore_backup(jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.restore_backup(jsonb, jsonb, jsonb) to authenticated;

-- -----------------------------------------------------------------------------
-- Data da última cópia baixada
--
-- Fica no banco, e não no navegador, para o celular não cobrar uma cópia que já
-- foi feita no computador.
-- -----------------------------------------------------------------------------
create table if not exists public.backup_status (
  owner_id uuid primary key default auth.uid() references auth.users (id),
  last_backup_at timestamptz not null
);

alter table public.backup_status enable row level security;

revoke all on public.backup_status from anon, authenticated;
grant select, insert, update on public.backup_status to authenticated;

drop policy if exists "backup_status_select_own" on public.backup_status;
create policy "backup_status_select_own" on public.backup_status
  for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "backup_status_insert_own" on public.backup_status;
create policy "backup_status_insert_own" on public.backup_status
  for insert to authenticated with check (owner_id = (select auth.uid()));

drop policy if exists "backup_status_update_own" on public.backup_status;
create policy "backup_status_update_own" on public.backup_status
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
