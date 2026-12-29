# Telas e entregas
Navegação: Início, Biblioteca, Adicionar, Resumo, Perfil.

## Entrega 1: registro
- Entrar e cadastrar (com escolha público ou privado)
- Início: itens em andamento
- Adicionar: exige só tipo, título e status
- Biblioteca: capas com filtros por tipo, status e período
- Detalhe: progresso, histórico, nota, comentário, visibilidade
- Perfil e Configurações (tema, privacidade, exportar dados e excluir conta - LGPD)

## Entrega 2: resumos
- Capas, concluídos, desistidos e notas por semana (segunda a domingo), mês e ano

## Entrega 3: social
- Atividade no Início, seguidores, solicitações, link de convite, reações, bloqueios

## Ordem das tarefas e critérios de aceite (Entrega 1)

### 1. Projeto, tema e navegação
- Projeto Expo + TypeScript (`strict`) + Expo Router + NativeWind configurados com as 5 abas da navegação.
- Tokens de tema claro e escuro de `trilou-design` aplicados (sem cor solta) e alternância funcional na web.
- Jest (`npm test`), ESLint (`npm run lint`) e `npx tsc --noEmit` configurados e passando.
- `.env.example` versionado e `.env` ignorado no `.gitignore`.

### 2. Tabelas e RLS com testes de acesso negado
- Migração SQL criando todas as tabelas de `docs/dados.md`, chaves, check constraints, bucket `capas` e RLS habilitado em tudo.
- Função SQL reutilizável de visibilidade (sem recursão; `search_path` fixo se `security definer`).
- Suíte automatizada Jest (`npm run test:rls`) rodando contra o Supabase de dev com `anon key` e usuários de teste cobrindo: dono, anônimo, não seguidor, pendente, aceito e bloqueado.

### 3. Cadastro e login
- Fluxos de cadastro e login com e-mail/senha e Google (Supabase Auth), com validação Zod.
- Escolha de perfil público ou privado (padrão privado) e criação automática do registro em `perfis` com `username` único.
- Estados carregando, erro e redirecionamento autenticado/não autenticado validados na web.

### 4. Adicionar e Biblioteca
- Fluxo Adicionar exigindo apenas `tipo`, `titulo` e `status` (com validação Zod e upload opcional de capa no bucket `capas`).
- Biblioteca exibindo capas 2:3 com filtros por tipo, status e período, além dos estados carregando, vazio e erro.
- Testes Jest cobrindo validações de formulário e filtros.

### 5. Progresso, encerramento, Início e Perfil/LGPD
- Tela Detalhe com atualização de progresso (criando `registros`), histórico, nota (0,5 a 5), comentário e controle de visibilidade (`privado` e `comentario_publico`).
- Tela Início listando itens `em andamento` com acesso rápido ao detalhe.
- Perfil e Configurações com tema claro/escuro, alternância público/privado, exportar dados (JSON) e excluir conta (LGPD).

---

## Evolução pós-v1.0.0 (Caminho 3 — Híbrido em 5 Ondas)
A base das Entregas 1, 2 e 3 está concluída na `v1.0.0`. A evolução segue em 5 Ondas (uma tarefa por vez), mantendo o projeto **100% gratuito e não-comercial**.

### Onda 1 (v1.1 — Fundação do Roadmap)
- **Tarefa 1.1 — Migração incremental + bucket `avatares` + RLS:**
  - Nova migração SQL incremental (sem editar migrações antigas) adicionando `perfis.bio`, `perfis.avatar_preset`, `perfis.avatar_url`, `itens.fonte_externa`, `itens.external_id` e `jornadas.numero_ciclo` (`>= 1`, padrão `1`).
  - Bucket privado `avatares` (`{user_id}/avatar.{ext}`, com `ext` em `jpg`, `jpeg`, `png`, `webp`, sobrescrevendo/removendo o arquivo anterior ao trocar de foto; limite 300 KB; tipos aceitos `image/jpeg`, `image/png`, `image/webp`), escrita/exclusão só pelo dono e leitura para autenticados sem bloqueio bidirecional.
  - Exclusão definitiva de conta (LGPD — Edge Function `excluir-conta`) atualizada para remover também os arquivos do usuário no bucket `avatares` (além de `capas`), evitando arquivos órfãos.
  - Regeneração de `lib/database.types.ts` e atualização da suíte `npm run test:rls` cobrindo os novos campos e o bucket `avatares` (dono, anônimo, autenticado não bloqueado e bloqueado).
- **Tarefa 1.2 — Configurações dedicada (`/configuracoes`) fora da navbar:**
  - Rota dedicada `/configuracoes` fora da barra de abas, acessada pelo ícone de engrenagem no Perfil.
  - Concentra sair da conta, tema (claro/escuro/sistema), privacidade (público/privado), contas bloqueadas, exportar dados (JSON) e excluir conta (LGPD).
- **Tarefa 1.3 — Reler / Reassistir / Rejogar na tela Detalhe:**
  - Ação na tela Detalhe (`/jornada/[id]`) para iniciar um novo ciclo da mesma obra (`numero_ciclo` incrementado), preservando histórico, datas, nota e resenha separados por ciclo.
- **Tarefa 1.4 — Polimento Web e PWA:**
  - Remover o zoom/foco automático ao clicar em campos de pesquisa e entrada no mobile web (garantindo `font-size >= 16px` nos inputs web sem desabilitar o zoom de acessibilidade por pinça).
  - Adicionar ícones PNG do atalho PWA (`192×192`, `512×512`, `maskable` e `apple-touch-icon` `180×180`), `public/manifest.webmanifest` (`display: standalone`, cores de marca) e tags `<link rel="manifest">` / `<link rel="apple-touch-icon">` em `app/+html.tsx`.

### Onda 2 — Desktop Responsivo + Animações + Catálogo Automático
A Onda 2 é executada em 3 tarefas ordenadas (uma por branch), preservando todas as funcionalidades das Entregas 1–3 e da Onda 1 (`v1.1.0`) e mantendo a restrição **100% gratuito e não-comercial**.

- **Tarefa 2.1 — Desktop responsivo (`>= 1024px`):**
  - Hook e/ou utilitário de layout responsivo baseado em breakpoints: `mobile` (`< 768px`), `tablet` (`768–1023px`) e `desktop` (`>= 1024px`).
  - No **desktop (`>= 1024px`)**, nas rotas em `(tabs)`, substitui a `TrilouTabBar` inferior por uma **sidebar lateral fixa à esquerda (`~240px`)** contendo: marca `Trilou`, as 5 abas (`Início`, `Biblioteca`, `Adicionar` em destaque âmbar, `Resumo` e `Perfil`) e atalho `Configurações` no rodapé (sem transformar `Configurações` em 6ª aba).
  - No **mobile** e **tablet**, mantém a barra inferior de 5 abas (`TrilouTabBar`).
  - **Biblioteca** e grades de capas escalam por breakpoint: **mobile `2` colunas**, **tablet (`768–1023px`) `3` colunas** e **desktop (`>= 1024px`) `4` colunas** (preservando capas `2:3` sem distorção e estados carregando/vazio/erro).
  - **Início**, **Resumo**, **Adicionar**, **Perfil** e as rotas fora de `(tabs)` (`/configuracoes`, `/social`, `/bloqueados`, `/jornada/[id]`, `/u/[username]`) exibem coluna centralizada confortável com largura máxima adequada, sem aparência de celular esticado. As rotas fora de `(tabs)` permanecem **sem sidebar** na Tarefa 2.1, preservando o fluxo focado e o botão Voltar.
  - Sem novas dependências; testes Jest cobrindo breakpoints/navegação e validação visual no ambiente web em **desktop `>= 1280px`** e **mobile `390px`** (checando também **`375px`**).

- **Tarefa 2.2 — Animações com Reanimated v4:**
  - Micro-interações sutis usando `react-native-reanimated` (já instalado): feedback de toque/escala em cards e botões principais, bounce discreto nas reações (`curtir`, `aplaudir`, `surpresa`, `fogo`) e barra de progresso animada.
  - Skeletons com shimmer suave nos estados de carregamento existentes e transições leves de entrada/modal/abas.
  - **Obrigatório** respeitar `prefers-reduced-motion` via `useReducedMotion()` (desativando ou reduzindo drasticamente animações quando o usuário preferir movimento reduzido).
  - Zero novas dependências.
  - Validação no ambiente web + testes Jest verificando explicitamente `useReducedMotion() === true` (animações/shimmer desativados ou instantâneos) e `useReducedMotion() === false` sem erro.

- **Tarefa 2.3 — Catálogo Automático (APIs gratuitas):**
  - Supabase Edge Function `buscar-midia` protegida por JWT (`verify_jwt: true`), consultando **TMDB** (filmes e séries), **Google Books + Open Library** (livros) e **RAWG** (jogos, até 20k req/mês). **Cursos** permanecem manuais.
  - **Segredos seguros:** `TMDB_API_KEY` e `RAWG_API_KEY` ficam **apenas nos secrets da Edge Function** (nunca em `EXPO_PUBLIC_*` nem no repositório).
  - **Atribuição obrigatória na UI:** logo + texto oficial de não-endosso do **TMDB** e link ativo do **RAWG** visíveis onde os resultados/dados dessas fontes aparecerem.
  - **Proteção de cota gratuita na busca:** debounce (ou disparo explícito) e tamanho mínimo de `2`–`3` caracteres antes de consultar a Edge Function.
  - Tabela de cache leve `public.catalogo_cache` para **itens individuais por ID externo** (TTL *lazy* de 30 dias, `anon` sem acesso, sem cache de buscas por texto livre — ver `docs/dados.md`).
  - Campo opcional `public.itens.capa_externa_url` (URL HTTPS validada por check constraint e allowlist de hosts na Edge Function, protegida indiretamente pelo RLS de `itens`), sem copiar capas externas para o bucket privado `capas` (preserva os limites gratuitos de 1 GB Storage e 5 GB egress do Supabase Free). Caso o usuário envie capa própria, `itens.capa` tem prioridade.
  - Fluxo **Adicionar** mantém **fallback manual completo** sempre disponível (inclusive quando sem resultado, em erro/limite de cota ou offline momentâneo).
  - Tarefa 2.3 adiciona `fonte_externa`, `external_id` e `capa_externa_url` **juntos** na exportação JSON (LGPD em `lib/account.ts`).
  - Testes Jest (schemas, fallback, atribuição e exportação LGPD) + `npm run test:rls` cobrindo **negação** de `SELECT` para `anon` e de `INSERT`/`UPDATE`/`DELETE` para `authenticated` em `catalogo_cache`, além da rejeição de URL não-HTTPS (ex.: `http://`) em `itens.capa_externa_url`.

### Onda 3 — Identidade + Gamificação + Retrospectiva
- Foto de perfil com seleção de presets SVG locais ou upload comprimido para o bucket `avatares`.
- Perfil reformulado no estilo Instagram (avatar, bio, contadores e grade de consumo).
- **Badges/Conquistas evolutivas estilo GitHub** e **Rewind estilo Spotify (Mensal e Anual)**.

### Onda 4 — Social Essencial
- **Notificações in-app** estilo Instagram alimentadas por triggers no banco.
- **Feed público de resenhas/resumos** e botão **"+ Quero consumir"** a partir de itens/resenhas de outros usuários (somando aos seguidores, solicitações, convites e bloqueios já entregues na v1.0.0).

### Onda 5 — Comunidade Aberta
- **Posts estilo Reddit/X** (**somente texto + card opcional de obra**, com tag de spoiler e sem upload livre de imagens).
- **Comentários sociais** em atividades e posts (1 nível de resposta, em tabela separada de `comentarios`).
- **Moderação básica** (denunciar conteúdo e apagar próprio post/comentário).
