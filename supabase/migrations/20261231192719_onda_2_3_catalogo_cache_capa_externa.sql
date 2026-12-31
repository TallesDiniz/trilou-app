-- Onda 2 - Tarefa 2.3: cache leve de catálogo (catalogo_cache) e coluna opcional itens.capa_externa_url com RLS e constraints.
-- Referências: docs/dados.md, docs/telas.md e .agents/skills/supabase-rls/SKILL.md.

-- 1. Tabela public.catalogo_cache (apenas itens individuais por ID externo; sem cache de busca livre)
create table if not exists public.catalogo_cache (
  fonte text not null,
  external_id text not null,
  tipo text not null,
  payload_json jsonb not null,
  atualizado_em timestamptz not null default now(),
  constraint catalogo_cache_pkey primary key (fonte, external_id, tipo),
  constraint catalogo_cache_fonte_check
    check (fonte in ('tmdb', 'google_books', 'open_library', 'rawg')),
  constraint catalogo_cache_external_id_nao_vazio_check
    check (char_length(btrim(external_id)) > 0),
  constraint catalogo_cache_tipo_check
    check (tipo in ('livro', 'filme', 'serie', 'jogo')),
  constraint catalogo_cache_payload_object_check
    check (jsonb_typeof(payload_json) = 'object')
);

alter table public.catalogo_cache enable row level security;

revoke all on table public.catalogo_cache from public, anon;
grant select on table public.catalogo_cache to authenticated;

drop policy if exists catalogo_cache_select_autenticado on public.catalogo_cache;
create policy catalogo_cache_select_autenticado
  on public.catalogo_cache
  for select
  to authenticated
  using (true);

-- 2. Coluna opcional public.itens.capa_externa_url (HTTPS validado; exige fonte_externa + external_id)
alter table public.itens
  add column if not exists capa_externa_url text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'itens_capa_externa_url_https_check'
      and conrelid = 'public.itens'::regclass
  ) then
    alter table public.itens
      add constraint itens_capa_externa_url_https_check
        check (
          capa_externa_url is null
          or (
            capa_externa_url ~ '^https://\S+$'
            and char_length(capa_externa_url) <= 2048
          )
        );
  end if;

  if not exists (
    select 1
    from pg_constraint
    where conname = 'itens_capa_externa_url_requer_fonte_check'
      and conrelid = 'public.itens'::regclass
  ) then
    alter table public.itens
      add constraint itens_capa_externa_url_requer_fonte_check
        check (
          capa_externa_url is null
          or (fonte_externa is not null and external_id is not null)
        );
  end if;
end;
$$;
