-- Permite ao próprio bloqueador listar nome e @username das contas que bloqueou
-- para conseguir desbloqueá-las na UI sem relaxar a visibilidade bidirecional de public.perfis.

create or replace function public.listar_meus_bloqueios()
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

revoke all on function public.listar_meus_bloqueios() from public, anon;
grant execute on function public.listar_meus_bloqueios() to authenticated;
