# Status e Handoff

Use este arquivo para manter contexto entre sessões e entre os agentes `designer`, `dev` e `revisor`.

## Designs aprovados (Stitch)
| Tela / Fluxo | Link ou referência | Status | Observações |
|---|---|---|---|
| Navegação e Tema (claro/escuro) | `projects/1827083875924496161` (`DESIGN.md`, `tailwind.config.js` e barra de 5 abas) | aprovado | Tokens claro/escuro de `trilou-design` e destaque âmbar na aba Adicionar |
| Cadastro e Login | — | pendente | — |
| Adicionar item | — | pendente | — |
| Biblioteca | — | pendente | — |
| Detalhe e Progresso | — | pendente | — |
| Início | — | pendente | — |
| Perfil e Configurações | — | pendente | — |

## Tarefas da Entrega 1
| Tarefa | Status | Branch | Parecer do Revisor |
|---|---|---|---|
| 1. Projeto, tema e navegação | ajustes da revisão aplicados | `fix/revisao-tarefa-1` (PR #1 já mergeado em `main`) | ajustes aplicados (aguardando revalidação) |
| 2. Tabelas e RLS com testes de acesso negado | pendente | — | — |
| 3. Cadastro e login | pendente | — | — |
| 4. Adicionar e Biblioteca | pendente | — | — |
| 5. Progresso, encerramento, Início e Perfil/LGPD | pendente | — | — |

## Decisões técnicas
- Testes unitários e de integração/RLS: **Jest** (`npm test` e `npm run test:rls`).
- Linter: **ESLint** (`npm run lint`).
- Ambiente de validação dos agentes: **web apenas** (sem emulador Android local).
- Base do app (Tarefa 1): Expo SDK 58 + Expo Router (rotas em `app/(tabs)/`) + TypeScript `strict` + NativeWind v4 (`tailwindcss` v3 com `darkMode: 'class'` e variáveis CSS semânticas em `global.css` + `lib/theme-tokens.ts`).
- Tipografia e ícones: `@expo-google-fonts/sora` (600/700), `@expo-google-fonts/inter` (400/500) e `lucide-react-native`.
- Web estático (`output: "static"`): `app/+html.tsx` configurado em `pt-BR` com `useServerDocumentContext()` para hidratação e injeção de estilos/scripts.
