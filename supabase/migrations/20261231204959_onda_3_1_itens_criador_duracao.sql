-- Onda 3 - Tarefa 3.1: metadados ricos em public.itens (criador_texto e duracao_minutos).
-- Referências: docs/dados.md, docs/telas.md e .agents/skills/supabase-rls/SKILL.md.

alter table public.itens
  add column if not exists criador_texto text,
  add column if not exists duracao_minutos integer;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'itens_criador_texto_check'
      and conrelid = 'public.itens'::regclass
  ) then
    alter table public.itens
      add constraint itens_criador_texto_check
        check (
          criador_texto is null
          or (char_length(btrim(criador_texto)) > 0 and char_length(criador_texto) <= 160)
        );
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'itens_duracao_minutos_check'
      and conrelid = 'public.itens'::regclass
  ) then
    alter table public.itens
      add constraint itens_duracao_minutos_check
        check (
          duracao_minutos is null
          or (duracao_minutos > 0 and duracao_minutos <= 10000)
        );
  end if;
end;
$$;
