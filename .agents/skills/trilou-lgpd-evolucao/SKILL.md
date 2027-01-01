---
name: trilou-lgpd-evolucao
description: Evolução LGPD do Trilou a cada nova tabela ou campo: atualizar exportação JSON e exclusão de conta, minimização, finalidade, retenção, logs, DSAR, privacidade de denunciantes e revisão humana.
---

# Evolução LGPD no Trilou

Use **antes de qualquer migração que crie tabela, coluna ou bucket** e ao revisar privacidade de features. As skills importadas da coleção LGPD (`lgpd-audit`, `lgpd-data-mapping`, `lgpd-legal-basis`, `lgpd-dsar`, `lgpd-retention-erasure`, `lgpd-audit-logging`, `lgpd-ropa`, `lgpd-privacy-policy`, `lgpd-consent-schema`) são referência técnica; leis, prazos e bases legais exigem **revisão jurídica humana** registrada. Nada aqui é parecer jurídico.

## Regra de ouro: toda tabela nova entra no ciclo LGPD

Para cada nova tabela/coluna/bucket, atualize no mesmo PR (ou em tarefa imediatamente seguinte aprovada):

1. **Exportação JSON** (`lib/account.ts` e testes): incluir os dados do próprio usuário (nunca de terceiros), com os mesmos campos e limites já usados no exportador. Cobrir `posts`, `comentarios_sociais`, `notificacoes`, `denuncias` do próprio denunciante, perfis (bio/avatar), itens (`criador_texto`/`duracao_minutos`), etc., conforme a onda.
2. **Exclusão de conta** (Edge Function `excluir-conta` e testes/ordem de exclusão): remover ou anonimizar os dados do usuário em todas as tabelas novas, limpar arquivos no Storage (`capas`, `avatares`), preservar integridade referencial e não vazar dados de terceiros. Onde houver obrigação de retenção/moderação, documente o que é retido, por quê e por quanto tempo.
3. **Testes:** exportação contém os campos novos; após excluir a conta, os dados pessoais sumiram/foram anonimizados e nenhum arquivo órfão ficou.
4. **`docs/dados.md` e ROPA/rascunho LGPD:** registrar finalidade, categoria de dados, base legal, retenção e quem acessa.

## Minimização, finalidade e retenção

- Colete só o necessário para a finalidade declarada. Não crie tabela de perfil comportamental, telemetria ou upload livre sem tarefa e finalidade aprovadas.
- Toda tabela nova declara **tempo de retenção** e mecanismo de limpeza (exclusão em cascata, job/edge, TTL, anonimização). Sem retenção indefinida por padrão.
- **Denúncias:** identidade do denunciante é dado sensível de acesso restrito; não aparece em telas, logs, exportação de terceiros nem consultas públicas. `SELECT` restrito no banco.
- **Notificações:** só o destinatário acessa; exportação inclui as próprias; exclusão de conta limpa.
- **Feed público/OGP:** só conteúdo explicitamente público; nunca expor `itens.capa` privada, e-mail ou bloqueios; revisar policies de `anon` linha a linha.
- **Logs:** não registrar senha, token, `service_role`, payload completo com dados pessoais ou identidade de denunciante. Logs de auditoria, se criados, têm acesso restrito, retenção definida e proteção contra mutação (ver `lgpd-audit-logging`).
- **Consentimento/legal basis:** registro de aceite de termos/privacidade com versão e data; não usar `user_metadata` para autorização.

## DSAR (direitos do titular)

- Exportação JSON é o canal principal para acesso/portabilidade; confirme que ela cobre todas as tabelas novas e não inclui dados de terceiros.
- Exclusão de conta é o canal para eliminação; documente exceções de retenção obrigatória.
- Fluxos de atendimento manual (e-mail do encarregado/DPO, prazos) devem seguir `lgpd-dsar` e `lgpd-privacy-policy` com revisão humana; não invente prazos ou canais no app sem aprovação.

## Aceite e revisão

- [ ] Toda tabela/coluna/bucket novo está na exportação JSON e no fluxo de exclusão de conta (com testes).
- [ ] Finalidade, minimização, retenção e acesso mínimo documentados em `docs/dados.md`/artefato LGPD.
- [ ] Denunciante, logs e `anon` não vazam dados pessoais; nenhuma `service_role` no app.
- [ ] `npm run test:rls` cobre leitura/escrita/anon quando houver banco; `npx tsc --noEmit`, `npm run lint`, `npm test`.
- [ ] Revisão humana (jurídica/encarregado) registrada para política, bases legais e mudanças sensíveis. Em caso de vazamento, pare a tarefa e acione resposta a incidentes com o usuário.

## Skills relacionadas

`lgpd-audit` (+ `lgpd-data-mapping`, `lgpd-legal-basis`, `lgpd-dsar`, `lgpd-retention-erasure`, `lgpd-audit-logging`, `lgpd-ropa`, `lgpd-privacy-policy`, `lgpd-consent-schema`), `security-and-hardening`, `supabase-rls`, `trilou-notificacoes`, `trilou-feed-publico-ogp`, `trilou-comunidade-moderacao`, `trilou-free-tier`.
