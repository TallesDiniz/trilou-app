---
name: trilou-badges-rewind
description: Badges/conquistas evolutivas (Onda 3.3) e Rewind mensal/anual (Onda 3.4) do Trilou: funções puras determinísticas, agregações, precisão de datas, reduced motion e testes.
---

# Badges e Rewind no Trilou

Use nas tarefas 3.3 (Badges/Conquistas) e 3.4 (Rewind Mensal e Anual). Leia `docs/dados.md`, `docs/telas.md`, `docs/status.md`, `lib/summary.ts`, `lib/motion.ts` e `trilou-design`. Não crie tabela/trigger novo na 3.3 e não adicione dependências.

## Badges / Conquistas (Onda 3.3)

- **Cálculo determinístico e puro no cliente** em `lib/`, evitando tabela/trigger pesados no free tier. A mesma entrada deve produzir sempre a mesma saída.
- **Definição explícita de contagem:** documente na tarefa e nos testes se cada marco conta jornadas únicas ou ciclos distintos (`jornadas.numero_ciclo`), quais status entram (`concluido`, `desistido`, etc.) e como itens sem data/duração são tratados. Não conte o mesmo ciclo duas vezes.
- **Exemplos de catálogo (ajustar ao escopo aprovado da tarefa):** marcos evolutivos de páginas (ex.: 100 → 500 → 700 → 1.000) e metas anuais por tipo de mídia; nomes e selos visuais seguem `trilou-design`. Não adotar skill genérica de gamificação.
- **Vitrine no perfil:** estados vazio/carregando/erro, selos com nome e ícone (não só cor), rótulos de acessibilidade completos, sem competir com as capas 2:3.
- **Privacidade:** calcular apenas sobre dados visíveis pelo RLS do próprio perfil/visitante; nunca vazar itens privados de terceiros.
- **Testes Jest:** fronteiras exatas do próximo marco, virada de ano, itens sem data, ciclos repetidos, status desistido/pausado, lista vazia.

## Rewind Mensal e Anual (Onda 3.4)

- **Agregações puras** sobre `jornadas`/`registros`/`itens`, no estilo de `lib/summary.ts`; sem dependência nova e sem tabela/trigger.
- **Precisão de datas:** respeite `fim` + `fim_precisao` (`dia | mes | ano | desconhecida`). Itens com `fim_precisao = 'desconhecida'` ficam **fora** dos recortes mensal e anual. Não atribua item com precisão `ano` a janeiro no gráfico mensal (mesma regra de `lib/summary.ts`).
- **Fusos e virada de período:** use o mesmo tratamento de datas locais de `lib/summary.ts`; teste dezembro→janeiro, semana/mês/ano, 29/02 e limites de período.
- **Conteúdo dos cards:** total concluído, tipo mais consumido, melhor obra avaliada, tempo (incluindo soma opcional de `duracao_minutos` em filmes), páginas/episódios quando disponíveis e destaques de badges do período. Só exiba métricas que tenham dado real; sem inventar estimativas.
- **Movimento e acessibilidade:** use Reanimated v4 com `useAppReducedMotion` de `lib/motion.ts` e tokens `MOTION_DURATION`/`MOTION_SPRING`; com movimento reduzido, não anime/auto-avance e permita leitura estática. O conteúdo precisa ser compreensível sem animação; cards sequenciais devem ter navegação acessível (botões com rótulo, foco visível, teclado na web). Respeite `trilou-design`.
- **Estados:** carregando, vazio (sem itens no período), erro e sem dados suficientes; mensagens em pt-BR via `trilou-microcopy-ptbr`.
- **Validação:** apenas ambiente **web** (`npx expo export --platform web` + conferência no navegador); não há emulador Android. Rode `npx tsc --noEmit`, `npm run lint` e `npm test`. Se não houver mudança de banco/Storage/RLS, não rode `npm run test:rls`.

## Critérios de aceite

- Cálculos em funções puras cobertos por testes de fronteira (contagem, ciclos, datas, ano, `fim_precisao`).
- Badges 3.3 sem tabela/trigger pesado; Rewind não inclui datas desconhecidas.
- Reduced motion respeitado; conteúdo legível sem animação; sem dependência nova.
- Rótulos e mensagens em pt-BR e acessíveis; estados vazio/carregando/erro cobertos.
- Free tier preservado (sem queries pesadas/N+1; agregue no cliente a partir de dados já carregados quando possível).

## Skills relacionadas

`expo-animation`, `vercel-react-native-skills`, `react-native-best-practices`, `mobile-accessibility`, `trilou-design`, `trilou-microcopy-ptbr`, `trilou-free-tier`, `trilou-lgpd-evolucao` (se surgir novo dado/tabela).
