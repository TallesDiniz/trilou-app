# Auditoria visual e UX do Trilou — relatório

**Data:** 01/01/2027  
**Escopo:** inspeção somente leitura de Design de Produto/UI/UX no ambiente **web**, branch `feat/onda-3-4b-rewind-spotify-toast-polimento` (HEAD `e737830`). Nenhum arquivo, banco, dependência ou branch foi alterado durante a auditoria.

---

## 1. Veredito honesto

**Nota geral: 7,0/10 — Rewind 9,0 × resto do app 5,8.**

A percepção de que o Rewind está muito mais bonito **procede**. O Trilou tem boa base técnica e de acessibilidade (tokens, contraste, tipografia, alvos ≥44 px, foco visível, estados de loading), mas fora do Rewind **falta direção de arte**. Quase tudo é resolvido com o mesmo padrão: `card branco + borda + ícone Lucide + texto secundário`. Isso é correto, porém asséptico e genérico — é daí que vem a “cara de IA”, mais do que das cores.

---

## 2. Notas por dimensão (0–10)

| Dimensão | Nota | Justificativa |
|---|---:|---|
| Cor e contraste | 8,0 | Tokens e contrastes passam AA/AAA; perde por hex hardcoded e acentos sem regra. |
| Tipografia e escala | 8,0 | Sora + Inter e escala 12–32 px consistentes; excesso de textos secundários pequenos em blocos densos. |
| Layout mobile | 7,0 | Sem overflow em 360/390 e alvos ≥44 px; perfil empilhado, filtros vazios e rótulo truncado. |
| Layout desktop | 6,0 | Muito espaço morto e larguras inconsistentes entre telas. |
| Componentes e consistência | 6,0 | O mesmo card com borda resolve tudo; acentos navy/âmbar/vinho sem semântica fixa. |
| Estados vazios e onboarding | 5,5 | Perfil vazio com 4 blocos/CTAs; empty states genéricos. |
| Feedback, erro e loading | 7,0 | Toasts com live region, skeletons e `aria-busy`; loading textual longo e ruído de dev. |
| Acessibilidade | 8,0 | Roles/labels, foco, anti-zoom, reduced motion; faltam alguns detalhes e validação de modais. |
| Identidade e expressividade | 5,5 | Rewind e BadgeArtwork têm identidade forte; o resto é correto e sem personalidade. |
| Rewind (específico) | 9,0 | Direção de arte própria, stories full-screen, teclado, pausa e cartão 1080×1920. |
| **Rewind × resto** | **9,0 × 5,8** | A diferença é de direção de arte, não de tokens. |

---

## 3. Onde dói: os principais pontos de “feio / cara de IA”

1. **A mesma caixa branca com borda para tudo.** Configurações, Conexões, Perfil, Início, perfil de amigo, banners: todos usam `rounded-card border border-border bg-surface p-4`. As capas 2:3 e a tipografia não carregam o peso visual — os cards competem com o conteúdo.
2. **Três acentos sem regra clara.** Navy, âmbar e vinho disputam o papel de seleção/ação:
   - seleção de segmentado é navy em Início/Resumo/Configurações, mas **vinho** em Conexões e `app/u/[username].tsx`;
   - CTA primário é âmbar em Início/Biblioteca/Adicionar, **vinho** em “Seguir/Copiar link/Aceitar” e navy em “Buscar”;
   - sem uma semântica documentada, o app parece montado por partes.
3. **Desktop subaproveitado.** Em Início, o conteúdo ocupa ~765 CSS px num viewport de 1800 px, deixando ~600 px vazios à direita. Configurações/Conexões usam `max-w-2xl`; Perfil e Resumo ficam em coluna estreita. Parece app mobile esticado.
4. **Perfil vazio com blocos demais.** Conta nova vê `QuickOnboardingCard` (“Primeiros passos”), `AnnualGoalCard`, `BadgeShowcase` e “Minha estante” vazia — quatro cards e vários CTAs, sem foco principal. Além disso, o **e-mail aparece no perfil próprio**, quando deveria ficar só em Configurações. As estatísticas “Obras/Concluídos” parecem iguais às clicáveis “Seguidores/Seguindo”, mas só estas são clicáveis.
5. **Rewind invisível para conta nova.** Em `/resumo` vazio aparecem “Nenhum resumo neste período”, “Adicionar item” e “Ver outro período”, mas nenhuma menção ao Rewind. O recurso mais bonito do app só é descoberto por quem já tem obra concluída no período.
6. **Biblioteca vazia mantém controles.** Com 0 itens ainda mostra busca, chips de tipo (com “Jogos” cortado na borda) e filtros `Status`/`Período`, competindo com o estado vazio.
7. **Conexões trunca o rótulo.** No mobile, “Solicitações” vira “Solicit.”, enquanto “Seguidores” e “Seguindo” aparecem completos com contadores.
8. **Empty states genéricos.** Quadrado/retângulo de 56 px com borda e ícone Lucide (o da Biblioteca lembra código de barras). Nada da linguagem do Rewind/BadgeArtwork é aproveitado.
9. **Loading e microcopy.** “Verificando contas bloqueadas…” é uma linha de texto longa em vez de skeleton; `app/u/[username].tsx:849` tem “Este é o seu perfil · Abrir meu perfil” redundante; “Adicionar capa” em bege/neutro parece desabilitado.
10. **Aviso em inglês de desenvolvimento.** Apareceu `Can't perform a React state update…` em Configurações e Conexões. **Não é bug dos effects do Trilou**: o stack mostrou que vem do interop do NativeWind (`react-native-css-interop/.../useColorScheme.js:8`) durante carregamento assíncrono/HMR no dev. Deve ser confirmado que não aparece em build de produção; se persistir em dev, vale suprimir LogBox em `__DEV__` ou atualizar/patchar o interop. Também houve `EMFILE` do Metro no Windows após muitas requisições — ruído do ambiente de inspeção.
11. **Dívida visual:** muitos hex hardcoded em `RewindSlideArtwork.tsx`, `BadgeArtwork.tsx`, `RewindModal.tsx`, `lib/rewind-card-image.ts`, `lib/avatar-presets.ts` e `ToastViewport.tsx`. O cartão compartilhável do Rewind só funciona no **web** (`lib/rewind-card-image.ts:135-137`).

---

## 4. Por que o Rewind parece melhor

| Critério | Rewind | Resto do app |
|---|---|---|
| Fundo/atmosfera | Gradiente navy → vinho, brilho radial âmbar e arcos geométricos | Fundo bege chapado + cards brancos com borda |
| Composição | Número gigante, manchete, respiro, foco central | Cards todos com o mesmo peso, títulos de 16 px |
| Movimento | Auto-avanço estilo Stories, barra de progresso, pausa, reduced motion | Fades discretos, pouca coreografia |
| Experiência | Full-screen imersiva, navegação por teclado | Abas e scroll convencional |
| Arte | SVG por slide + cartão compartilhável 1080×1920 | Ícone genérico dentro de quadrado |

A base de marca é a mesma. O Rewind vence porque **decide uma direção de arte e a executa até o fim**. O correto é o padrão do Rewind contaminar o restante — não o contrário.

---

## 5. Referências das plataformas

**Acessadas ao vivo:** Letterboxd e Skoob (landing pública), LinkedIn (feed logado). Spotify e Instagram pararam em login wall; Reddit bloqueou leitura de DOM. O restante vem de conhecimento documentado e está sinalizado como tal.

| Fonte | O que absorver | O que evitar |
|---|---|---|
| **Instagram** | Cabeçalho de perfil com avatar, stats clicáveis, bio e grade de 3 colunas | Empilhar onboarding/meta/conquistas/estante como cards extras no perfil |
| **Spotify** | Momentos de recompensa full-screen, tipografia display gigante, progressão e cartão compartilhável (o modelo do Wrapped) | Levar o exagero visual para todas as telas |
| **Letterboxd** | Pôsteres 2:3 protagonistas, estrelas, diário cronológico, favoritos | Excesso de chrome ao redor das capas |
| **Skoob** | Estante como metáfora central, capas, status e progresso | Estante virar apenas mais um card genérico |
| **Reddit** | Feed denso e conteúdo em primeiro lugar | Copiar a estética crua; usar densidade com hierarquia |
| **LinkedIn** | Coluna de leitura focada | O vazio lateral gigante no desktop — referência do que **não** fazer |

---

## 6. Prioridades

### P0 — agora (quebra confiança ou atrapalha o primeiro uso)

| Problema | Mudança concreta | Esforço |
|---|---|---|
| Aviso React/NativeWind em Configurações/Conexões | Tratar como artefato de dev/HMR do `react-native-css-interop`. Validar em build de produção que a pill não aparece; se persistir em dev, atualizar/patchar o interop ou suprimir LogBox só em `__DEV__`. | P |
| Perfil vazio sobrecarregado + e-mail exposto | Fundir onboarding, meta, conquistas e estante vazia num único bloco “Comece aqui” com 1 CTA; mover e-mail para Configurações; alinhar affordance das stats clicáveis. | M |
| Rewind invisível para conta nova | Em `/resumo` vazio, incluir “Seu Rewind aparece quando você concluir uma obra no período” ou CTA “Como funciona o Rewind”, sem dados falsos. | P |

### P1 — próximo (consistência sistêmica e UX)

1. **Desktop com largura única:** adotar uma grade padrão (`DESKTOP_MAX_WIDTH_CLASS.grid` ou equivalente) em Início/Biblioteca/Perfil/Resumo, com 2/3/4 colunas de capas; na web, sidebar real ou layout de 3 colunas. Meta: sem faixa vazia > 120 px em 1152/1440 CSS.
2. **Hierarquia de superfícies:** borda só em containers de seção; listas com divisores/`gap`; capas e tipografia carregando o peso visual.
3. **Semântica dos acentos:** documentar e aplicar — navy = estrutura/seleção no claro; âmbar = ação primária/seleção no escuro; vinho = ações sociais/convite/status abandonado. Trocar a seleção vinho em Conexões por navy/âmbar **ou** adotar vinho como acento social em todo o app.
4. **Biblioteca vazia:** ocultar busca/chips/filtros quando `total === 0`; mostrar só empty state + CTA.
5. **Conexões:** trocar “Solicit.” por “Pedidos” ou padronizar rótulos curtos e revisar largura/contadores.
6. **Empty states com identidade:** ilustração/emblema SVG compartilhado na linguagem do Rewind/BadgeArtwork; trocar o ícone da Biblioteca.
7. **Loading e microcopy:** skeleton curto em vez de “Verificando contas bloqueadas…” em Configurações; remover “Este é o seu perfil · Abrir meu perfil”; revisar botões com verbo claro.

### P2 — depois (polimento e dívida)

- Exportar tokens para `ToastViewport` e para as paletas de Rewind/Badge/avatar; gradientes como constantes nomeadas.
- Fallback nativo para o cartão compartilhável do Rewind (hoje só web) ou documentar a limitação.
- Rodar a matriz visual completa de dark mode e modais (Editar perfil, BadgeDetail, DeleteAccount, filtros).

---

## 7. Quick wins (até 10)

1. Confirmar em produção que o aviso do NativeWind não aparece.
2. Ocultar filtros/busca da Biblioteca quando vazia.
3. Fundir os 4 blocos vazios do Perfil em um só e remover o e-mail do perfil.
4. Padronizar seleção: navy no claro / âmbar no escuro; remover vinho de seleção em Conexões.
5. Trocar o ícone do empty state da Biblioteca por capa/estante/arte própria.
6. Trocar “Solicit.” por “Pedidos”.
7. Adicionar mensagem sobre o Rewind no Resumo vazio.
8. Alinhar largura desktop de Perfil/Resumo/Biblioteca e reduzir o vazio à direita do Início.
9. Migrar os hex do `ToastViewport` para tokens.
10. Trocar o loading textual de bloqueados por skeleton.

---

## 8. O que preservar

- Tokens base: navy `#14213D`, âmbar `#F2B53A`, vinho `#8E2C48`, off-white `#F7F5F0`, superfícies dark `#0C1324/#152038/#1E2C4A`.
- Tipografia Sora + Inter e escala 12–32 px.
- Raios capa 8 / card 12 / pill.
- Acessibilidade: alvos ≥44 px, `:focus-visible` 2 px, anti-zoom iOS, `aria-selected`, roles/labels, reduced motion.
- Sem overflow horizontal em 360/390, skeletons shimmer, toasts com live region.
- `RewindModal`, `RewindSlideArtwork`, cartão 1080×1920 e o sistema de movimento do Rewind.
- `BadgeArtwork` e conquistas evolutivas.
- Tab bar mobile com “+” central e Sidebar desktop de 244 px.
- `CoverImage` 2:3 e a grade de jornadas.

---

## 9. Limitações da inspeção

- O **Rewind não foi aberto ao vivo**: a conta de teste tem 0 obras concluídas e a auditoria era somente leitura; a avaliação do Rewind foi por código (`RewindModal.tsx`, `RewindSlideArtwork.tsx`, `lib/rewind.ts`, `lib/rewind-card-image.ts`).
- Fluxos com dados (edição de perfil, filtros abertos, busca no catálogo, modais, compartilhamento, upload) não foram exercitados.
- Dark mode não foi conferido visualmente em Configurações, Conexões, Adicionar, Biblioteca e Resumo.
- Referências externas com login/anti-bot foram marcadas; não houve teste nativo Android/iOS.

---

## 10. Validação

O subagente não alterou nenhum arquivo. Comandos executados por ele:

- `npx tsc --noEmit` → sem erros
- `npm run lint` → sem erros
- `npm test -- --runInBand` → **36 suítes, 194 testes passando** (54,7 s)
- Working tree limpo; servidor Expo encerrado.

---

## Próximo passo sugerido

Transformar **P0 + quick wins** em uma tarefa única e aprovada, começando pelo Perfil vazio, Biblioteca vazia, Resumo vazio/Rewind e semântica de acentos.
