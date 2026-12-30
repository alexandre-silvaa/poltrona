-- =============================================================================
-- Evolução das sessões: uma por sessão, com o texto cifrado no navegador.
--
-- O servidor sabe se a sessão tem evolução, quando foi gravada e concluída, e o
-- tamanho aproximado do texto. Só acrescenta: nenhum dado é alterado, e pode ser
-- repetida.
-- =============================================================================

create table if not exists public.session_notes (
  -- A própria sessão identifica a evolução: dois aparelhos não criam duas.
  appointment_id uuid primary key references public.appointments (id),
  owner_id uuid not null default auth.uid() references auth.users (id),
  -- Mesmo formato das outras tabelas (ver 20261229120000_vault.sql), com mais espaço.
  sealed text not null constraint session_notes_sealed_format
    check (sealed ~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$' and length(sealed) between 380 and 2000000),
  -- Sobe a cada gravação. Quem grava diz de qual partiu, e um aparelho não passa
  -- por cima do outro.
  version integer not null default 1,
  -- Nulo enquanto é rascunho.
  finished_at timestamptz,
  saved_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

comment on column public.session_notes.sealed is
  'Texto da evolução, cifrado no navegador. O servidor não tem a chave.';

-- Textos que uma correção substituiu.
create table if not exists public.session_note_versions (
  appointment_id uuid not null references public.session_notes (appointment_id),
  version integer not null,
  owner_id uuid not null default auth.uid() references auth.users (id),
  sealed text not null constraint session_note_versions_sealed_format
    check (sealed ~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$' and length(sealed) between 380 and 2000000),
  saved_at timestamptz not null,
  primary key (appointment_id, version)
);

create index if not exists session_notes_owner_id_idx on public.session_notes (owner_id);
create index if not exists session_note_versions_owner_id_idx on public.session_note_versions (owner_id);

-- -----------------------------------------------------------------------------
-- Corrigir não pode virar apagar: depois de concluída, cada texto trocado fica
-- guardado, e ela não volta a rascunho.
-- -----------------------------------------------------------------------------
create or replace function public.keep_session_note_version()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  new.version := old.version + 1;
  new.saved_at := now();

  if old.finished_at is not null then
    new.finished_at := old.finished_at;
    if new.sealed is distinct from old.sealed then
      insert into public.session_note_versions (appointment_id, version, owner_id, sealed, saved_at)
      values (old.appointment_id, old.version, old.owner_id, old.sealed, old.saved_at);
    end if;
  end if;

  return new;
end;
$$;

revoke all on function public.keep_session_note_version() from public, anon, authenticated;

drop trigger if exists keep_session_note_version on public.session_notes;
create trigger keep_session_note_version
  before update on public.session_notes
  for each row execute function public.keep_session_note_version();

-- -----------------------------------------------------------------------------
-- Acesso: só a própria conta, sem exclusão. Do que já existe, só o texto e a
-- conclusão mudam.
-- -----------------------------------------------------------------------------
alter table public.session_notes enable row level security;
alter table public.session_note_versions enable row level security;

revoke all on public.session_notes, public.session_note_versions from anon, authenticated;
grant select, insert on public.session_notes, public.session_note_versions to authenticated;
grant update (sealed, finished_at) on public.session_notes to authenticated;

drop policy if exists "session_notes_select_own" on public.session_notes;
create policy "session_notes_select_own" on public.session_notes
  for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "session_notes_insert_own" on public.session_notes;
create policy "session_notes_insert_own" on public.session_notes
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.appointments a
      where a.id = session_notes.appointment_id and a.owner_id = (select auth.uid())
    )
  );

drop policy if exists "session_notes_update_own" on public.session_notes;
create policy "session_notes_update_own" on public.session_notes
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

drop policy if exists "session_note_versions_select_own" on public.session_note_versions;
create policy "session_note_versions_select_own" on public.session_note_versions
  for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "session_note_versions_insert_own" on public.session_note_versions;
create policy "session_note_versions_insert_own" on public.session_note_versions
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.session_notes n
      where n.appointment_id = session_note_versions.appointment_id and n.owner_id = (select auth.uid())
    )
  );

-- -----------------------------------------------------------------------------
-- restore_backup, agora com as evoluções
--
-- Os parâmetros novos são opcionais: o site da versão anterior e as cópias
-- antigas continuam funcionando. A função antiga sai, porque com as duas o
-- servidor não saberia qual chamar.
-- -----------------------------------------------------------------------------
drop function if exists public.restore_backup(jsonb, jsonb, jsonb, jsonb, jsonb, text);

create or replace function public.restore_backup(
  p_customers jsonb,
  p_plans jsonb,
  p_payments jsonb,
  p_slots jsonb default '[]',
  p_appointments jsonb default '[]',
  p_profile_sealed text default null,
  p_notes jsonb default '[]',
  p_note_versions jsonb default '[]'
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

  return v_count;
end;
$$;

revoke all on function public.restore_backup(jsonb, jsonb, jsonb, jsonb, jsonb, text, jsonb, jsonb)
  from public, anon;
grant execute on function public.restore_backup(jsonb, jsonb, jsonb, jsonb, jsonb, text, jsonb, jsonb)
  to authenticated;
