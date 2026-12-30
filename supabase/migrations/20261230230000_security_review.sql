-- =============================================================================
-- Revisão de segurança da 1.0.0.
--
-- Nenhum registro é alterado. Se houver algum valor fora das listas abaixo, a
-- migration para sem mudar nada. Pode ser repetida.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tabelas mais antigas: só as permissões que o aplicativo usa
--
-- O Supabase libera tudo por padrão, inclusive para quem não entrou, e só o RLS
-- segurava. Agora são duas barreiras, como nas tabelas novas. Sem exclusão.
-- -----------------------------------------------------------------------------
revoke all on public.profiles, public.customers, public.billing_plans, public.payments
  from anon, authenticated;
grant select, insert, update on public.profiles, public.customers, public.billing_plans, public.payments
  to authenticated;

-- -----------------------------------------------------------------------------
-- Colunas de texto que não são cifradas só aceitam valores conhecidos
--
-- Um erro no código não consegue gravar nelas o nome de alguém.
-- -----------------------------------------------------------------------------
alter table public.billing_plans drop constraint if exists billing_plans_known_values;
alter table public.billing_plans add constraint billing_plans_known_values check (
  type in ('MONTHLY', 'PACKAGE', 'SINGLE')
  and amount_mode in ('TOTAL', 'PER_OCCURRENCE')
  and amount >= 0
);

alter table public.payments drop constraint if exists payments_known_values;
alter table public.payments add constraint payments_known_values check (
  status in ('PENDING', 'PAID', 'CANCELED')
  and (
    payment_method is null
    or payment_method in ('PIX', 'CREDIT_CARD', 'DEBIT_CARD', 'BANK_TRANSFER', 'CASH')
  )
  and amount >= 0
);

-- -----------------------------------------------------------------------------
-- O aparelho autorizado vale só para o e-mail que a conta tinha na hora
--
-- Quem pegasse um aparelho com a conta conectada poderia trocar o e-mail dela e
-- receber o código no próprio. Se o e-mail mudar, é preciso autorizar de novo, com
-- a frase. Aparelhos autorizados antes desta migration também.
--
-- O valor vem do token do login. Ninguém o escolhe nem o lê pela API.
-- -----------------------------------------------------------------------------
alter table public.vault_devices
  add column if not exists account_email text default (auth.jwt() ->> 'email');

comment on column public.vault_devices.account_email is
  'E-mail da conta quando o aparelho foi autorizado. O código só vale se ainda for o mesmo.';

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
     where device.id = p_device_id
       and device.owner_id = auth.uid()
       and device.account_email = auth.jwt() ->> 'email';
end;
$$;

revoke all on function public.release_vault_device(uuid) from public, anon;
grant execute on function public.release_vault_device(uuid) to authenticated;
