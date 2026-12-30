# Supabase — conexão, schema e segurança

## 0. Conexão existente (via integrações do Builder)

| Item | Valor |
| --- | --- |
| Integração | App **Supabase** habilitado no Builder (`validate_credential` → credenciais válidas). **Nenhuma segunda conexão foi criada.** |
| Organização | `Carlos` (`trzwtwekgxahsxjttoyq`) |
| Projeto | **Duda Lash Design**, ref `jryyertkqsombqeiasuf`, região `us-west-2`, PostgreSQL 17 |
| URL | `https://jryyertkqsombqeiasuf.supabase.co` |
| Chave usada no app | `sb_publishable_...` (chave **publishable** `default`, confirmada em `list_api_keys`). É a única chave configurada na aplicação. |
| Chaves NÃO usadas | `service_role`, `sb_secret_*` e JWT secret permanecem apenas no painel do Supabase: nunca no código, no navegador, em `.env.local` versionado ou em variáveis `NEXT_PUBLIC_*`. |
| Cliente no app | `@supabase/ssr` + cookies em `lib/supabase/server.ts` (arquitetura preservada), repositório `lib/db/supabase.ts`. |

O Vercel Marketplace já possui uma integração Supabase instalada na equipe, ligada a outro projeto (`atlas_db`). Ela **não foi duplicada nem alterada**: a conexão usada é a do Builder, com o projeto Duda Lash Design.

Configuração local (arquivo `.env.local`, **ignorado pelo Git**): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable) e `ADMIN_EMAIL`. Com a URL e a chave presentes, `lib/db/index.ts` seleciona `supabaseRepo` e `lib/auth.ts` usa Supabase Auth; o modo local é automaticamente ignorado.

## 1. SQL completo

O SQL completo para executar no SQL Editor está em **[`APLICAR_NO_SUPABASE.sql`](APLICAR_NO_SUPABASE.sql)** (união das duas migrações, na ordem). Fontes individuais:

- `migrations/0001_init.sql` — 8 tabelas, índices, `NUMERIC(12,2)`, integridade, gatilhos de `updated_at`, RLS, políticas, gatilhos de segurança e catálogo oficial.
- `migrations/0004_auditoria_integridade.sql` — índice único de receita ativa por atendimento e `CHECK`s `NOT VALID` (conclusão com carimbo, cortesia sem parte do estúdio). Aditiva, aplicada ao projeto.
- `migrations/0002_maintenance_and_pricing.sql` — colunas `appointment_type` (appointments/transactions), `CHECK`s, backfill, preços oficiais de aplicação/manutenção, `resgate` em fidelidade e mensagem padrão. Aditiva, sem destruir dados.

**Já executadas** neste projeto pelo Builder: `0001_init_duda_lash` (`20261230064123`), `0002_maintenance_and_pricing` (`20261230064145`) e `0003_create_single_admin_user` e `0004_auditoria_integridade`. Não reaplique o SQL completo no projeto atual.

Tabelas: `profiles`, `business_settings` (configurações), `clients` (clientes), `services` (serviços/preços), `appointments` (agendamentos), `transactions` (financeiro), `loyalty_records` (fidelidade), `referrals` (indicações). Todas com RLS ativo; `NUMERIC(12,2)` em todos os valores monetários; `appointments.price`, `service_name` e `service_kind` são snapshots históricos.

## 2. Autenticação (conta única)

- `disable_signup = true` no Auth (configurado pelo Builder) e gatilho `ensure_single_admin` no `auth.users`: cadastro público bloqueado em duas camadas.
- `business_settings.admin_email` = `carlosgabrielsilvasantos206@gmail.com`; usuário criado no `auth.users` com e-mail confirmado, identidade `email` e `profiles.is_admin = true` (gatilho `handle_new_user`).
- `ADMIN_EMAIL` no servidor deve ser exatamente esse e-mail; `lib/auth.ts` e `public.is_admin()` verificam a autorização de forma independente.
- O hash bcrypt da senha temporária foi conferido no `auth.users` (`crypt` → `true`) e o e-mail está confirmado.
- **Trocar o e-mail depois é possível:** atualize `business_settings.admin_email`, o e-mail do usuário no Supabase Auth (e a identidade) e a variável `ADMIN_EMAIL` no deploy. Enquanto isso não for feito, o login continua com o e-mail atual.
- Senha temporária criada apenas para validação está em `.env.local` (não versionado). **Altere-a em Authentication → Users antes de publicar.**

## 3. RLS e proteção dos dados privados

- Política `admin total` (`FOR ALL`, `USING` + `WITH CHECK` com `public.is_admin()`) em `business_settings`, `clients`, `services`, `appointments`, `loyalty_records`, `referrals`.
- `profiles`: apenas `SELECT` do próprio registro (`id = auth.uid()`).
- `transactions`: `SELECT`, `INSERT` e `UPDATE` para admin; **sem política de `DELETE`** — estorno é `voided = true`, nunca exclusão definitiva.
- `anon` sem privilégios nas tabelas `public`; `public.is_admin()` é `SECURITY DEFINER` com `search_path = ''` e só executável por `authenticated`.
- Índice único `idx_loyalty_unique_count` impede contar o mesmo atendimento duas vezes na fidelidade.
- Validação Zod no servidor em todas as Server Actions, além dos `CHECK` do banco.

## 4. Testes reais de leitura e gravação (executados)

Pela conexão do Builder, contra o Postgres real do projeto, com `SET LOCAL ROLE authenticated` e `request.jwt.claims` do admin:

1. **Leitura + gravação autorizada:** `auth.uid()` e `public.is_admin()` verdadeiros; INSERT de cliente, agendamento de **manutenção** (`appointment_type = maintenance`, R$ 60, estúdio → R$ 30) e receita vinculada (`category = Manutenção`), seguido de SELECT com JOIN devolvendo todos os campos gravados. ✅
2. **Anon bloqueado:** `SELECT` em `public.clients` como `anon` → `42501 permission denied for table clients`. ✅
3. **Usuário autenticado sem perfil admin:** INSERT em `public.clients` → `42501 new row violates row-level security policy`. ✅
4. **Exclusão financeira impossível:** `DELETE` em `public.transactions` como admin → 0 linhas; SELECT confirmou o lançamento preservado. ✅
5. Registros de teste removidos em seguida: 0 clientes, 0 agendamentos, 0 lançamentos; permanecem 8 serviços oficiais, 1 perfil admin e 1 linha de configurações (dados reais, sem valores fictícios).

Validações locais: `npm run typecheck`, `npm run lint`, `npm test` (7/7) e `npm run build` — todos OK.

> Limitação do sandbox de desenvolvimento: o ambiente do Builder não tem saída de rede para `*.supabase.co`, então o **preview local** não consegue fazer login via Supabase Auth; a aplicação publicada (Vercel) e a conexão do Builder não têm essa limitação. Os testes acima foram feitos pela integração Supabase, que acessa o banco real.

## 5. Publicação na Vercel (concluída)

| Item | Valor |
| --- | --- |
| Projeto | `app-lash` (`prj_yeUYK8EzTG4yirdGPiLUKA6LYXKP`), framework Next.js, ligado a `Oxyn2803/App-Lash` |
| Deploy | `dpl_GAFPfWggnSqDrBBzrBeN4Z7ir2vz` (produção atual), alvo `production`, `READY`/`PROMOTED`, commit `921532b`; auditoria `dpl_4j2XzNDDcd3Kg5CcwWW1v6inxqDG` (`d3f9e61`); anteriores `dpl_8Ys8Up6nLBuheUuawaqDZTTC54CY` e `dpl_37wGUf12KxMRUFGmfm5KocWcK1dW` |
| URL pública | **https://app-lash-lovat.vercel.app** |
| Variáveis | `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` (plain/publishable) e `ADMIN_EMAIL` (encrypted), em production/preview/development. Nenhuma chave secreta. |
| Auth | `site_url = https://app-lash-lovat.vercel.app`; `uri_allow_list` com localhost e as URLs de produção; `disable_signup = true` |

O alias `app-lash-carlosgabrielsilvasantos206-1899s-projects.vercel.app` está sob Vercel SSO Protection (login da conta Vercel); o domínio `app-lash-lovat.vercel.app` é o endereço de uso normal. A página de login publicada foi verificada e exibe "Acesso · DUDA LASH DESIGNER".

Login: `carlosgabrielsilvasantos206@gmail.com` com a senha temporária registrada em `.env.local` (não versionado). **Recomenda-se trocar essa senha** em Authentication → Users e ativar os backups do plano Supabase; o app também oferece exportação JSON em Configurações.

## 6. Modo local de desenvolvimento

Sem as variáveis do Supabase, defina `LOCAL_MODE=1`, `ADMIN_PASSWORD` e `ADMIN_EMAIL` para usar `.data/local-db.json` (apenas desenvolvimento/preview). Ao configurar o Supabase, o modo local é automaticamente ignorado — inclusive em produção.


## 7. Auditoria de dezembro de 2026

Auditoria completa em [`../AUDITORIA.md`](../AUDITORIA.md). Resumo do que mudou no banco e na integridade:

- Migração aditiva `0004_auditoria_integridade` aplicada: `idx_transactions_unique_active_revenue` (uma receita ativa por atendimento), `appointments_completion_stamp_check` e `appointments_courtesy_no_studio_check` (`NOT VALID`: não valida nem altera registros antigos). **Nenhuma política RLS foi alterada ou desativada**, nenhuma tabela foi recriada e nenhum dado foi apagado.
- Verificações reais via conector: leitura/gravação autenticada com JOIN, `23505` ao tentar receita duplicada, `23514` ao tentar concluir sem carimbo, `42501` para `anon` e para usuário autenticado sem perfil admin.
- **Dados reais preservados:** durante a auditoria já existiam registros criados pelo uso do sistema (cliente e receita); os registros de teste foram removidos por ID, sem qualquer `TRUNCATE`, `DELETE` em massa ou purga de tabelas.
- Ficam como configuração pendente do painel do Supabase: SMTP/e-mail para recuperação de senha, CAPTCHA, política de senha mais forte e backups automáticos do plano. A recuperação de senha implementada responde de forma genérica e só envia link para `ADMIN_EMAIL`; a entrega depende do e-mail do projeto estar configurado.
