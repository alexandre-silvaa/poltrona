-- =============================================================================
-- Uma cobrança só pode apontar para um plano da própria conta.
--
-- As policies conferiam o dono do paciente, mas não o do plano. Quem soubesse o
-- id de um plano alheio ocupava (plano, mês, sequência) e impedia a cobrança
-- verdadeira de ser gerada.
-- Idempotente. Nenhum dado é alterado.
-- =============================================================================

drop policy if exists "payments_insert_own" on public.payments;
create policy "payments_insert_own" on public.payments
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.customers c
      where c.id = payments.customer_id and c.owner_id = (select auth.uid())
    )
    and (
      billing_plan_id is null
      or exists (
        select 1 from public.billing_plans bp
        where bp.id = payments.billing_plan_id and bp.owner_id = (select auth.uid())
      )
    )
  );

drop policy if exists "payments_update_own" on public.payments;
create policy "payments_update_own" on public.payments
  for update to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (
      select 1 from public.customers c
      where c.id = payments.customer_id and c.owner_id = (select auth.uid())
    )
    and (
      billing_plan_id is null
      or exists (
        select 1 from public.billing_plans bp
        where bp.id = payments.billing_plan_id and bp.owner_id = (select auth.uid())
      )
    )
  );
