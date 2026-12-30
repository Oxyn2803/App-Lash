# DUDA LASH DESIGNER — GESTÃO

Sistema administrativo privado para gestão do negócio de extensão de cílios da Eduarda: agenda, clientes, histórico, catálogo, financeiro, fidelidade, indicações e retorno. Mobile-first (iPhone), com PWA, temas claro/escuro e dados reais no Supabase PostgreSQL.

## Stack

Next.js 16 (App Router) · TypeScript · React 19 · Tailwind CSS 4 · componentes shadcn/ui (Radix) · Lucide · Supabase Auth/PostgreSQL/RLS · Vercel · PWA.

## Início rápido

```bash
npm install
cp .env.example .env.local
# configure as variáveis (Supabase ou modo local)
npm run dev
```

- **Produção publicada:** https://app-lash-lovat.vercel.app · veja [`supabase/README.md`](supabase/README.md) para conexão, schema, RLS e deploy. A conexão com o Supabase é feita pela integração única do Builder, com a chave **publishable** (`NEXT_PUBLIC_SUPABASE_ANON_KEY`); `service_role` e chaves secretas nunca são usadas no app. O SQL completo está em [`supabase/APLICAR_NO_SUPABASE.sql`](supabase/APLICAR_NO_SUPABASE.sql).
- **Desenvolvimento local (sem Supabase):** `LOCAL_MODE=1` + `ADMIN_PASSWORD` + `ADMIN_EMAIL`. Nesse modo os dados ficam em `.data/local-db.json`, o login é local e um aviso aparece no topo. Nunca use esse modo em produção.
- Sem nenhuma configuração, a tela de login mostra as instruções de configuração — nenhum dado fictício é exibido.

Scripts: `npm run dev`, `npm run build`, `npm run start`, `npm run typecheck`, `npm run lint`, `npm test` (11 testes de domínio com `tsx --test`, banco temporário em `.data/test-db.json`).

A auditoria completa, com problemas por prioridade, correções, testes e pendências, está em [`AUDITORIA.md`](AUDITORIA.md).

## Estrutura

```
app/
  actions.ts                 # Server Actions com validação Zod + autorização
  (app)/                     # layout protegido + 7 páginas
  login/                     # acesso administrativo (com recuperação de senha)
  redefinir-senha/           # definição de nova senha via link do Supabase Auth
  auth/callback/             # troca do código PKCE por sessão
components/                  # UI shadcn-like, navegação e formulários
lib/
  auth.ts                    # sessão (Supabase Auth ou local, HMAC)
  db/                        # repositório: adaptadores Supabase e local
  services/                  # regras de negócio e métricas
  money.ts, dates.ts         # centavos inteiros e datas no fuso America/Sao_Paulo
supabase/migrations/         # schema, índices, RLS, gatilhos + 0002 (preços/tipos) + 0004 (integridade)
supabase/APLICAR_NO_SUPABASE.sql  # SQL completo para o SQL Editor
tests/                       # testes de domínio (node:test)
public/                      # manifest, ícones e service worker (PWA)
```

## Regras de negócio implementadas

| Área | Regra |
| --- | --- |
| Agenda | Diária/semanal/mensal; 5 status; detecção de conflito de horário com confirmação explícita; conclusão registra pagamento e histórico. |
| Preços | Cada técnica tem preço de **Aplicação** e de **Manutenção**, independentes e editáveis (`Fio a Fio 80/40`, `Híbrido 90/50`, `Volume Brasileiro 100/60`, `Volume Russo 110/70`, `Volume Egípcio 120/80`, `Mega Volume 130/90`, `Wet Look 110/não configurado`). Nome, tipo e valor combinado do serviço são copiados para o agendamento (snapshot): alterações no catálogo não mudam o histórico. |
| Financeiro | Em casa: `recebido − custos diretos`. No estúdio: `recebido − % do estúdio − custos diretos`. O `%` é configurável e recalcula os atendimentos concluídos. |
| Custos | `cost_scope = direto` (vinculado a um atendimento) ou `geral`; despesas gerais nunca são descontadas por atendimento. |
| Cortesias | Não geram receita, não contam para fidelidade e consomem um crédito disponível quando houver. |
| Estorno | Lançamentos financeiros nunca são apagados: `voided` os exclui dos cálculos mantendo o histórico. |
| Fidelidade | A cada 8 **aplicações completas pagas** (configurável) → 1 aplicação gratuita; manutenções e cortesias não contam; índice único impede duplicidade; crédito marcado como utilizado no resgate. |
| Indicações | Só passam a `valida` após a nova cliente concluir e pagar uma aplicação; benefícios dependem de configuração explícita. |
| Retorno | Clientes com 15–20 dias (configurável) desde a última aplicação/manutenção relevante, com WhatsApp, técnica, dias e preço sugerido de manutenção; mensagem pronta editável e abertura manual do WhatsApp (sem agendamento nem envio automático). |
| Tipo de atendimento | `application`, `maintenance`, `removal`, `complimentary` (Aplicação/Manutenção/Remoção/Cortesia), validado no servidor e no banco; visível na agenda, detalhes, histórico, financeiro e dashboard. Manutenção sem preço configurado não pode ser salva. |

Todos os indicadores do Dashboard e do Financeiro são calculados a partir dos lançamentos reais. Valores monetários usam `NUMERIC(12,2)` no banco e centavos inteiros no TypeScript — sem ponto flutuante.

## Segurança

Autenticação obrigatória, uma única conta administrativa (`ADMIN_EMAIL`), recuperação de senha por link do Supabase Auth (somente para o e-mail autorizado; exige SMTP/e-mail configurado no Supabase), cadastro público bloqueado também por gatilho no `auth.users`, RLS em todas as tabelas privadas, validação no servidor, chaves secretas apenas no servidor (sem service role), proteção de rotas no servidor e `proxy.ts` para renovação de sessão. Detalhes em [`supabase/README.md`](supabase/README.md).

## PWA / iPhone

Manifest, ícones, service worker (navegação sempre pela rede), página offline em pt-BR e instruções de instalação em Configurações. Interface com navegação inferior no iPhone, sidebar no desktop, alvos de toque ≥ 44px, inputs `font-size: 16px` (sem zoom automático), safe-area, estados vazios e feedback por toast.
