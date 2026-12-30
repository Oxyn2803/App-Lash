-- =====================================================================
-- DUDA LASH DESIGNER — GESTÃO · SQL COMPLETO PARA O SUPABASE
-- ---------------------------------------------------------------------
-- Conteúdo idêntico às migrações 0001_init_duda_lash e
-- 0002_maintenance_and_pricing já executadas pela conexão do Builder no
-- projeto "Duda Lash Design" (ref jryyertkqsombqeiasuf).
-- Use apenas se precisar reaplicar manualmente em OUTRO projeto vazio,
-- no SQL Editor do Supabase. Não execute novamente no projeto atual.
-- Ordem: PARTE 1 (schema + RLS) e depois PARTE 2 (preços e tipos).
-- Nunca inclua service_role / sb_secret_* neste arquivo ou no frontend.
-- =====================================================================

-- ########################## PARTE 1 — 0001_init.sql #######################
-- =====================================================================
-- DUDA LASH DESIGNER — GESTÃO · schema inicial (Supabase PostgreSQL)
-- Execute no SQL Editor do Supabase (ou via supabase db push), seguido de
-- 0002_maintenance_and_pricing.sql em instalações existentes.
-- Após executar: atualize business_settings.admin_email com o e-mail da
-- conta administrativa e crie essa conta em Authentication > Users.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- funções
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

-- -------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_profiles_updated before update on public.profiles
  for each row execute function public.set_updated_at();

-- Criada após public.profiles: funções SQL validam o corpo no CREATE.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_admin = true
  );
$$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Configuração única do negócio (id fixo + check garante uma única linha)
create table public.business_settings (
  id uuid primary key default '00000000-0000-4000-a000-000000000001'::uuid
    constraint business_settings_single_row check (id = '00000000-0000-4000-a000-000000000001'::uuid),
  professional_name text not null default 'Eduarda',
  business_name text not null default 'DUDA LASH DESIGNER',
  whatsapp text,
  admin_email text not null default '',
  studio_percentage numeric(5,2) not null default 50.00 check (studio_percentage between 0 and 100),
  return_min_days integer not null default 15 check (return_min_days between 1 and 365),
  return_max_days integer not null default 20 check (return_max_days between 1 and 365),
  loyalty_enabled boolean not null default true,
  loyalty_threshold integer not null default 8 check (loyalty_threshold between 1 and 100),
  referral_reward_enabled boolean not null default false,
  referral_reward_type text not null default 'nenhum' check (referral_reward_type in ('nenhum','desconto','credito','outro')),
  referral_reward_value numeric(12,2) not null default 0.00,
  referral_reward_description text,
  maintenance_message text not null default 'Oi, {nome}! Tudo bem? Já está chegando o período ideal para sua manutenção de cílios. Se quiser, podemos encontrar um horário para você. 💙',
  theme_preference text not null default 'claro' check (theme_preference in ('claro','escuro','sistema')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint settings_return_window check (return_max_days >= return_min_days)
);
create trigger trg_settings_updated before update on public.business_settings
  for each row execute function public.set_updated_at();

insert into public.business_settings (id) values ('00000000-0000-4000-a000-000000000001'::uuid)
  on conflict (id) do nothing;

-- --------------------------------------------------------------- clients
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  phone text,
  birth_date date,
  joined_at date not null default (now() at time zone 'America/Sao_Paulo')::date,
  preferred_effect text,
  preferred_mapping text,
  notes text,
  status text not null default 'ativo' check (status in ('ativo','inativo')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_clients_updated before update on public.clients
  for each row execute function public.set_updated_at();
create index idx_clients_status_name on public.clients (status, full_name);
create index idx_clients_joined on public.clients (joined_at desc);

-- -------------------------------------------------------------- services
create table public.services (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  kind text not null check (kind in ('aplicacao','manutencao','remocao')),
  price numeric(12,2) not null default 0 check (price >= 0),
  maintenance_price numeric(12,2) check (maintenance_price >= 0),
  duration_minutes integer not null default 90 check (duration_minutes between 15 and 600),
  active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_services_updated before update on public.services
  for each row execute function public.set_updated_at();
create index idx_services_active_kind on public.services (active, kind);

-- Catálogo oficial inicial: aplicação e manutenção com preços independentes.
-- Wet Look permanece sem preço de manutenção configurado (NULL).
insert into public.services (name, kind, price, maintenance_price, duration_minutes) values
  ('Fio a Fio','aplicacao',80.00,40.00,90),
  ('Híbrido','aplicacao',90.00,50.00,90),
  ('Volume Brasileiro','aplicacao',100.00,60.00,90),
  ('Volume Russo','aplicacao',110.00,70.00,90),
  ('Volume Egípcio','aplicacao',120.00,80.00,90),
  ('Mega Volume','aplicacao',130.00,90.00,90),
  ('Wet Look','aplicacao',110.00,NULL,90),
  ('Remoção','remocao',30.00,NULL,45)
on conflict (name) do nothing;

-- ---------------------------------------------------------- appointments
create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete restrict,
  service_id uuid references public.services(id) on delete set null,
  service_name text not null,             -- snapshot do catálogo
  service_kind text not null check (service_kind in ('aplicacao','manutencao','remocao')),
  price numeric(12,2) not null default 0 check (price >= 0),  -- preço combinado preservado
  date date not null,
  start_time time not null,
  end_time time not null,
  location text not null check (location in ('casa','estudio')),
  notes text,
  status text not null default 'agendado'
    check (status in ('agendado','confirmado','concluido','cancelado','nao_compareceu')),
  is_courtesy boolean not null default false,
  payment_method text check (payment_method in ('pix','dinheiro','cartao','transferencia','outro')),
  paid_amount numeric(12,2) check (paid_amount >= 0),
  direct_cost numeric(12,2) not null default 0 check (direct_cost >= 0),
  studio_share numeric(12,2) not null default 0 check (studio_share >= 0),
  completed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint appointments_time_order check (end_time > start_time),
  constraint appointments_paid_requires_completion
    check (paid_amount is null or status = 'concluido')
);
create trigger trg_appointments_updated before update on public.appointments
  for each row execute function public.set_updated_at();
create index idx_appointments_date_time on public.appointments (date, start_time);
create index idx_appointments_client_date on public.appointments (client_id, date desc);
create index idx_appointments_service on public.appointments (service_id);
create index idx_appointments_status_date on public.appointments (status, date);

-- ---------------------------------------------------------- transactions
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('receita','despesa')),
  category text not null,
  description text not null,
  amount numeric(12,2) not null check (amount > 0),
  date date not null,
  payment_method text check (payment_method in ('pix','dinheiro','cartao','transferencia','outro')),
  location text check (location in ('casa','estudio')),
  cost_scope text check (cost_scope in ('direto','geral')),
  appointment_id uuid references public.appointments(id) on delete restrict,
  client_id uuid references public.clients(id) on delete set null,
  notes text,
  voided boolean not null default false,   -- estorno: nunca exclusão definitiva
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint transactions_scope check (type = 'despesa' or cost_scope is null),
  constraint transactions_direct_requires_appointment check (cost_scope <> 'direto' or appointment_id is not null)
);
create trigger trg_transactions_updated before update on public.transactions
  for each row execute function public.set_updated_at();
create index idx_transactions_date on public.transactions (date desc);
create index idx_transactions_type_date on public.transactions (type, date desc);
create index idx_transactions_appointment on public.transactions (appointment_id);
create index idx_transactions_client on public.transactions (client_id);

-- ------------------------------------------------------- loyalty_records
create table public.loyalty_records (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete restrict,
  appointment_id uuid references public.appointments(id) on delete restrict,
  kind text not null check (kind in ('contagem','credito')),
  description text not null,
  used_at timestamptz,
  used_appointment_id uuid references public.appointments(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger trg_loyalty_updated before update on public.loyalty_records
  for each row execute function public.set_updated_at();
create index idx_loyalty_client_created on public.loyalty_records (client_id, created_at desc);
-- Impede duplicidade de contagem: um atendimento gera no máximo uma contagem.
create unique index idx_loyalty_unique_count on public.loyalty_records (appointment_id)
  where kind = 'contagem' and appointment_id is not null;

-- ------------------------------------------------------------- referrals
create table public.referrals (
  id uuid primary key default gen_random_uuid(),
  referrer_client_id uuid not null references public.clients(id) on delete restrict,
  referred_client_id uuid not null references public.clients(id) on delete restrict,
  date date not null,
  status text not null default 'pendente' check (status in ('pendente','valida','cancelada')),
  reward_description text,
  reward_applied boolean not null default false,
  validated_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint referrals_different_clients check (referrer_client_id <> referred_client_id)
);
create trigger trg_referrals_updated before update on public.referrals
  for each row execute function public.set_updated_at();
create index idx_referrals_referrer on public.referrals (referrer_client_id);
create index idx_referrals_referred on public.referrals (referred_client_id, status);

-- =====================================================================
-- SEGURANÇA: uma única conta administrativa + RLS em todas as tabelas
-- =====================================================================

-- Bloqueia cadastro público no nível do banco (além de desativar Signups
-- em Authentication > Providers no painel do Supabase).
create or replace function public.ensure_single_admin()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_email text;
begin
  select admin_email into v_email from public.business_settings
    where id = '00000000-0000-4000-a000-000000000001'::uuid;
  if v_email is null or v_email = '' or lower(new.email) is distinct from lower(v_email) then
    raise exception 'Cadastro público desabilitado: apenas a conta administrativa autorizada pode existir.';
  end if;
  if exists (select 1 from public.profiles where is_admin) then
    raise exception 'Já existe uma conta administrativa cadastrada.';
  end if;
  return new;
end $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, is_admin)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), true);
  return new;
end $$;

create trigger trg_ensure_single_admin before insert on auth.users
  for each row execute function public.ensure_single_admin();
create trigger trg_handle_new_user after insert on auth.users
  for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.business_settings enable row level security;
alter table public.clients enable row level security;
alter table public.services enable row level security;
alter table public.appointments enable row level security;
alter table public.transactions enable row level security;
alter table public.loyalty_records enable row level security;
alter table public.referrals enable row level security;

create policy "perfil proprio" on public.profiles for select to authenticated
  using (id = auth.uid());

-- Política padrão: somente a conta administrativa (perfil is_admin) acessa.
create policy "admin total" on public.business_settings for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin total" on public.clients for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin total" on public.services for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin total" on public.appointments for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin total" on public.loyalty_records for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin total" on public.referrals for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Financeiro: sem política de DELETE -> exclusões definitivas impossíveis pelo cliente.
create policy "admin leitura" on public.transactions for select to authenticated using (public.is_admin());
create policy "admin insercao" on public.transactions for insert to authenticated with check (public.is_admin());
create policy "admin atualizacao" on public.transactions for update to authenticated using (public.is_admin()) with check (public.is_admin());

revoke all on all tables in schema public from anon;
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

-- =====================================================================
-- PÓS-INSTALAÇÃO (execute manualmente com o e-mail real de Eduarda):
--   update public.business_settings
--      set admin_email = 'eduarda@exemplo.com'
--    where id = '00000000-0000-4000-a000-000000000001'::uuid;
-- Em seguida crie esse usuário em Authentication > Users (Add user),
-- com "Auto Confirm User" marcado e uma senha forte.
-- =====================================================================

-- ########################## PARTE 2 — 0002_maintenance_and_pricing.sql #######################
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
