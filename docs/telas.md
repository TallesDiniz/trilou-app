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

### Onda 3 (`v1.3`) — Gestão de Obra, Identidade, Gamificação & Retrospectiva
Executada em 4 tarefas ordenadas (uma por branch), mantendo a restrição **100% gratuito e não-comercial**.

- **Tarefa 3.1 — Excluir item da biblioteca + Metadados ricos (autor, diretor/produtor e duração):**
  - **Migração incremental:** adicionar `public.itens.criador_texto` (autor em livros, diretor em filmes, diretor/produtor/criador em séries) e `public.itens.duracao_minutos` (duração de filme em minutos ou duração média por episódio de série; nunca `0`), regenerar `lib/database.types.ts` e cobrir constraints e exclusão segura (apenas dono) em `npm run test:rls`.
  - **Excluir item / ciclo (escopo na tela Detalhe `/jornada/[id]`):**
    - Ação **Excluir** em **Detalhe** (`/jornada/[id]`), sempre com **modal de confirmação explícita** (sem exclusão acidental). *(Atalho direto no card da `Biblioteca` fica fora do escopo da 3.1 para manter os cards limpos; o usuário acessa pelo toque no card.)*
    - Quando a **contagem de jornadas/ciclos do mesmo `item_id` for `> 1`**, permitir escolher entre **excluir apenas este ciclo** (`DELETE` em `public.jornadas`) ou **excluir a obra inteira** (`DELETE` em `public.itens`, cascade em todas as jornadas).
    - Quando houver apenas **1 jornada restante** (independentemente do `numero_ciclo`), executar `DELETE` em **`public.itens`** (nunca apenas em `public.jornadas`, evitando item/capa órfãos).
    - **Somente após** o sucesso do `DELETE` em `public.itens`, remover em *best-effort* o arquivo `itens.capa` (lido antes da exclusão) no bucket privado `capas`.
    - **Redirecionamento pós-exclusão:** obra inteira / único ciclo → `/biblioteca`; exclusão de 1 de N ciclos → ciclo mais recente restante (ou `/biblioteca` se indisponível), disparando `notifyLibraryChanged()`.
  - **Metadados ricos (catálogo + edição manual):**
    - Estender a Edge Function `buscar-midia`:
      - **Livros (Google Books):** preencher `criadorTexto` a partir de `volumeInfo.authors`.
      - **Livros (Open Library):** preencher `criadorTexto` a partir de `author_name` já na busca (`search.json`) e preservá-lo no cliente durante o merge do `detail` (o endpoint `/works/{id}.json` não retorna `author_name`; evita chamadas extras por autor).
      - **Filmes (TMDB):** consultar `/movie/{id}?append_to_response=credits` para preencher `duracaoMinutos` (`runtime > 0`, senão `null`) e `criadorTexto` (membros com `job = 'Director'`).
      - **Séries (TMDB):** consultar `/tv/{id}?append_to_response=credits` para preencher `duracaoMinutos` (primeiro valor positivo ou média arredondada de `episode_run_time`; se `[]`, `null`) e `criadorTexto` (`created_by`, com fallback para `Executive Producer`/`Director`).
    - **Regra única de cache (`catalogo_cache`):** considerar cache *miss* quando `tipo in ('livro', 'filme', 'serie')` e as **chaves** `criadorTexto` ou `duracaoMinutos` estiverem **ausentes** no `payload_json` (diferenciando chave ausente de valor `null`, para não reconsultar obras sem diretor/duração e proteger as cotas gratuitas).
    - **Formulário e edição:** em **Adicionar** (bloco *Mais detalhes*) e **Detalhe** (`/jornada/[id]`), permitir edição manual de `criador_texto` (livros, filmes, séries e opcional em cursos) e `duracao_minutos` (filmes e séries; oculto para livros/jogos/cursos). Explicitar na UI de **Detalhe** que editar esses campos em uma obra com múltiplos ciclos atualiza **todos os ciclos** da obra.
    - Exibir de forma limpa no cartão de resumo em **Detalhe** (ex.: *Autor: Frank Herbert*, *Diretor: Denis Villeneuve · 2h 35min*, *Criadores: Dan Erickson · ~50min/ep.*) e incluir `criador_texto` e `duracao_minutos` na exportação JSON (LGPD em `lib/account.ts`).
  - **Critérios de validação:** testes Jest (schemas, exclusão com 1 ciclo vs N ciclos + remoção de capa após sucesso + redirecionamento, merge Open Library `criadorTexto`, hidratação TMDB com `episode_run_time` vazio, cache *miss* por chave ausente vs `null`, edição manual e LGPD), `npm run test:rls`, `npx tsc --noEmit`, `npm run lint`, `npm run export:web` e conferência web (`desktop >= 1280px` e `mobile 375/390px`).

- **Tarefa 3.2 — Foto de perfil (presets SVG + upload) e Perfil estilo Instagram:**
  - Modal/seletor no Perfil permitindo escolher entre **presets SVG locais** (`perfis.avatar_preset`) ou **upload comprimido** (`<= 300 KB`, JPG/PNG/WebP) no bucket privado `avatares` (`perfis.avatar_url`, removendo arquivo anterior ao trocar).
  - Reformular **Perfil** (`/perfil`) e **Perfil de Amigo** (`/u/[username]`) com estética inspirada no Instagram: avatar protagonista, nome, `@username`, `bio` editável (`<= 160` chars), contadores (obras, concluídos, seguidores/seguindo) e grade de capas `2:3` limpa.
  - Garantir URLs assinadas apenas para `avatar_url` próprio/visível, respeito rigoroso a bloqueio bidirecional (RLS) e **inclusão de `perfis.bio`, `perfis.avatar_preset` e `perfis.avatar_url` na exportação JSON (LGPD em `lib/account.ts`)**.

- **Tarefa 3.2b — Quick Wins P0 (Consistência, Conta/Confiança, UX e Custo Supabase Free):**
  - Padronizar `ProfileAvatar` (`sm`/`md`) em todo o app (`app/social.tsx`, `ActivityFeedCard`, `app/bloqueados.tsx`, `TrilouSidebar`, `app/configuracoes.tsx`).
  - Conta e confiança: fluxo **"Esqueci minha senha"** (`/(auth)/esqueci-senha` + `/(auth)/redefinir-senha` via callback `type=recovery`) e páginas estáticas de **Termos de Uso** (`/termos`) e **Política de Privacidade** (`/privacidade`).
  - UX e microcopy: corrigir CTA do próprio perfil em `/u/[username]`, abrir o detalhe `/jornada/[id]` após salvar item em `Adicionar`, overlay discreto no hover desktop da grade do Perfil e pull-to-refresh em Início, Biblioteca e Perfil.
  - Otimização de custo (`trilou-free-tier`): cache em memória de URLs assinadas (`capas`/`avatares`, TTL 45 min) e compressão opcional de capas no cliente web (`HTMLCanvasElement`, alvo `~250–400 KB`) antes do upload.

- **Tarefa 3.2c — Leitura de Jornada de Amigo, Perfil de Amigo Completo e Feed Vivo:**
  - Tornar cards de `ActivityFeedCard` e "Jornadas visíveis" em `/u/[username]` clicáveis, abrindo visão somente leitura da jornada de amigo (capa, criador/duração, status, nota, resenha completa quando pública, histórico resumido e `ReactionBar`) respeitando RLS.
  - Completar `/u/[username]` com contadores de seguidores/seguindo (RPC leve respeitando bloqueios), selo de relação (`Segue você`/`Mútuo`) e botão Compartilhar perfil (Web Share API + fallback copiar).
  - Evoluir `fetchFriendsActivityFeed` com eventos derivados (conclusões, notas/resenhas e progresso), paginação por cursor ("Carregar mais") e aviso acessível de novas atividades.

- **Tarefa 3.3 — Badges / Conquistas evolutivas estilo GitHub + Meta Anual + Onboarding Curto:**
  - Sistema de conquistas com **níveis evolutivos** (ex.: *Leitor de Fôlego*: 100 → 500 → 700 → 1.000 páginas; *Maratonista de Livros/Filmes/Jogos*: marcos anuais de quantidade concluída; nomes e selos visuais estilo GitHub).
  - Cálculo determinístico e puro no cliente na v1.3 (sem tabela extra nem Edge Function), com regra explícita para evitar dupla contagem em múltiplos ciclos, vitrine no Perfil (próprio e de amigo quando visível) e modal detalhando progresso até o próximo nível.
  - Meta anual opcional (barra de progresso no Perfil/Resumo) e onboarding opcional curto (2–3 passos: interesses/meta e primeiro registro).

- **Tarefa 3.4 — Resumo Enriquecido + Rewind estilo Spotify (Mensal e Anual) Compartilhável:**
  - Totais acumulados no Resumo (páginas, minutos/horas, episódios) com comparativo simples com o período anterior.
  - Retrospectiva visual interativa por **mês** e por **ano** acessível a partir do **Resumo** / **Perfil**, com cards sequenciais animados com Reanimated v4 (respeitando `prefers-reduced-motion`) e compartilhamento leve via Web Share API + texto formatado (sem gerar/armazenar imagem). Itens com `fim_precisao = 'desconhecida'` ficam fora dos recortes mensal/anual.

### Onda 3.5 (v1.3.1) — Total da Obra, Auditoria Visual/UX, Aba de Conquistas & Reformulação Visual (Badges e Avatares)
Executada em 4 tarefas ordenadas (uma por branch), preservando a restrição **100% gratuito e não-comercial** e **sem nova migração SQL**.

- **Tarefa 3.5a — Editar total da obra em Detalhe (`/jornada/[id]`) + horas jogadas (maior valor) + Rewind no Resumo vazio:**
  - Botão e campos dedicados em **Detalhe** (`/jornada/[id]`) para editar `itens.total` (páginas em livros, horas de jogo em jogos, episódios totais em séries e módulos em cursos — além da unidade `paginas`/`%` em livros), com validação Zod e aviso explícito quando a obra possuir múltiplos ciclos (`numero_ciclo > 1`).
  - **Cálculo de horas jogadas no Resumo e Rewind (Opção A fechada):** consideram-se apenas jogos `concluido` dentro do período (`fim` + `fim_precisao !== 'desconhecida'`), usando o **maior valor** entre os lançamentos em `registros.valor_atual` e `itens.total` (reaproveitando `fetchUserLibrary` com `includeProgress: true`).
  - **Descoberta do Rewind em `/resumo` vazio (P0 da auditoria):** exibir aviso claro de que o Rewind aparece assim que a pessoa conclui uma obra no período (ou CTA *"Como funciona o Rewind"*), sem dados falsos.

- **Tarefa 3.5b — Auditoria Visual & UX (01/01/2027) — P0 + P1 sistêmico (validada no Stitch via `designer`):**
  - **P0:**
    - Validar em build de produção que o aviso `Can't perform a React state update…` (`react-native-css-interop/.../useColorScheme.js:8`) não aparece fora de dev/HMR; se persistir em dev, atualizar/patchar o interop ou suprimir LogBox apenas em `__DEV__`.
    - **Perfil vazio focado:** fundir `QuickOnboardingCard`, `AnnualGoalCard`, `BadgeShowcase` e estante vazia em um único bloco *"Comece aqui"* com 1 CTA principal.
    - Remover a exibição do **e-mail** no Perfil próprio (mantendo apenas em `/configuracoes`) e diferenciar visualmente os contadores clicáveis (*Seguidores*, *Seguindo*) dos informativos (*Obras*, *Concluídos*).
  - **P1 sistêmico:**
    - **Desktop com largura unificada:** padronizar grade (`DESKTOP_MAX_WIDTH_CLASS.grid` ou equivalente) em Início, Biblioteca, Perfil e Resumo (2/3/4 colunas de capas), evitando faixas vazias > 120 px em `1152/1440` CSS.
    - **Hierarquia de superfícies:** reduzir o uso repetitivo de `card branco + borda` em tudo; borda apenas em containers de seção, listas com divisores/`gap`, e capas 2:3 + tipografia carregando o peso visual.
    - **Semântica fixa de acentos:** **navy** = estrutura e seleção no claro; **âmbar** = ação primária e seleção no escuro; **vinho** = ações sociais, convite e status desistido. Trocar seleção vinho em Conexões e `/u/[username]` por navy (claro) / âmbar (escuro).
    - **Biblioteca vazia limpa:** ocultar busca, chips de tipo e filtros de status/período quando o acervo tiver `0` itens, mantendo apenas o empty state + CTA.
    - **Conexões mobile:** trocar rótulo truncado *"Solicit."* por *"Pedidos"* (ou padronizar rótulos curtos sem truncamento).
    - **Empty states com identidade:** ilustração/emblema SVG compartilhado na linguagem do Rewind/`BadgeArtwork`, trocando o ícone genérico da Biblioteca.
    - **Loading e microcopy:** skeleton curto no lugar de *"Verificando contas bloqueadas…"* em `/configuracoes`, remover redundância *"Este é o seu perfil · Abrir meu perfil"* em `/u/[username]` e revisar botões com verbo claro (incluindo contraste/aparência de *"Adicionar capa"*).

- **Tarefa 3.5c — Aba/visão completa de Conquistas (desbloqueadas e bloqueadas):**
  - Aba dedicada no Perfil (`Estante | Conquistas`, validada no Stitch via agente `designer`) exibindo **todas** as conquistas — inclusive as **bloqueadas**, com visual bloqueado acessível (não apenas cor), regra clara de desbloqueio e barra de progresso atual — abrindo o `BadgeDetailModal` ao toque, sem empilhar blocos extras.
  - Em `/u/[username]`, respeitar rigorosamente o RLS (calculando apenas sobre jornadas visíveis).

- **Tarefa 3.5d — Reformulação das artes das Badges e dos Avatares (PNGs ilustrados) + Dívida Visual P2:**
  - Substituir as artes SVG em blocos atuais por **PNGs ilustrados** com acabamento rico e colecionável (medalhas para cada conquista em todos os níveis + estado bloqueado, e novos presets de foto de perfil), criados com o agente `designer` e referências visuais da internet alinhadas à paleta `trilou-design` (aprovação visual antes do código).
  - PNGs otimizados empacotados como **assets estáticos locais** no bundle do app (`assets/`), sem consumir Storage ou egress do Supabase Free.
  - **Itens P2 da auditoria:** migrar hex hardcoded de `ToastViewport` e paletas/gradientes de `RewindSlideArtwork`, `BadgeArtwork`, `RewindModal`, `lib/rewind-card-image.ts` e `lib/avatar-presets.ts` para tokens/constantes nomeadas; documentar ou adicionar fallback nativo para o cartão PNG compartilhável do Rewind (hoje web-only); executar matriz visual completa de **dark mode** e **modais** (Editar perfil, BadgeDetail, DeleteAccount, filtros).

- **Preservar obrigatoriamente (Auditoria 01/01/2027):**
  - Tokens base: navy `#14213D`, âmbar `#F2B53A`, vinho `#8E2C48`, off-white `#F7F5F0` e superfícies dark `#0C1324/#152038/#1E2C4A`.
  - Tipografia Sora + Inter (escala 12–32 px), raios capa `8` / card `12` / pill.
  - Acessibilidade: alvos `>= 44px`, `:focus-visible` 2 px, anti-zoom iOS, `aria-selected`, roles/labels e `prefers-reduced-motion`; sem overflow horizontal em `360/390`.
  - `RewindModal`, `RewindSlideArtwork`, cartão PNG `1080×1920`, sistema de movimento do Rewind, `BadgeArtwork`/conquistas evolutivas, Tab Bar mobile com `+` central, Sidebar desktop `244px` e `CoverImage` 2:3.

### Onda 4 (`v1.4`) — Social Essencial e Descoberta
Executada em 3 tarefas ordenadas (uma por branch), somando aos seguidores, solicitações, convites e bloqueios da `v1.0.0`.

- **Tarefa 4.1 — Notificações in-app estilo Instagram:**
  - Migração incremental criando `public.notificacoes` + triggers `security definer` (`set search_path = ''`, sem auto-notificação nem notificação sob bloqueio bidirecional) para novo seguidor, solicitação, aceitação e reação.
  - RLS restrita ao destinatário (`INSERT` direto pelo cliente bloqueado, `UPDATE` apenas para marcar leitura), política de retenção definida (proteção 500 MB DB), inclusão na exportação JSON (LGPD), rota dedicada `/notificacoes` (sino com badge na navegação + rótulo claro de Conexões no mobile), estados carregando/vazio/erro e testes `npm run test:rls`.

- **Tarefa 4.2 — Feed público de resenhas/resumos + botão "+ Quero consumir" + Compartilhamento OGP:**
  - Nova aba/seção `Explorar` exibindo **resenhas e resumos públicos** (`jornadas.privado = false` E `comentario_publico = true` E perfil público E sem bloqueio bidirecional via RLS), mantendo `Seguindo` separado de `Explorar`.
  - Botão **"+ Quero consumir"** em cards de outros usuários (`Explorar`, `Atividade` e `/u/[username]`), adicionando a obra com status `quero_consumir` na biblioteca própria (copiando título, tipo, total/unidade, `fonte_externa`, `external_id`, `capa_externa_url`, `criador_texto` e `duracao_minutos` — **nunca** `itens.capa` privada alheia — e evitando duplicidade óbvia por fonte/ID).
  - Compartilhamento leve via Web Share API e avaliação/implementação de OGP dinâmico gratuito para rotas públicas.

- **Tarefa 4.3 — Descoberta de pessoas (mútuos, busca rica e convite nativo):**
  - Sugestões de "Pessoas que você talvez conheça" via RPC leve sobre `seguimentos` (conexões em comum, respeitando bloqueios).
  - Busca social com avatar, trecho da bio, selo de relação e paginação além de 20 resultados; convite priorizando Web Share API com fallback para copiar link.

### Onda 5 (`v1.5`) — Comunidade Aberta
Executada em 2 tarefas ordenadas (uma por branch), protegendo os limites gratuitos do Supabase.

- **Tarefa 5.1 — Posts estilo Reddit/X (somente texto + card opcional + spoiler):**
  - Tabela `public.posts` com RLS (sem upload livre de imagens para preservar 1 GB Storage / 5 GB egress, com `ON DELETE CASCADE` e exportação LGPD).
  - Compositor com texto limitado, **card opcional de obra** (sem expor item privado alheio) e flag **contém spoiler** (oculta conteúdo até o clique), além de exclusão do próprio post.

- **Tarefa 5.2 — Comentários sociais (1 nível) e moderação básica:**
  - Tabela `public.comentarios_sociais` (1 nível de resposta em atividades e posts, **separada** de `public.comentarios`, que permanece resenha 1:1 do dono, `ON DELETE CASCADE` + exportação LGPD) com RLS respeitando visibilidade e bloqueio bidirecional.
  - Tabela `public.denuncias` (`SELECT` restrito para não vazar quem denunciou) e ação **Denunciar** em posts/comentários sociais/resenhas públicas, além de exclusão do próprio comentário social.
