-- =============================================================================
-- Anamnese do paciente e exclusão de sessão.
--
-- A anamnese é uma por paciente, com o texto cifrado no navegador. Sessão sem
-- evolução pode ser apagada. Na de horário fixo fica a marca DELETED naquele dia.
--
-- Só acrescenta: nenhum dado é alterado, e pode ser repetida.
-- =============================================================================

create table if not exists public.customer_anamneses (
  -- O próprio paciente identifica a anamnese: dois aparelhos não criam duas.
  customer_id uuid primary key references public.customers (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  sealed text not null constraint customer_anamneses_sealed_format
    check (sealed ~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$' and length(sealed) between 380 and 2000000),
  -- Sobe a cada gravação. Quem grava diz de qual partiu.
  version integer not null default 1,
  -- Nulo enquanto é rascunho, que o aplicativo salva sozinho.
  finished_at timestamptz,
  saved_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

comment on column public.customer_anamneses.sealed is
  'Texto da anamnese, cifrado no navegador. O servidor não tem a chave.';

create index if not exists customer_anamneses_owner_id_idx on public.customer_anamneses (owner_id);

create or replace function public.count_anamnesis_version()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.version := old.version + 1;
  new.saved_at := now();
  new.finished_at := coalesce(old.finished_at, new.finished_at);
  return new;
end;
$$;

revoke all on function public.count_anamnesis_version() from public, anon, authenticated;

drop trigger if exists count_anamnesis_version on public.customer_anamneses;
create trigger count_anamnesis_version
  before update on public.customer_anamneses
  for each row execute function public.count_anamnesis_version();

alter table public.customer_anamneses enable row level security;

revoke all on public.customer_anamneses from anon, authenticated;
grant select, insert on public.customer_anamneses to authenticated;
grant update (sealed, finished_at) on public.customer_anamneses to authenticated;

drop policy if exists "customer_anamneses_select_own" on public.customer_anamneses;
create policy "customer_anamneses_select_own" on public.customer_anamneses
  for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "customer_anamneses_insert_own" on public.customer_anamneses;
create policy "customer_anamneses_insert_own" on public.customer_anamneses
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.customers c
      where c.id = customer_anamneses.customer_id and c.owner_id = (select auth.uid())
    )
  );

drop policy if exists "customer_anamneses_update_own" on public.customer_anamneses;
create policy "customer_anamneses_update_own" on public.customer_anamneses
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

-- -----------------------------------------------------------------------------
-- Excluir sessão
--
-- A avulsa é apagada; com evolução, a chave estrangeira de session_notes impede. A de
-- horário fixo não pode ser: sem a linha, ela seria calculada de novo. DELETED marca
-- o dia em que ele não acontece.
-- -----------------------------------------------------------------------------
grant delete on public.appointments to authenticated;

drop policy if exists "appointments_delete_own" on public.appointments;
create policy "appointments_delete_own" on public.appointments
  for delete to authenticated
  using (owner_id = (select auth.uid()) and weekly_slot_id is null);

alter table public.appointments drop constraint if exists appointments_status_check;
alter table public.appointments add constraint appointments_status_check
  check (status in ('SCHEDULED', 'DONE', 'MISSED', 'CANCELED', 'DELETED'));

-- Evolução é registro do atendimento: a sessão dela não some.
create or replace function public.protect_session_with_note()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if exists (select 1 from public.session_notes where appointment_id = old.id) then
    raise exception 'session has a note' using errcode = 'PL004';
  end if;
  return new;
end;
$$;

revoke all on function public.protect_session_with_note() from public, anon, authenticated;

drop trigger if exists protect_session_with_note on public.appointments;
create trigger protect_session_with_note
  before update on public.appointments
  for each row when (new.status = 'DELETED' and old.status <> 'DELETED')
  execute function public.protect_session_with_note();

-- Um aparelho excluiu enquanto outro escrevia, talvez sem internet: o texto vale mais.
create or replace function public.bring_back_noted_session()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  -- Espera uma exclusão em andamento, e faz a próxima esperar esta evolução.
  perform 1 from public.appointments where id = new.appointment_id for update;
  update public.appointments set status = 'DONE', updated_at = now()
   where id = new.appointment_id and status = 'DELETED';
  return new;
end;
$$;

revoke all on function public.bring_back_noted_session() from public, anon, authenticated;

drop trigger if exists bring_back_noted_session on public.session_notes;
create trigger bring_back_noted_session
  before insert on public.session_notes
  for each row execute function public.bring_back_noted_session();

-- -----------------------------------------------------------------------------
-- restore_backup, agora com as anamneses
--
-- O parâmetro novo é opcional: o site da versão anterior e as cópias antigas
-- continuam funcionando. A função antiga sai, porque com as duas o servidor não
-- saberia qual chamar.
-- -----------------------------------------------------------------------------
drop function if exists public.restore_backup(jsonb, jsonb, jsonb, jsonb, jsonb, text, jsonb, jsonb);

create or replace function public.restore_backup(
  p_customers jsonb,
  p_plans jsonb,
  p_payments jsonb,
  p_slots jsonb default '[]',
  p_appointments jsonb default '[]',
  p_profile_sealed text default null,
  p_notes jsonb default '[]',
  p_note_versions jsonb default '[]',
  p_anamneses jsonb default '[]'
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

  insert into public.session_notes (
    appointment_id, owner_id, sealed, version, finished_at, saved_at, created_at
  )
  select r.appointment_id, v_owner, r.sealed, r.version, r.finished_at, r.saved_at, r.created_at
    from jsonb_to_recordset(p_notes)
      as r(appointment_id uuid, sealed text, version integer, finished_at timestamptz,
           saved_at timestamptz, created_at timestamptz);

  insert into public.session_note_versions (appointment_id, version, owner_id, sealed, saved_at)
  select r.appointment_id, r.version, v_owner, r.sealed, r.saved_at
    from jsonb_to_recordset(p_note_versions)
      as r(appointment_id uuid, version integer, sealed text, saved_at timestamptz);

  insert into public.customer_anamneses (
    customer_id, owner_id, sealed, version, finished_at, saved_at, created_at
  )
  select r.customer_id, v_owner, r.sealed, r.version, r.finished_at, r.saved_at, r.created_at
    from jsonb_to_recordset(p_anamneses)
      as r(customer_id uuid, sealed text, version integer, finished_at timestamptz,
           saved_at timestamptz, created_at timestamptz);

  return v_count;
end;
$$;

revoke all on function public.restore_backup(jsonb, jsonb, jsonb, jsonb, jsonb, text, jsonb, jsonb, jsonb)
  from public, anon;
grant execute on function public.restore_backup(jsonb, jsonb, jsonb, jsonb, jsonb, text, jsonb, jsonb, jsonb)
  to authenticated;
