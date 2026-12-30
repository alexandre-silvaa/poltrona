-- =============================================================================
-- Aparelhos autorizados: quem esqueceu a frase cria outra com um código por e-mail.
--
-- Cada aparelho tem uma cópia da chave que só abre com duas metades: o segredo
-- que não sai do aparelho e `server_part`. A tabela não mostra a segunda metade
-- nem a cópia. Só `release_vault_device` as entrega. Pode ser repetida.
-- =============================================================================

create table if not exists public.vault_devices (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users (id),
  -- Navegador e sistema, para a pessoa reconhecer o aparelho na lista.
  name text not null check (length(name) between 1 and 60),
  sealed text not null check (sealed ~ '^v1\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{64}$'),
  server_part text not null check (server_part ~ '^[A-Za-z0-9_-]{43}$'),
  created_at timestamptz not null default now()
);

create index if not exists vault_devices_owner_idx on public.vault_devices (owner_id);

comment on column public.vault_devices.server_part is
  'Metade da chave do aparelho. Ilegível pela tabela: só sai por release_vault_device.';

alter table public.vault_devices enable row level security;

-- Por coluna: `sealed` e `server_part` entram, mas ninguém as lê.
revoke all on public.vault_devices from anon, authenticated;
grant select (id, owner_id, name, created_at) on public.vault_devices to authenticated;
grant insert (id, name, sealed, server_part) on public.vault_devices to authenticated;
grant delete on public.vault_devices to authenticated;

drop policy if exists "vault_devices_select_own" on public.vault_devices;
create policy "vault_devices_select_own" on public.vault_devices
  for select to authenticated using (owner_id = (select auth.uid()));

drop policy if exists "vault_devices_insert_own" on public.vault_devices;
create policy "vault_devices_insert_own" on public.vault_devices
  for insert to authenticated with check (owner_id = (select auth.uid()));

drop policy if exists "vault_devices_delete_own" on public.vault_devices;
create policy "vault_devices_delete_own" on public.vault_devices
  for delete to authenticated using (owner_id = (select auth.uid()));

create or replace function public.check_vault_device_limit()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if (select count(*) from public.vault_devices where owner_id = new.owner_id) >= 20 then
    raise exception 'vault device limit reached' using errcode = 'PL003';
  end if;
  return new;
end;
$$;

drop trigger if exists vault_devices_limit on public.vault_devices;
create trigger vault_devices_limit
  before insert on public.vault_devices
  for each row execute function public.check_vault_device_limit();

-- -----------------------------------------------------------------------------
-- has_recent_email_code
--
-- Este login foi feito com um código por e-mail há menos de 10 minutos? O Supabase
-- anota como a pessoa entrou em `amr`, dentro do token assinado. É o único lugar
-- que conhece esse formato. Ninguém a chama pela API.
-- -----------------------------------------------------------------------------
create or replace function public.has_recent_email_code()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select exists (
    select 1
    from jsonb_array_elements(
      case jsonb_typeof(auth.jwt() -> 'amr') when 'array' then auth.jwt() -> 'amr' else '[]'::jsonb end
    ) as login (method)
    where login.method ->> 'method' = 'otp'
      and to_timestamp((login.method ->> 'timestamp')::double precision) > now() - interval '10 minutes'
  );
$$;

revoke all on function public.has_recent_email_code() from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- release_vault_device
--
-- SECURITY DEFINER porque ninguém lê `server_part` pela tabela. Por isso a conta
-- é conferida aqui: o RLS não vale dentro dela.
-- -----------------------------------------------------------------------------
create or replace function public.release_vault_device(p_device_id uuid)
returns table (sealed text, server_part text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated' using errcode = '42501';
  end if;

  if not public.has_recent_email_code() then
    raise exception 'recent email code required' using errcode = 'PL002';
  end if;

  return query
    select device.sealed, device.server_part
      from public.vault_devices as device
     where device.id = p_device_id and device.owner_id = auth.uid();
end;
$$;

revoke all on function public.release_vault_device(uuid) from public, anon;
grant execute on function public.release_vault_device(uuid) to authenticated;
