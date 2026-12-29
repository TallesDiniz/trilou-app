-- Onda 1 - Tarefa 1.1: migração incremental de schema (perfis, itens, jornadas) e bucket privado avatares com RLS.
-- Referências: docs/dados.md, docs/telas.md e .agents/skills/supabase-rls/SKILL.md.

-- 1. Novos campos opcionais em public.perfis
alter table public.perfis
  add column if not exists bio text,
  add column if not exists avatar_preset text,
  add column if not exists avatar_url text;

alter table public.perfis
  add constraint perfis_bio_tamanho_check
    check (bio is null or char_length(bio) <= 160),
  add constraint perfis_avatar_preset_formato_check
    check (avatar_preset is null or avatar_preset ~ '^[a-z0-9_-]{2,40}$'),
  add constraint perfis_avatar_url_formato_check
    check (
      avatar_url is null
      or avatar_url ~ ('^' || id::text || '/avatar\.(jpg|jpeg|png|webp)$')
    );

-- 2. Novos campos opcionais em public.itens (prepara busca por APIs da Onda 2 e "+ Quero consumir" da Onda 4)
alter table public.itens
  add column if not exists fonte_externa text,
  add column if not exists external_id text;

alter table public.itens
  add constraint itens_fonte_externa_check
    check (
      fonte_externa is null
      or fonte_externa in ('tmdb', 'google_books', 'open_library', 'rawg')
    ),
  add constraint itens_external_id_nao_vazio_check
    check (external_id is null or char_length(btrim(external_id)) > 0),
  add constraint itens_fonte_external_id_par_check
    check ((fonte_externa is null) = (external_id is null));

create index if not exists itens_criado_por_fonte_external_idx
  on public.itens (criado_por, fonte_externa, external_id)
  where fonte_externa is not null;

-- 3. Suporte explícito a Reler / Reassistir / Rejogar em public.jornadas
alter table public.jornadas
  add column if not exists numero_ciclo integer not null default 1;

alter table public.jornadas
  add constraint jornadas_numero_ciclo_check
    check (numero_ciclo >= 1);

create index if not exists jornadas_usuario_item_ciclo_idx
  on public.jornadas (usuario_id, item_id, numero_ciclo);

-- 4. Storage: bucket privado avatares (300 KB, jpg/jpeg/png/webp)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatares',
  'avatares',
  false,
  307200,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- 5. Funções auxiliares de Storage para avatares (schema privado, search_path fixo)
create or replace function app_private.caminho_avatar_valido_para_dono(p_object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_partes text[];
  v_arquivo text[];
  v_owner_id uuid;
begin
  if v_uid is null or p_object_name is null then
    return false;
  end if;

  v_partes := string_to_array(p_object_name, '/');
  if array_length(v_partes, 1) <> 2 then
    return false;
  end if;

  v_owner_id := app_private.parse_uuid_seguro(v_partes[1]);
  if v_owner_id is null or v_owner_id <> v_uid then
    return false;
  end if;

  v_arquivo := string_to_array(v_partes[2], '.');
  if array_length(v_arquivo, 1) <> 2 then
    return false;
  end if;

  return v_arquivo[1] = 'avatar'
     and v_arquivo[2] in ('jpg', 'jpeg', 'png', 'webp');
end;
$$;

create or replace function app_private.pode_ver_avatar(p_object_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_partes text[];
  v_arquivo text[];
  v_owner_id uuid;
begin
  if v_uid is null or p_object_name is null then
    return false;
  end if;

  v_partes := string_to_array(p_object_name, '/');
  if array_length(v_partes, 1) <> 2 then
    return false;
  end if;

  v_owner_id := app_private.parse_uuid_seguro(v_partes[1]);
  if v_owner_id is null then
    return false;
  end if;

  v_arquivo := string_to_array(v_partes[2], '.');
  if array_length(v_arquivo, 1) <> 2 then
    return false;
  end if;

  if v_arquivo[1] <> 'avatar'
     or v_arquivo[2] not in ('jpg', 'jpeg', 'png', 'webp') then
    return false;
  end if;

  if v_owner_id = v_uid then
    return true;
  end if;

  return not app_private.ha_bloqueio(v_owner_id);
end;
$$;

revoke all on function app_private.caminho_avatar_valido_para_dono(text) from public, anon;
grant execute on function app_private.caminho_avatar_valido_para_dono(text) to authenticated;

revoke all on function app_private.pode_ver_avatar(text) from public, anon;
grant execute on function app_private.pode_ver_avatar(text) to authenticated;

-- 6. Políticas RLS separadas por operação em storage.objects (bucket avatares)
create policy avatares_select_visivel
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'avatares'
    and app_private.pode_ver_avatar(name)
  );

create policy avatares_insert_dono
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'avatares'
    and app_private.caminho_avatar_valido_para_dono(name)
  );

create policy avatares_update_dono
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'avatares'
    and app_private.caminho_avatar_valido_para_dono(name)
  )
  with check (
    bucket_id = 'avatares'
    and app_private.caminho_avatar_valido_para_dono(name)
  );

create policy avatares_delete_dono
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'avatares'
    and app_private.caminho_avatar_valido_para_dono(name)
  );
