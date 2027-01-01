---
name: trilou-notificacoes
description: Notificações in-app estilo Instagram (Onda 4.1) do Trilou: tabela public.notificacoes, triggers security definer, RLS do destinatário, badge acessível, rota /notificacoes, exportação LGPD e testes RLS.
---

# Notificações in-app (Onda 4.1)

Leia `docs/dados.md` (Tarefa 4.1), `docs/telas.md`, `docs/status.md`, `supabase-rls`, `supabase`, `supabase-postgres-best-practices` e `trilou-free-tier`. Toda migração é incremental em `supabase/migrations` (nunca editar migração aplicada) e roda no projeto Supabase de desenvolvimento.

## Banco e segurança

- Criar `public.notificacoes` alimentada **exclusivamente por triggers** `security definer` com `set search_path = ''`, nomes qualificados e função no schema privado (`app_private`), seguindo o padrão existente.
- Eventos da 4.1 conforme `docs/telas.md`: novo seguidor, solicitação de seguimento, aceitação e reação. Reutilize as funções privadas de visibilidade/bloqueio já existentes.
- **Sem auto-notificação** (não notificar quando o ator é o próprio destinatário) e **sem notificação sob bloqueio bidirecional**. Não notifique conteúdo que o destinatário não pode ver.
- **RLS estrita ao destinatário:** `destinatario_id = (select auth.uid())` para `SELECT`, `UPDATE` e `DELETE`. **Bloquear `INSERT` direto pelo cliente** (sem policy de insert para `authenticated`; trigger/security definer faz a inserção). `UPDATE` restrito a marcar leitura (não permitir alterar texto, tipo, destinatário ou ator). `DELETE` permitido ao destinatário ou `ON DELETE CASCADE`.
- **Índices:** cobrir consulta por destinatário/ordem e contagem de não lidas (ex.: `(destinatario_id, lida_em, criado_em desc)` e índice parcial para não lidas), justificando no orçamento do free tier. Paginação no feed de notificações.
- **Sem Realtime na 4.1:** buscar ao abrir/focar a tela e atualizar o badge; não adicionar canais/polling sem orçamento e aprovação.
- **Grants/revogações:** seguir o padrão do projeto e o checklist de segurança do Supabase; nunca usar `user_metadata` para autorização.
- **LGPD:** incluir as notificações do próprio usuário na exportação JSON (`lib/account.ts`) e garantir exclusão/limpeza na Edge Function `excluir-conta` (conforme `trilou-lgpd-evolucao`). Não expor dados de terceiros além do necessário; reter apenas o necessário.

## Testes RLS obrigatórios (`npm run test:rls`)

Use apenas `anon key` e sessões reais no Supabase de desenvolvimento (nunca `service_role`). Cubra:

- destinatário lê/apaga/marca como lida apenas as próprias notificações;
- outro usuário não lê, não marca e não apaga notificação alheia;
- `INSERT` direto pelo cliente autenticado falha;
- `UPDATE` só marca leitura (campos de conteúdo/destinatário não mudam);
- trigger gera notificação para reação/seguir/solicitação/aceitação conforme o evento;
- não gera auto-notificação nem notificação com bloqueio bidirecional;
- exclusão de conta remove/limpa notificações e não quebra FKs.

Rode também `npx tsc --noEmit`, `npm run lint` e `npm test`.

## Interface

- Rota dedicada `/notificacoes`, sino na navegação com badge de não lidas e `accessibilityLabel` completo (ex.: "Notificações, 3 não lidas"); o badge não pode depender só de cor/número visual.
- Estados carregando, vazio, erro e lista paginada; marcar como lida ao abrir ou por ação explícita, mantendo consistência visual.
- Cada item leva à rota relacionada respeitando privacidade/bloqueio; se o alvo não estiver mais visível, mostrar estado seguro em vez de erro técnico.
- Microcopy pt-BR via `trilou-microcopy-ptbr`; telas seguem `trilou-design`/`expo-tela` e são validadas apenas no ambiente **web**.

## Critérios de aceite

- `npm run test:rls` cobre destinatário, bloqueio, auto-notificação, tentativa de insert e update restrito.
- Nenhum cliente insere notificação; triggers são `security definer` com `set search_path = ''`.
- Rota `/notificacoes`, badge acessível, estados de tela e exportação LGPD funcionando.
- Impacto no free tier declarado (índices, linhas/mês, sem Realtime/polling).
