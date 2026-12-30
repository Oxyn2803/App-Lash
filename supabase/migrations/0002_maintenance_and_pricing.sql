-- =====================================================================
-- DUDA LASH DESIGNER — GESTÃO · migração 0002
-- Preços oficiais de aplicação/manutenção + tipo explícito de atendimento.
-- ADITIVA: não cria tabelas novas, não apaga registros, não altera preços
-- de atendimentos ou transações já registrados (snapshots preservados).
-- Execute depois de 0001_init.sql em instalações existentes.
-- =====================================================================

-- ------------------------------------------------ 1) Catálogo oficial
-- Corrige somente linhas ainda idênticas ao catálogo da v1.0 e sem preço
-- de manutenção configurado: edições da administradora são preservadas.
update public.services s set
  price = v.price,
  maintenance_price = v.maintenance_price,
  updated_at = now()
from (values
  ('Fio a Fio',          80.00,  40.00,  80.00),
  ('Híbrido',            90.00,  50.00,  90.00),
  ('Volume Brasileiro', 100.00,  60.00, 100.00),
  ('Volume Russo',      110.00,  70.00, 120.00),
  ('Volume Egípcio',    120.00,  80.00, 110.00),
  ('Mega Volume',       130.00,  90.00, 130.00),
  ('Wet Look',          110.00, NULL,   110.00)
) as v(name, price, maintenance_price, legacy_price)
where lower(s.name) = lower(v.name)
  and s.price = v.legacy_price
  and s.maintenance_price is null;

-- Garante a existência das técnicas oficiais em catálogos antigos/incompletos.
insert into public.services (name, kind, price, maintenance_price, duration_minutes, active)
values
  ('Fio a Fio',          'aplicacao',  80.00, 40.00, 90, true),
  ('Híbrido',            'aplicacao',  90.00, 50.00, 90, true),
  ('Volume Brasileiro',  'aplicacao', 100.00, 60.00, 90, true),
  ('Volume Russo',       'aplicacao', 110.00, 70.00, 90, true),
  ('Volume Egípcio',     'aplicacao', 120.00, 80.00, 90, true),
  ('Mega Volume',        'aplicacao', 130.00, 90.00, 90, true),
  -- Wet Look permanece SEM preço de manutenção configurado.
  ('Wet Look',           'aplicacao', 110.00, NULL,  90, true)
on conflict (name) do nothing;

-- Serviço genérico "Manutenção" da v1.0: mantido para histórico, fora do catálogo ativo.
update public.services
   set active = false,
       notes = coalesce(notes || ' | ', '') || 'Legado da v1.0 — usar preço de manutenção por técnica.',
       updated_at = now()
 where name = 'Manutenção' and kind = 'manutencao' and active = true;

-- -------------------------------- 2) Tipo explícito do agendamento
alter table public.appointments add column if not exists appointment_type text;

update public.appointments
   set appointment_type = case
     when is_courtesy then 'complimentary'
     when service_kind = 'manutencao' then 'maintenance'
     when service_kind = 'remocao' then 'removal'
     else 'application'
   end
 where appointment_type is null;

alter table public.appointments alter column appointment_type set default 'application';
alter table public.appointments alter column appointment_type set not null;
alter table public.appointments drop constraint if exists appointments_appointment_type_check;
alter table public.appointments add constraint appointments_appointment_type_check
  check (appointment_type in ('application', 'maintenance', 'removal', 'complimentary'));
create index if not exists idx_appointments_type_date on public.appointments (appointment_type, date);

-- -------------------------------- 3) Tipo nos lançamentos financeiros
alter table public.transactions add column if not exists appointment_type text;

update public.transactions t
   set appointment_type = a.appointment_type
  from public.appointments a
 where t.appointment_id = a.id and t.appointment_type is null;

alter table public.transactions drop constraint if exists transactions_appointment_type_check;
alter table public.transactions add constraint transactions_appointment_type_check
  check (appointment_type is null or appointment_type in ('application', 'maintenance', 'removal', 'complimentary'));
create index if not exists idx_transactions_appointment_type on public.transactions (appointment_type, date desc);

-- -------------------------------- 4) Histórico de resgates de cortesia
alter table public.loyalty_records drop constraint if exists loyalty_records_kind_check;
alter table public.loyalty_records add constraint loyalty_records_kind_check
  check (kind in ('contagem', 'credito', 'resgate'));

-- -------------------------------- 5) Mensagem padrão de follow-up
alter table public.business_settings alter column maintenance_message set default
  'Oi, {nome}! Tudo bem? Já está chegando o período ideal para sua manutenção de cílios. Se quiser, podemos encontrar um horário para você. 💙';

update public.business_settings
   set maintenance_message = 'Oi, {nome}! Tudo bem? Já está chegando o período ideal para sua manutenção de cílios. Se quiser, podemos encontrar um horário para você. 💙',
       updated_at = now()
 where maintenance_message = 'Oi, {nome}! Tudo bem? Já se passaram {dias} dias desde o seu último procedimento. Que tal agendar sua manutenção? 💙';

-- Observações:
-- * `appointments.price`, `service_name` e `service_kind` continuam sendo snapshots:
--   mudanças no catálogo não afetam atendimentos nem transações anteriores.
-- * `service_kind` é mantido sincronizado pela aplicação para compatibilidade com a v1.0.
-- * `business_settings.return_min_days` / `return_max_days` (15 a 20) seguem configuráveis
--   em Configurações, sem necessidade de nova coluna.
-- * RLS, políticas e gatilhos de segurança da 0001_init.sql permanecem inalterados.
