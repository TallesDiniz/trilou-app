---
name: supabase-rls
description: Como criar tabelas e permissões no Supabase do Trilou. Use em qualquer migração, consulta nova, bucket de capas ou mudança de privacidade.
---
1. Leia `docs/dados.md`.
2. Crie uma nova migração (nunca edite migração já aplicada) com chaves, restrições (`check`, `unique`) e `enable row level security`.
3. Escreva políticas separadas para `select`, `insert`, `update` e `delete`. Escrita só do dono (exceto reações e seguimentos conforme `docs/dados.md`).
4. Concentre a regra de visibilidade em uma função SQL e reutilize-a. Evite recursão entre políticas; se usar `security definer`, fixe `set search_path = public` (ou o schema exato).
5. Aplique a mesma regra no Storage (bucket privado `capas`, caminho `{user_id}/{item_id}.{ext}`, tipos `image/jpeg`, `image/png`, `image/webp`, limite 2 MB).
6. **Validação real de RLS:** nunca valide RLS rodando SQL direto como `postgres` ou `service_role` via MCP (essas roles ignoram RLS). Escreva e rode testes automatizados em Jest (`npm run test:rls`) autenticando via cliente Supabase com `anon key` e usuários de teste no projeto de desenvolvimento, cobrindo os 6 perfis: dono, anônimo, não seguidor, pendente, aceito e bloqueado (nas duas direções).
7. Seguimento em perfil privado nasce `pendente`; só o seguido pode aceitar. Garanta isso no banco.
