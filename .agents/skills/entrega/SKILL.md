---
name: entrega
description: Checklist final de tarefa. Use antes de declarar qualquer tarefa como concluída.
---
1. Rode `npx tsc --noEmit`, `npm run lint` (ESLint) e `npm test` (Jest).
2. Se a tarefa alterou banco, Storage ou privacidade, rode `npm run test:rls` contra o Supabase de desenvolvimento (usando `anon key` e sessões reais, nunca role `postgres`).
3. Confira todos os critérios de aceite da tarefa em `docs/telas.md` e valide a interface no ambiente **web** (não há emulador Android nesta máquina).
4. Informe no resumo final: o que mudou, os comandos executados com o resultado real, como testar na web e o que não foi verificado (ex.: comportamento nativo em Android).
5. Nunca diga que passou sem ter executado.
