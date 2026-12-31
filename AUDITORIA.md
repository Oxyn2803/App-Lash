# Auditoria completa — DUDA LASH DESIGNER · Gestão

Data: 30/12/2026 · Branch: `arena/5f74fd91-app-lash` · URL: https://app-lash-lovat.vercel.app

Escopo da inspeção: estrutura do projeto (Next.js 16 App Router, TypeScript, Tailwind 4, shadcn/Radix, Lucide, Supabase Auth + PostgreSQL + RLS, PWA, Vercel), todas as páginas e componentes, regras de negócio em `lib/services/*`, `app/actions.ts`, migrações SQL, 8 tabelas e 10 políticas RLS do projeto `jryyertkqsombqeiasuf`, configuração de Auth e variáveis de ambiente da Vercel. Nenhuma alteração destrutiva foi feita no banco.

## 1. Problemas encontrados (por prioridade)

### P0 — Regras de negócio e confiabilidade financeira

| # | Problema | Onde | Correção |
| --- | --- | --- | --- |
| 1 | **Parte do estúdio recalculada com o percentual atual sobre TODO atendimento concluído**, inclusive cortesias e atendimentos cuja receita foi estornada. Uma cortesia no estúdio podia gerar "parte do estúdio" sem receita e produzir resultado negativo. | `lib/services/metrics.ts` `financialSummary()` | Passa a usar o `studio_share` histórico gravado na conclusão, somente quando há receita ativa vinculada e o atendimento não é cortesia. |
| 2 | **`completeAppointment` gravava `studio_share` mesmo em cortesias** (`studioShareFor` usava apenas `location` + `price`). | `lib/services/mutations.ts`, `lib/finance.ts` | `studioShareFor` considera cortesia; conclusão de cortesia grava `0.00`. |
| 3 | **Conclusão sem registro financeiro era possível** pela action `setAppointmentStatusAction(..., "concluido")`, burlando receita, fidelidade e indicações. | `lib/services/mutations.ts` `setAppointmentStatus()` | Transição para `concluido` bloqueada no domínio; só `completeAppointment()` conclui. Reativação de cancelado/ausência continua permitida. |
| 4 | **Risco de receita duplicada** se já existisse lançamento ativo vinculado ao atendimento antes da conclusão (a conclusão inseria outro). | `lib/services/mutations.ts` | Reaproveita a receita existente; em cortesia, estorna a receita vinculada. Reforço no banco com índice único parcial. |
| 5 | **Forma de pagamento não existia no cadastro/edição do agendamento**, apenas na conclusão. | `app/actions.ts`, `components/forms/appointment-form.tsx` | Campo opcional adicionado, persistido em `appointments.payment_method` e usado como padrão na conclusão. |
| 6 | **Validação no servidor incompleta** sobre tipo × serviço: era possível enviar "Remoção" com técnica de aplicação (e vice-versa). | `lib/services/mutations.ts` `saveAppointment()` | Validação explícita de compatibilidade; cortesias normalizadas para valor combinado `0.00`. |

### P1 — Funcionalidades pedidas e ausentes ou limitadas

| # | Problema | Correção |
| --- | --- | --- |
| 7 | Dashboard sem **evolução do faturamento** e sem **clientes recentes**; 8 KPIs + 3 atalhos redundantes poluíam a tela no iPhone. | Dashboard reorganizado: 4 KPIs, gráfico real de 6 meses, clientes recentes, resumo financeiro, próximos, pendentes e retorno; atalhos duplicados removidos. |
| 8 | Histórico financeiro do perfil da cliente **limitado ao ano corrente** (`resolvePeriod("ano")`). | `clientProfile()` passa a devolver todas as receitas; incluída **previsão da próxima manutenção** a partir do último procedimento e da janela configurada. |
| 9 | Lembretes de manutenção sem **filtro por situação/período**. | Filtro `?janela=` (todos / na janela / atrasadas) em Fidelidade, com contagem real e mensagem editável mantida. |
| 10 | Login sem botão de visualizar senha, sem erro inline, sem indicador de carregamento e sem recuperação de senha. | Formulário reformulado + recuperação via Supabase Auth (`resetPasswordForEmail` + callback + troca de senha), sem enfraquecer a autenticação. |
| 11 | Mês da Agenda em grade de 7 colunas com texto de 9 px no iPhone (compactado demais). | No celular, lista de dias com contagem e toque para o dia; grade completa mantida a partir de `sm`. |
| 12 | PWA: fallback offline de navegação devolvia o **manifest como HTML**; sem página offline em pt-BR. | `offline.html` em pt-BR, cache v2 e fallback correto (navegação continua network-first). |

### P1 — Visual, usabilidade e responsividade

| # | Problema | Correção |
| --- | --- | --- |
| 13 | Tipografia secundária pequena (`.badge` 11,2 px, `.label` 12 px, `text-[9px]`/`text-[10px]` em várias telas). | Mínimos elevados (12/13 px), rótulos e hierarquia ajustados. |
| 14 | Estados de foco/erro de campos sem destaque explícito e sem `aria-invalid`/`role="alert"`. | `.field-error`, `aria-invalid`, `aria-describedby`, mensagens com `role="alert"`. |
| 15 | Botões sem hierarquia clara e alvos de toque na navegação inferior pequenos (58 px, 10 px). | Primary/outline/ghost mais distintos, alvos ≥ 44 px, nav inferior 64 px. |
| 16 | Modo escuro com contraste desigual em superfícies e estados primários. | Tokens revisados (surface, primary-soft, ring, badge) sem alterar a paleta. |
| 17 | Cards em excesso e informações repetidas (status/valor em duplicidade no card de agendamento, KPIs redundantes). | Consolidação e remoção de repetições. |

### P2 — Segurança e banco (sem alterações destrutivas)

| # | Constatação | Ação |
| --- | --- | --- |
| 18 | RLS correta (8 tabelas, 10 políticas, `transactions` sem DELETE, `is_admin()` security definer, `anon` revogado), mas **nada impedia receitas ativas duplicadas por atendimento** no banco. | Migração aditiva `0004`: índice único parcial, `CHECK ... NOT VALID` de conclusão com carimbo e de cortesia sem parte de estúdio. |
| 19 | `disable_signup=true`, e-mail autorizado conferido no servidor, `ADMIN_EMAIL` criptografado na Vercel, chave publishable no navegador, nenhuma `service_role`. | Mantido; nenhuma política foi desativada. |
| 20 | Auth com SMTP não configurado, CAPTCHA desligado, `password_min_length=6`, backups automáticos do plano não ativados. | **Pendente de decisão/configuração do usuário**; registrado ao final. Não alterado para não quebrar o login. |

## 2. O que já funcionava e foi preservado

- Arquitetura Next.js App Router + `proxy.ts` (renovação de sessão) + `requireSession()` + RLS; cliente Supabase com cookies e chave publishable, sem service role no navegador.
- Catálogo oficial com preços separados de aplicação/manutenção, Wet Look sem manutenção inventada, Boneca/Gatinho/Fox Eyes como mapeamentos, snapshots históricos (`service_name`, `service_kind`, `price`).
- Regras de fidelidade (8 aplicações pagas → 1 cortesia, sem contagem de manutenção/cortesia, sem duplicidade), indicações válidas só após aplicação paga, estorno (soft void), backup JSON, filtros de período e financeiro, mensagem de WhatsApp editável sem envio automático, modo claro/escuro e PWA.
- Migrações `0001`–`0003`, SQL completo em `supabase/APLICAR_NO_SUPABASE.sql`, deploy na Vercel e URLs de Auth já configuradas.

## 3. Testes executados

Registro detalhado ao final do relatório entregue na conversa e neste arquivo (seção 4).

## 4. Resultado dos testes

| Teste | Resultado |
| --- | --- |
| `npm run typecheck` | OK |
| `npm run lint` | OK |
| `npm test` | **16/16** (7 originais + 4 de auditoria + 2 de `safeAction` + 3 de normalização NUMERIC/`decimalText`); cobrem fidelidade, estúdio/estorno, conclusão, receita duplicada, forma de pagamento, validação tipo × técnica, relatórios e falhas de action/rede |
| `npm run build` | OK — 12 rotas (incluindo `/auth/callback` e `/redefinir-senha`) + `ƒ Proxy (Middleware)` |
| Leitura/gravação real no Supabase + RLS | INSERT/SELECT com JOIN como admin; `23505` receita duplicada; `23514` conclusão sem carimbo; `42501` para `anon` e não-admin; **10 políticas e 8 tabelas com RLS intactas** |
| HTTP das rotas autenticadas | 200 em `/`, `/agenda`, `/agenda?view=mes`, `/clientes`, `/servicos`, `/financeiro`, `/fidelidade`, `/fidelidade?janela=atrasada`, `/configuracoes`, `/redefinir-senha`, `/offline.html`; `/` sem sessão → 307 `/login` |
| Login em modo Supabase | Página renderiza com "Esqueci minha senha" e botão de mostrar senha; `/redefinir-senha` sem sessão mostra link inválido |
| Deploy de produção na Vercel | **`dpl_5mETWyho97n1PAfbrnfDRddoPxR1` (produção atual, `2ae3694`)**, além de `dpl_8UzDceMEeFz5f6yqA69WcRqJdEmL`, `dpl_GAFPfWggnSqDrBBzrBeN4Z7ir2vz` e `dpl_4j2XzNDDcd3Kg5CcwWW1v6inxqDG`, `READY`/`PROMOTED`, alias `app-lash-lovat.vercel.app` atribuído; login e `/redefinir-senha` publicados verificados |

**Dados reais preservados:** durante a auditoria havia uma cliente e uma receita criadas pelo uso do sistema. Os registros de teste foram apagados por ID específico; nenhuma exclusão em massa, `TRUNCATE` ou recriação de tabela foi executada.

**Limitação honesta:** a URL publicada não é alcançável pelo sandbox (TLS bloqueado), portanto o login navegador em produção e a inspeção em iPhone físico não foram feitos. Após a correção da seção 5, porém, foi usado um **Chromium headless real** no preview local para executar os fluxos completos pela interface (cadastro de cliente, abertura do formulário de agendamento e envio), sem erros de console ou de rede.

## 5. Correção do erro ao agendar (pós-auditoria)

**Relato:** ao tocar em "Novo agendamento" aparecia a tela nativa do Next.js ("This page couldn't load / Reload to try again, or go back") e, depois da primeira correção, a nossa tela pt-BR "Não foi possível abrir esta tela".

**Causa real (reproduzida com Chromium headless):** o PostgREST devolve colunas `NUMERIC` como **número JSON** (`80`), enquanto os tipos e o modo local usam **strings de 2 casas** (`"80.00"`). Ao abrir o diálogo, `AppointmentFields` renderizava `price.replace(".", ",")` sobre um número → `TypeError: H.replace is not a function`, que derrubava a tela. Isso explica por que o preview local funcionava, por que clientes e lançamentos funcionavam em produção e por que a falha ocorria exatamente ao abrir o formulário, sem gravar nada no Supabase. A mesma fragilidade existia em `service-form`, `transaction-form`, `settings-form` e `CompleteFields`.

| Camada | Correção |
| --- | --- |
| `lib/action-result.ts` | `safeAction()` captura qualquer exceção de action e devolve `{ ok:false, error }` com mensagem em pt-BR; padrões de deploy obsoleto/rede geram "O sistema foi atualizado ou a conexão falhou. Recarregue a página e tente novamente." |
| Chamadores | `useActionForm` (todos os formulários), `ActionButton`/`ExportButton`, configuração de preço de manutenção, login e redefinição de senha passam a usar `safeAction`. |
| `app/(app)/error.tsx`, `app/error.tsx`, `app/global-error.tsx` + `components/error-screen.tsx` | Fronteiras de erro em pt-BR, mantendo o layout quando possível, com **Tentar novamente**, **Recarregar página** e **Voltar ao início** (a global inclui `<html>/<body>`). |
| `lib/db/normalize.ts` + `lib/db/index.ts` | **Correção da causa:** normaliza as 9 colunas `NUMERIC` para strings de 2 casas na fronteira do repositório (`all`/`insert`/`update`), para qualquer modo. |
| `lib/money.ts` `decimalText()` + formulários | Defesa adicional: campos monetários aceitam número ou string sem quebrar a digitação; usado em agendamento, serviço, lançamento e configurações. |
| `components/stale-deployment-guard.tsx` | Ouve falhas de carregamento de chunk/rede e mostra aviso recuperável com botão **Recarregar**, sem trocar a tela. |

**Evidências:** primeira correção em `dfe4ce0` (`dpl_8UzDceMEeFz5f6yqA69WcRqJdEmL`) trocou a tela genérica por uma fronteira pt-BR; a **causa foi eliminada em `2ae3694`**, publicado como `dpl_5mETWyho97n1PAfbrnfDRddoPxR1` (produção atual).

- Typecheck/lint/build OK, **16/16 testes** (3 novos cobrindo a normalização NUMERIC e `decimalText`), 5 rotas autenticadas 200, árvore RSC com as novas fronteiras ativas.
- **Reprodução controlada:** com os dados reais de produção replicados no banco local (preços numéricos como os do PostgREST), o clique em "Novo agendamento" gerava `TypeError: H.replace is not a function` e a tela de erro; após a correção, o mesmo teste em **build de produção** abre o formulário com `80,00`, envia e grava `"80.00"` (string), com zero erros e `/configuracoes`, `/servicos`, `/financeiro` e `/fidelidade` sem falhas.
- **Chromium headless real** no preview: clique em "Novo agendamento" abriu o formulário (10 campos), envio exibiu "Agendamento criado." e gravou `2026-12-31 14:00 · Fio a Fio · 80.00`; **zero** erros de console/página/rede e nenhuma tela de erro nativa. Cadastro de cliente pela UI também validado. Dados de teste locais removidos.
- Actions `saveClientAction`/`saveAppointmentAction` verificadas ponta a ponta via POST com `Next-Action`, retornando `ok:true` e persistindo os registros.
- **Supabase de produção:** variáveis da Vercel conferidas (URL `jryyertkqsombqeiasuf`, chave publishable, `ADMIN_EMAIL` criptografado); INSERT de um agendamento com o mesmo formato gravado pelo app, SELECT com JOIN e DELETE **apenas do ID de teste**. Contagens finais: `agendamentos:0, clientes:1, lancamentos:1` — dados reais preservados.
- `https://app-lash-lovat.vercel.app/login` conferido após o deploy; produção `READY`/`PROMOTED` com alias atribuído.

**Ação necessária do usuário:** recarregar a aba aberta antes do deploy (código antigo não recebe a correção até a recarga). As fronteiras de erro e o `safeAction` permanecem como rede de segurança para falhas de rede/deploy obsoleto.

**Pendências que exigem credenciais ou painel (não alteradas):** SMTP/e-mail para recuperação, troca da senha temporária, CAPTCHA, política de senha forte e backups automáticos.
