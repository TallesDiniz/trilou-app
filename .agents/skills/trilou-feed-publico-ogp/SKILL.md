---
name: trilou-feed-publico-ogp
description: Feed público de resenhas/resumos, botão "+ Quero consumir" e compartilhamento/OGP (Onda 4.2) do Trilou: visibilidade pública, RLS para anon, paginação keyset, cópia segura de obra e decisão de arquitetura OGP.
---

# Feed público, OGP e "+ Quero consumir" (Onda 4.2)

Leia `docs/dados.md` (Tarefa 4.2), `docs/telas.md`, `docs/status.md`, `vercel.json`, `app/+html.tsx`, `supabase-rls`, `supabase` e `trilou-free-tier`. Antes de escrever código, exija a **decisão de arquitetura OGP** registrada em `docs/status.md` (ou documento de decisão aprovado na tarefa).

## Gate de arquitetura OGP (antes do código)

- O app usa export estático (`web.output: "static"`) com rewrites de `/u/:username` e `/jornada/:id` para `_dynamic.html`; metadados globais de `app/+html.tsx` não geram tags por usuário/resenha. `generateMetadata()` em export estático só ajuda em caminhos conhecidos no build.
- Escolha explícita entre:
  1. **Export estático + função/edge na Vercel** que devolva HTML com tags OGP por perfil/resenha para crawlers/rotas públicas; ou
  2. **SSR por requisição** (`web.output: 'server'`) para as rotas públicas.
- Registre a escolha, limites do Vercel Hobby, cache e fallback de compartilhamento. A imagem OG dinâmica (`@vercel/og` ou equivalente) é decisão separada: exige aprovação de dependência e orçamento de CPU/função; não substitui as tags no HTML inicial.
- Entrega mínima segura: metadados globais/default em `app/+html.tsx` e compartilhamento com fallback de copiar link (padrão já usado em `lib/social.ts`), sem prometer OGP por usuário antes do gate.

## Visibilidade e RLS

- Feed público mostra somente: `jornadas.privado = false` **E** perfil público **E** `comentario_publico = true` **E** sem bloqueio bidirecional, conforme `docs/dados.md`.
- Crie policies específicas para `anon` (e `authenticated` conforme o caso), com funções privadas `security definer`/`set search_path = ''` reaproveitadas com cuidado. `SELECT` mínimo nas colunas/visões necessárias; nunca liberar tabelas privadas inteiras.
- Nenhum dado privado acessível por `anon`: `itens.capa` privada, registros privados, e-mails, bloqueios, dados de terceiros. Prefira view `security_invoker` ou RPC estreita a views `security definer` amplas.
- Nunca usar `service_role` no app nem `user_metadata` para autorização.
- Testes de RLS (`npm run test:rls`, anon key + sessões reais no dev): anon só lê perfis/resenhas públicos; perfil privado, `comentario_publico = false`, jornada privada e bloqueio não aparecem; usuário autenticado respeita as mesmas regras.

## Paginação, performance e free tier

- Use **paginação keyset** (ex.: cursor por data/id) com índice adequado, nunca `offset` grande. Limite o tamanho da página e os dados de capa assinados em lote.
- Feed público deve ser cacheável quando possível; evite fetch de biblioteca inteira, N+1 e egress desnecessário. Meça impacto no orçamento (`trilou-free-tier`).

## "+ Quero consumir"

- Copia **apenas metadados textuais + `fonte_externa`, `external_id` e `capa_externa_url`** da obra visível; **nunca** copia `itens.capa` privada de outro usuário.
- Deduplica: evitar duplicar obra já existente do mesmo usuário (por `external_id`/origem ou correspondência definida na tarefa); operação idempotente e validada com Zod (limites de tamanho/URL HTTPS).
- Inserção apenas na própria biblioteca via RLS; sem upload de capa; capa própria continua opcional e privada.
- Cobrir com testes: cópia sem capa privada, duplicidade, campos opcionais e fallback quando a obra de origem não tem `capa_externa_url`.

## Compartilhamento

- Link canônico público (ex.: `/u/[username]` ou rota de resenha definida na tarefa); tags OGP/Twitter no HTML inicial quando a arquitetura escolhida permitir.
- Use `Share` nativo com fallback de copiar link na web, mensagem de sucesso tratada por `trilou-microcopy-ptbr`; imagens OG públicas nunca apontam para bucket privado.

## Critérios de aceite

- Decisão de arquitetura OGP registrada antes do código; nenhum dado privado legível por `anon` (testes `npm run test:rls`).
- Paginação keyset com índice; orçamento de free tier anexado; sem Realtime/polling desnecessário.
- "+ Quero consumir" testado contra duplicidade e vazamento de capa privada.
- Compartilhamento com fallback funcionando; tags no HTML inicial quando aplicável; validação apenas web (`npx tsc --noEmit`, `npm run lint`, `npm test`).
