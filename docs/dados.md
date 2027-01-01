# Dados
| Tabela | Campos |
|---|---|
| perfis | id (= auth.users), nome, username único, publico (padrão false), tema |
| itens | id, criado_por, tipo, titulo, capa, total, unidade |
| jornadas | id, usuario_id, item_id, status, nota, privado, comentario_publico, inicio, inicio_precisao, fim, fim_precisao |
| comentarios | jornada_id, texto |
| registros | id, jornada_id, data, valor_atual, avanco, temporada, episodio |
| seguimentos | seguidor_id, seguido_id, estado (pendente, aceito) |
| bloqueios | bloqueador_id, bloqueado_id |
| reacoes | usuario_id, registro_id, tipo (única por usuário e registro) |

## Regras de modelagem e visibilidade
- **Comentários (resenha 1:1 do dono):** ficam em tabela própria (`comentarios`) porque o RLS protege linhas, não colunas. Esta tabela guarda exclusivamente a **resenha do dono da jornada (1:1)**; comentários sociais de terceiros em atividades/posts entrarão em **tabela separada na Onda 5** (1 nível de resposta), sem conflitar com `comentarios`.
- **E-mail:** fica só em `auth.users` (nunca duplicar em `perfis`).
- **Unidades:** páginas ou % (livro), episódios (série), visto (filme), horas (jogo), módulos (curso).
- **Datas com precisão (`inicio`/`fim`):** armazenadas como `date` normalizado para o dia 1 quando a precisão for `mes` ou `ano` (`null` quando `desconhecida`), junto de `inicio_precisao` / `fim_precisao` com valores permitidos: `'dia' | 'mes' | 'ano' | 'desconhecida'`.
- **Perfis:** `nome` e `username` (e, a partir da Onda 1, `bio`, `avatar_preset` e `avatar_url`) são visíveis para usuários autenticados (para busca e link de convite), exceto quando houver bloqueio entre os usuários. Perfil privado protege `jornadas`, `registros`, `comentarios` e `itens`.
- **Bloqueios:** efeito bidirecional na visibilidade (nenhum vê perfil, jornadas, registros ou comentários do outro). Apenas o `bloqueador_id` pode ler/inserir/remover seus próprios registros em `bloqueios`; a checagem de visibilidade nas outras tabelas usa função SQL `security definer` com `search_path` fixo.
- **Jornada visível a outro:** não privada E (perfil público OU seguimento aceito) E sem bloqueio (em nenhuma direção).
- **Comentário visível a outro:** jornada visível E `comentario_publico = true`.
- **Itens e registros:** cada pessoa tem seus próprios itens e pode ter mais de uma jornada para o mesmo item (ex.: releitura). Um `item` é visível a outro usuário se existir ao menos uma jornada visível ligada a ele; `registros` seguem a visibilidade da respectiva jornada.
- **Reações:** `tipo` restrito por check constraint (`'curtir'`, `'aplaudir'`, `'surpresa'`, `'fogo'`). Só pode ler/criar reação quem consegue ver a jornada do `registro`; só o dono da reação pode removê-la.
- **Storage de capas:** bucket privado `capas`, caminho `{user_id}/{item_id}.{ext}`, tipos aceitos `image/jpeg`, `image/png`, `image/webp` e limite de 2 MB. Escrita/exclusão apenas quando `auth.uid() = user_id`; leitura segue a mesma regra de visibilidade do item/jornada.

## Evolução pós-v1.0.0 (Onda 1 — Tarefa 1.1, migração incremental)
Sem alterar migrações já aplicadas na `v1.0.0`, a Tarefa 1.1 adiciona a fundação de banco e Storage para as próximas ondas:
- **`perfis`:** novos campos opcionais `bio` (texto curto), `avatar_preset` (identificador do avatar SVG local) e `avatar_url` (caminho do avatar no Storage).
- **`itens`:** novos campos opcionais `fonte_externa` (ex.: `tmdb`, `google_books`, `open_library`, `rawg`) e `external_id`, preparando para a busca por APIs da Onda 2 e para o botão "+ Quero consumir" da Onda 4.
- **`jornadas`:** novo campo `numero_ciclo` (`integer not null default 1 check (numero_ciclo >= 1)`) para suportar explicitamente **Reler / Reassistir / Rejogar** com histórico separado por ciclo.
- **Storage de avatares:** novo bucket privado `avatares`, caminho `{user_id}/avatar.{ext}` (`ext` em `jpg`, `jpeg`, `png`, `webp`, sobrescrevendo/removendo o arquivo anterior ao trocar de foto), tipos aceitos `image/jpeg`, `image/png`, `image/webp` e limite de **300 KB**. Escrita/exclusão apenas pelo dono (`auth.uid() = user_id`); leitura permitida para usuários autenticados sem bloqueio bidirecional com o dono. A exclusão definitiva de conta (LGPD — Edge Function `excluir-conta`) também remove os arquivos do usuário no bucket `avatares` (além de `capas`), evitando arquivos órfãos.

### Extensões futuras previstas (Ondas 2 a 5)
- **Onda 2 (migração incremental na Tarefa 2.3 — Catálogo Automático):**
  - **Tabela `public.catalogo_cache`:** cache leve de **itens individuais por ID externo** (detalhes, hidratação e reuso na Onda 4) vindos de APIs gratuitas para economizar cotas e reduzir latência — **não** faz cache de buscas por texto livre (buscas usam debounce/disparo explícito e tamanho mínimo no cliente, sem cache de query nesta etapa).
    - Colunas: `fonte` (`'tmdb' | 'google_books' | 'open_library' | 'rawg'`, com check constraint), `external_id` (`text not null`, com check `char_length(btrim(external_id)) > 0`), `tipo` (`'livro' | 'filme' | 'serie' | 'jogo'`, com check constraint), `payload_json` (`jsonb not null`), `atualizado_em` (`timestamptz not null default now()`).
    - Chave primária composta: `(fonte, external_id, tipo)`.
    - **Minimização e TTL:** `payload_json` armazena apenas campos normalizados mínimos (**sem payload bruto e sem dados pessoais**), ficando fora da exclusão LGPD por usuário (`excluir-conta`). TTL de **30 dias** aplicado de forma *lazy* na Edge Function `buscar-midia` (reconsulta quando expirado, sem depender de `pg_cron` no plano gratuito).
    - **RLS habilitado:** `anon` **sem acesso**; `SELECT` permitido apenas para usuários autenticados (`authenticated`); escrita (`INSERT`/`UPDATE`/`DELETE`) exclusiva da Edge Function `buscar-midia` / `service_role` (nunca diretamente pelo cliente).
  - **Coluna opcional `public.itens.capa_externa_url`:** `text` opcional contendo URL HTTPS validada por check constraint (`~ '^https://\S+$'` e `char_length(capa_externa_url) <= 2048`), com validação/allowlist de hosts na Edge Function `buscar-midia`, destinada às capas retornadas por APIs externas — **sem copiar arquivos para o bucket privado `capas`**, preservando os limites de 1 GB Storage e 5 GB egress do Supabase Free.
    - Coerência com `itens_fonte_external_id_par_check`: quando `capa_externa_url` não for nula, `fonte_externa` e `external_id` devem estar preenchidos (check constraint).
    - `itens.capa` permanece estritamente restrito ao caminho `{user_id}/{item_id}.{ext}` do bucket privado `capas`.
    - Regra de prioridade na exibição: se o usuário enviar capa própria, `itens.capa` tem prioridade sobre `itens.capa_externa_url`.
    - **URLs assinadas e LGPD:** `createSignedUrls` (`lib/library.ts`) é chamado **apenas** para `itens.capa` (nunca para `itens.capa_externa_url`). A Edge Function `excluir-conta` não precisa tratar `capa_externa_url` (não há arquivo no Storage). `fonte_externa`, `external_id` e `capa_externa_url` são incluídos juntos na exportação JSON (LGPD em `lib/account.ts`) na Tarefa 2.3.
    - `itens.capa_externa_url` segue protegida indiretamente pelas mesmas políticas RLS de `public.itens`.
- **Onda 3 (Gestão de obra, identidade, gamificação e retrospectiva — `v1.3`):**
  - **Tarefa 3.1 (migração incremental em `public.itens`):**
    - `criador_texto text` (opcional, check `criador_texto is null or (char_length(btrim(criador_texto)) > 0 and char_length(criador_texto) <= 160)`): guarda **autor(es)** em livros, **diretor(es)** em filmes e **criador(es)/diretor(es)/produtor(es)** em séries (cursos podem usar como instrutor/plataforma, se desejado). Editar `criador_texto` ou `duracao_minutos` em um ciclo afeta **todos os ciclos** da mesma obra (campos de `public.itens`).
    - `duracao_minutos integer` (opcional, check `duracao_minutos is null or (duracao_minutos > 0 and duracao_minutos <= 10000)`): duração total em minutos para **filmes** ou duração média por episódio para **séries** (nunca `0`; nulo quando desconhecido ou para livros/jogos/cursos).
    - Ambos seguem protegidos pelo RLS já existente de `public.itens` e são incluídos na exportação JSON (LGPD em `lib/account.ts`).
    - **Exclusão de item/ciclo da biblioteca:** permitida **apenas ao dono** via RLS (`DELETE` em `public.jornadas` ou `public.itens`, com `ON DELETE CASCADE` em `registros`, `comentarios` e `reacoes`). Como `jornadas` referencia `itens` com `ON DELETE CASCADE` (e não o inverso), ao excluir a **obra inteira** ou o **único ciclo restante**, o app **deve** executar `DELETE` em `public.itens` (nunca apenas em `public.jornadas`, evitando item/capa órfãos) e, **somente após o sucesso no banco**, remover em *best-effort* o arquivo `itens.capa` (lido antes do `DELETE`) no bucket privado `capas` (`capas_delete_dono` permite remoção com `p_exigir_item = false`).
  - **Tarefa 3.2:** uso do bucket privado `avatares` (300 KB) e das colunas `perfis.bio`, `perfis.avatar_preset` e `perfis.avatar_url` já criadas na Onda 1.1; exportação JSON (LGPD em `lib/account.ts`) inclui os 3 campos.
  - **Tarefa 3.2b:** sem alteração de banco nem de Storage — adiciona cache em memória de URLs assinadas (`capas`/`avatares`, TTL 45 min), compressão opcional de capas no cliente web antes do upload em `capas` (`trilou-free-tier`), fluxo de recuperação de senha do Supabase Auth e páginas legais estáticas (`/termos`, `/privacidade`).
  - **Tarefa 3.2c:** visão somente leitura da jornada de amigo respeitando RLS existente (`jornadas`/`registros`/`comentarios`/`reacoes`) + RPC leve `security definer` (`set search_path = ''`) para contadores de seguidores/seguindo em `/u/[username]` respeitando bloqueios bidirecionais.
  - **Tarefa 3.3:** conquistas/badges evolutivas (cálculo determinístico puro no cliente na v1.3, evitando tabela/triggers pesados no plano gratuito; contagem de marcos define explicitamente se considera jornadas únicas ou ciclos distintos).
  - **Tarefa 3.4:** agregações para **Rewind Mensal e Anual** calculadas sobre `jornadas`/`registros`/`itens` (puras no cliente, como em `lib/summary.ts`, ignorando `fim_precisao = 'desconhecida'` nos recortes mensal/anual).
- **Onda 3.5 (`v1.3.1` — Total da Obra, Auditoria Visual/UX, Aba de Conquistas e Reformulação Visual):**
  - Nenhuma das 4 tarefas (`3.5a`–`3.5d`) exige nova migração SQL nem novo bucket/arquivo no Supabase Storage: `itens.total` e `itens.unidade` já existem com RLS de escrita do dono e validação de unidade por tipo.
  - Em `3.5a`, o cálculo de horas jogadas do Resumo/Rewind lê `registros.valor_atual` junto de `itens.total` pela mesma query com RLS existente (`includeProgress: true`), considerando apenas jogos `concluido` no período e adotando o **maior valor**.
  - Os PNGs ilustrados das **badges** (todos os níveis + bloqueado) e dos **presets de avatar** (`3.5d`) são servidos como assets estáticos locais no bundle do app (`assets/`), preservando os limites gratuitos de 1 GB Storage e 5 GB egress do Supabase Free.
- **Onda 4 (`v1.4` — Social Essencial e Descoberta):**
  - **Tarefa 4.1:** tabela `public.notificacoes` alimentada exclusivamente por triggers `security definer` (`set search_path = ''`, sem auto-notificação nem notificação sob bloqueio bidirecional). RLS estrita ao destinatário (`destinatario_id = (select auth.uid())`), **bloqueando `INSERT` direto pelo cliente**, restringindo `UPDATE` a marcar leitura, com política de retenção definida (proteção 500 MB DB), `DELETE` apenas do destinatário (ou `ON DELETE CASCADE`) e inclusão na exportação JSON (LGPD).
  - **Tarefa 4.2:** feed público de resenhas/resumos (somente `jornadas.privado = false` E perfil público E `comentario_publico = true` E sem bloqueio bidirecional via RLS). O botão **"+ Quero consumir"** copia apenas metadados textuais + `fonte_externa`, `external_id` e `capa_externa_url` (**nunca** `itens.capa` privada de outro usuário).
  - **Tarefa 4.3:** RPC leve `security definer` (`set search_path = ''`) sobre `seguimentos` para sugestões de pessoas em comum (mútuos), respeitando bloqueios bidirecionais e sem expor listas privadas.
- **Onda 5 (`v1.5` — Comunidade Aberta):**
  - **Tarefa 5.1:** tabela `public.posts` (somente texto + referência opcional de obra visível — sem expor item privado alheio — + flag de spoiler, sem upload livre de imagens para proteger 1 GB Storage / 5 GB egress), com `ON DELETE CASCADE` e exportação LGPD.
  - **Tarefa 5.2:** tabelas separadas `public.comentarios_sociais` (1 nível de resposta em atividades/posts, sem conflitar com `public.comentarios` que é resenha 1:1 do dono, `ON DELETE CASCADE` + exportação LGPD) e `public.denuncias` (moderação básica, com `SELECT` restrito para não vazar identidade de quem denunciou).
