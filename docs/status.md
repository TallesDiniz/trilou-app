# Status e Handoff

Use este arquivo para manter contexto entre sessões e entre os agentes `designer`, `dev` e `revisor`.

## Designs aprovados (Stitch)
| Tela / Fluxo | Link ou referência | Status | Observações |
|---|---|---|---|
| Navegação e Tema (claro/escuro) | `projects/1827083875924496161` (`DESIGN.md`, `tailwind.config.js` e barra de 5 abas) | aprovado | Tokens claro/escuro de `trilou-design` e destaque âmbar na aba Adicionar |
| Cadastro e Login | `projects/1827083875924496161` (`LoginClaro/Escuro/Estados`, `CadastroClaro/Escuro/Erro`, `CompletarPerfil`, `VerificandoSessao`) | aprovado | Fluxos de entrada/cadastro com e-mail e Google, seletor de privacidade (Privado por padrão) e estado de sessão |
| Adicionar item | `projects/1827083875924496161` (`AdicionarItemClaro/Escuro/Estados`) | aprovado | Formulário manual com apenas Tipo, Título e Status obrigatórios, capa opcional 2:3 e bloco recolhível de detalhes |
| Biblioteca | `projects/1827083875924496161` (`BibliotecaClaro/Escuro/Vazio/Carregando/Erro`) | aprovado | Grade 2 colunas com capas 2:3 protagonistas, busca, filtros por tipo/status/período e estados carregando/vazio/erro |
| Detalhe e Progresso | — | pendente | — |
| Início | — | pendente | — |
| Perfil e Configurações | — | pendente | — |

## Tarefas da Entrega 1
| Tarefa | Status | Branch | Parecer do Revisor |
|---|---|---|---|
| 1. Projeto, tema e navegação | concluída | `feat/tarefa-1-projeto-tema-navegacao` / `fix/revisao-tarefa-1` (mergeados em `main`) | ajustes aplicados e mergeados |
| 2. Tabelas e RLS com testes de acesso negado | concluída | `feat/tarefa-2-tabelas-rls` (PR #4 mergeado) / `fix/revisao-tarefa-2-rls` (PR #5 mergeado) | ajustes da migração `20261226164222_fix_rls_bloqueios_reacoes_indices` aprovados e mergeados |
| 3. Cadastro e login | concluída | `feat/tarefa-3-cadastro-login` (PR #6 mergeado em `main`) | ajustes da revisão aplicados, CI verde e mergeado |
| 4. Adicionar e Biblioteca | em revisão | `feat/tarefa-4-adicionar-biblioteca` | ajustes da revisão aplicados (pronto para nova verificação/PR) |
| 5. Progresso, encerramento, Início e Perfil/LGPD | pendente | — | — |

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
