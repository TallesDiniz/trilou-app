-- Move a execução SECURITY DEFINER para o schema privado app_private (não exposto na Data API)
-- e expõe public.listar_meus_bloqueios() como SECURITY INVOKER para zerar o aviso 0029 do Advisor.

create or replace function app_private.listar_meus_bloqueios()
returns table (
  bloqueado_id uuid,
  nome text,
  username text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    b.bloqueado_id,
    p.nome,
    p.username,
    b.created_at
  from public.bloqueios b
  join public.perfis p on p.id = b.bloqueado_id
  where (select auth.uid()) is not null
    and b.bloqueador_id = (select auth.uid())
  order by b.created_at desc;
$$;

revoke all on function app_private.listar_meus_bloqueios() from public, anon;
grant execute on function app_private.listar_meus_bloqueios() to authenticated;

create or replace function public.listar_meus_bloqueios()
returns table (
  bloqueado_id uuid,
  nome text,
  username text,
  created_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    r.bloqueado_id,
    r.nome,
    r.username,
    r.created_at
  from app_private.listar_meus_bloqueios() r;
$$;

revoke all on function public.listar_meus_bloqueios() from public, anon;
grant execute on function public.listar_meus_bloqueios() to authenticated;
