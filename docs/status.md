# Status e Handoff

Use este arquivo para manter contexto entre sessões e entre os agentes `designer`, `dev` e `revisor`.

## Designs aprovados (Stitch)
| Tela / Fluxo | Link ou referência | Status | Observações |
|---|---|---|---|
| Navegação e Tema (claro/escuro) | `projects/1827083875924496161` (`DESIGN.md`, `tailwind.config.js` e barra de 5 abas) | aprovado | Tokens claro/escuro de `trilou-design` e destaque âmbar na aba Adicionar |
| Cadastro e Login | `projects/1827083875924496161` (`LoginClaro/Escuro/Estados`, `CadastroClaro/Escuro/Erro`, `CompletarPerfil`, `VerificandoSessao`) | aprovado | Fluxos de entrada/cadastro com e-mail e Google, seletor de privacidade (Privado por padrão) e estado de sessão |
| Adicionar item | `projects/1827083875924496161` (`AdicionarItemClaro/Escuro/Estados`) | aprovado | Formulário manual com apenas Tipo, Título e Status obrigatórios, capa opcional 2:3 e bloco recolhível de detalhes |
| Biblioteca | `projects/1827083875924496161` (`BibliotecaClaro/Escuro/Vazio/Carregando/Erro`) | aprovado | Grade 2 colunas com capas 2:3 protagonistas, busca, filtros por tipo/status/período e estados carregando/vazio/erro |
| Detalhe e Progresso | `projects/1827083875924496161` (`DetalheProgressoClaro/Escuro/Vazio/Carregando/Erro`) | aprovado | Atualização de progresso (`registros`), histórico, nota 0,5..5, comentário, encerramento com data/precisão e visibilidade |
| Início | `projects/1827083875924496161` (`InicioClaro/Escuro/Vazio/Carregando/Erro`) | aprovado | Lista de itens em andamento com capas 2:3, barra de progresso âmbar e acesso rápido ao detalhe |
| Perfil e Configurações | `projects/1827083875924496161` (`PerfilClaro/Escuro/ExcluirConta/Carregando/ErroVazio`) | aprovado | Tema claro/escuro/sistema, privacidade público/privado, exportar JSON e exclusão definitiva de conta (LGPD) |
| Resumo (Entrega 2) | `projects/1827083875924496161` (`ResumoMesClaro`, `ResumoSemanaEscuro`, `ResumoAnoClaro`, `ResumoVazio`, `ResumoCarregando`, `ResumoErro`) | aprovado | Capas 2:3, concluídos, desistidos e notas por semana (segunda a domingo), mês e ano |
| Social, Perfil de Amigo e Bloqueios (Entrega 3A) | `projects/1827083875924496161` (`SocialSolicitacoesClaro`, `SocialSeguidoresEscuro`, `SocialVazio/Carregando/Erro`, `PerfilAmigoPrivadoEscuro`, `PerfilAmigoVisivelClaro`, `ContasBloqueadasClaro/VazioEscuro`, `PerfilAmigoEstadosClaro`) | aprovado | Busca de pessoas, link de convite `/u/[username]`, solicitações, seguidores, seguindo e bloqueio bidirecional |
| Atividade no Início e Reações (Entrega 3B) | `projects/1827083875924496161` (`InicioAtividadeClaro/Escuro/Vazio/Carregando/Erro`) | aprovado | Feed de atividade de amigos no Início e 4 reações (`curtir`, `aplaudir`, `surpresa`, `fogo`) |
| Configurações dedicadas (`/configuracoes`) (Onda 1) | `projects/1827083875924496161` (`ConfiguracoesClaro/Escuro/Carregando/Erro`: `node_14249623882549398116`, `node_5700049187596877769`, `node_13442406772737488818`, `node_11282357409401873017`) | aprovado | Rota fora da navbar acessada pela engrenagem no Perfil: Conta, Aparência (Claro/Escuro/Sistema), Privacidade/Bloqueios e Dados/LGPD |
| Desktop Responsivo (Onda 2 — Tarefa 2.1) | `projects/1827083875924496161` (`DesktopBibliotecaClaro`: `node_11965236915266230027`, `DesktopBibliotecaEscuro`: `node_13228320747001519846`, `DesktopInicioClaro`: `node_5027653800936992222`) | aprovado | Estética Instagram Web + X Web: rail lateral fixa (`244px`) com CTA âmbar `+ Adicionar`, Início 3 colunas (`Em andamento \| Atividade` underline) e Biblioteca `max-w-[935px]` 4 colunas 2:3 limpa |

## Tarefas da Entrega 1
| Tarefa | Status | Branch | Parecer do Revisor |
|---|---|---|---|
| 1. Projeto, tema e navegação | concluída | `feat/tarefa-1-projeto-tema-navegacao` / `fix/revisao-tarefa-1` (mergeados em `main`) | ajustes aplicados e mergeados |
| 2. Tabelas e RLS com testes de acesso negado | concluída | `feat/tarefa-2-tabelas-rls` (PR #4 mergeado) / `fix/revisao-tarefa-2-rls` (PR #5 mergeado) | ajustes da migração `20261226164222_fix_rls_bloqueios_reacoes_indices` aprovados e mergeados |
| 3. Cadastro e login | concluída | `feat/tarefa-3-cadastro-login` (PR #6 mergeado em `main`) | ajustes da revisão aplicados, CI verde e mergeado |
| 4. Adicionar e Biblioteca | concluída | `feat/tarefa-4-adicionar-biblioteca` (PR #7 mergeado em `main`) | ajustes da revisão aplicados, CI verde e mergeado |
| 5. Progresso, encerramento, Início e Perfil/LGPD | concluída | `feat/tarefa-5-progresso-inicio-perfil-lgpd` (PR #8 mergeado em `main`) | ajustes da revisão aplicados, CI verde e mergeado |

## Tarefas da Entrega 2
| Tarefa | Status | Branch | Parecer do Revisor |
|---|---|---|---|
| Resumos (semana, mês e ano) | concluída | `feat/entrega-2-resumos` (PR #9 mergeado em `main`) | ajuste de filtro e melhorias aplicados, CI verde e mergeado |

## Tarefas da Entrega 3
| Tarefa | Status | Branch | Parecer do Revisor |
|---|---|---|---|
| 6. Social: perfis, busca, convite, seguidores, solicitações e bloqueios | concluída | `feat/entrega-3a-social-perfis-seguidores-bloqueios` (PR #10 mergeado em `main`) | ajustes da revisão aplicados, CI verde e mergeado |
| 7. Social: atividade de amigos no Início e reações | concluída | `feat/entrega-3b-atividade-inicio-reacoes` (PR #11 mergeado em `main`) | aprovada, melhorias aplicadas, CI verde e mergeado |

## Evolução pós-v1.0.0 (Caminho 3 — Híbrido em 5 Ondas)
| Onda / Tarefa | Status | Branch | Observações |
|---|---|---|---|
| Onda 1 — Tarefa 1.1: Migração incremental (`bio`, `avatar_*`, `fonte_externa`, `external_id`, `numero_ciclo`), bucket `avatares` e `test:rls` | concluída | `feat/onda-1-1-schema-avatares-rls` (PR #18 mergeado em `main`) | Migração `20261228235140_onda_1_1_schema_avatares_rls`, tipos, `excluir-conta` v3 e testes RLS; parecer `revisor`: APROVADO |
| Onda 1 — Tarefa 1.2: Tela dedicada `/configuracoes` fora da navbar | concluída | `feat/onda-1-2-tela-configuracoes` (PR #19 mergeado em `main`) | Design Stitch aprovado; parecer `revisor`: APROVADO (melhorias aplicadas) |
| Onda 1 — Tarefa 1.3: Reler / Reassistir / Rejogar na tela Detalhe | concluída | `feat/onda-1-3-reler-reassistir-rejogar` (PR #20 mergeado em `main`) | Usa `jornadas.numero_ciclo` com histórico separado por ciclo; parecer `revisor`: APROVADO (melhorias aplicadas em `97bfa81`) |
| Onda 1 — Tarefa 1.4: Polimento Web e PWA (sem auto-zoom em inputs + ícones/manifest PWA) | concluída | `feat/onda-1-4-polimento-web-pwa` (PR #21 mergeado em `main` — release `v1.1.0`) | `font-size: max(16px, 1rem)` e `line-height: max(24px, 1.5rem)` no mobile web, 4 ícones PNG, `manifest.webmanifest` e tags em `app/+html.tsx`; parecer `revisor`: APROVADO (melhorias aplicadas) |
| Onda 2 — Tarefa 2.1: Desktop responsivo (`>= 1024px`) com sidebar lateral | em revisão | `feat/onda-2-1-desktop-responsivo` | Design Desktop aprovado (Instagram Web + X Web); `lib/responsive.ts`, `TrilouSidebar`, Biblioteca 2/3/4, Início 3 colunas e Resumo 3/4 |
| Onda 2 — Tarefa 2.2: Animações com Reanimated v4 (respeitando `prefers-reduced-motion`) | planejada | — | Micro-interações sutis, shimmer de skeletons e transições leves; usa `react-native-reanimated` já instalado |
| Onda 2 — Tarefa 2.3: Catálogo Automático (TMDB, Google Books/Open Library, RAWG) | planejada | — | Depende de `TMDB_API_KEY` e `RAWG_API_KEY` nos secrets da Edge Function `buscar-midia`; cache leve e cursos manuais |
| Onda 3: Foto de perfil (presets SVG + upload), Perfil estilo Instagram, Badges evolutivas (GitHub) e Rewind (Mensal/Anual) | planejada | — | Usa bucket `avatares` (300 KB) e `perfis.bio`/`avatar_*` |
| Onda 4: Notificações in-app (triggers), feed público de resenhas/resumos e botão "+ Quero consumir" | planejada | — | Soma ao social da v1.0.0 (seguidores, solicitações, convites, bloqueios) |
| Onda 5: Posts estilo Reddit/X (somente texto + card opcional + spoiler), comentários sociais (1 nível) e moderação básica | planejada | — | Sem upload livre de imagens; tabela separada de `comentarios` (resenha 1:1) |

## Decisões técnicas
- Testes unitários e de integração/RLS: **Jest** (`npm test` e `npm run test:rls`).
- Linter: **ESLint** (`npm run lint`).
- Ambiente de validação dos agentes: **web apenas** (sem emulador Android local).
- Base do app (Tarefa 1): Expo SDK 58 + Expo Router (rotas em `app/(tabs)/`) + TypeScript `strict` + NativeWind v4 (`tailwindcss` v3 com `darkMode: 'class'` e variáveis CSS semânticas em `global.css` + `lib/theme-tokens.ts`).
- Tipografia e ícones: `@expo-google-fonts/sora` (600/700), `@expo-google-fonts/inter` (400/500) e `lucide-react-native`.
- Web estático (`output: "static"`): `app/+html.tsx` configurado em `pt-BR` com `useServerDocumentContext()` para hidratação e injeção de estilos/scripts.
- Banco e RLS (Tarefa 2): projeto Supabase de desenvolvimento `trilou-dev` (`sa-east-1`), 8 tabelas em `public` com RLS habilitado, `perfis.tema` em `claro | escuro | sistema`, funções reutilizáveis de visibilidade no schema privado `app_private` (`security definer`, `set search_path = ''`, sem recursão), bucket privado `capas` (2 MB, `jpeg/png/webp`), tipos gerados em `lib/database.types.ts` e suíte `npm run test:rls` usando apenas `anon key` e 6 contas de teste no ambiente de dev.
- Autenticação e Perfis (Tarefa 3): cliente tipado em `lib/supabase.ts` (`flowType: 'pkce'`, `AsyncStorage` nativo e `localStorage` seguro para SSR web, apenas `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY`), validação Zod em `lib/auth-schemas.ts` (`publico: false` por padrão), trigger `on_auth_user_created_criar_perfil` em `app_private` (`20261226173143_trigger_criar_perfil_auth.sql` + `20261226185658_fix_username_normalizacao_30_chars.sql` preservando até 30 caracteres sem colisão), telas `app/(auth)/{entrar,cadastrar,completar-perfil}.tsx`, callback OAuth `app/auth/callback.tsx` (tratando `?search` e `#hash`), carregamento de perfil fora de `onAuthStateChange` com controle de sequência e guarda de rotas em `app/_layout.tsx`.
- Adicionar e Biblioteca (Tarefa 4): `expo-image-picker` para seleção de capa 2:3 (`image/jpeg`, `image/png`, `image/webp`, limite 2 MB), validação Zod e filtros puros em `lib/library-schemas.ts`, persistência em `public.itens` + `public.jornadas` e upload/URLs assinadas em lote (`createSignedUrls`) no bucket privado `capas` via `lib/library.ts` com limpeza em caso de falha parcial e sincronização automática entre abas (`subscribeLibraryChanged`).
- Progresso, Início e Perfil/LGPD (Tarefa 5): rota dinâmica `app/jornada/[id].tsx` com validação Zod em `lib/journey-schemas.ts` e CRUD em `lib/journey.ts` (`registros`, `jornadas` e tabela separada `comentarios`), listagem de itens `em_andamento` em `app/(tabs)/index.tsx` com progresso mais recente, exportação JSON via RLS + alternância `perfis.publico`/`perfis.tema` em `lib/account.ts` e exclusão definitiva de conta (LGPD) via Supabase Edge Function `supabase/functions/excluir-conta/index.ts` (`verify_jwt: true`, limpeza do bucket `capas` e `auth.admin.deleteUser` no servidor).
- Resumos (Entrega 2): agregação pura em `lib/summary.ts` (semana segunda a domingo, mês e ano com respeito estrito a `fim` + `fim_precisao`, sem atribuir itens com `fim_precisao = 'ano'` a janeiro no gráfico mensal), consulta filtrada `statuses: ['concluido', 'desistido']` em `lib/library.ts`, componentes `components/SummaryPeriodPicker.tsx` e `components/SummaryCoverCard.tsx` e tela completa `app/(tabs)/resumo.tsx` sem novas dependências nem alterações de banco.
- Social — Perfis, seguidores, solicitações e bloqueios (Tarefa 6 / Entrega 3A): migrações `20261227210021_rpc_listar_meus_bloqueios.sql` e `20261227210218_fix_listar_meus_bloqueios_invoker_wrapper.sql` (wrapper `SECURITY INVOKER` em `public.listar_meus_bloqueios()` delegando para `app_private.listar_meus_bloqueios()` com `set search_path = ''`, 0 alertas no Advisor e validado em `npm run test:rls`), validação Zod e serviços em `lib/social-schemas.ts` e `lib/social.ts`, rotas `app/social.tsx`, `app/bloqueados.tsx`, `app/u/[username].tsx` e atalhos de conexões/convite/bloqueados em `app/(tabs)/perfil.tsx`. Em hospedagem web estática (`output: "static"`), as rotas dinâmicas `/u/:username` e `/jornada/:id` são reescritas para `/u/_dynamic` e `/jornada/_dynamic` via `vercel.json` + `scripts/post-export-web.mjs`.
- Social — Atividade de amigos no Início e Reações (Tarefa 7 / Entrega 3B): sem nova migração nem dependência (usa `public.reacoes` e RLS já existentes); validação Zod e helpers puros de reações em `lib/social-schemas.ts`, feed `fetchFriendsActivityFeed` (apenas seguimentos `aceito`, deduplicação de comentário por `jornadaId`, capas assinadas em lote e propagação de erros) e `toggleReaction` (`upsert`/`delete` 1 reação por usuário por registro) em `lib/social.ts`, componentes reutilizáveis `components/ReactionBar.tsx` e `components/ActivityFeedCard.tsx`, seletor segmentado `Em andamento | Atividade` + atalho social com badge em `app/(tabs)/index.tsx` e barra de reações integrada em `app/u/[username].tsx`.
- Deploy Web (Vercel): configurado via `vercel.json` (`npm run export:web` -> `dist`, `cleanUrls: true`, `trailingSlash: false`, rewrites `/u/:username -> /u/_dynamic` e `/jornada/:id -> /jornada/_dynamic` gerados por `scripts/post-export-web.mjs` a partir de `dist/u/[username].html` e `dist/jornada/[id].html`, headers de segurança e cache imutável em `/_expo/static/*`), favicon em `public/favicon.svg` + ícones/manifest PWA e metadados em `app/+html.tsx`, e remoção de `.github/workflows/cd.yml` e `eas.json` (foco exclusivo em deploy web).
- Roadmap pós-v1.0.0 (aprovado): estratégia **Caminho 3 — Híbrido em 5 Ondas** (uma tarefa por vez, mantendo tudo da `v1.0.0`). Restrição obrigatória **100% gratuito e não-comercial**, protegendo os limites do Supabase Free (500 MB DB, 1 GB Storage, 5 GB egress):
  - **Migrações sempre incrementais:** nunca editar migrações antigas já aplicadas na `v1.0.0`.
  - **Onda 2 (ordem 2.1 → 2.2 → 2.3):** Desktop responsivo (`>= 1024px`) → Animações com Reanimated v4 (`prefers-reduced-motion`) → Catálogo Automático via Edge Function `buscar-midia` + cache leve por ID externo usando **TMDB** (filmes/séries, atribuição obrigatória), **Google Books + Open Library** (livros) e **RAWG** (jogos até 20k req/mês com link ativo); cursos permanecem manuais.
  - **Configurações (Onda 1 — Tarefa 1.2):** rota dedicada `/configuracoes` fora da navbar, acessada por ícone de engrenagem no Perfil.
  - **Comunidade (Onda 5):** posts restritos a **somente texto + card opcional de obra** (tag de spoiler, sem upload livre de imagens) e comentários sociais (1 nível de resposta) em tabela separada da tabela `comentarios` atual (resenha 1:1 do dono).
