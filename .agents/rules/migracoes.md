---
trigger: glob
globs: "supabase/**/*.sql"
description: Regras obrigatórias para migrações SQL e RLS no Supabase do Trilou.
---
Toda tabela nova ativa RLS (`enable row level security`) na mesma migração. Nunca edite uma migração já aplicada; crie sempre uma nova migração.
