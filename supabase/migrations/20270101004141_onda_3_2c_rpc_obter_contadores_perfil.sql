-- RPC leve para obter contadores sociais (seguidores/seguindo aceitos) de um perfil
-- respeitando bloqueio bidirecional e sem expor a lista de seguidores via RLS.
-- Execução SECURITY DEFINER isolada em app_private; wrapper SECURITY INVOKER em public.

create or replace function app_private.obter_contadores_perfil(p_perfil_id uuid)
returns table (
  seguidores integer,
  seguindo integer
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (
      select count(*)::integer
      from public.seguimentos s
      where s.seguido_id = p_perfil_id
        and s.estado = 'aceito'
    ) as seguidores,
    (
      select count(*)::integer
      from public.seguimentos s
      where s.seguidor_id = p_perfil_id
        and s.estado = 'aceito'
    ) as seguindo
  from public.perfis p
  where (select auth.uid()) is not null
    and p.id = p_perfil_id
    and not exists (
      select 1
      from public.bloqueios b
      where (b.bloqueador_id = (select auth.uid()) and b.bloqueado_id = p_perfil_id)
         or (b.bloqueador_id = p_perfil_id and b.bloqueado_id = (select auth.uid()))
    );
$$;

revoke all on function app_private.obter_contadores_perfil(uuid) from public, anon;
grant execute on function app_private.obter_contadores_perfil(uuid) to authenticated;

create or replace function public.obter_contadores_perfil(p_perfil_id uuid)
returns table (
  seguidores integer,
  seguindo integer
)
language sql
stable
security invoker
set search_path = ''
as $$
  select r.seguidores, r.seguindo
  from app_private.obter_contadores_perfil(p_perfil_id) r;
$$;

revoke all on function public.obter_contadores_perfil(uuid) from public, anon;
grant execute on function public.obter_contadores_perfil(uuid) to authenticated;
