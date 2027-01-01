---
name: trilou-free-tier
description: Orçamento e limites do Supabase Free e da Vercel Hobby no Trilou (100% gratuito e não comercial). Use antes de propor tabela, índice, upload, Edge Function, Realtime, cache, egress ou nova dependência.
---

# Free tier e custo no Trilou

O Trilou é **100% gratuito e não comercial**. Toda tarefa das ondas 3.3 a 5.2 deve declarar o impacto no Supabase Free e na Vercel Hobby antes do código e revisar o orçamento depois. Os números abaixo são a fotografia de **31/12/2026** registrada em `.agents/PROVENIENCIA.md`/pesquisa; revalide na documentação oficial antes de cada onda, pois limites e fair use podem mudar.

## Limites de referência (31/12/2026)

**Supabase Free**
- Banco: **500 MB**
- Storage: **1 GB**
- Egress: **5 GB** (mais 5 GB em cache)
- Auth: **50 mil MAU**
- Edge Functions: **500 mil invocações/mês**
- Realtime: **200 conexões concorrentes** e **2 milhões de mensagens/mês**
- Projetos ativos: **2**
- Projeto pausado após **1 semana de inatividade**

**Vercel Hobby**
- Uso **pessoal ou não comercial**
- **100 GB** de Fast Data Transfer
- **1 milhão** de invocações de função
- **4 CPU-hrs**
- Ao ultrapassar limites/fair use a conta pode ser pausada.

Não adote serviços pagos, planos/testes que exigem cartão, Observability Plus ou ferramentas como `vercel-optimize` que dependam de plano pago. Nada de dependências novas sem aprovação.

## Regras de orçamento por feature

- **Banco:** justifique cada tabela, coluna e índice; prefira dados derivados no cliente quando a regra permite (ex.: badges 3.3 sem tabela/trigger), listas paginadas (keyset) e queries filtradas por índice. Evite duplicar dados sem necessidade.
- **Storage:** sem upload livre de imagens em posts/comentários/dendúncias; mantenha limites existentes (`capas` 2 MB, `avatares` 300 KB) e sempre remova arquivos órfãos ao excluir item/conta.
- **Egress:** paginação obrigatória em feeds/listas; não baixe a biblioteca inteira; use `createSignedUrls` em lote apenas para as capas visíveis; evite polling agressivo; cacheie respostas públicas/estáticas quando possível. Nunca copie `itens.capa` privada de terceiros para o próprio acervo.
- **Edge Functions:** use apenas quando o cliente não puder fazer com segurança (ex.: `excluir-conta`, catálogo com chaves secretas); limite payload, timeout e chamadas por sessão; cacheie catálogo (`catalogo_cache` com TTL).
- **Realtime:** não é padrão. Comece com fetch ao focar/abrir a tela; só proponha canais Realtime se houver ganho real e orçamento aprovado.
- **Vercel:** cuidado com builds, previews, SSR/função OGP e transferência de imagens/HTML; qualquer decisão de SSR ou função de OGP precisa de orçamento explícito (ver `trilou-feed-publico-ogp`).
- **Retenção:** toda tabela nova declara prazo/critério de retenção e rotina de limpeza; nada cresce sem limite.

## Checklist de impacto (preencher na descrição da tarefa/PR)

- [ ] **DB:** novas tabelas/colunas/índices, linhas estimadas/mês, tamanho estimado e justificativa.
- [ ] **Storage:** novos arquivos, tamanho máximo, limpeza/rollback e impacto em `capas`/`avatares`.
- [ ] **Egress:** número de requests por tela, tamanho de payload, paginação e cache.
- [ ] **Edge Functions:** novas funções/chamadas/mês, segredos só no servidor e cache.
- [ ] **Realtime:** se houver, conexões/mensagens estimadas e alternativa sem Realtime.
- [ ] **Vercel:** impacto em build, tráfego, funções e limites do Hobby.
- [ ] **Retenção:** prazo e mecanismo de exclusão/anonimização definidos.
- [ ] **Custo:** continua 100% gratuito e não comercial; nenhuma dependência/serviço pago.

## Critérios de aceite

- A feature declara o impacto em DB, Storage, egress, Edge Functions, Realtime e Vercel antes do código.
- Novas tabelas/queries têm índices justificados, paginação quando aplicável e retenção definida.
- Nenhum upload livre, polling excessivo, Realtime desnecessário ou serviço pago.
- Revisão de índices e tamanho de payload registrada; alerta se o orçamento chegar perto dos limites.

## Skills relacionadas

`supabase`, `supabase-postgres-best-practices` e `performance-optimization` para revisão técnica; `trilou-lgpd-evolucao` para retenção/exclusão; `trilou-feed-publico-ogp` e `trilou-notificacoes` para decisões de cache, Realtime e OGP.
