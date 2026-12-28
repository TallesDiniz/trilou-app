# Trilou

[![CI](https://github.com/TallesDiniz/trilou-app/actions/workflows/ci.yml/badge.svg)](https://github.com/TallesDiniz/trilou-app/actions/workflows/ci.yml)
[![App Online](https://img.shields.io/badge/App%20Online-trilou--app.vercel.app-14213D?logo=vercel&logoColor=white)](https://trilou-app.vercel.app/)
[![Licença: MIT](https://img.shields.io/badge/Licen%C3%A7a-MIT-blue.svg)](LICENSE)

Rede social e diário pessoal para registrar **livros, filmes, séries, jogos e cursos**, acompanhar progresso ao longo do tempo, visualizar resumos por semana, mês e ano e compartilhar atualizações com amigos — com privacidade garantida diretamente no banco de dados via **PostgreSQL Row Level Security (RLS)**.

**[Acessar o Trilou online → https://trilou-app.vercel.app/](https://trilou-app.vercel.app/)**

---

## Capturas de tela

| Início — Atividade (Claro) | Início — Atividade (Escuro) | Biblioteca (Claro) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/inicio-atividade-claro.png" alt="Tela Início com feed de atividade e reações no tema claro" width="230" /> | <img src="docs/screenshots/inicio-atividade-escuro.png" alt="Tela Início com feed de atividade e reações no tema escuro" width="230" /> | <img src="docs/screenshots/biblioteca-claro.png" alt="Tela Biblioteca em grade de capas 2:3 no tema claro" width="230" /> |

| Detalhe e Progresso (Claro) | Resumo Mensal (Escuro) | Perfil de Amigo (Escuro) |
| :---: | :---: | :---: |
| <img src="docs/screenshots/detalhe-claro.png" alt="Tela de detalhe com barra de progresso e avaliação" width="230" /> | <img src="docs/screenshots/resumo-escuro.png" alt="Tela de resumo mensal com capas concluídas e nota média no tema escuro" width="230" /> | <img src="docs/screenshots/perfil-amigo-escuro.png" alt="Tela de perfil de amigo com jornadas visíveis e reações no tema escuro" width="230" /> |

---

## Funcionalidades

### Registro, Biblioteca e Progresso
- **5 tipos de obra:** livro, filme, série, jogo e curso (cadastro manual rápido exigindo apenas tipo, título e status).
- **5 status com ícone e rótulo:** `Em andamento`, `Concluído`, `Quero consumir`, `Pausado` e `Desistido`.
- **Progresso e histórico:** páginas ou porcentagem (livros), temporada/episódio (séries), visto (filmes), horas (jogos) e módulos (cursos), com histórico de atualizações em `registros`.
- **Avaliação, datas e visibilidade:** notas de `0,5` a `5,0` (passo `0,5`), datas com precisão configurável (`dia`, `mês`, `ano` ou `desconhecida`), comentário opcional e controle individual de visibilidade (`privado` e `comentario_publico`).
- **Biblioteca com capas `2:3`:** upload de capa opcional (JPEG, PNG ou WebP até 2 MB) em bucket privado, busca por título e filtros combináveis por tipo, status e período.

### Resumos
- Visão por **semana** (segunda a domingo), **mês** e **ano** com total de concluídos, desistidos, nota média, distribuição de notas, capas do período e evolução mensal respeitando a precisão da data de conclusão.

### Social e Reações
- **Privacidade por padrão:** novos perfis nascem privados; ao mudar de público para privado, seguidores já aceitos permanecem e novos passam a exigir aprovação.
- **Conexões e convite:** busca por nome ou `@usuario`, link compartilhável `/u/[username]`, aprovação/recusa de solicitações, remoção de seguidores e bloqueio bidirecional com tela dedicada para desbloqueio.
- **Atividade no Início e Reações:** seletor `Em andamento | Atividade` no Início com feed apenas de seguidores aceitos e 4 reações oficiais (`Curtir`, `Aplaudir`, `Surpresa` e `Fogo` — 1 reação por usuário por registro), sincronizadas entre o Início e `/u/[username]`.

### Aparência e LGPD
- **Temas claro, escuro e sistema** com tokens semânticos de contraste (Sora + Inter, ícones Lucide e alvos de toque `>= 44px`).
- **Controle de dados (LGPD):** exportação completa em JSON (respeitando RLS) e exclusão definitiva da conta, capas e dados associados via Supabase Edge Function (`supabase/functions/excluir-conta`).

---

## Segurança e Arquitetura de Dados

A privacidade do Trilou é aplicada **no banco de dados**, nunca apenas na interface:

- **RLS habilitado em todas as 8 tabelas** (`perfis`, `itens`, `jornadas`, `comentarios`, `registros`, `seguimentos`, `bloqueios`, `reacoes`) e no bucket privado `capas` (`storage.objects`).
- **Comentários isolados em tabela própria** (`comentarios`) porque o RLS protege linhas, não colunas.
- **Funções de visibilidade no schema privado `app_private`** (`SECURITY DEFINER`, `set search_path = ''`, sem recursão) e wrapper `SECURITY INVOKER` (`public.listar_meus_bloqueios()`) para gerenciar contas bloqueadas sem enfraquecer o bloqueio bidirecional de `public.perfis`.
- **Segredos isolados:** o app consome exclusivamente `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY`; a chave `service_role` existe apenas no ambiente servidor da Edge Function `excluir-conta`.
- **Testes reais de acesso negado (`npm run test:rls`):** validam as regras usando `anon key` e 6 contas de teste reais (dono, anônimo, não seguidor, seguidor pendente, seguidor aceito e bloqueado nos dois sentidos).

---

## Stack

- **App:** Expo (SDK 58), React Native, Expo Router, TypeScript (`strict`), NativeWind v4 (Tailwind CSS), Sora/Inter (`@expo-google-fonts/*`) e `lucide-react-native`
- **Backend:** Supabase (Auth com E-mail/Senha e Google PKCE, PostgreSQL + RLS, Storage privado e Edge Functions em Deno)
- **Validação e qualidade:** Zod, Jest, React Native Testing Library, ESLint (`eslint-config-expo`)
- **Automação e Deploy:** GitHub Actions (CI com auditoria de segredos, TypeScript, ESLint, Jest, build web e suíte RLS) e Vercel (deploy estático web automático com `vercel.json`)

---

## Como executar localmente

### Pré-requisitos
- Node.js 24+ e npm
- Um projeto Supabase (recomendado um projeto exclusivo de desenvolvimento)

### 1. Instalar dependências e configurar variáveis

```bash
git clone https://github.com/TallesDiniz/trilou-app.git
cd trilou-app
npm ci
cp .env.example .env
```

Preencha `.env` com as credenciais do seu projeto Supabase de desenvolvimento:

```env
EXPO_PUBLIC_SUPABASE_URL=https://seu-projeto-dev.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sua-anon-key-de-desenvolvimento
RLS_TEST_PASSWORD=senha-das-contas-de-teste-rls
```

### 2. Aplicar migrações e Edge Function no Supabase

Aplique os arquivos SQL em [`supabase/migrations/`](supabase/migrations/) na ordem cronológica (via Supabase CLI `supabase db push` ou SQL Editor) e, para habilitar exclusão definitiva de conta (LGPD), publique [`supabase/functions/excluir-conta/index.ts`](supabase/functions/excluir-conta/index.ts).

### 3. Rodar o app e validações

```bash
# Ambiente web de desenvolvimento
npm run web

# Build estático web (gera dist/)
npm run export:web

# Verificação de tipos, lint e testes unitários/de tela
npm run typecheck
npm run lint
npm test

# Testes reais de RLS e Storage contra o projeto Supabase de dev
npm run test:rls
```

### 4. Deploy web na Vercel

O arquivo [`vercel.json`](vercel.json) já está configurado com `npm run export:web`, saída `dist/`, headers de segurança e rewrites das rotas dinâmicas (`/u/:username` e `/jornada/:id`).

1. Importe o repositório na **Vercel** (plano Hobby gratuito).
2. Configure apenas as variáveis de ambiente públicas em *Settings → Environment Variables*:
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`
3. No painel do **Supabase** (*Authentication → URL Configuration*), adicione a URL publicada da Vercel em **Site URL** e `https://<seu-dominio>.vercel.app/**` em **Redirect URLs** (para login com Google e redirecionamentos de autenticação).

---

## Estrutura do projeto

```text
├── app/                     # Rotas Expo Router ((auth), (tabs), jornada/[id], social, bloqueados, u/[username])
├── components/              # Componentes reutilizáveis (capas, status, cartões, filtros, resumos, reações)
├── lib/                     # Cliente Supabase, autenticação, tema, esquemas Zod e serviços de domínio
├── supabase/
│   ├── migrations/          # Schema SQL, políticas RLS, triggers, bucket capas e funções auxiliares
│   └── functions/           # Edge Function excluir-conta (LGPD)
├── __tests__/               # Testes unitários, de telas e suíte real de RLS (__tests__/rls/)
├── docs/                    # Escopo do produto, telas, modelo de dados, status e screenshots
├── .github/workflows/       # Pipeline de CI (auditoria de segredos, qualidade, build web e RLS)
├── vercel.json              # Configuração de build estático, headers de segurança e rewrites web
├── public/                  # Ativos estáticos web (favicon.svg)
├── AGENTS.md                # Regras e contexto do projeto para desenvolvimento assistido por agentes
└── .agents/                 # Skills, regras de migração e hooks de proteção usados no desenvolvimento
```

Documentação de arquitetura e produto disponível em [`docs/produto.md`](docs/produto.md), [`docs/telas.md`](docs/telas.md), [`docs/dados.md`](docs/dados.md) e [`docs/status.md`](docs/status.md).

---

## Licença

Este projeto está licenciado sob a licença **MIT** — veja o arquivo [LICENSE](LICENSE) para detalhes.
