# Como usar
1. Extraia o conteúdo desta pasta na raiz do projeto (inclui a pasta oculta `.agents`, com agentes, regras, skills e `hooks.json`) e faça o primeiro commit.
2. No painel de MCP do Antigravity, conecte Stitch, Supabase (só o projeto de desenvolvimento) e GitHub.
3. Confira se o Antigravity listou os três agentes (`designer`, `dev`, `revisor`), as quatro skills (`trilou-design`, `expo-tela`, `supabase-rls`, `entrega`), a regra `migracoes` e os hooks em `.agents/hooks.json`.
4. Ao iniciar a Tarefa 1, configure `.env` local (fora do git) com `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` do projeto de desenvolvimento.

## Primeiros prompts
- Designer: "Desenhe o fluxo Adicionar item e a Biblioteca."
- Dev: "Planeje a tarefa 1 de docs/telas.md. Não codifique ainda."
- Revisor: "Revise a branch atual contra os critérios da tarefa 1."
