-- =============================================================================
-- Cofre: o banco passa a guardar só conteúdo cifrado no navegador.
--
-- Não converte nem apaga registros. Se ainda houver paciente com texto aberto,
-- a migration para sem mudar nada, e quem administra decide o que fazer.
-- Pode ser repetida.
-- =============================================================================

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'customers' and column_name = 'name'
  ) and exists (select 1 from public.customers) then
    raise exception 'Ainda há pacientes com texto aberto. Nada foi alterado.'
      using hint = 'Se forem só registros de teste, apague cobranças, planos e pacientes e rode de novo.';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Conteúdo cifrado
--
-- Formato: v1.<vetor, 16 caracteres>.<conteúdo>, em base64url. O banco não abre,
-- mas confere a forma: texto aberto enviado por engano é recusado. O menor conteúdo
-- possível tem 383 caracteres, porque é completado até 256 bytes antes de cifrar.
-- -----------------------------------------------------------------------------
alter table public.customers
  drop column if exists name,
  drop column if exists email,
  drop column if exists phone,
  drop column if exists notes,
  add column if not exists sealed text not null;

alter table public.billing_plans drop column if exists notes;

alter table public.payments
  drop column if exists notes,
  add column if not exists sealed text;

alter table public.customers drop constraint if exists customers_sealed_format;
alter table public.customers add constraint customers_sealed_format
  check (sealed ~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$' and length(sealed) between 380 and 100000);

alter table public.payments drop constraint if exists payments_sealed_format;
alter table public.payments add constraint payments_sealed_format
  check (sealed ~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]+$' and length(sealed) between 380 and 100000);

comment on column public.customers.sealed is
  'Nome, contato e observações, cifrados no navegador. O servidor não tem a chave.';
comment on column public.payments.sealed is
  'Observação da cobrança, cifrada no navegador. Nula quando não há observação.';

-- -----------------------------------------------------------------------------
-- Cópias embrulhadas da chave
--
-- Só leitura e inclusão. Trocar a frase ou o código acrescenta uma versão, e as
-- anteriores ficam: quem invadir só o login não consegue destruir o acesso.
-- -----------------------------------------------------------------------------
create table if not exists public.vault_keys (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id),
  kind text not null check (kind in ('passphrase', 'recovery')),
  version integer not null check (version >= 1),
  -- Só a forma. Uma cópia falsa bem-feita ainda entra, mas apenas não abre.
  wrapped jsonb not null check (
    length(wrapped::text) <= 2000
    and jsonb_typeof(wrapped) = 'object'
    and coalesce(jsonb_typeof(wrapped -> 'sealed') = 'string', false)
    and coalesce(jsonb_typeof(wrapped -> 'kdf' -> 'salt') = 'string', false)
  ),
  created_at timestamptz not null default now(),
  unique (owner_id, kind, version)
);

alter table public.vault_keys enable row level security;

revoke all on public.vault_keys from anon, authenticated;
grant select, insert on public.vault_keys to authenticated;

drop policy if exists "vault_keys_select_own" on public.vault_keys;
create policy "vault_keys_select_own" on public.vault_keys
  for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "vault_keys_insert_own" on public.vault_keys;
create policy "vault_keys_insert_own" on public.vault_keys
  for insert to authenticated with check (owner_id = (select auth.uid()));

-- A versão é sempre a seguinte. Se dois aparelhos criarem o cofre ao mesmo tempo,
-- só um consegue: o outro recebe erro de repetição e usa o que já existe.
--
-- O limite existe porque o aplicativo tenta a frase em todas as versões: sem ele,
-- quem invadisse o login poderia criar milhares e impedir o dono de abrir.
create or replace function public.check_vault_key_version()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.version is distinct from (
    select coalesce(max(version), 0) + 1 from public.vault_keys
    where owner_id = new.owner_id and kind = new.kind
  ) then
    raise exception 'vault key version conflict' using errcode = '23505';
  end if;

  if new.version > 50 then
    raise exception 'vault key limit reached' using errcode = '54000';
  end if;

  new.created_at := now();
  return new;
end;
$$;

drop trigger if exists vault_keys_version on public.vault_keys;
create trigger vault_keys_version
  before insert on public.vault_keys
  for each row execute function public.check_vault_key_version();

-- -----------------------------------------------------------------------------
-- save_customer_with_billing_plan
--
-- Cria ou atualiza um paciente e seu plano ativo na mesma transação. O id vem do
-- navegador, porque a cifra é amarrada a ele. SECURITY INVOKER: as regras de
-- acesso continuam valendo.
-- -----------------------------------------------------------------------------
drop function if exists public.save_customer_with_billing_plan(
  uuid, text, text, text, text, text, numeric, text, integer, date
);

create or replace function public.save_customer_with_billing_plan(
  p_customer_id uuid,
  p_is_new boolean,
  p_sealed text,
  p_plan_type text,
  p_amount numeric,
  p_amount_mode text,
  p_occurrences_per_month integer,
  p_start_date date
)
returns public.customers
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_owner uuid := auth.uid();
  v_customer public.customers;
  v_plan_id uuid;
begin
  if v_owner is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  if p_plan_type not in ('MONTHLY', 'PACKAGE', 'SINGLE') then
    raise exception 'invalid plan type: %', p_plan_type using errcode = '22023';
  end if;

  if p_amount_mode not in ('TOTAL', 'PER_OCCURRENCE') then
    raise exception 'invalid amount mode: %', p_amount_mode using errcode = '22023';
  end if;

  if p_amount is null or p_amount < 0 then
    raise exception 'invalid amount' using errcode = '22023';
  end if;

  if p_occurrences_per_month is not null and p_occurrences_per_month < 1 then
    raise exception 'invalid occurrences per month' using errcode = '22023';
  end if;

  if p_is_new then
    insert into public.customers (id, owner_id, sealed, is_active)
    values (p_customer_id, v_owner, p_sealed, true)
    returning * into v_customer;
  else
    update public.customers
       set sealed = p_sealed,
           updated_at = now()
     where id = p_customer_id
    returning * into v_customer;

    if v_customer.id is null then
      -- Inexistente ou de outro usuário (RLS oculta a linha).
      raise exception 'customer not found' using errcode = 'P0002';
    end if;
  end if;

  select id into v_plan_id
    from public.billing_plans
   where customer_id = v_customer.id and is_active
   order by created_at desc
   limit 1;

  if v_plan_id is null then
    insert into public.billing_plans (
      owner_id, customer_id, type, amount, amount_mode,
      occurrences_per_month, start_date, is_active
    ) values (
      v_owner, v_customer.id, p_plan_type, p_amount, p_amount_mode,
      p_occurrences_per_month, coalesce(p_start_date, current_date), true
    );
  else
    update public.billing_plans
       set type = p_plan_type,
           amount = p_amount,
           amount_mode = p_amount_mode,
           occurrences_per_month = p_occurrences_per_month,
           start_date = coalesce(p_start_date, start_date),
           updated_at = now()
     where id = v_plan_id;
  end if;

  return v_customer;
end;
$$;

revoke all on function public.save_customer_with_billing_plan(
  uuid, boolean, text, text, numeric, text, integer, date
) from public, anon;

grant execute on function public.save_customer_with_billing_plan(
  uuid, boolean, text, text, numeric, text, integer, date
) to authenticated;
