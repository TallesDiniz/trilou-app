-- Ajustes de revisão da Tarefa 2:
-- 1. Trigger em public.bloqueios removendo seguimentos entre bloqueador e bloqueado nas duas direções.
-- 2. Política SELECT em public.reacoes permitindo que o autor leia/remova a própria reação mesmo após perda de acesso ao registro.
-- 3. Remoção do índice redundante public.jornadas_item_id_idx (coberto por jornadas_item_id_usuario_id_idx).
-- 4. Defesa em profundidade em app_private.perfil_e_publico e app_private.pode_ver_capa.

-- 1. Limpeza automática de seguimentos ao criar bloqueio (bidirecional)
create or replace function app_private.limpar_seguimentos_ao_bloquear()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.seguimentos s
  where (s.seguidor_id = new.bloqueador_id and s.seguido_id = new.bloqueado_id)
     or (s.seguidor_id = new.bloqueado_id and s.seguido_id = new.bloqueador_id);
  return new;
end;
$$;

revoke all on function app_private.limpar_seguimentos_ao_bloquear() from public, anon, authenticated;

create trigger bloqueios_limpar_seguimentos_trg
  after insert on public.bloqueios
  for each row
  execute function app_private.limpar_seguimentos_ao_bloquear();

-- 2. Autor sempre pode ler (e deletar/exportar para LGPD) a própria reação
drop policy if exists reacoes_select_visivel on public.reacoes;

create policy reacoes_select_visivel
  on public.reacoes
  for select
  to authenticated
  using (
    usuario_id = (select auth.uid())
    or (
      app_private.pode_ver_registro(registro_id)
      and not app_private.ha_bloqueio(usuario_id)
    )
  );

-- 3. Remover índice redundante (coberto pelo prefixo esquerdo de jornadas_item_id_usuario_id_idx)
drop index if exists public.jornadas_item_id_idx;

-- 4. Defesa em profundidade em funções auxiliares de visibilidade
create or replace function app_private.perfil_e_publico(p_alvo_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when (select auth.uid()) is null or p_alvo_id is null then false
    else coalesce(
      (
        select p.publico
        from public.perfis p
        where p.id = p_alvo_id
      ),
      false
    )
  end;
$$;

create or replace function app_private.pode_ver_capa(p_object_name text)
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
  v_item_id uuid;
  v_ext text;
begin
  if v_uid is null or p_object_name is null then
    return false;
  end if;

  v_partes := string_to_array(p_object_name, '/');
  if array_length(v_partes, 1) <> 2 then
    return false;
  end if;

  v_owner_id := app_private.parse_uuid_seguro(v_partes[1]);
  v_arquivo := string_to_array(v_partes[2], '.');
  if v_owner_id is null or array_length(v_arquivo, 1) <> 2 then
    return false;
  end if;

  v_item_id := app_private.parse_uuid_seguro(v_arquivo[1]);
  v_ext := lower(v_arquivo[2]);
  if v_item_id is null or v_ext not in ('jpg', 'jpeg', 'png', 'webp') then
    return false;
  end if;

  if v_owner_id = v_uid then
    return true;
  end if;

  return exists (
    select 1
    from public.itens i
    where i.id = v_item_id
      and i.criado_por = v_owner_id
  ) and app_private.pode_ver_item(v_item_id);
end;
$$;

revoke all on function app_private.perfil_e_publico(uuid) from public, anon;
grant execute on function app_private.perfil_e_publico(uuid) to authenticated;

revoke all on function app_private.pode_ver_capa(text) from public, anon;
grant execute on function app_private.pode_ver_capa(text) to authenticated;
