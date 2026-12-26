# Trilou
Rede social para registrar livros, filmes, séries, jogos e cursos, com progresso, notas e resumos.

## Stack
Expo, React Native, TypeScript (strict), Expo Router, NativeWind, Supabase, Zod, Jest, ESLint, EAS Build.

## Leia antes de agir
- docs/produto.md: escopo e regras
- docs/telas.md: telas, fluxos, entregas e critérios de aceite
- docs/dados.md: modelo de dados, Storage e visibilidade
- docs/status.md: designs aprovados, progresso das tarefas e decisões técnicas

## Regras
- Uma tarefa por vez. Antes de codar, apresente um plano curto e espere aprovação.
- Não adicione funcionalidade nem dependência fora da tarefa sem perguntar.
- Privacidade é garantida no banco (RLS), nunca só na tela.
- Use apenas o projeto Supabase de desenvolvimento. Nunca grave chaves no repositório; mantenha `.env` no `.gitignore`, versione apenas `.env.example` e exponha no app somente `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY`. A chave `service_role` nunca vai para o app.
- Interface em português do Brasil.
- Não há emulador Android nesta máquina: testes automatizados e conferência visual do agente devem ser feitos apenas no ambiente **web**.
- Trabalhe em uma branch por tarefa. Só o usuário faz merge.
- Termine toda tarefa com a skill `entrega`.
