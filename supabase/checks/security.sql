-- =============================================================================
-- Conferência de segurança do banco. Só lê: não altera nada nem mostra registros.
--
-- Rode no SQL Editor do Supabase depois de aplicar as migrations. O esperado é uma
-- linha só, "Tudo certo.". Qualquer outra é um problema para resolver antes de
-- guardar dados de verdade.
-- =============================================================================
with tables as (
  select oid, relname::text as name, relrowsecurity
    from pg_class
   where relnamespace = 'public'::regnamespace and relkind in ('r', 'p')
),
columns as (
  select t.name as table_name, t.oid as table_oid, a.attname::text as name
    from tables t
    join pg_attribute a on a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped
),
functions as (
  select oid, proname::text as name, prosecdef
    from pg_proc
   where pronamespace = 'public'::regnamespace
     -- As de gatilho não podem ser chamadas pela API.
     and prorettype not in ('trigger'::regtype, 'event_trigger'::regtype)
     -- As que vieram com uma extensão não são deste projeto.
     and not exists (select 1 from pg_depend d where d.objid = pg_proc.oid and d.deptype = 'e')
),
policies as (
  select tablename::text as table_name, policyname::text as name, cmd, roles, qual, with_check,
         case tablename when 'profiles' then 'id' else 'owner_id' end as owner_column
    from pg_policies
   where schemaname = 'public'
),
problems as (
  select 1 as position, 'Falta aplicar uma migration: ' || expected.name as problem
    from unnest(array[
      'profiles', 'customers', 'billing_plans', 'payments', 'vault_keys', 'backup_status',
      'weekly_slots', 'appointments', 'professional_profiles', 'session_notes',
      'session_note_versions', 'vault_devices', 'customer_anamneses'
    ]) as expected (name)
   where not exists (select 1 from tables t where t.name = expected.name)

  union all
  select 1, 'Falta aplicar uma migration: vault_devices.account_email'
   where exists (select 1 from tables where name = 'vault_devices')
     and not exists (select 1 from columns where table_name = 'vault_devices' and name = 'account_email')

  union all
  select 2, 'Tabela sem RLS: ' || name from tables where not relrowsecurity

  union all
  select 3, 'Regra de acesso desconhecida: ' || table_name || ', ' || name
    from policies where name <> table_name || '_' || lower(cmd) || '_own'

  union all
  -- Toda regra compara a coluna do dono com quem está logado, na leitura e na gravação.
  select 4, 'Regra que não confere o dono: ' || table_name || ', ' || name
    from policies
   where name = table_name || '_' || lower(cmd) || '_own'
     and (
       roles <> array['authenticated']::name[]
       or (cmd <> 'INSERT' and coalesce(qual, '') !~ ('\m' || owner_column || ' = .*auth\.uid\(\)'))
       or (cmd in ('INSERT', 'UPDATE') and coalesce(with_check, '') !~ ('\m' || owner_column || ' = .*auth\.uid\(\)'))
     )

  union all
  select 5, 'Visitante sem login tem permissão em: ' || t.name
    from tables t
   where has_table_privilege('anon', t.oid, 'select, insert, update, delete, truncate, references, trigger')
      or has_any_column_privilege('anon', t.oid, 'select, insert, update, references')

  union all
  -- Só o aparelho autorizado e a sessão avulsa sem evolução podem ser removidos.
  select 6, 'Dá para apagar registros de: ' || name
    from tables where name not in ('vault_devices', 'appointments') and has_table_privilege('authenticated', oid, 'delete')

  union all
  select 6, 'Dá para esvaziar a tabela: ' || name
    from tables where has_table_privilege('authenticated', oid, 'truncate')

  union all
  select 7, 'A metade da chave que fica no servidor está legível: vault_devices'
   where exists (
     select 1 from columns
      where table_name = 'vault_devices' and name in ('sealed', 'server_part')
        and has_column_privilege('authenticated', table_oid, name, 'select')
   )

  union all
  select 7, 'As cópias da chave podem ser alteradas: vault_keys'
    from tables where name = 'vault_keys' and has_any_column_privilege('authenticated', oid, 'update')

  union all
  select 8, 'Visitante sem login chama a função: ' || name
    from functions where has_function_privilege('anon', oid, 'execute')

  union all
  select 8, 'Função que ignora as regras de acesso: ' || name
    from functions where prosecdef and name <> 'release_vault_device'

  union all
  select 8, 'Função interna aberta para a API: has_recent_email_code'
    from functions where name = 'has_recent_email_code' and has_function_privilege('authenticated', oid, 'execute')

  union all
  select 9, 'Visão que pode ignorar as regras de acesso: ' || relname
    from pg_class where relnamespace = 'public'::regnamespace and relkind in ('v', 'm')
),
results as (
  select position, problem from problems
  union all
  select 0, 'Tudo certo.' where not exists (select 1 from problems)
)
select problem as resultado from results order by position, problem;
