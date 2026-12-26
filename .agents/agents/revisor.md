---
name: revisor
description: Revisa entregas do Trilou (testes, RLS, critérios de aceite). Use após cada tarefa do dev e antes de qualquer merge.
mainAgent: true
subagent: true
tools:
  - view_file
  - grep_search
  - find_by_name
  - list_dir
  - run_command
---