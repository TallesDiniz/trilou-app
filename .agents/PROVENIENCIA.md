# Proveniência das skills do Trilou

Registro de origem, commit, data, licença e decisão de cada skill em `.agents/skills/`.
Siga `AGENTS.md` e a skill `trilou-curadoria-skills` para importar, atualizar ou revisar qualquer skill externa.

- **Data da importação:** 31/12/2026
- **Escopo:** somente arquivos Markdown (`SKILL.md` e referências `.md`). Nenhum script, hook, plugin, MCP, binário, imagem, dependência ou atualização automática foi importado.
- **Regra:** toda skill externa recebeu uma "Nota de adaptação ao Trilou" no fim do `SKILL.md`, com origem, commit, licença e regras do projeto. O frontmatter foi normalizado para apenas `name` e `description`.
- **Licenças:** cópias dos textos de licença dos repositórios com arquivo `LICENSE` estão em `.agents/licenses/`. O repositório `vercel-labs/agent-skills` não tem `LICENSE` na raiz; a licença MIT está declarada no `README.md` (seção "License") e no frontmatter do `SKILL.md` de `react-native-skills`.
- **Ferramenta opcional de governança:** `NVIDIA/SkillSpector` **não foi instalado** nem adicionado ao projeto/CI. Se for usado por revisão humana, rode isolado, preferencialmente com `--no-llm`, e sem credenciais do projeto.

## Skills externas importadas (40)

### Supabase — `supabase/agent-skills`
Commit `c9be0e931b7930f7d02126d04774d904c381e7d7` · MIT · `.agents/licenses/supabase-agent-skills.LICENSE.txt`

| Skill | Caminho upstream | Decisão | Adaptações no Trilou |
|---|---|---|---|
| `supabase` | `skills/supabase` | ADAPTAR | Removidas instruções de MCP (configuração, troubleshooting e fallback); alterações de schema apontam para `supabase/migrations`; removidos `references/skill-feedback.md` e `assets/` (não importados); footer de adaptação. |
| `supabase-postgres-best-practices` | `skills/supabase-postgres-best-practices` | ADOTAR | Somente Markdown; footer de adaptação. |

### Expo — `expo/skills`
Commit `759923e0f388dbdab41d014a47fbf87a74bf6621` · MIT · `.agents/licenses/expo-skills.LICENSE.txt`

| Skill | Caminho upstream | Decisão | Adaptações no Trilou |
|---|---|---|---|
| `expo-router` | `plugins/expo/skills/expo-router` | ADOTAR | Somente Markdown; footer de adaptação. |
| `expo-data-fetching` | `plugins/expo/skills/expo-data-fetching` | ADOTAR | Somente Markdown; footer de adaptação. |
| `expo-animation` | `plugins/expo/skills/expo-animation` | ADAPTAR | Instruções `npx expo install` condicionadas a dependência aprovada; `RECIPES.md` com nota de aprovação e validação somente web. |
| `expo-design-system` | `plugins/expo/skills/expo-design-system` | ADOTAR | Somente Markdown; footer de adaptação. |

### Vercel Labs — `vercel-labs/agent-skills`
Commit `18e8440f8e9eebe072fe1617bf19af957e942a97` · MIT declarado no `README.md` e no frontmatter das skills (sem arquivo `LICENSE` na raiz)

| Skill | Caminho upstream | Decisão | Adaptações no Trilou |
|---|---|---|---|
| `vercel-react-native-skills` | `skills/react-native-skills` (renomeada) | ADAPTAR | Regra de fontes/plugin de config e `REFERENCE.md` com nota de foco web e proibição de `expo prebuild`/build nativo sem aprovação; footer de adaptação. |
| `web-design-guidelines` | `skills/web-design-guidelines` | ADAPTAR | Instruções de auto-atualização por rede (`gh`/`curl`/download) removidas e redirecionadas para `trilou-curadoria-skills`; footer de adaptação. |

### Addy Osmani — `addyosmani/agent-skills`
Commit `abeb209c43eb9fff62ab078d48c16d8d11d6257c` · MIT · `.agents/licenses/addyosmani-agent-skills.LICENSE.txt`

| Skill | Caminho upstream | Decisão | Adaptações no Trilou |
|---|---|---|---|
| `accessibility-engineering` | `skills/accessibility-engineering` | ADAPTAR | Comandos `npx @axe-core/cli`/`pa11y` e script `audit-a11y.sh` substituídos por validação manual no ambiente web; checklist de ferramentas adaptado; footer. |
| `frontend-ui-engineering` | `skills/frontend-ui-engineering` | ADAPTAR | Checklist compartilhado de acessibilidade adaptado (sem ferramentas externas/instalação); footer. |
| `performance-optimization` | `skills/performance-optimization` | ADAPTAR | Menção a Chrome DevTools MCP removida; comandos `bundlesize`/`lhci` substituídos por medição manual no navegador; checklist de performance adaptado; footer. |
| `security-and-hardening` | `skills/security-and-hardening` | ADOTAR | Somente Markdown; footer de adaptação. |
| `code-review-and-quality` | `skills/code-review-and-quality` | ADAPTAR | Checklist de performance adaptado; orientação de `gh auth status` relativizada a fluxos autenticados aprovados; footer. |
| `planning-and-task-breakdown` | `skills/planning-and-task-breakdown` | ADOTAR | Somente Markdown; footer de adaptação. |

### Callstack — `callstackincubator/agent-skills`
Commit `59e9d17446a248b21d86f078fcd0bd2d36db1ca4` · MIT · `.agents/licenses/callstack-agent-skills.LICENSE.txt`

| Skill | Caminho upstream | Decisão | Adaptações no Trilou |
|---|---|---|---|
| `react-native-best-practices` | `skills/react-native-best-practices` | ADAPTAR | Removido `POWER.md`; links de imagens não importadas substituídos por texto; link quebrado de upgrade corrigido; nota no `SKILL.md` e nas referências proibindo instalação/prebuild/build nativo e limitando a validação ao web. |
| `react-native-testing` | `plugins/vendored/.agents/skills/react-native-testing` | ADOTAR | Somente Markdown; footer de adaptação. |

### Community-Access — `Community-Access/accessibility-agents`
Commit `a538edc9edfb98cdd8bae96d6b79542874b478f7` · MIT · `.agents/licenses/community-access.LICENSE.txt`

Todas receberam footer de adaptação; referências ao schema upstream não importado `skills/a11y-core/schemas/findings.schema.json` foram substituídas por descrição textual do contrato de achados; `scripts/`, `schemas/` e assets não foram importados.

| Skill | Caminho upstream | Decisão | Adaptações no Trilou |
|---|---|---|---|
| `mobile-accessibility` | `skills/mobile-accessibility` | ADAPTAR | Handoffs para especialistas não importados (`accessibility-lead`, `design-system-auditor`, `testing-coach`) redirecionados para skills locais/importadas; referência de schema ajustada. |
| `a11y-core` | `skills/a11y-core` | ADAPTAR | Nota de adaptação; roteadores/especialistas upstream marcados como conceituais; workflow de scripts/histórico e schema removidos; referência de schema ajustada. |
| `wcag-guide` | `skills/wcag-guide` | ADAPTAR | Handoff para `testing-coach` (não importada) substituído por skills de teste do Trilou. |
| `forms-specialist` | `skills/forms-specialist` | ADAPTAR | Referências ao schema upstream ajustadas (SKILL e checklist). |
| `modal-specialist` | `skills/modal-specialist` | ADAPTAR | Referências ao schema upstream ajustadas (SKILL e referência de saída estruturada). |
| `live-region-controller` | `skills/live-region-controller` | ADAPTAR | Referências ao schema upstream ajustadas. |
| `keyboard-navigator` | `skills/keyboard-navigator` | ADAPTAR | Referências ao schema upstream ajustadas (SKILL e referência de saída estruturada). |
| `contrast-master` | `skills/contrast-master` | ADAPTAR | Referências ao schema upstream ajustadas (SKILL e checklist). |

### Owl-Listener — `Owl-Listener/designer-skills`
Commit `42241ae6e1f74a536a731923b4ea3ec24a3a6a43` · MIT · `.agents/licenses/owl-designer-skills.LICENSE.txt`

| Skill | Caminho upstream | Decisão | Adaptações no Trilou |
|---|---|---|---|
| `feedback-patterns` | `interaction-design/skills/feedback-patterns` | ADOTAR | Somente Markdown; footer de adaptação. |
| `loading-states` | `interaction-design/skills/loading-states` | ADOTAR | Somente Markdown; footer de adaptação. |
| `error-handling-ux` | `interaction-design/skills/error-handling-ux` | ADOTAR | Somente Markdown; footer de adaptação. |
| `onboarding-design` | `interaction-design/skills/onboarding-design` | ADOTAR | Somente Markdown; footer de adaptação. |
| `conversational-ux` | `interaction-design/skills/conversational-ux` | ADOTAR | Somente Markdown; footer de adaptação. |

### Microcopy — `rileycx/better-microcopy` e `content-designer/ux-writing-skill`
`better-microcopy`: commit `f9b2acd00367720aee73ebc77cc2619f1fd75f0e` · 0BSD (Copyright (C) 2026 Riley Hennigh) · `.agents/licenses/better-microcopy.LICENSE.txt`
`ux-writing-skill`: commit `5b7e3a6f00683cdce984ec346204ff511e637630` · MIT · `.agents/licenses/ux-writing-skill.LICENSE.txt`

| Skill | Caminho upstream | Decisão | Adaptações no Trilou |
|---|---|---|---|
| `better-microcopy` | `skills/better-microcopy` | ADAPTAR | Somente Markdown; footer de adaptação; exemplos em inglês permanecem como referência (a skill interna `trilou-microcopy-ptbr` define o pt-BR). |
| `ux-writing` | `.` (raiz do repositório) | ADAPTAR | Removida `docs/` com instruções de MCP/Figma e link quebrado; footer de adaptação. |

### LGPD — `goul4rt/lgpd-skills`
Commit `b29fb76059b279336c6114acfd9c6ac16a741672` · MIT · `.agents/licenses/lgpd-skills.LICENSE.txt`

Todas receberam footer e nota de adaptação indicando que apenas 9 das 18 subskills foram importadas, que exemplos Prisma/Next.js/MySQL/Better Auth são conceituais e que o Trilou usa Expo + Supabase (PostgreSQL/RLS) com revisão humana; artefatos em `.lgpd/` são rascunhos técnicos. Assets executáveis/Prisma/SQL/TS/Python não foram importados.

| Skill | Caminho upstream | Decisão | Adaptações no Trilou |
|---|---|---|---|
| `lgpd-audit` | `skills/lgpd-audit` | ADAPTAR | Removidas menções a subskills ausentes como se fossem executáveis; nota de adaptação com as 9 skills disponíveis; `references/skill-routing.md` recebeu aviso sobre skills não importadas. |
| `lgpd-data-mapping` | `skills/lgpd-data-mapping` | ADAPTAR | Link para script `assets/extract-prisma-annotations.sh` substituído por orientação manual e uso de `supabase/migrations`. |
| `lgpd-dsar` | `skills/lgpd-dsar` | ADAPTAR | Links para `assets/dsar-sla.ts` e `assets/dsar_sla.py` substituídos por orientação de implementação/testes; `assets/endpoints.md` marcado como referência conceitual (Next.js/Better Auth/Prisma). |
| `lgpd-retention-erasure` | `skills/lgpd-retention-erasure` | ADAPTAR | Link ao schema Prisma ausente substituído por orientação de modelagem em migrações SQL + testes RLS. |
| `lgpd-audit-logging` | `skills/lgpd-audit-logging` | ADAPTAR | Lista de assets Prisma/SQL/TS ausentes substituída por descrição conceitual; seção de proteção adaptada para migração PostgreSQL/Supabase. |
| `lgpd-ropa` | `skills/lgpd-ropa` | ADAPTAR | Nota de adaptação; apenas Markdown. |
| `lgpd-privacy-policy` | `skills/lgpd-privacy-policy` | ADAPTAR | Nota de adaptação; apenas Markdown; checkpoint de revisão jurídica. |
| `lgpd-consent-schema` | `skills/lgpd-consent-schema` | ADAPTAR | Assets Prisma/SQL/MySQL/TS ausentes substituídos por especificação conceitual voltada a migração PostgreSQL/Supabase; helpers marcados como conceituais. |
| `lgpd-legal-basis` | `skills/lgpd-legal-basis` | ADAPTAR | Nota de adaptação; apenas Markdown. |

## Skills internas do Trilou (autoria própria, 31/12/2026)

Sem licença de terceiros; escritas em pt-BR, curtas e orientadas a critérios de aceite.

| Skill | Onda / uso | Origem | Decisão |
|---|---|---|---|
| `trilou-curadoria-skills` | Antes de qualquer importação/revisão externa | Autoria Trilou (baseada no relatório de pesquisa) | Interna |
| `trilou-free-tier` | Transversal, antes de 4.1/4.2 | Autoria Trilou; limites oficiais Supabase/Vercel de 31/12/2026 | Interna |
| `trilou-microcopy-ptbr` | Transversal, a partir de 3.3 | Autoria Trilou; complementa `better-microcopy` e `ux-writing` | Interna |
| `trilou-badges-rewind` | 3.3 e 3.4 | Autoria Trilou; baseada em `docs/dados.md`/`docs/telas.md` | Interna |
| `trilou-notificacoes` | 4.1 | Autoria Trilou; baseada em `docs/dados.md`/`docs/telas.md` | Interna |
| `trilou-feed-publico-ogp` | 4.2 | Autoria Trilou; baseada em `docs/dados.md`/`docs/telas.md` e na pesquisa de OGP | Interna |
| `trilou-comunidade-moderacao` | 5.1 e 5.2 | Autoria Trilou; baseada em `docs/dados.md`/`docs/telas.md` | Interna |
| `trilou-lgpd-evolucao` | Transversal, antes de novas tabelas | Autoria Trilou; complementa a coleção LGPD importada | Interna |

Skills locais pré-existentes (não alteradas nesta tarefa): `entrega`, `expo-tela`, `supabase-rls`, `trilou-design`.

## Fontes avaliadas e não importadas (31/12/2026)

| Fonte | Decisão | Motivo |
|---|---|---|
| `obra/superpowers` | REFERÊNCIA | Plugin/hooks/scripts e fluxo multiagente conflitam com uma tarefa por vez e aprovação humana. |
| `mattpocock/skills` | REFERÊNCIA | Genéricas e amplas; não necessárias para as ondas atuais. |
| `anthropics/skills` | REFERÊNCIA | Escopo/licença por skill e sobreposição; não é prioridade agora. |
| `emilkowalski/skills` | REFERÊNCIA | Foco em microinterações web; coberto por `expo-animation` no escopo atual. |
| `jdevalk/skills` (`static-seo`) | REFERÊNCIA | SEO estático não resolve OGP por perfil/resenha no export estático. |
| `cloudflare/security-audit-skill` | REFERÊNCIA | Orquestração autônoma/sandbox pesada para o fluxo do projeto. |
| `seo-skills/seo-audit-skill` | DESCARTAR / REFERÊNCIA | Depende de CLI externo e rede; overkill. |
| `GetStream/agent-skills` (`stream-moderation`) | DESCARTAR | Específico da plataforma Stream; não se aplica ao Supabase do Trilou. |
| `microsoft/postgres-skills` | DESCARTAR / REFERÊNCIA | Sobreposto por `supabase-postgres-best-practices`. |
| `google/skills` | DESCARTAR | Serviços Google Cloud/Ads; baixa aderência. |
| `yoanbernabeu/supabase-pentest-skills` | REFERÊNCIA | Licença ambígua na API e execução ativa contra ambiente. |
| `frankxai/awesome-gamification-agent-skills` | DESCARTAR | Evidência insuficiente; badges do Trilou são cálculo puro no cliente. |
| `NexFabric/pwa-review-skill` | REFERÊNCIA | Script Python/rede e offline fora do escopo; checklist pode ser consultado manualmente. |
| `vercel-optimize` | DESCARTAR por ora | Exige Vercel CLI autenticado e Observability Plus (pago). |
| `NVIDIA/SkillSpector` | Governança opcional | Ferramenta de análise, não skill do app; não instalada. |

## Manutenção

- Revisar skills externas trimestralmente ou quando Expo/React Native/Supabase mudarem de versão principal, sempre por commit novo registrado aqui.
- Revalidar os limites de free tier (Supabase/Vercel) antes de cada onda.
- Não habilitar atualização automática; toda atualização passa pelo fluxo de `trilou-curadoria-skills`.
