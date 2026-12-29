-- =============================================================================
-- Remove as regras de acesso criadas pelo painel junto com as tabelas.
--
-- No Postgres basta uma regra permitir. As antigas, do tipo "Users can manage
-- own payments", só conferiam o dono da linha e anulavam o resto: deixavam
-- cobrar com plano ou paciente de outra conta e apagar cobrança.
--
-- Ficam apenas as regras das migrations, com nome <tabela>_<operação>_own.
-- Idempotente. Nenhum dado é alterado.
-- =============================================================================

do $$
declare
  v_policy record;
begin
  for v_policy in
    select tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('profiles', 'customers', 'billing_plans', 'payments')
      and policyname <> tablename || '_' || lower(cmd) || '_own'
  loop
    execute format('drop policy %I on public.%I', v_policy.policyname, v_policy.tablename);
  end loop;
end;
$$;
