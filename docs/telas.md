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

### Onda 2 — Catálogo Automático + Desktop + Animações
- Busca automática no fluxo Adicionar via Edge Function + cache leve: **TMDB** (filmes/séries, com atribuição obrigatória), **Google Books + Open Library** (livros) e **RAWG** (jogos até 20k req/mês com link ativo); cursos permanecem manuais.
- Adaptação **Desktop responsivo** com sidebar lateral fixa a partir de `1024px`.
- **Animações** com Reanimated v4 respeitando `prefers-reduced-motion`.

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
