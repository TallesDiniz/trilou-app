-- Tarefa 3: criação automática de registro em public.perfis ao cadastrar usuário em auth.users
-- (e-mail/senha ou Google OAuth) com username único normalizado e padrão privado (publico = false),
-- além de função segura para checagem de disponibilidade de username.

create or replace function app_private.normalizar_base_username(p_texto text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_limpo text;
begin
  v_limpo := lower(coalesce(trim(p_texto), ''));
  v_limpo := translate(
    v_limpo,
    'áàâãäéèêëíìîïóòôõöúùûüçñ',
    'aaaaaeeeeiiiiooooouuuucn'
  );
  v_limpo := regexp_replace(v_limpo, '[^a-z0-9_]+', '_', 'g');
  v_limpo := regexp_replace(v_limpo, '_+', '_', 'g');
  v_limpo := trim(both '_' from v_limpo);

  if length(v_limpo) < 3 then
    v_limpo := case
      when length(v_limpo) = 0 then 'trilou'
      else 'trilou_' || v_limpo
    end;
  end if;

  return left(v_limpo, 24);
end;
$$;

create or replace function app_private.gerar_username_unico(p_preferido text, p_user_id uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_base text;
  v_candidato text;
  v_sufixo text;
  v_tentativa integer := 0;
begin
  v_base := app_private.normalizar_base_username(p_preferido);
  v_candidato := v_base;

  if not exists (select 1 from public.perfis p where p.username = v_candidato) then
    return v_candidato;
  end if;

  v_sufixo := substr(replace(coalesce(p_user_id::text, gen_random_uuid()::text), '-', ''), 1, 4);
  v_candidato := left(v_base, 25) || '_' || v_sufixo;

  while exists (select 1 from public.perfis p where p.username = v_candidato) loop
    v_tentativa := v_tentativa + 1;
    v_candidato := left(v_base, 22) || '_' || v_sufixo || v_tentativa::text;
  end loop;

  return v_candidato;
end;
$$;

create or replace function app_private.criar_perfil_novo_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_nome text;
  v_publico boolean;
  v_tema text;
  v_username_base text;
  v_username text;
begin
  v_nome := nullif(trim(coalesce(
    v_meta->>'nome',
    v_meta->>'full_name',
    v_meta->>'name',
    split_part(coalesce(new.email, ''), '@', 1)
  )), '');

  if v_nome is null then
    v_nome := 'Usuário Trilou';
  end if;

  v_publico := case
    when lower(coalesce(v_meta->>'publico', 'false')) = 'true' then true
    else false
  end;

  v_tema := case
    when (v_meta->>'tema') in ('claro', 'escuro', 'sistema') then v_meta->>'tema'
    else 'sistema'
  end;

  v_username_base := coalesce(
    nullif(trim(v_meta->>'username'), ''),
    v_nome,
    split_part(coalesce(new.email, ''), '@', 1)
  );

  v_username := app_private.gerar_username_unico(v_username_base, new.id);

  insert into public.perfis (id, nome, username, publico, tema)
  values (new.id, v_nome, v_username, v_publico, v_tema)
  on conflict (id) do nothing;

  return new;
end;
$$;

revoke all on function app_private.normalizar_base_username(text) from public, anon, authenticated;
revoke all on function app_private.gerar_username_unico(text, uuid) from public, anon, authenticated;
revoke all on function app_private.criar_perfil_novo_usuario() from public, anon, authenticated;

drop trigger if exists on_auth_user_created_criar_perfil on auth.users;

create trigger on_auth_user_created_criar_perfil
  after insert on auth.users
  for each row
  execute function app_private.criar_perfil_novo_usuario();

-- Função pública controlada para checar disponibilidade exata de username sem expor dados de perfis
create or replace function public.username_disponivel(p_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_username is null or p_username !~ '^[a-z0-9_]{3,30}$' then false
    else not exists (
      select 1
      from public.perfis p
      where p.username = p_username
        and ((select auth.uid()) is null or p.id <> (select auth.uid()))
    )
  end;
$$;

revoke all on function public.username_disponivel(text) from public;
grant execute on function public.username_disponivel(text) to anon, authenticated;
