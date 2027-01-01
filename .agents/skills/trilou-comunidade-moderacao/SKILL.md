---
name: trilou-comunidade-moderacao
description: Posts, comentários sociais e moderação (Ondas 5.1 e 5.2) do Trilou: posts com texto/card opcional/spoiler, comentarios_sociais em 1 nível, denuncias com SELECT restrito, RLS com visibilidade e bloqueio, retenção e privacidade do denunciante, sem auto-ban.
---

# Comunidade e moderação (Ondas 5.1 e 5.2)

Leia `docs/dados.md` (Onda 5), `docs/telas.md` (Tarefas 5.1 e 5.2), `docs/status.md`, `supabase-rls`, `supabase`, `supabase-postgres-best-practices` e `trilou-lgpd-evolucao`. Toda alteração de banco é migração incremental em `supabase/migrations`; privacidade é garantida no banco (RLS), nunca só na tela.

## Posts (Onda 5.1)

- Tabela `public.posts`: **texto obrigatório** (limite definido e validado com Zod + `check` no banco), **referência opcional de obra visível** (card) e flag `contem_spoiler` (`boolean`, padrão `false`). **Sem upload livre de imagens** — protege 1 GB de Storage e 5 GB de egress e evita moderação de mídia.
- Card opcional: só referenciar obra que o autor pode ver (própria ou pública sem bloqueio); **nunca expor item privado alheio**. Se o item referenciado não estiver mais visível para quem lê, não mostrar card/dados privados.
- **Spoiler acessível:** conteúdo oculto por padrão com controle explícito ("Mostrar spoiler"/"Ocultar spoiler"), `accessibilityState.expanded`/`accessibilityLabel` coerentes, teclado/foco visível na web. Texto sempre obrigatório.
- RLS: `SELECT` respeita visibilidade, perfil privado e bloqueio bidirecional; `INSERT`/`UPDATE`/`DELETE` só do dono (`autor_id = (select auth.uid())`). `ON DELETE CASCADE` para comentários sociais, reações e denúncias relacionadas. Inclua `posts` na exportação LGPD e no fluxo de exclusão de conta.
- Feed/lista performática: paginação keyset com índice, estados carregando/vazio/erro, sem Realtime/polling por padrão.

## Comentários sociais (Onda 5.2)

- Tabela **separada** `public.comentarios_sociais` — **não confundir** com `public.comentarios` (resenha 1:1 do dono da jornada). **1 nível de resposta** em atividades/posts (convenção de `pai_id` nulo ou autorrestrição equivalente definida na migração; sem thread recursiva).
- RLS com a mesma regra de visibilidade + bloqueio bidirecional do conteúdo pai: leitura respeita quem pode ver o post/atividade; escrita só do autor; exclusão do próprio comentário ou cascata do pai.
- `ON DELETE CASCADE` do post/atividade e do próprio comentário; exportação LGPD e exclusão de conta incluem os comentários do usuário.

## Denúncias e moderação (Onda 5.2)

- Tabela `public.denuncias` para posts, comentários sociais e resenhas públicas. Campos: denunciante, alvo (tipo + id), motivo, detalhe opcional, estado de análise e timestamps.
- **Privacidade do denunciante:** `SELECT` restrito. O denunciante só vê as próprias denúncias; o denunciado e terceiros nunca veem quem denunciou. A análise/moderador não é exposta ao cliente comum — se não houver papel de moderação aprovado, use acesso administrativo fora do app ou painel seguro em ambiente controlado. **Não usar `user_metadata` para autorização nem `service_role` no app.**
- **INSERT:** usuário autenticado só cria denúncia com `denunciante_id = (select auth.uid())` sobre conteúdo que pode ver; sem permitir `UPDATE`/`DELETE` pelo cliente (análise é do servidor/admin). Evite denúncia duplicada ativa do mesmo denunciante para o mesmo alvo (constraint/índice parcial).
- **Sem auto-ban e sem banimento automático:** a v1.5 só registra/análise a denúncia; nenhum trigger deve bloquear ou excluir conta/conteúdo automaticamente por contagem de denúncias.
- **Exportação LGPD:** o dono exporta as próprias denúncias feitas (dados dele); **não** exportar para o denunciado nem incluir identidade de terceiros na exportação de outro usuário. Na exclusão de conta, decida e documente retenção: denúncias podem ser anonimizadas/retidas por obrigação de moderação, sem vazar o denunciante. Defina prazo de retenção (ex.: limpar após análise) — não acumular indefinidamente.

## Testes RLS obrigatórios (`npm run test:rls`)

Use `anon key` e sessões reais no Supabase de desenvolvimento (nunca `service_role`). Cubra:

- `SELECT` de posts/comentários: dono, anônimo, não seguidor, pendente, seguido, bloqueado nas duas direções, perfil privado e `contem_spoiler`;
- `INSERT`/`UPDATE`/`DELETE`: só o autor; outro usuário não edita/apaga; cascata ao apagar post/comentário/atividade;
- card de post não revela item privado alheio;
- `denuncias`: denunciante lê as próprias; denunciado/terceiro não leem; `INSERT` só com `denunciante_id` próprio; cliente não altera estado nem apaga; nenhuma identidade de denunciante aparece em consultas de terceiros;
- exclusão de conta e exportação LGPD contemplam posts, comentários sociais e denúncias conforme a regra definida.

## Critérios de aceite

- RLS testada para leitura, escrita, denúncia e exclusão; identidade do denunciante não vaza em nenhuma consulta/tela de terceiros.
- Nenhum upload de imagem em posts/comentários; nenhum auto-ban; sem Realtime/polling desnecessário.
- Orçamento de free tier e retenção declarados (`trilou-free-tier`); exportação e exclusão de conta atualizadas (`trilou-lgpd-evolucao`).
- Microcopy pt-BR e tela validada só no ambiente **web**; `npx tsc --noEmit`, `npm run lint`, `npm test` e `npm run test:rls`.

## Skills relacionadas

`supabase-rls`, `supabase`, `supabase-postgres-best-practices`, `security-and-hardening`, `modal-specialist`, `forms-specialist`, `mobile-accessibility`, `live-region-controller`, `trilou-microcopy-ptbr`, `trilou-free-tier`, `trilou-lgpd-evolucao`.
