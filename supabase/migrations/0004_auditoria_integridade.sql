-- =====================================================================
-- DUDA LASH DESIGNER — GESTÃO · migração 0004 (auditoria de integridade)
-- ADITIVA: apenas índice e CHECKs "NOT VALID" (não valida/altera linhas
-- antigas, não apaga dados, não cria tabelas, não mexe em RLS/políticas).
-- Pode ser executada em instalações existentes com segurança.
-- =====================================================================

-- 1) Uma única receita ativa por atendimento: impede lançamentos duplicados
--    na conclusão, inclusive se duas requisições chegarem simultaneamente.
create unique index if not exists idx_transactions_unique_active_revenue
  on public.transactions (appointment_id)
  where type = 'receita' and voided = false and appointment_id is not null;

-- 2) Atendimento concluído exige carimbo de conclusão: bloqueia no banco
--    a mudança direta de status sem passar pelo fluxo financeiro.
alter table public.appointments drop constraint if exists appointments_completion_stamp_check;
alter table public.appointments add constraint appointments_completion_stamp_check
  check (status <> 'concluido' or completed_at is not null) not valid;

-- 3) Cortesia não pode carregar participação do estúdio (não há receita).
alter table public.appointments drop constraint if exists appointments_courtesy_no_studio_check;
alter table public.appointments add constraint appointments_courtesy_no_studio_check
  check (not is_courtesy or studio_share = 0) not valid;

-- Observações:
-- * Os CHECKs são NOT VALID para preservar integralmente registros antigos;
--   novas gravações passam a ser validadas.
-- * RLS, políticas, gatilhos de segurança e tipos NUMERIC permanecem intactos.
