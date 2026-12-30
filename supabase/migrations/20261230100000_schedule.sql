-- =============================================================================
-- Agenda: horários fixos e sessões.
--
-- O horário fixo é só uma regra ("Marina, terças às 14h"). As sessões dela são
-- calculadas no navegador, e só vira linha em `appointments` a que foge da regra:
-- a avulsa, a movida e a que teve a situação marcada.
--
-- Dia, hora e situação ficam legíveis, sem o nome. Só acrescenta: nenhum dado é
-- alterado, e pode ser repetida.
-- =============================================================================

-- Toda sessão dura 1 hora e começa na hora cheia ou na meia hora. Data e hora são
-- locais, sem fuso: "terça às 14h" não pode mudar com o aparelho.
create table if not exists public.weekly_slots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id),
  customer_id uuid not null references public.customers (id),
  start_time time not null constraint weekly_slots_start_time_check check (
    extract(minute from start_time) in (0, 30)
    and extract(second from start_time) = 0
    and start_time <= '23:00'
  ),
  -- Primeira sessão. Repete toda semana no mesmo dia.
  start_date date not null,
  -- Último dia em que vale. Antes de start_date, o horário nunca acontece: é como
  -- se encerra um que ainda não começou.
  end_date date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.appointments (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id),
  customer_id uuid not null references public.customers (id),
  weekly_slot_id uuid references public.weekly_slots (id),
  -- Dia em que ela cairia pelo horário fixo.
  slot_date date,
  session_date date not null,
  start_time time not null constraint appointments_start_time_check check (
    extract(minute from start_time) in (0, 30)
    and extract(second from start_time) = 0
    and start_time <= '23:00'
  ),
  status text not null default 'SCHEDULED' constraint appointments_status_check check (
    status in ('SCHEDULED', 'DONE', 'MISSED', 'CANCELED')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint appointments_slot_check check ((weekly_slot_id is null) = (slot_date is null)),
  -- Marcar a mesma sessão duas vezes, ou em dois aparelhos, mexe na mesma linha.
  constraint appointments_slot_key unique (weekly_slot_id, slot_date)
);

create index if not exists weekly_slots_owner_id_idx on public.weekly_slots (owner_id);
create index if not exists weekly_slots_customer_id_idx on public.weekly_slots (customer_id);
create index if not exists appointments_owner_date_idx on public.appointments (owner_id, session_date);
create index if not exists appointments_customer_id_idx on public.appointments (customer_id);

-- -----------------------------------------------------------------------------
-- Acesso: só a própria conta, sem exclusão. Paciente e horário fixo citados
-- também precisam ser dela.
-- -----------------------------------------------------------------------------
alter table public.weekly_slots enable row level security;
alter table public.appointments enable row level security;

revoke all on public.weekly_slots, public.appointments from anon, authenticated;
grant select, insert, update on public.weekly_slots, public.appointments to authenticated;

drop policy if exists "weekly_slots_select_own" on public.weekly_slots;
create policy "weekly_slots_select_own" on public.weekly_slots
  for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "weekly_slots_insert_own" on public.weekly_slots;
create policy "weekly_slots_insert_own" on public.weekly_slots
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.customers c
      where c.id = weekly_slots.customer_id and c.owner_id = (select auth.uid())
    )
  );

drop policy if exists "weekly_slots_update_own" on public.weekly_slots;
create policy "weekly_slots_update_own" on public.weekly_slots
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.customers c
      where c.id = weekly_slots.customer_id and c.owner_id = (select auth.uid())
    )
  );

drop policy if exists "appointments_select_own" on public.appointments;
create policy "appointments_select_own" on public.appointments
  for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "appointments_insert_own" on public.appointments;
create policy "appointments_insert_own" on public.appointments
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.customers c
      where c.id = appointments.customer_id and c.owner_id = (select auth.uid())
    )
    and (
      weekly_slot_id is null
      or exists (
        select 1 from public.weekly_slots s
        where s.id = appointments.weekly_slot_id
          and s.customer_id = appointments.customer_id
          and s.owner_id = (select auth.uid())
      )
    )
  );

drop policy if exists "appointments_update_own" on public.appointments;
create policy "appointments_update_own" on public.appointments
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.customers c
      where c.id = appointments.customer_id and c.owner_id = (select auth.uid())
    )
    and (
      weekly_slot_id is null
      or exists (
        select 1 from public.weekly_slots s
        where s.id = appointments.weekly_slot_id
          and s.customer_id = appointments.customer_id
          and s.owner_id = (select auth.uid())
      )
    )
  );

-- -----------------------------------------------------------------------------
-- change_weekly_slot
--
-- Encerra o horário fixo em p_last_date e cria outro a partir de p_start_date, na
-- mesma transação: o passado continua como foi. SECURITY INVOKER: as regras de
-- acesso continuam valendo.
-- -----------------------------------------------------------------------------
create or replace function public.change_weekly_slot(
  p_slot_id uuid,
  p_last_date date,
  p_start_date date,
  p_start_time time
)
returns public.weekly_slots
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_old public.weekly_slots;
  v_new public.weekly_slots;
begin
  -- Quem chegar depois espera aqui e já encontra o horário encerrado.
  select * into v_old
    from public.weekly_slots
   where id = p_slot_id and (end_date is null or end_date > p_last_date)
     for update;

  if v_old.id is null then
    raise exception 'weekly slot already changed' using errcode = 'PL001';
  end if;

  update public.weekly_slots
     set end_date = p_last_date, updated_at = now()
   where id = v_old.id;

  insert into public.weekly_slots (owner_id, customer_id, start_time, start_date, end_date)
  values (v_old.owner_id, v_old.customer_id, p_start_time, p_start_date, v_old.end_date)
  returning * into v_new;

  return v_new;
end;
$$;

revoke all on function public.change_weekly_slot(uuid, date, date, time) from public, anon;
grant execute on function public.change_weekly_slot(uuid, date, date, time) to authenticated;

-- -----------------------------------------------------------------------------
-- restore_backup, agora com a agenda
--
-- Os dois parâmetros novos são opcionais: o site da versão anterior e as cópias
-- antigas continuam funcionando. A função antiga sai, porque com as duas o
-- servidor não saberia qual chamar.
-- -----------------------------------------------------------------------------
drop function if exists public.restore_backup(jsonb, jsonb, jsonb);

create or replace function public.restore_backup(
  p_customers jsonb,
  p_plans jsonb,
  p_payments jsonb,
  p_slots jsonb default '[]',
  p_appointments jsonb default '[]'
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

  return v_count;
end;
$$;

revoke all on function public.restore_backup(jsonb, jsonb, jsonb, jsonb, jsonb) from public, anon;
grant execute on function public.restore_backup(jsonb, jsonb, jsonb, jsonb, jsonb) to authenticated;
